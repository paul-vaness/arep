/**
 * Evaluation suite for Pip's NLP engine.
 * Computes:
 *   1. Held-out Intent classification: accuracy, per-class precision/recall/F1, macro-F1, confusion matrix
 *   2. Held-out Category classification: accuracy, per-class precision/recall/F1, macro-F1
 *   3. Keyword-only baseline comparison (both intent and category)
 *   4. Online Learning Curve on CATEGORY_PERSONAL_TEST (paired merchant protocol):
 *      20 personal merchants × 2 phrasings each.
 *      We evaluate on phrasing #2 of all 20 merchants as we incrementally teach the model
 *      phrasing #1 (0, 5, 10, 15, 20 corrections).
 *
 * Writes results to docs/eval/results.md and docs/eval/results.json.
 * Run with: npm run eval:nlp
 */
import fs from 'node:fs';
import path from 'node:path';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category } from '../src/types';
import { CATEGORY_PERSONAL_TEST, CATEGORY_TEST, CATEGORY_TRAIN } from '../src/ai/nlp/data/categories';
import { INTENT_TEST, INTENT_TRAIN, type IntentLabel } from '../src/ai/nlp/data/intents';
import { NaiveBayes } from '../src/ai/nlp/naiveBayes';
import { normalize } from '../src/ai/nlp/normalize';
import { featurize, featurizeIntent } from '../src/ai/nlp/tokenize';

interface ClassMetric {
  label: string;
  support: number;
  precision: number;
  recall: number;
  f1: number;
}

interface EvalReport {
  accuracy: number;
  macroF1: number;
  correct: number;
  total: number;
  perClass: ClassMetric[];
  confusion: Record<string, Record<string, number>>;
  errors: { text: string; expected: string; predicted: string }[];
}

function evaluate<L extends string>(
  labels: readonly L[],
  items: { text: string; label: L }[],
  predictFn: (text: string) => L,
): EvalReport {
  const confusion: Record<string, Record<string, number>> = {};
  for (const a of labels) {
    confusion[a] = {};
    for (const b of labels) confusion[a][b] = 0;
  }

  let correct = 0;
  const errors: { text: string; expected: string; predicted: string }[] = [];
  for (const item of items) {
    const pred = predictFn(item.text);
    if (pred === item.label) correct++;
    else errors.push({ text: item.text, expected: item.label, predicted: pred });
    confusion[item.label][pred] = (confusion[item.label][pred] ?? 0) + 1;
  }

  const perClass: ClassMetric[] = [];
  for (const l of labels) {
    const tp = confusion[l][l] ?? 0;
    const fp = labels.reduce((s, r) => s + (r === l ? 0 : confusion[r][l] ?? 0), 0);
    const fn = labels.reduce((s, c) => s + (c === l ? 0 : confusion[l][c] ?? 0), 0);
    const support = tp + fn;
    if (support === 0) continue;
    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    perClass.push({ label: l, support, precision, recall, f1 });
  }

  const macroF1 = perClass.reduce((s, m) => s + m.f1, 0) / Math.max(1, perClass.length);
  return { accuracy: correct / items.length, macroF1, correct, total: items.length, perClass, confusion, errors };
}

// --- Keyword-only baselines for comparison ---
const INTENT_KEYWORDS: [IntentLabel, RegExp][] = [
  ['greeting', /\b(hi|hello|hey|kumusta|good morning|good evening|thanks|bye)\b/],
  ['question', /(\?|\b(how much|what|who|sino|where|balance|ilan|total)\b)/],
  ['subscription', /\b(monthly|yearly|weekly|subscription|renew|netflix|spotify|icloud)\b/],
  ['transfer', /\b(transfer|cashin|cashout|topup|withdraw)\b/],
  ['lend', /\b(lent|lend|pautang|pinahiram)\b/],
  ['borrow', /\b(borrowed|borrow|nangutang|humiram)\b/],
  ['repay_debt', /\b(repaid|settled|paid ko)\b/],
  ['collect_debt', /\b(paid me|collected)\b/],
  ['income', /\b(salary|allowance|freelance|bonus|received|earned)\b/],
  ['expense', /.*/],
];

function keywordIntent(text: string): IntentLabel {
  const n = normalize(text);
  for (const [label, re] of INTENT_KEYWORDS) if (re.test(n)) return label;
  return 'expense';
}

const CAT_KEYWORDS: [Category, RegExp][] = [
  ['Allowance', /\b(allowance|baon)\b/],
  ['Salary', /\b(salary|payroll)\b/],
  ['Freelance', /\b(freelance|commission|client)\b/],
  ['Gifts Received', /\b(aguinaldo|pamasko|cash gift)\b/],
  ['Other Income', /\b(refund|cashback|sold|dividend)\b/],
  ['Food', /\b(jollibee|mcdonalds|milktea|starbucks|burger|pizza|coffee|lunch|dinner|breakfast|carinderia|food)\b/],
  ['Transport', /\b(grab|angkas|jeep|tricycle|lrt|mrt|fare|gas|parking|taxi|bus)\b/],
  ['Groceries', /\b(puregold|supermarket|savemore|grocery|groceries|palengke|rice|vegetables)\b/],
  ['Bills', /\b(meralco|pldt|converge|maynilad|rent|electric|water|wifi|internet)\b/],
  ['Shopping', /\b(shopee|lazada|uniqlo|shoes|shirt|dress|clothes|tiktok)\b/],
  ['Subscriptions', /\b(netflix|spotify|youtube|icloud|canva|disney|chatgpt)\b/],
  ['Load & Data', /\b(load|gosurf|gigasurf|globe|smart|tnt|dito|data)\b/],
  ['Health', /\b(mercury|pharmacy|medicine|doctor|dentist|clinic|vitamins|biogesic)\b/],
  ['Education', /\b(tuition|book|notebook|photocopy|printing|school|pen|module)\b/],
  ['Entertainment', /\b(cinema|movie|steam|diamonds|game|concert|karaoke)\b/],
  ['Personal Care', /\b(haircut|barber|salon|watsons|skincare|shampoo|laundry)\b/],
  ['Gifts & Family', /\b(gift|birthday|flowers|padala|mama|papa)\b/],
  ['Others', /.*/],
];

function keywordCategory(text: string): Category {
  const n = normalize(text);
  for (const [label, re] of CAT_KEYWORDS) if (re.test(n)) return label;
  return 'Others';
}

// --- 1. Train models ---
const t0 = performance.now();
const intentNb = new NaiveBayes<IntentLabel>(0.5);
intentNb.train(INTENT_TRAIN.map((x) => ({ tokens: featurizeIntent(x.text), label: x.label })));
const catNb = new NaiveBayes<Category>(0.5);
catNb.train(CATEGORY_TRAIN.map((x) => ({ tokens: featurize(x.text), label: x.label })));
const trainMs = Math.round((performance.now() - t0) * 100) / 100;

const ALL_INTENTS: IntentLabel[] = [
  'expense', 'income', 'transfer', 'lend', 'borrow', 'repay_debt', 'collect_debt', 'subscription', 'question', 'greeting',
];
const ALL_CATS: Category[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

const intentEval = evaluate(ALL_INTENTS, INTENT_TEST, (t) => intentNb.predict(featurizeIntent(t)).label);
const intentBase = evaluate(ALL_INTENTS, INTENT_TEST, keywordIntent);

const catEval = evaluate(ALL_CATS, CATEGORY_TEST, (t) => catNb.predict(featurize(t)).label);
const catBase = evaluate(ALL_CATS, CATEGORY_TEST, keywordCategory);

// --- 2. Online Learning Curve (20 paired personal merchants) ---
// Even indices (0, 2, ..., 38) are the user corrections fed incrementally;
// Odd indices (1, 3, ..., 39) are the unseen second phrasings we test against.
const teachSet = CATEGORY_PERSONAL_TEST.filter((_, i) => i % 2 === 0);
const personalEvalSet = CATEGORY_PERSONAL_TEST.filter((_, i) => i % 2 === 1);

const onlineNb = new NaiveBayes<Category>(0.5);
onlineNb.train(CATEGORY_TRAIN.map((x) => ({ tokens: featurize(x.text), label: x.label })));

const learningCurve: { corrections: number; accuracy: number; correct: number; total: number }[] = [];
const evalPersonal = (n: number) => {
  let ok = 0;
  for (const item of personalEvalSet) {
    if (onlineNb.predict(featurize(item.text), EXPENSE_CATEGORIES).label === item.label) ok++;
  }
  learningCurve.push({ corrections: n, accuracy: ok / personalEvalSet.length, correct: ok, total: personalEvalSet.length });
};

evalPersonal(0);
for (let i = 0; i < teachSet.length; i++) {
  onlineNb.learn(featurize(teachSet[i].text), teachSet[i].label, 4);
  if ((i + 1) % 5 === 0 || i === teachSet.length - 1) evalPersonal(i + 1);
}

// --- 3. Write Markdown + JSON report ---
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

const lines: string[] = [
  '# Pip NLP Evaluation Results',
  '',
  `- **Training time (both Naive Bayes models):** ${trainMs} ms`,
  `- **Intent model:** ${INTENT_TRAIN.length} training docs, ${INTENT_TEST.length} held-out test docs, vocab = ${intentNb.vocabSize}`,
  `- **Category model:** ${CATEGORY_TRAIN.length} training docs, ${CATEGORY_TEST.length} held-out test docs, vocab = ${catNb.vocabSize}`,
  '',
  '## 1. Summary vs Keyword-Only Baseline',
  '',
  '| Task | Keyword Baseline Acc | Naive Bayes Acc | Naive Bayes Macro-F1 | Improvement |',
  '|---|---:|---:|---:|---:|',
  `| Intent Classification (${INTENT_TEST.length} test) | ${pct(intentBase.accuracy)} | **${pct(intentEval.accuracy)}** | ${pct(intentEval.macroF1)} | +${((intentEval.accuracy - intentBase.accuracy) * 100).toFixed(1)} pp |`,
  `| Category Classification (${CATEGORY_TEST.length} test) | ${pct(catBase.accuracy)} | **${pct(catEval.accuracy)}** | ${pct(catEval.macroF1)} | +${((catEval.accuracy - catBase.accuracy) * 100).toFixed(1)} pp |`,
  '',
  '## 2. Intent Classification — Per-Class Metrics',
  '',
  '| Intent | Support | Precision | Recall | F1 |',
  '|---|---:|---:|---:|---:|',
  ...intentEval.perClass.map((m) => `| \`${m.label}\` | ${m.support} | ${pct(m.precision)} | ${pct(m.recall)} | ${pct(m.f1)} |`),
  '',
  '### Intent Confusion Matrix (rows = actual, cols = predicted)',
  '',
  `| Actual \\ Pred | ${ALL_INTENTS.map((l) => l.slice(0, 6)).join(' | ')} |`,
  `|---|${ALL_INTENTS.map(() => '---:').join('|')}|`,
  ...ALL_INTENTS.map((r) => `| \`${r}\` | ${ALL_INTENTS.map((c) => intentEval.confusion[r][c] || '·').join(' | ')} |`),
  '',
  '## 3. Category Classification — Per-Class Metrics',
  '',
  '| Category | Support | Precision | Recall | F1 |',
  '|---|---:|---:|---:|---:|',
  ...catEval.perClass.map((m) => `| ${m.label} | ${m.support} | ${pct(m.precision)} | ${pct(m.recall)} | ${pct(m.f1)} |`),
  '',
  '## 4. Online Learning Curve (Personal Merchants)',
  '',
  'Protocol: 20 unseen personal Philippine merchants (e.g., *"Aling Nena\'s"*, *"Kuya Boy"*, *"Bro Tony Xerox"*), each with 2 distinct phrasings. Phrasing #1 is fed incrementally as user corrections (`weight = 4`); accuracy is measured on the held-out phrasing #2.',
  '',
  '| User Corrections Fed | Correct / 20 | Accuracy |',
  '|---:|---:|---:|',
  ...learningCurve.map((p) => `| ${p.corrections} | ${p.correct} / ${p.total} | **${pct(p.accuracy)}** |`),
  '',
];

const outDir = path.resolve(process.cwd(), 'docs/eval');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'results.md'), lines.join('\n'), 'utf8');
fs.writeFileSync(
  path.join(outDir, 'results.json'),
  JSON.stringify({ trainMs, intentEval, intentBase, catEval, catBase, learningCurve }, null, 2),
  'utf8',
);

console.log(`Intent Acc: ${pct(intentEval.accuracy)} (baseline ${pct(intentBase.accuracy)}), Macro-F1: ${pct(intentEval.macroF1)}`);
console.log(`Category Acc: ${pct(catEval.accuracy)} (baseline ${pct(catBase.accuracy)}), Macro-F1: ${pct(catEval.macroF1)}`);
console.log('Online Learning Curve:', learningCurve.map((p) => `${p.corrections}→${pct(p.accuracy)}`).join(', '));
if (intentEval.errors.length) {
  console.log('\nIntent errors:', intentEval.errors.slice(0, 8));
}
if (catEval.errors.length) {
  console.log('\nCategory errors:', catEval.errors.slice(0, 8));
}
