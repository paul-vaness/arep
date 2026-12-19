/**
 * Money Health — the supporting fuzzy-logic component of Pip.
 *
 * Three vague, human-style questions become fuzzy inputs:
 *   • Spending pace   – "Am I spending too fast for this point of the month?"
 *   • Savings rate    – "Am I saving anything?"
 *   • Due coverage    – "Can my balance cover the bills coming in the next 14 days?"
 * Mamdani inference turns them into a 0–100 Money Health score that drives Pip's mood.
 */
import { FuzzyVariable, InferenceResult, Rule, infer } from './engine';
import type { Bill, Budget, Loan, Subscription, Transaction, Wallet } from '../../types';
import { effectiveMonthlyBudget } from '../../utils/budget';

export const PACE: FuzzyVariable = {
  name: 'pace',
  label: 'Spending pace',
  unit: '% of expected',
  min: 0,
  max: 200,
  sets: [
    { name: 'Slow', mf: { type: 'trap', a: 0, b: 0, c: 60, d: 90 } },
    { name: 'OnTrack', mf: { type: 'tri', a: 70, b: 100, c: 130 } },
    { name: 'Fast', mf: { type: 'trap', a: 110, b: 150, c: 200, d: 200 } },
  ],
};

export const SAVINGS: FuzzyVariable = {
  name: 'savings',
  label: 'Savings rate',
  unit: '% of income',
  min: -50,
  max: 60,
  sets: [
    { name: 'Negative', mf: { type: 'trap', a: -50, b: -50, c: -10, d: 5 } },
    { name: 'Low', mf: { type: 'tri', a: -5, b: 10, c: 25 } },
    { name: 'Good', mf: { type: 'trap', a: 15, b: 35, c: 60, d: 60 } },
  ],
};

export const COVERAGE: FuzzyVariable = {
  name: 'coverage',
  label: 'Due coverage',
  unit: '× upcoming dues',
  min: 0,
  max: 5,
  sets: [
    { name: 'Danger', mf: { type: 'trap', a: 0, b: 0, c: 0.8, d: 1.3 } },
    { name: 'Tight', mf: { type: 'tri', a: 0.9, b: 1.8, c: 2.8 } },
    { name: 'Safe', mf: { type: 'trap', a: 2.2, b: 3.5, c: 5, d: 5 } },
  ],
};

export const HEALTH: FuzzyVariable = {
  name: 'health',
  label: 'Money Health',
  unit: '/100',
  min: 0,
  max: 100,
  sets: [
    { name: 'Critical', mf: { type: 'trap', a: 0, b: 0, c: 10, d: 25 } },
    { name: 'Poor', mf: { type: 'tri', a: 15, b: 30, c: 45 } },
    { name: 'Fair', mf: { type: 'tri', a: 35, b: 50, c: 65 } },
    { name: 'Good', mf: { type: 'tri', a: 55, b: 70, c: 85 } },
    { name: 'Excellent', mf: { type: 'trap', a: 75, b: 90, c: 100, d: 100 } },
  ],
};

const r = (id: number, a: [string, string], b: [string, string] | null, then: string, op: 'AND' | 'OR' = 'AND'): Rule => {
  const clauses = [{ variable: a[0], set: a[1] }, ...(b ? [{ variable: b[0], set: b[1] }] : [])];
  const nice: Record<string, string> = { pace: 'pace', savings: 'savings', coverage: 'coverage' };
  const text =
    'IF ' + clauses.map((c) => `${nice[c.variable]} is ${c.set}`).join(` ${op} `) + ` THEN health is ${then}`;
  return { id, if: clauses, op, then, text };
};

export const RULES: Rule[] = [
  r(1, ['pace', 'Fast'], ['coverage', 'Danger'], 'Critical'),
  r(2, ['pace', 'Fast'], ['savings', 'Negative'], 'Critical'),
  r(3, ['coverage', 'Danger'], null, 'Poor'),
  r(4, ['pace', 'Fast'], ['coverage', 'Tight'], 'Poor'),
  r(5, ['savings', 'Negative'], ['coverage', 'Tight'], 'Poor'),
  r(6, ['pace', 'Fast'], ['savings', 'Good'], 'Fair'),
  r(7, ['pace', 'OnTrack'], ['savings', 'Low'], 'Fair'),
  r(8, ['pace', 'Slow'], ['savings', 'Negative'], 'Fair'),
  r(9, ['pace', 'OnTrack'], ['coverage', 'Safe'], 'Good'),
  r(10, ['pace', 'OnTrack'], ['savings', 'Good'], 'Good'),
  r(11, ['savings', 'Low'], ['coverage', 'Safe'], 'Good'),
  r(12, ['pace', 'Slow'], ['savings', 'Good'], 'Excellent'),
  r(13, ['pace', 'Slow'], ['coverage', 'Safe'], 'Excellent'),
  r(14, ['savings', 'Good'], ['coverage', 'Safe'], 'Excellent'),
];

export type Mood = 'panic' | 'worried' | 'okay' | 'happy' | 'party';

export const MOOD_BY_LABEL: Record<string, Mood> = {
  Critical: 'panic',
  Poor: 'worried',
  Fair: 'okay',
  Good: 'happy',
  Excellent: 'party',
};

export interface HealthInputs {
  pace: number;
  savings: number;
  coverage: number;
  /** raw numbers used to compute the inputs (for the explanation screen) */
  raw: { spent: number; budget: number; dayFraction: number; income30: number; expense30: number; liquid: number; dues14: number };
}

export interface MoneyHealth extends InferenceResult {
  mood: Mood;
  raw: HealthInputs['raw'];
  advice: string;
}

const DAY = 86400000;

export function computeHealthInputs(
  s: {
    transactions: Transaction[];
    wallets: Wallet[];
    budgets: Budget[];
    subscriptions: Subscription[];
    bills: Bill[];
    loans: Loan[];
    monthlyBudget?: number;
  },
  now: Date,
): HealthInputs {
  const y = now.getFullYear();
  const m = now.getMonth();
  const monthStart = new Date(y, m, 1).getTime();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const dayFraction = Math.max(1, now.getDate()) / daysInMonth;
  const t = now.getTime();

  let spent = 0;
  let income30 = 0;
  let expense30 = 0;
  for (const tx of s.transactions) {
    const ts = new Date(tx.date).getTime();
    if (ts > t) continue;
    if (tx.kind === 'expense' && ts >= monthStart) spent += tx.amount;
    if (ts >= t - 30 * DAY) {
      if (tx.kind === 'income') income30 += tx.amount;
      if (tx.kind === 'expense') expense30 += tx.amount;
    }
  }
  const budget = effectiveMonthlyBudget(s.monthlyBudget, s.budgets) || Math.max(1, expense30);
  const pace = (spent / budget / dayFraction) * 100;
  const savings = income30 > 0 ? ((income30 - expense30) / income30) * 100 : -50;

  const liquid = s.wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0);
  const horizon = t + 14 * DAY;
  let dues14 = 0;
  for (const sub of s.subscriptions) {
    const d = new Date(sub.nextDue).getTime();
    if (sub.active && d >= t - DAY && d <= horizon) dues14 += sub.amount;
  }
  for (const b of s.bills) {
    const due = nextBillDue(b, now).getTime();
    if (due <= horizon) dues14 += b.amount;
  }
  for (const l of s.loans) {
    if (l.direction !== 'owe' || l.settled || !l.dueDate) continue;
    const d = new Date(l.dueDate).getTime();
    if (d <= horizon) dues14 += l.installment ? l.installment.amountEach : l.principal - l.paid;
  }
  const coverage = dues14 === 0 ? 5 : liquid / dues14;

  return {
    pace: clamp(pace, 0, 200),
    savings: clamp(savings, -50, 60),
    coverage: clamp(coverage, 0, 5),
    raw: { spent, budget, dayFraction, income30, expense30, liquid, dues14 },
  };
}

export function nextBillDue(b: Bill, now: Date): Date {
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), b.dueDay);
  // Paid already this month -> next due is next month. Otherwise it is due (or overdue) this month.
  const paidThisCycle =
    !!b.lastPaid && new Date(b.lastPaid).getTime() >= new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return paidThisCycle ? new Date(now.getFullYear(), now.getMonth() + 1, b.dueDay) : thisMonth;
}

export function evaluateMoneyHealth(inputs: HealthInputs): MoneyHealth {
  const res = infer([PACE, SAVINGS, COVERAGE], HEALTH, RULES, {
    pace: inputs.pace,
    savings: inputs.savings,
    coverage: inputs.coverage,
  });
  const top = [...res.firings].sort((a, b) => b.strength - a.strength)[0];
  return { ...res, mood: MOOD_BY_LABEL[res.label], raw: inputs.raw, advice: adviceFor(top?.rule.id ?? 0) };
}

function adviceFor(ruleId: number): string {
  switch (ruleId) {
    case 1:
    case 2:
      return 'Spending is running way ahead of plan and dues are close. Pause non-essentials for a few days.';
    case 3:
    case 5:
      return 'Your balance is thin against upcoming bills. Prioritize dues before treats.';
    case 4:
      return 'You are spending fast and bills are coming. Slow down a bit this week.';
    case 6:
      return 'Fast spender, but still saving. Keep an eye on the pace.';
    case 7:
    case 8:
      return 'Doing okay. Small cuts would boost your savings.';
    case 9:
    case 10:
    case 11:
      return 'Nice! You are on track and your dues are covered.';
    default:
      return 'Excellent! Slow spending, good savings, bills covered. Ipon mode on.';
  }
}

function clamp(n: number, a: number, b: number) {
  return Math.min(b, Math.max(a, n));
}
