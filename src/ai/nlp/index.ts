/**
 * PUBLIC FACADE FOR PIP'S NLP ENGINE
 * -----------------------------------
 * Connects all stages into one clean interface:
 *   1. Check if input is an e-wallet / bank SMS notification (`parseSms`).
 *   2. Otherwise normalize + tokenize + bigram-featurize.
 *   3. Predict intent with Multinomial Naive Bayes (plus light structural guards for "?" / Q-words).
 *   4. Extract structured entities (amount, wallet, transfer target, person, date, cycle, merchant).
 *   5. Predict category with Multinomial Naive Bayes (restricted to expense or income categories)
 *      and compute per-token log-likelihood ratio explanations ("Why?").
 *   6. Support instant online learning (`learnCategory`) when the user corrects Pip!
 *
 * Pure TypeScript — runs completely on-device in React Native (Hermes).
 */
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category } from '../../types';
import { CATEGORY_TRAIN } from './data/categories';
import { INTENT_TRAIN, type IntentLabel } from './data/intents';
import { extractEntities, type Entities } from './entities';
import { NaiveBayes, type ScoredLabel, type TokenWeight } from './naiveBayes';
import { normalize } from './normalize';
import { answerQuestion, type QAAnswer, type QAContext } from './qa';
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
   */
  understand(text: string, now: Date = new Date()): Understanding {
    ensureModels();
    const normalized = normalize(text);
    const tokens = tokenize(normalized, { alreadyNormalized: true });

    // 1. E-wallet / bank SMS fast path
    const sms = parseSms(text);
    if (sms) {
      const intentLabel: Intent = sms.kind === 'income' ? 'income' : sms.kind === 'transfer' ? 'transfer' : 'expense';
      const entities: Entities = {
        amount: sms.amount,
        walletKey: sms.walletKey,
        merchant: sms.counterparty,
        date: sms.date ?? now.toISOString(),
      };
      // If BPI transferred to GCash, capture destination wallet key too
      if (sms.kind === 'transfer' && sms.counterparty) {
        const subEnt = extractEntities(sms.counterparty, now);
        if (subEnt.walletKey && subEnt.walletKey !== sms.walletKey) {
          entities.toWalletKey = subEnt.walletKey;
        }
      }
      const category =
        sms.kind === 'transfer'
          ? undefined
          : classifyCategoryInternal(sms.counterparty ?? text, sms.kind);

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
    const entities = extractEntities(text, now);
    const rawPred = intentModel!.predict(feats);
    let label: Intent = rawPred.label;
    let confidence = rawPred.confidence;
    let explanation = intentModel!.explain(feats, rawPred.label, 5);

    // Light structural guards so obvious phrasing (including affordability questions with amounts) never misfires
    const looksLikeAffordability =
      /\b(afford|can i buy|should i buy)\b/.test(normalized) ||
      (/\b(can|kaya|kasya)\b/.test(normalized) && (text.includes('?') || /\b(buy|pa ba)\b/.test(normalized)));
    const looksLikeQuestion =
      text.includes('?') ||
      /^(how much|magkano|what|who|sino|where|saan|ilan|check my|show my|any tips|how am i)\b/.test(normalized);

    if (looksLikeAffordability || (looksLikeQuestion && entities.amount === undefined)) {
      label = 'question';
      confidence = Math.max(confidence, 0.92);
      if (rawPred.label !== 'question') {
        explanation = [{ token: looksLikeAffordability ? 'afford' : text.includes('?') ? '?' : tokens[0] ?? 'how_much', weight: 2.5 }, ...explanation.slice(0, 3)];
      }
    } else if (entities.walletKey && entities.toWalletKey && entities.amount !== undefined) {
      // Two distinct wallets + an amount is almost always a transfer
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

  classifyCategory(text: string, kind: 'expense' | 'income'): Prediction<Category> {
    return classifyCategoryInternal(text, kind);
  },

  /**
   * Online learning: user corrected Pip's category prediction.
   * We weight user corrections at 4x so even a single personal correction overrides
   * generic priors for that merchant right away (demoable live in the video!).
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
export { extractEntities, type Entities, type Period } from './entities';
export { parseSms, SMS_SAMPLES, type SmsResult } from './sms';
export { answerQuestion, type QAAnswer, type QAContext } from './qa';
