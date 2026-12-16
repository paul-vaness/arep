/**
 * PUBLIC FACADE FOR AREP'S NLP ENGINE
 * ------------------------------------
 * Connects all stages into one clean interface:
 *   1. Check if input is an e-wallet / bank SMS notification (`parseSms`).
 *   2. Otherwise normalize + tokenize + bigram-featurize.
 *   3. Predict intent with Multinomial Naive Bayes (plus light structural guards for "?" / Q-words).
 *   4. Extract structured entities (amount, built-in & custom wallets, transfer target, person, date, cycle, merchant).
 *   5. Predict category with Multinomial Naive Bayes (restricted to expense or income categories)
 *      and compute per-token log-likelihood ratio explanations ("Why?").
 *   6. Support instant online learning (`learnCategory`) when the user corrects Arep.
 *
 * Pure TypeScript — runs completely on-device in React Native (Hermes).
 */
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category } from '../../types';
import { CATEGORY_TRAIN } from './data/categories';
import { INTENT_TRAIN, type IntentLabel } from './data/intents';
import { extractEntities, matchWalletInList, type Entities, type WalletRef } from './entities';
import { NaiveBayes, type ScoredLabel, type TokenWeight } from './naiveBayes';
import { normalize, parseAmount } from './normalize';
import { answerQuestion, type QAAnswer, type QAContext, type RecallCardData } from './qa';
import { parseSms, SMS_SAMPLES, type SmsResult } from './sms';
import { featurize, featurizeIntent, tokenize } from './tokenize';

export type Intent = IntentLabel | 'unknown';

export interface Prediction<L extends string> {
  label: L;
  confidence: number;
  scores: ScoredLabel<L>[];
  explanation: TokenWeight[];
}

export interface Understanding {
  text: string;
  normalized: string;
  tokens: string[];
  source: 'text' | 'sms';
  intent: Prediction<Intent>;
  entities: Entities;
  category?: Prediction<Category>;
  sms?: SmsResult;
}

const EXPENSE_SET: readonly Category[] = EXPENSE_CATEGORIES;
const INCOME_SET: readonly Category[] = INCOME_CATEGORIES;

let intentModel: NaiveBayes<IntentLabel> | null = null;
let categoryModel: NaiveBayes<Category> | null = null;
let correctionCount = 0;

function buildIntentModel(): NaiveBayes<IntentLabel> {
  const nb = new NaiveBayes<IntentLabel>(0.5);
  nb.train(INTENT_TRAIN.map((ex) => ({ tokens: featurizeIntent(ex.text), label: ex.label })));
  return nb;
}

function buildCategoryModel(): NaiveBayes<Category> {
  const nb = new NaiveBayes<Category>(0.5);
  nb.train(CATEGORY_TRAIN.map((ex) => ({ tokens: featurize(ex.text), label: ex.label })));
  return nb;
}

function ensureModels() {
  if (!intentModel) intentModel = buildIntentModel();
  if (!categoryModel) categoryModel = buildCategoryModel();
}

function classifyCategoryInternal(phrase: string, kind: 'expense' | 'income'): Prediction<Category> {
  ensureModels();
  const allowed = kind === 'income' ? INCOME_SET : EXPENSE_SET;
  const feats = featurize(phrase);
  const pred = categoryModel!.predict(feats, allowed);
  const explanation = categoryModel!.explain(feats, pred.label, 5, allowed);
  return { ...pred, explanation };
}

export const brain = {
  /**
   * Full NLP understanding pipeline for free-form Taglish/English input or pasted SMS.
   * Accepts optional `wallets` so any user-created custom bank or wallet is matched dynamically.
   */
  understand(text: string, now: Date = new Date(), wallets?: WalletRef[]): Understanding {
    ensureModels();
    const normalized = normalize(text);
    const tokens = tokenize(normalized, { alreadyNormalized: true });

    // 1. E-wallet / bank SMS fast path
    const sms = parseSms(text);
    if (sms) {
      const intentLabel: Intent = sms.kind === 'income' ? 'income' : sms.kind === 'transfer' ? 'transfer' : 'expense';
      const matchedWallet = wallets ? matchWalletInList(wallets, sms.provider) ?? matchWalletInList(wallets, sms.walletKey) : undefined;
      const entities: Entities = {
        amount: sms.amount,
        walletKey: matchedWallet?.key ?? sms.walletKey,
        walletId: matchedWallet?.id,
        walletName: matchedWallet?.name ?? sms.provider,
        merchant: sms.counterparty,
        date: sms.date ?? now.toISOString(),
      };
      if (sms.kind === 'transfer' && sms.counterparty) {
        const subEnt = extractEntities(sms.counterparty, now, wallets);
        if (subEnt.walletKey && subEnt.walletKey !== sms.walletKey) {
          entities.toWalletKey = subEnt.walletKey;
          entities.toWalletId = subEnt.walletId;
          entities.toWalletName = subEnt.walletName;
        }
      }
      const category =
        sms.kind === 'transfer' ? undefined : classifyCategoryInternal(sms.counterparty ?? text, sms.kind);

      return {
        text,
        normalized,
        tokens,
        source: 'sms',
        intent: {
          label: intentLabel,
          confidence: 0.99,
          scores: [{ label: intentLabel, prob: 0.99 }],
          explanation: [{ token: sms.provider.toLowerCase(), weight: 3.5 }],
        },
        entities,
        category,
        sms,
      };
    }

    // 2. Standard free-form text
    const feats = featurizeIntent(normalized, { alreadyNormalized: true });
    const entities = extractEntities(text, now, wallets);
    const rawPred = intentModel!.predict(feats);
    let label: Intent = rawPred.label;
    let confidence = rawPred.confidence;
    let explanation = intentModel!.explain(feats, rawPred.label, 5);

    // Light structural guards so obvious phrasing (affordability, learning summary, date/purchase recall) never misfires
    const rawLower = text.toLowerCase().trim();
    const isGreetingQuestion =
      /^(who are you|what are you|what can you do|ano ka|sino ka|ano ginagawa mo|ano kaya mo gawin|paano ka|how do i use you)\b/.test(
        rawLower,
      );

    const strippedDateText = rawLower
      .replace(/\b20\d{2}-\d{1,2}-\d{1,2}\b/g, ' ')
      .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ')
      .replace(
        /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*20\d{2})?\b/g,
        ' ',
      )
      .replace(
        /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*20\d{2})?\b/g,
        ' ',
      )
      .replace(/\b(?:on\s+)?(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\b/g, ' ')
      .replace(/\b(?:last|past|nakaraang?)\s+\d+\s+(?:day|days|araw|week|weeks|linggo)\b/g, ' ');
    const hasNonDateAmount = parseAmount(strippedDateText) !== undefined;

    const looksLikeAffordability =
      /\b(afford|can i buy|should i buy)\b/.test(normalized) ||
      (/\b(can|kaya|kasya)\b/.test(normalized) && (text.includes('?') || /\b(buy|pa ba)\b/.test(normalized)));

    const looksLikeLearningQuery =
      /\bwhat\s+(?:have|did|has)\s+(?:you|eggy|pip)\s+learn(?:ed)?\b/.test(rawLower) ||
      /\bshow\s+(?:me\s+)?what\s+(?:you(?:'ve|\s+have)?|eggy(?:'s|\s+has)?)\s+learned\b/.test(rawLower) ||
      /\bwhat\s+do\s+you\s+know\s+about\s+me\b/.test(rawLower) ||
      /\bwhat\s+patterns?\s+(?:did|have)\s+you\b/.test(rawLower) ||
      /\banong?\s+(?:mga\s+)?(?:natutunan|alam)\s+mo\b/.test(rawLower) ||
      /\b(?:tell\s+me|show(?:\s+me)?|what\s+are)\s+(?:my\s+)?(?:spending\s+)?(?:habits|patterns)\b/.test(rawLower) ||
      /^(?:my\s+)?(?:spending\s+)?(?:habits|patterns)\b/.test(rawLower);

    const looksLikeRecallQuery =
      !hasNonDateAmount &&
      (/\b(?:what|ano|anong|anu)\s+(?:all\s+)?(?:did\s+i|have\s+i|ko|ako|mga)?\s*(?:buy|bought|purchase|purchased|binili|bumili|nabili|gastos|spent)\b/.test(
        rawLower,
      ) ||
        /^(?:when|kelan|kailan)\s+(?:did|was|have|ako|ko|is)\b/.test(rawLower) ||
        /^(?:have\s+i|did\s+i)\s+(?:ever\s+)?(?:bought|buy|purchase|purchased|order|ordered|spend|spent|eat|ate)\b/.test(
          rawLower,
        ) ||
        /\b(?:bumili|binili|may\s+binili)\s+ba\s+(?:ako|ko)\b/.test(rawLower) ||
        /\bmga\s+(?:binili|gastos|nabili|pinamili)\s+(?:ko|namin|natin)\b/.test(rawLower) ||
        /\b(?:how\s+many\s+times|ilang\s+beses)\b/.test(rawLower) ||
        /\b(?:what\s+was\s+my\s+)?(?:last|latest|most\s+recent)\s+(?:purchase|expense|thing\s+i\s+bought)\b/.test(rawLower) ||
        /\b(?:everything\s+i\s+(?:bought|buy|purchased|spent)|all\s+(?:of\s+)?my\s+(?:purchases?|expenses?|spending|transactions?)|(?:show|list|recall|view|see)\s+(?:all\s+)?(?:my\s+)?(?:\w+\s+)?(?:purchases?|expenses?|spending|history|transactions?))\b/.test(
          rawLower,
        ) ||
        /\b(?:history\s+of\s+\w+|\w+\s+(?:purchase\s+)?history|purchase\s+history|spending\s+history)\b/.test(rawLower) ||
        /\b(?:today'?s|yesterday'?s)\s+(?:spending|purchases?|expenses?)\b/.test(rawLower) ||
        /\bpurchases?\s+(?:on|in|for|from|today|yesterday|this|last|past)\b/.test(rawLower) ||
        /^(?:on\s+)?(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\??$/.test(rawLower) ||
        /^(?:on\s+|in\s+|for\s+|during\s+)?(?:last\s+|past\s+|nakaraang?\s+)?(?:\d+\s+(?:days?|weeks?|araw|linggo)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|20\d{2}-\d{1,2}-\d{1,2}|(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|lunes|martes|miyerkules|huwebes|biyernes|sabado|linggo)|(?:noong|nung)\s+(?:lunes|martes|miyerkules|huwebes|biyernes|sabado|linggo))\??$/.test(
          rawLower,
        ));

    const looksLikeQuestion =
      !isGreetingQuestion &&
      (text.includes('?') ||
        /^(how much|magkano|what|when|kelan|kailan|who|sino|where|saan|ilan|check my|show my|show all my|list my|any tips|how am i|have i|did i)\b/.test(
          normalized,
        ));

    if (
      looksLikeAffordability ||
      looksLikeLearningQuery ||
      looksLikeRecallQuery ||
      (looksLikeQuestion && !hasNonDateAmount)
    ) {
      label = 'question';
      confidence = Math.max(confidence, 0.92);
      if (rawPred.label !== 'question') {
        explanation = [
          {
            token: looksLikeAffordability
              ? 'afford'
              : looksLikeLearningQuery
                ? 'learned'
                : looksLikeRecallQuery
                  ? 'recall'
                  : text.includes('?')
                    ? '?'
                    : tokens[0] ?? 'how_much',
            weight: 2.5,
          },
          ...explanation.slice(0, 3),
        ];
      }
    } else if (entities.walletKey && entities.toWalletKey && entities.amount !== undefined) {
      if (label === 'expense' || label === 'income') {
        label = 'transfer';
        confidence = Math.max(confidence, 0.88);
      }
    } else if (entities.cycle && entities.amount !== undefined && label === 'expense') {
      label = 'subscription';
      confidence = Math.max(confidence, 0.85);
    } else if (confidence < 0.45 && entities.amount === undefined) {
      label = 'unknown';
    }

    const intent: Prediction<Intent> = {
      label,
      confidence,
      scores: rawPred.scores as ScoredLabel<Intent>[],
      explanation,
    };

    // 3. Category classification for financial transactions
    let category: Prediction<Category> | undefined;
    if (label === 'expense' || label === 'subscription') {
      const catText = entities.merchant || normalized;
      category =
        label === 'subscription'
          ? {
              label: 'Subscriptions',
              confidence: 0.95,
              scores: [{ label: 'Subscriptions', prob: 0.95 }],
              explanation: [{ token: entities.cycle ?? 'monthly', weight: 2.4 }],
            }
          : classifyCategoryInternal(catText, 'expense');
    } else if (label === 'income') {
      const catText = entities.merchant || normalized;
      category = classifyCategoryInternal(catText, 'income');
    }

    return {
      text,
      normalized,
      tokens,
      source: 'text',
      intent,
      entities,
      category,
    };
  },

  /**
   * Ergonomic alias for `understand` with `(input, wallets?, now?)` argument order.
   */
  parse(text: string, wallets?: WalletRef[], now: Date = new Date()): Understanding {
    return brain.understand(text, now, wallets);
  },

  classifyCategory(text: string, kind: 'expense' | 'income'): Prediction<Category> {
    return classifyCategoryInternal(text, kind);
  },

  /**
   * Online learning: user corrected Arep's category prediction.
   * Weighted at 4x so personal corrections take effect right away.
   */
  learnCategory(text: string, category: Category): void {
    ensureModels();
    const feats = featurize(text);
    if (feats.length === 0) return;
    categoryModel!.learn(feats, category, 4);
    correctionCount += 1;
  },

  /** Replays persisted corrections on app startup over a fresh base model. */
  loadCorrections(corrections: { text: string; category: Category }[]): void {
    categoryModel = buildCategoryModel();
    correctionCount = 0;
    for (const c of corrections) {
      const feats = featurize(c.text);
      if (feats.length > 0) {
        categoryModel.learn(feats, c.category, 4);
        correctionCount += 1;
      }
    }
  },

  answer(text: string, ctx: QAContext): QAAnswer {
    return answerQuestion(text, ctx, (phrase) => {
      const pred = classifyCategoryInternal(phrase, 'expense');
      return pred.confidence >= 0.55 ? pred.label : undefined;
    });
  },

  stats() {
    ensureModels();
    return {
      intentVocab: intentModel!.vocabSize,
      categoryVocab: categoryModel!.vocabSize,
      corrections: correctionCount,
      intentDocs: intentModel!.docCount,
      categoryDocs: categoryModel!.docCount,
    };
  },
};

export { normalize, parseAmount, peso, titleCase } from './normalize';
export { tokenize, withBigrams, featurize, featurizeIntent } from './tokenize';
export { NaiveBayes } from './naiveBayes';
export { extractEntities, matchWalletInList, type Entities, type Period, type WalletRef } from './entities';
export { parseSms, SMS_SAMPLES, type SmsResult } from './sms';
export { answerQuestion, type QAAnswer, type QAContext, type RecallCardData } from './qa';
