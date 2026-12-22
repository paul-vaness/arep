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
  { key: 'shopeepay', name: 'ShopeePay', type: 'ewallet', color: '#EA580C' },
  { key: 'grabpay', name: 'GrabPay', type: 'ewallet', color: '#047857' },
  { key: 'bayad', name: 'Bayad', type: 'ewallet', color: '#155E75' },
  { key: 'paypal', name: 'PayPal', type: 'ewallet', color: '#1E40AF' },
  { key: 'wise', name: 'Wise', type: 'bank', color: '#6D28D9' },
  { key: 'securitybank', name: 'Security Bank', type: 'bank', color: '#EA580C' },
  { key: 'cimb', name: 'CIMB', type: 'bank', color: '#047857' },
  { key: 'maribank', name: 'MariBank', type: 'bank', color: '#155E75' },
  { key: 'tonik', name: 'Tonik', type: 'bank', color: '#1E40AF' },
  { key: 'pnb', name: 'PNB', type: 'bank', color: '#6D28D9' },
  { key: 'chinabank', name: 'China Bank', type: 'bank', color: '#EA580C' },
  { key: 'eastwest', name: 'EastWest', type: 'bank', color: '#047857' },
  { key: 'psbank', name: 'PSBank', type: 'bank', color: '#155E75' },
  { key: 'aub', name: 'AUB', type: 'bank', color: '#1E40AF' },
  { key: 'bankofcommerce', name: 'Bank of Commerce', type: 'bank', color: '#6D28D9' },
  { key: 'bpibanko', name: 'BPI BanKo', type: 'bank', color: '#EA580C' },
  { key: 'citysavings', name: 'CitySavings', type: 'bank', color: '#047857' },
  { key: 'philippineveteransbank', name: 'Philippine Veterans Bank', type: 'bank', color: '#155E75' },
  { key: 'allbank', name: 'AllBank', type: 'bank', color: '#1E40AF' },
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
