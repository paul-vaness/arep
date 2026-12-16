/**
 * Unit & integration tests for Pip's NLP engine (and fuzzy logic engine).
 * Run with: npm run test:nlp
 */
import assert from 'node:assert/strict';
import { brain, extractEntities, NaiveBayes, normalize, parseAmount, parseSms, SMS_SAMPLES, tokenize, withBigrams } from '../src/ai/nlp';
import { computeHealthInputs, evaluateMoneyHealth } from '../src/ai/fuzzy/moneyHealth';
import { buildDemo } from '../src/data/seed';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}`);
    console.error(' ', err instanceof Error ? err.message : err);
  }
}

const NOW = new Date('2026-12-16T10:00:00+08:00');

// 1. Normalization & amount parsing
test('normalize slang + currency + emoji', () => {
  assert.equal(normalize('Jabee ₱1,500 via G-Cash kahapon!! 😋'), 'jollibee php 1500 via gcash yesterday');
  assert.equal(normalize('MT 1.5k PayMaya'), 'milktea 1500 maya');
  assert.equal(normalize('nagbayad ng meralco p2340'), 'paid ng meralco php 2340');
});

test('parseAmount handles PH formats and ignores non-money numbers', () => {
  assert.equal(parseAmount('150 jabee gcash'), 150);
  assert.equal(parseAmount('₱1,500.50 puregold'), 1500.5);
  assert.equal(parseAmount('lent 1.5k kay mark'), 1500);
  assert.equal(parseAmount('spaylater 3 months 1.2k'), 1200);
  assert.equal(parseAmount('p250 grab'), 250);
  assert.equal(parseAmount('hi pip'), undefined);
  assert.equal(parseAmount('3 days ago'), undefined);
});

// 2. Tokenizer & bigrams
test('tokenize replaces numbers and preserves key Taglish intent tokens', () => {
  assert.deepEqual(tokenize('150 jabee gcash'), ['<num>', 'jollibee', 'gcash']);
  assert.deepEqual(tokenize('lent 500 kay mark'), ['lent', '<num>', 'kay', 'mark']);
  assert.deepEqual(withBigrams(['how', 'much', 'food']), ['how', 'much', 'food', 'how_much', 'much_food']);
});

// 3. Hand-verified Naive Bayes math
test('NaiveBayes matches hand-computed Laplace-smoothed probabilities', () => {
  /**
   * Hand calculation (alpha = 1):
   *   Docs:
   *     A: ["apple", "pie"]   (2 tokens)
   *     B: ["car", "tire"]    (2 tokens)
   *   |V| = 4  {apple, pie, car, tire}
   *   P(A) = P(B) = 0.5
   *   Query: ["apple"]
   *     P(apple | A) = (1 + 1) / (2 + 4) = 2/6 = 1/3
   *     P(apple | B) = (0 + 1) / (2 + 4) = 1/6
   *   Posterior:
   *     score(A) = 0.5 * 1/3 = 1/6
   *     score(B) = 0.5 * 1/6 = 1/12
   *     P(A | apple) = (1/6) / (1/6 + 1/12) = 2/3 ≈ 0.6667
   *     P(B | apple) = 1/3 ≈ 0.3333
   */
  const nb = new NaiveBayes<'A' | 'B'>(1);
  nb.train([
    { tokens: ['apple', 'pie'], label: 'A' },
    { tokens: ['car', 'tire'], label: 'B' },
  ]);
  const res = nb.predict(['apple']);
  assert.equal(res.label, 'A');
  assert.ok(Math.abs(res.confidence - 2 / 3) < 0.001, `expected ~0.6667 got ${res.confidence}`);
  const exp = nb.explain(['apple'], 'A');
  assert.equal(exp[0].token, 'apple');
  assert.ok(Math.abs(exp[0].weight - Math.log(2)) < 0.001, `expected ln(2)≈0.6931 got ${exp[0].weight}`);
});

test('NaiveBayes serialization roundtrip preserves predictions', () => {
  const nb = new NaiveBayes<'food' | 'ride'>(1);
  nb.train([
    { tokens: ['jollibee', 'burger'], label: 'food' },
    { tokens: ['grab', 'jeep'], label: 'ride' },
  ]);
  const restored = NaiveBayes.fromJSON(nb.toJSON());
  assert.deepEqual(restored.predict(['jollibee']), nb.predict(['jollibee']));
});

// 4. Entity extraction
test('extractEntities extracts wallets and transfer direction', () => {
  const e1 = extractEntities('cash in 1000 gcash from bpi', NOW);
  assert.equal(e1.amount, 1000);
  assert.equal(e1.walletKey, 'bpi');
  assert.equal(e1.toWalletKey, 'gcash');

  const e2 = extractEntities('transfer 500 bpi to maya', NOW);
  assert.equal(e2.walletKey, 'bpi');
  assert.equal(e2.toWalletKey, 'maya');
});

test('extractEntities extracts person, date, cycle, merchant', () => {
  const e1 = extractEntities('lent 500 kay ate joy kahapon', NOW);
  assert.equal(e1.amount, 500);
  assert.equal(e1.person, 'Ate Joy');
  assert.equal(new Date(e1.date!).getDate(), 15);

  const e2 = extractEntities('netflix 249 monthly gcash', NOW);
  assert.equal(e2.amount, 249);
  assert.equal(e2.cycle, 'monthly');
  assert.equal(e2.walletKey, 'gcash');
  assert.equal(e2.merchant, 'Netflix');
});

// 5. All SMS samples
for (const sample of SMS_SAMPLES) {
  test(`parseSms: ${sample.label}`, () => {
    const res = parseSms(sample.text);
    if (!res) throw new Error('expected SMS match');
    assert.equal(res.provider, sample.expected.provider);
    assert.equal(res.walletKey, sample.expected.walletKey);
    assert.equal(res.kind, sample.expected.kind);
    assert.equal(res.amount, sample.expected.amount);
    assert.equal(res.refNo, sample.expected.refNo);
  });
}

// 6. End-to-end understand() cases
const e2eCases: [string, string, string | undefined][] = [
  ['150 jabee gcash', 'expense', 'Food'],
  ['nagbayad ng meralco 2340 bpi', 'expense', 'Bills'],
  ['grab to school 210 maya', 'expense', 'Transport'],
  ['puregold groceries 980 gcash', 'expense', 'Groceries'],
  ['shopee 599 maya', 'expense', 'Shopping'],
  ['globe load 99 gcash', 'expense', 'Load & Data'],
  ['mercury drug biogesic 120 cash', 'expense', 'Health'],
  ['photocopy thesis 45 cash', 'expense', 'Education'],
  ['sm cinema 350 gcash', 'expense', 'Entertainment'],
  ['barbershop haircut 150 cash', 'expense', 'Personal Care'],
  ['padala kay mama 1500 bpi', 'expense', 'Gifts & Family'],
  ['sahod 6000 bpi', 'income', 'Salary'],
  ['baon 1500 gcash from mama', 'income', 'Allowance'],
  ['freelance commission 1200 gotyme', 'income', 'Freelance'],
  ['cash in 1000 gcash from bpi', 'transfer', undefined],
  ['transfer 500 bpi to maya', 'transfer', undefined],
  ['lent 500 kay mark', 'lend', undefined],
  ['pinautang ko si ken 300 gcash', 'lend', undefined],
  ['nangutang ako 1000 kay ate joy', 'borrow', undefined],
  ['borrowed 200 from anna', 'borrow', undefined],
  ['binayaran ko na si ate joy 500', 'repay_debt', undefined],
  ['nagbayad si mark ng utang 500', 'collect_debt', undefined],
  ['netflix 249 monthly gcash', 'subscription', 'Subscriptions'],
  ['spotify student 75 monthly', 'subscription', 'Subscriptions'],
  ['magkano food this month?', 'question', undefined],
  ['balance ko sa gcash?', 'question', undefined],
  ['sino may utang sakin?', 'question', undefined],
  ['hi pip', 'greeting', undefined],
  ['thanks pip', 'greeting', undefined],
  [SMS_SAMPLES[0].text, 'expense', 'Food'],
];

for (const [input, expIntent, expCat] of e2eCases) {
  test(`understand("${input.slice(0, 38)}")`, () => {
    const u = brain.understand(input, NOW);
    assert.equal(u.intent.label, expIntent, `intent got ${u.intent.label} (conf ${u.intent.confidence})`);
    if (expCat) {
      assert.equal(u.category?.label, expCat, `category got ${u.category?.label}`);
    }
  });
}

// 7. Online learning
test('online learning updates category immediately for personal merchant', () => {
  brain.loadCorrections([]);
  brain.learnCategory('kuya boy hatid', 'Transport');
  const pred = brain.classifyCategory('kuya boy', 'expense');
  assert.equal(pred.label, 'Transport');
  brain.loadCorrections([]);
});

// 8. Question answering on seeded demo data
test('QA answers balance, category spending, utang, subscriptions, top merchants', () => {
  const demo = buildDemo(NOW);
  const ctx = { ...demo, now: NOW };

  const bal = brain.answer('Balance ko sa GCash?', ctx);
  assert.equal(bal.type, 'wallet_balance');
  assert.equal(bal.value, 2140.5);

  const food = brain.answer('Magkano nagastos ko sa food this month?', ctx);
  assert.equal(food.type, 'category_spending');
  assert.ok((food.value ?? 0) > 0);

  const utang = brain.answer('Sino may utang sakin?', ctx);
  assert.equal(utang.type, 'loans_owed');
  assert.ok(utang.answer.includes('Mark'));

  const subs = brain.answer('Magkano subscriptions ko?', ctx);
  assert.equal(subs.type, 'subscriptions');
  assert.ok((subs.value ?? 0) > 400);

  const top = brain.answer('Top merchants this month?', ctx);
  assert.equal(top.type, 'top_merchants');
  assert.ok((top.breakdown?.length ?? 0) > 0);
});

// 9. Fuzzy Money Health engine
test('Fuzzy Money Health scores sane extremes and demo state', () => {
  const great = evaluateMoneyHealth({
    pace: 50,
    savings: 45,
    coverage: 4.5,
    raw: { spent: 5000, budget: 20000, dayFraction: 0.5, income30: 20000, expense30: 11000, liquid: 30000, dues14: 2000 },
  });
  assert.ok(great.crisp >= 80, `expected >=80 got ${great.crisp}`);
  assert.equal(great.mood, 'party');

  const bad = evaluateMoneyHealth({
    pace: 175,
    savings: -25,
    coverage: 0.5,
    raw: { spent: 18000, budget: 20000, dayFraction: 0.5, income30: 10000, expense30: 12500, liquid: 1500, dues14: 3000 },
  });
  assert.ok(bad.crisp <= 25, `expected <=25 got ${bad.crisp}`);
  assert.equal(bad.mood, 'panic');

  const demo = buildDemo(NOW);
  const demoHealth = evaluateMoneyHealth(computeHealthInputs(demo, NOW));
  assert.ok(demoHealth.crisp > 0 && demoHealth.crisp <= 100);
});

console.log(`\nNLP & Fuzzy Test Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
