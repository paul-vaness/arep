import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { brain } from '../ai/nlp';
import { buildDemo } from '../data/seed';
import type {
  Bill,
  Budget,
  Category,
  Correction,
  ExpenseCategory,
  Goal,
  HighlightKey,
  Loan,
  Personality,
  Subscription,
  Transaction,
  UserProfile,
  Wallet,
} from '../types';
import { addCycle, uid } from '../utils/format';

export interface PipState {
  hydrated: boolean;
  wallets: Wallet[];
  transactions: Transaction[];
  loans: Loan[];
  subscriptions: Subscription[];
  bills: Bill[];
  budgets: Budget[];
  goals: Goal[];
  corrections: Correction[];
  personality: Personality;
  profile: UserProfile;
  onboarded: boolean;
  inspectMode: boolean;
  /** True once user resets or seeds. */
  seeded: boolean;

  // Actions
  setHydrated: (v: boolean) => void;
  setPersonality: (p: Personality) => void;
  setInspectMode: (v: boolean) => void;
  completeOnboarding: (opts: {
    displayName: string;
    username: string;
    bio: string;
    avatarColor: string;
    monthlyBudget: number;
    walletKeys: string[];
    withSampleHistory: boolean;
  }) => void;
  resetOnboarding: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  togglePinBadge: (badgeId: string) => void;
  togglePinHighlight: (key: HighlightKey) => void;
  resetDemo: () => void;
  startFresh: () => void;

  // Wallets
  addWallet: (w: Omit<Wallet, 'id'>) => Wallet;
  updateWalletBalance: (id: string, balance: number) => void;
  deleteWallet: (id: string) => void;

  // Transactions
  addTransaction: (t: Omit<Transaction, 'id'>) => { tx: Transaction; duplicate?: boolean };
  deleteTransaction: (id: string) => void;
  correctTransactionCategory: (txId: string, category: Category) => void;

  // Loans / Utang
  addLoan: (l: Omit<Loan, 'id' | 'createdAt' | 'settled'>, walletId?: string) => Loan;
  payLoan: (loanId: string, amount: number, walletId?: string) => void;
  deleteLoan: (loanId: string) => void;

  // Subscriptions
  addSubscription: (s: Omit<Subscription, 'id'>) => Subscription;
  paySubscription: (subId: string) => void;
  toggleSubscription: (subId: string) => void;
  deleteSubscription: (subId: string) => void;

  // Bills
  addBill: (b: Omit<Bill, 'id'>) => Bill;
  payBill: (billId: string, amount?: number, walletId?: string) => void;
  deleteBill: (billId: string) => void;

  // Budgets
  setBudget: (category: ExpenseCategory, limit: number) => void;

  // Goals
  addGoal: (g: Omit<Goal, 'id'>) => Goal;
  contributeGoal: (goalId: string, amount: number, walletId?: string) => void;
  deleteGoal: (goalId: string) => void;
}

const initialDemo = buildDemo();

const DEFAULT_PROFILE: UserProfile = {
  displayName: 'Paul Ramos',
  username: 'paulramos',
  bio: 'Saving smart every month',
  avatarColor: '#2563EB',
  pinnedBadges: ['streak_7', 'zero_spend', 'smart_saver'],
  pinnedHighlights: ['top_spot', 'monthly_goal'],
};

function applyTxToWallets(wallets: Wallet[], tx: Pick<Transaction, 'kind' | 'amount' | 'walletId' | 'toWalletId'>, dir: 1 | -1): Wallet[] {
  return wallets.map((w) => {
    if (tx.kind === 'expense' && w.id === tx.walletId) {
      return { ...w, balance: round2(w.balance - dir * tx.amount) };
    }
    if (tx.kind === 'income' && w.id === tx.walletId) {
      return { ...w, balance: round2(w.balance + dir * tx.amount) };
    }
    if (tx.kind === 'transfer') {
      if (w.id === tx.walletId) return { ...w, balance: round2(w.balance - dir * tx.amount) };
      if (w.id === tx.toWalletId) return { ...w, balance: round2(w.balance + dir * tx.amount) };
    }
    return w;
  });
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export const usePipStore = create<PipState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      ...initialDemo,
      corrections: [],
      personality: 'chill',
      profile: DEFAULT_PROFILE,
      onboarded: false,
      inspectMode: false,
      seeded: true,

      setHydrated: (v) => set({ hydrated: v }),
      setPersonality: (personality) => set({ personality }),
      setInspectMode: (inspectMode) => set({ inspectMode }),
      resetOnboarding: () => set({ onboarded: false }),
      completeOnboarding: ({ displayName, username, bio, avatarColor, monthlyBudget, walletKeys, withSampleHistory }) => {
        const cleanUser = username.replace(/^@+/, '').replace(/\s+/g, '').toLowerCase() || 'arepuser';
        const nextProfile: UserProfile = {
          ...get().profile,
          displayName: displayName.trim() || 'Arep User',
          username: cleanUser,
          bio: bio.trim() || 'Staying on top of every peso',
          avatarColor,
        };
        if (withSampleHistory) {
          const d = buildDemo();
          brain.loadCorrections([]);
          const scale = monthlyBudget > 0 ? monthlyBudget / 24700 : 1;
          set({
            ...d,
            budgets: d.budgets.map((b) => ({ ...b, limit: Math.max(300, Math.round((b.limit * scale) / 50) * 50) })),
            profile: nextProfile,
            onboarded: true,
            seeded: true,
            corrections: [],
          });
          return;
        }
        const presetMap: Record<string, { name: string; type: Wallet['type']; color: string }> = {
          gcash: { name: 'GCash', type: 'ewallet', color: '#0D101B' },
          maya: { name: 'Maya', type: 'ewallet', color: '#2563EB' },
          bpi: { name: 'BPI', type: 'bank', color: '#B91C1C' },
          bdo: { name: 'BDO', type: 'bank', color: '#1D4ED8' },
          gotyme: { name: 'GoTyme', type: 'bank', color: '#4F46E5' },
          cash: { name: 'Cash', type: 'cash', color: '#475569' },
        };
        const chosen = walletKeys.length > 0 ? walletKeys : ['gcash', 'cash'];
        const nextWallets: Wallet[] = chosen.map((k) => {
          const p = presetMap[k] ?? { name: k.toUpperCase(), type: 'ewallet' as const, color: '#2563EB' };
          return { id: `w_${k}`, key: k, name: p.name, type: p.type, balance: 0, color: p.color };
        });
        const total = Math.max(3000, monthlyBudget || 12000);
        brain.loadCorrections([]);
        set({
          wallets: nextWallets,
          transactions: [],
          loans: [],
          subscriptions: [],
          bills: [],
          goals: [{ id: uid('goal'), name: nextProfile.bio || 'Savings Goal', emoji: 'target', target: total, saved: 0 }],
          budgets: [
            { category: 'Food', limit: Math.round(total * 0.35) },
            { category: 'Transport', limit: Math.round(total * 0.15) },
            { category: 'Bills', limit: Math.round(total * 0.25) },
            { category: 'Shopping', limit: Math.round(total * 0.15) },
            { category: 'Entertainment', limit: Math.round(total * 0.1) },
          ],
          corrections: [],
          profile: nextProfile,
          onboarded: true,
          seeded: false,
        });
      },
      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      togglePinBadge: (badgeId) =>
        set((s) => {
          const cur = s.profile.pinnedBadges;
          if (cur.includes(badgeId)) {
            return { profile: { ...s.profile, pinnedBadges: cur.filter((x) => x !== badgeId) } };
          }
          const next = cur.length >= 3 ? [...cur.slice(1), badgeId] : [...cur, badgeId];
          return { profile: { ...s.profile, pinnedBadges: next } };
        }),
      togglePinHighlight: (key) =>
        set((s) => {
          const cur = s.profile.pinnedHighlights;
          if (cur.includes(key)) {
            if (cur.length <= 1) return s;
            return { profile: { ...s.profile, pinnedHighlights: cur.filter((x) => x !== key) } };
          }
          const next = cur.length >= 2 ? [cur[1], key] : [...cur, key];
          return { profile: { ...s.profile, pinnedHighlights: next } };
        }),

      resetDemo: () => {
        const d = buildDemo();
        brain.loadCorrections([]);
        set({ ...d, corrections: [], seeded: true });
      },

      startFresh: () => {
        brain.loadCorrections([]);
        set({
          wallets: [
            { id: 'w_gcash', key: 'gcash', name: 'GCash', type: 'ewallet', balance: 0, color: '#1F6BFF' },
            { id: 'w_cash', key: 'cash', name: 'Cash', type: 'cash', balance: 0, color: '#7CB342' },
          ],
          transactions: [],
          loans: [],
          subscriptions: [],
          bills: [],
          budgets: [
            { category: 'Food', limit: 6000 },
            { category: 'Transport', limit: 1500 },
            { category: 'Bills', limit: 3000 },
            { category: 'Shopping', limit: 1500 },
          ],
          goals: [],
          corrections: [],
          seeded: false,
        });
      },

      addWallet: (w) => {
        const wallet: Wallet = { ...w, id: uid('w') };
        set((s) => ({ wallets: [...s.wallets, wallet] }));
        return wallet;
      },

      updateWalletBalance: (id, balance) =>
        set((s) => ({ wallets: s.wallets.map((w) => (w.id === id ? { ...w, balance: round2(balance) } : w)) })),

      deleteWallet: (id) => set((s) => ({ wallets: s.wallets.filter((w) => w.id !== id) })),

      addTransaction: (t) => {
        const state = get();
        // Deduplicate SMS / bank imports by reference number
        if (t.refNo) {
          const dup = state.transactions.find((x) => x.refNo && x.refNo === t.refNo);
          if (dup) return { tx: dup, duplicate: true };
        }
        const tx: Transaction = { ...t, id: uid('tx') };
        set((s) => ({
          transactions: [tx, ...s.transactions].sort((a, b) => b.date.localeCompare(a.date)),
          wallets: applyTxToWallets(s.wallets, tx, 1),
        }));
        return { tx };
      },

      deleteTransaction: (id) =>
        set((s) => {
          const target = s.transactions.find((t) => t.id === id);
          if (!target) return s;
          return {
            transactions: s.transactions.filter((t) => t.id !== id),
            wallets: applyTxToWallets(s.wallets, target, -1),
          };
        }),

      correctTransactionCategory: (txId, category) => {
        const state = get();
        const tx = state.transactions.find((t) => t.id === txId);
        if (!tx) return;
        const phrase = tx.merchant || tx.note || tx.rawText || '';
        const newCorrections = phrase
          ? [...state.corrections, { text: phrase, category, at: new Date().toISOString() }]
          : state.corrections;
        if (phrase) brain.learnCategory(phrase, category);
        set({
          transactions: state.transactions.map((t) => (t.id === txId ? { ...t, category } : t)),
          corrections: newCorrections,
        });
      },

      addLoan: (l, walletId) => {
        const loan: Loan = {
          ...l,
          id: uid('loan'),
          createdAt: new Date().toISOString(),
          settled: l.paid >= l.principal,
        };
        set((s) => {
          let wallets = s.wallets;
          let transactions = s.transactions;
          const wid = walletId ?? s.wallets[0]?.id;
          if (wid && l.kind === 'personal') {
            const tx: Transaction = {
              id: uid('tx'),
              kind: l.direction === 'owed' ? 'expense' : 'income',
              amount: l.principal,
              category: 'Utang',
              merchant: l.direction === 'owed' ? `Lent to ${l.person}` : `Borrowed from ${l.person}`,
              person: l.person,
              note: l.note,
              walletId: wid,
              date: new Date().toISOString(),
              source: 'nlp',
              loanId: loan.id,
            };
            wallets = applyTxToWallets(wallets, tx, 1);
            transactions = [tx, ...transactions];
          }
          return { loans: [loan, ...s.loans], wallets, transactions };
        });
        return loan;
      },

      payLoan: (loanId, amount, walletId) =>
        set((s) => {
          const loan = s.loans.find((l) => l.id === loanId);
          if (!loan || loan.settled) return s;
          const remaining = Math.max(0, loan.principal - loan.paid);
          const payAmt = Math.min(remaining, amount);
          const nextPaid = round2(loan.paid + payAmt);
          const settled = nextPaid >= loan.principal - 0.01;
          const nextInstallment = loan.installment
            ? { ...loan.installment, paidCount: Math.min(loan.installment.count, loan.installment.paidCount + 1) }
            : undefined;
          const nextDue = !settled && loan.dueDate && loan.installment ? addCycle(loan.dueDate, 'monthly') : loan.dueDate;

          const wid = walletId ?? s.wallets[0]?.id;
          let wallets = s.wallets;
          let transactions = s.transactions;
          if (wid && payAmt > 0) {
            const tx: Transaction = {
              id: uid('tx'),
              kind: loan.direction === 'owe' ? 'expense' : 'income',
              amount: payAmt,
              category: loan.kind === 'installment' ? 'Bills' : 'Utang',
              merchant: loan.direction === 'owe' ? `Paid ${loan.person}` : `${loan.person} paid back`,
              person: loan.person,
              walletId: wid,
              date: new Date().toISOString(),
              source: 'manual',
              loanId: loan.id,
            };
            wallets = applyTxToWallets(wallets, tx, 1);
            transactions = [tx, ...transactions];
          }
          return {
            loans: s.loans.map((l) =>
              l.id === loanId ? { ...l, paid: nextPaid, settled, installment: nextInstallment, dueDate: nextDue } : l,
            ),
            wallets,
            transactions,
          };
        }),

      deleteLoan: (loanId) => set((s) => ({ loans: s.loans.filter((l) => l.id !== loanId) })),

      addSubscription: (sub) => {
        const created: Subscription = { ...sub, id: uid('sub') };
        set((s) => ({ subscriptions: [created, ...s.subscriptions] }));
        return created;
      },

      paySubscription: (subId) =>
        set((s) => {
          const sub = s.subscriptions.find((x) => x.id === subId);
          if (!sub) return s;
          const tx: Transaction = {
            id: uid('tx'),
            kind: 'expense',
            amount: sub.amount,
            category: 'Subscriptions',
            merchant: sub.name,
            walletId: sub.walletId,
            date: new Date().toISOString(),
            source: 'manual',
          };
          return {
            subscriptions: s.subscriptions.map((x) =>
              x.id === subId ? { ...x, nextDue: addCycle(x.nextDue, x.cycle), lastUsed: new Date().toISOString() } : x,
            ),
            transactions: [tx, ...s.transactions],
            wallets: applyTxToWallets(s.wallets, tx, 1),
          };
        }),

      toggleSubscription: (subId) =>
        set((s) => ({
          subscriptions: s.subscriptions.map((x) => (x.id === subId ? { ...x, active: !x.active } : x)),
        })),

      deleteSubscription: (subId) =>
        set((s) => ({ subscriptions: s.subscriptions.filter((x) => x.id !== subId) })),

      addBill: (b) => {
        const created: Bill = { ...b, id: uid('bill') };
        set((s) => ({ bills: [created, ...s.bills] }));
        return created;
      },

      payBill: (billId, amount, walletId) =>
        set((s) => {
          const bill = s.bills.find((b) => b.id === billId);
          if (!bill) return s;
          const amt = amount ?? bill.amount;
          const wid = walletId ?? bill.walletId ?? s.wallets[0]?.id;
          const tx: Transaction = {
            id: uid('tx'),
            kind: 'expense',
            amount: amt,
            category: 'Bills',
            merchant: bill.name,
            walletId: wid,
            date: new Date().toISOString(),
            source: 'manual',
          };
          return {
            bills: s.bills.map((b) => (b.id === billId ? { ...b, amount: amt, lastPaid: new Date().toISOString() } : b)),
            transactions: [tx, ...s.transactions],
            wallets: applyTxToWallets(s.wallets, tx, 1),
          };
        }),

      deleteBill: (billId) => set((s) => ({ bills: s.bills.filter((b) => b.id !== billId) })),

      setBudget: (category, limit) =>
        set((s) => {
          const exists = s.budgets.some((b) => b.category === category);
          return {
            budgets: exists
              ? s.budgets.map((b) => (b.category === category ? { ...b, limit } : b))
              : [...s.budgets, { category, limit }],
          };
        }),

      addGoal: (g) => {
        const created: Goal = { ...g, id: uid('goal') };
        set((s) => ({ goals: [created, ...s.goals] }));
        return created;
      },

      contributeGoal: (goalId, amount, walletId) =>
        set((s) => {
          const goal = s.goals.find((g) => g.id === goalId);
          if (!goal || amount <= 0) return s;
          const wallets = walletId
            ? s.wallets.map((w) => (w.id === walletId ? { ...w, balance: round2(w.balance - amount) } : w))
            : s.wallets;
          return {
            goals: s.goals.map((g) => (g.id === goalId ? { ...g, saved: round2(g.saved + amount) } : g)),
            wallets,
          };
        }),

      deleteGoal: (goalId) => set((s) => ({ goals: s.goals.filter((g) => g.id !== goalId) })),
    }),
    {
      name: 'pip-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        wallets: s.wallets,
        transactions: s.transactions,
        loans: s.loans,
        subscriptions: s.subscriptions,
        bills: s.bills,
        budgets: s.budgets,
        goals: s.goals,
        corrections: s.corrections,
        personality: s.personality,
        profile: s.profile,
        onboarded: s.onboarded,
        inspectMode: s.inspectMode,
        seeded: s.seeded,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          brain.loadCorrections(state.corrections ?? []);
          state.setHydrated(true);
        }
      },
    },
  ),
);
