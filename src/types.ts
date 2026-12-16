// Shared domain types for Pip.

export type WalletType = 'ewallet' | 'bank' | 'cash' | 'credit';

export interface Wallet {
  id: string;
  /** Lowercase key the NLP entity extractor emits, e.g. 'gcash', 'maya', 'bpi', 'bdo', 'cash'. */
  key: string;
  name: string;
  type: WalletType;
  balance: number;
  color: string;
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

export const INCOME_CATEGORIES = ['Allowance', 'Salary', 'Freelance', 'Gifts Received', 'Other Income'] as const;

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
  source: 'manual' | 'nlp' | 'sms' | 'seed';
  refNo?: string;
  rawText?: string;
  loanId?: string;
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

export interface Correction {
  text: string;
  category: Category;
  at: string;
}

export type Personality = 'chill' | 'nanay' | 'roast';

export type HighlightKey = 'top_spot' | 'monthly_goal' | 'savings_rate' | 'streak' | 'peak_hour' | 'subs';

export interface UserProfile {
  displayName: string;
  username: string;
  bio: string;
  avatarColor: string;
  pinnedBadges: string[];
  pinnedHighlights: HighlightKey[];
}
