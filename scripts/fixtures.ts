import type { Wallet, Transaction, Loan, Subscription, Bill, Budget, Goal } from '../src/types';
import type { SmsResult } from '../src/ai/nlp/sms';
import { DAY } from '../src/utils/format';
export interface TestFixtureState {
  wallets: Wallet[];
  transactions: Transaction[];
  loans: Loan[];
  subscriptions: Subscription[];
  bills: Bill[];
  budgets: Budget[];
  goals: Goal[];
}

/**
 * @internal Automated unit-test fixture consumed exclusively by `scripts/test-nlp.ts`.
 * Never imported or used by the application runtime.
 */
export function buildDemo(now = new Date()): TestFixtureState {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = Math.min(now.getDate(), 15);
  const at = (dayOffset: number, hr = 12) => {
    const dt = new Date(y, m, Math.max(1, d - dayOffset), hr, 15, 0, 0);
    return dt.toISOString();
  };

  const wallets: Wallet[] = [
    { id: 'w_gcash', key: 'gcash', name: 'GCash', type: 'ewallet', balance: 2140.5, color: '#007DFE' },
    { id: 'w_maya', key: 'maya', name: 'Maya', type: 'ewallet', balance: 865, color: '#00B86B' },
    { id: 'w_bpi', key: 'bpi', name: 'BPI', type: 'bank', balance: 18420.75, color: '#B91C1C' },
    { id: 'w_gotyme', key: 'gotyme', name: 'GoTyme', type: 'bank', balance: 6200, color: '#0F766E' },
    { id: 'w_cash', key: 'cash', name: 'Cash', type: 'cash', balance: 640, color: '#334155' },
  ];

  const transactions: Transaction[] = [
    { id: 'fx_1', kind: 'income', amount: 12000, category: 'Salary', merchant: 'Payroll', walletId: 'w_bpi', date: at(10, 9), source: 'seed' },
    { id: 'fx_2', kind: 'expense', amount: 245, category: 'Food', merchant: 'Jollibee', walletId: 'w_gcash', date: at(1, 12), source: 'seed' },
    { id: 'fx_3', kind: 'expense', amount: 185, category: 'Food', merchant: 'Carinderia', walletId: 'w_cash', date: at(2, 13), source: 'seed' },
    { id: 'fx_4', kind: 'expense', amount: 210, category: 'Transport', merchant: 'Grab', walletId: 'w_maya', date: at(3, 18), source: 'seed' },
    { id: 'fx_5', kind: 'expense', amount: 890, category: 'Groceries', merchant: 'Puregold', walletId: 'w_gcash', date: at(4, 16), source: 'seed' },
  ];

  const loans: Loan[] = [
    {
      id: 'fx_loan_mark',
      direction: 'owed',
      kind: 'personal',
      person: 'Mark',
      principal: 500,
      paid: 0,
      note: 'Print share',
      createdAt: new Date(now.getTime() - 9 * DAY).toISOString(),
      settled: false,
    },
  ];

  const nextDue = new Date(now.getTime() + 5 * DAY).toISOString();
  const subscriptions: Subscription[] = [
    { id: 'fx_sub_1', name: 'Netflix', amount: 249, cycle: 'monthly', nextDue, walletId: 'w_gcash', active: true },
    { id: 'fx_sub_2', name: 'YouTube Premium', amount: 159, cycle: 'monthly', nextDue, walletId: 'w_maya', active: true },
    { id: 'fx_sub_3', name: 'Spotify', amount: 75, cycle: 'monthly', nextDue, walletId: 'w_gcash', active: true },
  ];

  const bills: Bill[] = [{ id: 'fx_bill_1', name: 'WiFi', amount: 500, dueDay: 18, walletId: 'w_gcash' }];
  const budgets: Budget[] = [
    { category: 'Food', limit: 6000 },
    { category: 'Transport', limit: 2000 },
    { category: 'Groceries', limit: 3500 },
    { category: 'Bills', limit: 3000 },
  ];
  const goals: Goal[] = [];

  return { wallets, transactions, loans, subscriptions, bills, budgets, goals };
}

export interface SmsSample {
  label: string;
  text: string;
  expected: Pick<SmsResult, 'provider' | 'walletKey' | 'kind' | 'amount' | 'refNo'>;
}

/** @internal Unit-test fixtures for `scripts/test-nlp.ts`. Not shown in app UI. */
export const SMS_SAMPLES: SmsSample[] = [
  {
    label: 'GCash sent (Jollibee)',
    text: 'You have paid PHP 245.00 to Jollibee Katipunan using GCash on 12-16-2026 12:15 PM. Your new balance is PHP 1,895.50. Ref. No. 7019283746512.',
    expected: { provider: 'GCash', walletKey: 'gcash', kind: 'expense', amount: 245, refNo: '7019283746512' },
  },
  {
    label: 'GCash sent to friend',
    text: 'You have sent PHP 150.00 of GCash to MA** CR** 0917***1234 on 12-16-2026 08:00 AM. Your new balance is PHP 2,140.50. Ref. No. 1234567890123.',
    expected: { provider: 'GCash', walletKey: 'gcash', kind: 'expense', amount: 150, refNo: '1234567890123' },
  },
  {
    label: 'GCash received baon',
    text: 'You have received PHP 1,500.00 of GCash from MA** SA** 0918***9988 on 12-16-2026 07:45 AM. Your new balance is PHP 3,640.50. Ref. No. 9876543210987.',
    expected: { provider: 'GCash', walletKey: 'gcash', kind: 'income', amount: 1500, refNo: '9876543210987' },
  },
  {
    label: 'GCash Netflix payment',
    text: 'You have paid PHP 249.00 to Netflix on 12-16-2026 06:00 AM using GCash. Your new balance is PHP 1,891.50. Ref. No. 4567890123456.',
    expected: { provider: 'GCash', walletKey: 'gcash', kind: 'expense', amount: 249, refNo: '4567890123456' },
  },
  {
    label: 'Maya Grab payment',
    text: "Maya: You've paid ₱210.00 to Grab Philippines on 12-16-2026 09:20 AM. Available balance: ₱655.00. Reference No: MYA99281726.",
    expected: { provider: 'Maya', walletKey: 'maya', kind: 'expense', amount: 210, refNo: 'MYA99281726' },
  },
  {
    label: 'BPI transfer to GCash',
    text: "BPI: You've successfully transferred PHP 1,000.00 to GCash on 12-16-2026 09:00 AM. Ref No: BPI20261216001.",
    expected: { provider: 'BPI', walletKey: 'bpi', kind: 'transfer', amount: 1000, refNo: 'BPI20261216001' },
  },
  {
    label: 'BDO debit Puregold',
    text: 'BDO Alert: Your account was debited PHP 875.50 at Puregold Supermarket on 12-15-2026 04:30 PM. Ref. No. BDO88271625.',
    expected: { provider: 'BDO', walletKey: 'bdo', kind: 'expense', amount: 875.5, refNo: 'BDO88271625' },
  },
  {
    label: 'UnionBank salary credit',
    text: 'UnionBank: You have received PHP 6,000.00 from Payroll Credit on 12-15-2026 05:00 PM. Ref. No. UB55667788.',
    expected: { provider: 'UnionBank', walletKey: 'unionbank', kind: 'income', amount: 6000, refNo: 'UB55667788' },
  },
];
