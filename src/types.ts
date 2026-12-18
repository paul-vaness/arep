// Shared domain types for eggy.

export type WalletType = 'ewallet' | 'bank' | 'cash' | 'savings' | 'credit';

export interface Wallet {
  id: string;
  /** Lowercase slug used by the NLP entity extractor (auto-derived from name when omitted). */
  key?: string;
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  isCustom?: boolean;
}

export type TxKind = 'expense' | 'income' | 'transfer';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Transport',
  'Groceries',
  'Bills',
  'Shopping',
  'Subscriptions',
  'Load & Data',
  'Health',
  'Education',
  'Entertainment',
  'Personal Care',
  'Gifts & Family',
  'Others',
] as const;

export const INCOME_CATEGORIES = [
  'Allowance',
  'Salary',
  'Freelance',
  'Gifts Received',
  'Other Income',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type Category = ExpenseCategory | IncomeCategory | 'Transfer' | 'Utang';

export interface Transaction {
  id: string;
  kind: TxKind;
  amount: number; // always positive
  category: Category;
  merchant?: string;
  note?: string;
  walletId: string;
  toWalletId?: string; // for transfers
  person?: string;
  date: string; // ISO string
  source: 'manual' | 'nlp' | 'sms' | 'seed' | 'recurring';
  refNo?: string;
  rawText?: string;
  loanId?: string;
  /** Goal savings transfer metadata */
  goalId?: string;
  goalFlow?: 'contribute' | 'withdraw';
}

export interface Loan {
  id: string;
  /** 'owe' = I owe someone; 'owed' = someone owes me */
  direction: 'owe' | 'owed';
  kind: 'personal' | 'installment';
  person: string; // friend name or lender (SPayLater, BillEase, Home Credit...)
  principal: number;
  paid: number;
  dueDate?: string; // ISO, next due date
  installment?: { count: number; paidCount: number; amountEach: number };
  note?: string;
  createdAt: string;
  settled: boolean;
}

export type Cycle = 'weekly' | 'monthly' | 'yearly';

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  cycle: Cycle;
  nextDue: string; // ISO
  walletId: string;
  active: boolean;
  lastUsed?: string;
}

export interface Bill {
  id: string;
  name: string;
  amount: number; // estimate
  dueDay: number; // 1-28
  walletId?: string;
  lastPaid?: string; // ISO
}

export interface Budget {
  category: ExpenseCategory;
  limit: number; // monthly
}

export interface Goal {
  id: string;
  name: string;
  emoji: string;
  target: number;
  saved: number;
  deadline?: string;
}

export interface GoalContribution {
  id: string;
  goalId: string;
  amount: number;
  kind: 'contribute' | 'withdraw';
  walletId?: string;
  date: string;
  txId?: string;
}

export interface RecurringRule {
  id: string;
  name: string;
  kind: 'expense' | 'income';
  amount: number;
  category: Category;
  walletId: string;
  frequency: Cycle;
  nextDue: string;
  note?: string;
  active: boolean;
  autoPost: boolean;
  lastPosted?: string;
  createdAt: string;
}

export interface Correction {
  text: string;
  category: Category;
  at: string;
}

export type Personality = 'chill' | 'nanay' | 'roast';

export type AvatarId = 'shiba' | 'emerald' | 'night' | 'gold';

export type ProfileCardTheme = 'obsidian' | 'forest' | 'slate';

export type HighlightKey = 'top_spot' | 'monthly_goal' | 'savings_rate' | 'streak' | 'peak_hour' | 'subs';

export interface EggyPetConfig {
  presetId: string;
  earsLeft: string;
  earsRight: string;
  /** Pair separated by space (e.g. "• •", "ᵔ ᵔ", "◕ ◕", "^ ^", "◉ ◉", "˘ ˘") or single symmetric char */
  eyes: string;
  /** e.g. "ᴥ", "ω", "ᴗ", "▽", "‿", "人", "ー" */
  mouth: string;
  /** e.g. "", "〃", "˶", "･", "｡" */
  cheeks: string;
  /** Hex color for cheeks/accent, e.g. "#00B86B", "#F472B6", "#2563EB", "#EA580C", "#7C3AED", "#0E1111" */
  accent: string;
  /** Optional full custom kaomoji typed directly by the user */
  customText?: string;
}

export interface UserProfile {
  name: string;
  handle: string;
  bio: string;
  avatarId: AvatarId;
  photoUri?: string;
  pet?: EggyPetConfig;
  cardTheme?: ProfileCardTheme;
  monthlyBudget: number;
  primaryGoal: string;
  pinnedBadges: string[];
  highlights: string[];
  /** Optional legacy pin keys for analytics highlight cards */
  pinnedHighlights?: HighlightKey[];
}

export type AchievementCategory = 'start' | 'habits' | 'saving' | 'accounts' | 'eggy';

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  earned: boolean;
  unlocked?: boolean;
  category?: AchievementCategory;
  progress?: number | string;
  target?: number;
  progressLabel?: string;
  tier?: 'emerald' | 'obsidian' | 'gold' | 'mint';
  shape?: 'ribbon' | 'shield' | 'star' | 'hex' | 'target' | 'chevron';
}

export interface FeedbackToast {
  id: number;
  title: string;
  subtitle?: string;
  kind?: 'success' | 'info' | 'warning';
}

export interface EggyBackupData {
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
  personality: Personality;
  profile: UserProfile;
  onboarded: boolean;
  petCount: number;
  customizedPet: boolean;
  smsCount: number;
  transferCount: number;
  billPaidCount: number;
  loanSettledCount: number;
}
