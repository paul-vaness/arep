/**
 * Wallet catalog, palette swatches, type labels, and clean empty-state factories for arep.
 * Fresh installs always start genuinely empty with zero pre-seeded transactions or user names.
 */
import type {
  Bill,
  Budget,
  Correction,
  Goal,
  GoalContribution,
  Loan,
  RecurringRule,
  Subscription,
  Transaction,
  UserProfile,
  Wallet,
  WalletType,
} from '../types';
import { DAY } from '../utils/format';

export interface WalletPreset {
  key: string;
  name: string;
  type: WalletType;
  color: string;
}

/** Popular Philippine e-wallets, banks, and cash presets for quick setup. */
export const WALLET_CATALOG: WalletPreset[] = [
  { key: 'gcash', name: 'GCash', type: 'ewallet', color: '#007DFE' },
  { key: 'maya', name: 'Maya', type: 'ewallet', color: '#00B86B' },
  { key: 'bpi', name: 'BPI', type: 'bank', color: '#B91C1C' },
  { key: 'bdo', name: 'BDO', type: 'bank', color: '#1E3A8A' },
  { key: 'unionbank', name: 'UnionBank', type: 'bank', color: '#EA580C' },
  { key: 'seabank', name: 'SeaBank', type: 'bank', color: '#EA580C' },
  { key: 'gotyme', name: 'GoTyme', type: 'bank', color: '#0F766E' },
  { key: 'metrobank', name: 'Metrobank', type: 'bank', color: '#1E3A8A' },
  { key: 'rcbc', name: 'RCBC', type: 'bank', color: '#6D28D9' },
  { key: 'landbank', name: 'LandBank', type: 'bank', color: '#00B86B' },
  { key: 'cash', name: 'Cash', type: 'cash', color: '#334155' },
];

/** Eight curated brand swatches for custom wallets and banks. */
export const WALLET_COLORS: readonly string[] = [
  '#007DFE',
  '#00B86B',
  '#B91C1C',
  '#1E3A8A',
  '#EA580C',
  '#0F766E',
  '#6D28D9',
  '#334155',
];

/** Human-readable account type labels. */
export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  ewallet: 'E-Wallet',
  bank: 'Bank',
  cash: 'Cash',
  savings: 'Savings',
  credit: 'Credit',
};

/** Derives a normalized lowercase matching slug from any wallet or bank name. */
export function slugifyWalletKey(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
  return cleaned || 'wallet';
}

export interface EmptyState {
  wallets: Wallet[];
  transactions: Transaction[];
  loans: Loan[];
  subscriptions: Subscription[];
  bills: Bill[];
  budgets: Budget[];
  goals: Goal[];
  goalContributions: GoalContribution[];
  recurringRules: RecurringRule[];
  corrections: Correction[];
  profile: UserProfile;
  onboarded: boolean;
}

export const EMPTY_PROFILE: UserProfile = {
  name: '',
  handle: '',
  bio: '',
  avatarId: 'shiba',
  monthlyBudget: 0,
  primaryGoal: '',
  pinnedBadges: [],
  highlights: [],
};

export const EMPTY_STATE: EmptyState = {
  wallets: [],
  transactions: [],
  loans: [],
  subscriptions: [],
  bills: [],
  budgets: [],
  goals: [],
  goalContributions: [],
  recurringRules: [],
  corrections: [],
  profile: { ...EMPTY_PROFILE, pinnedBadges: [], highlights: [] },
  onboarded: false,
};

/** Returns a fresh, unshared empty state object for clean installs or resets. */
export function createEmptyState(): EmptyState {
  return {
    wallets: [],
    transactions: [],
    loans: [],
    subscriptions: [],
    bills: [],
    budgets: [],
    goals: [],
    goalContributions: [],
    recurringRules: [],
    corrections: [],
    profile: {
      name: '',
      handle: '',
      bio: '',
      avatarId: 'shiba',
      monthlyBudget: 0,
      primaryGoal: '',
      pinnedBadges: [],
      highlights: [],
    },
    onboarded: false,
  };
}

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
