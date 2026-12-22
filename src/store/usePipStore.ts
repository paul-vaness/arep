import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { brain } from '../ai/nlp';
import { getContextualReaction } from '../analytics/insights';
import { computePetProgress } from '../analytics/petLevel';
import { DEFAULT_PET } from '../components/EggyPet';
import { createEmptyState, EMPTY_PROFILE, slugifyWalletKey } from '../data/seed';
import type {
  Bill,
  Budget,
  Category,
  Correction,
  EggyBackupData,
  EggyPetConfig,
  ExpenseCategory,
  FeedbackToast,
  Goal,
  GoalContribution,
  HighlightKey,
  Loan,
  Personality,
  RecurringRule,
  Subscription,
  Transaction,
  UserProfile,
  Wallet,
} from '../types';
import { clearLockConfig } from '../utils/appLock';
import { effectiveMonthlyBudget } from '../utils/budget';
import { addCycle, monthBounds, peso, sanitizeHandle, uid } from '../utils/format';
import { configureSoundSettings, playSound } from '../utils/sounds';

export interface TransferPayload {
  fromWalletId: string;
  toWalletId: string;
  amount: number;
  note?: string;
  date?: string;
  source?: Transaction['source'];
}

export interface OnboardingPayload {
  profile: Partial<UserProfile>;
  wallets: Array<Omit<Wallet, 'id'>>;
}

export interface PipState {
  // Transient (not persisted)
  hydrated: boolean;
  feedback: FeedbackToast | null;
  mascotPulse: number;
  levelUpNotice: { level: number; stageName: string } | null;
  petReactionLine: string | null;
  petReactionSeq: number;
  lastDeleted: {
    tx: Transaction;
    contribution?: GoalContribution;
    goalBefore?: Goal;
    goalAfterSaved?: number;
  } | null;

  // Persisted domain state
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
  inspectMode: boolean;
  notificationsEnabled: boolean;
  darkMode: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;

  // Achievement & companion telemetry (persisted)
  xp: number;
  petCount: number;
  customizedPet: boolean;
  smsCount: number;
  transferCount: number;
  billPaidCount: number;
  loanSettledCount: number;

  // Lifecycle & feedback
  setHydrated: (v: boolean) => void;
  setNotificationsEnabled: (v: boolean) => void;
  setDarkMode: (v: boolean) => void;
  setSoundEnabled: (v: boolean) => void;
  setMusicEnabled: (v: boolean) => void;
  setPersonality: (p: Personality) => void;
  setInspectMode: (v: boolean) => void;
  triggerFeedback: (payload: Omit<FeedbackToast, 'id'>) => void;
  clearFeedback: () => void;
  bumpMascot: () => void;
  awardXp: (amount: number) => void;
  clearLevelUp: () => void;
  clearPetReaction: () => void;

  // Eggy companion & telemetry actions
  updatePet: (patch: Partial<EggyPetConfig>) => void;
  recordPetTap: () => void;
  recordSmsParsed: () => void;

  // Onboarding & reset
  completeOnboarding: (payload: OnboardingPayload) => void;
  resetOnboarding: () => void;
  resetAllData: () => void;

  // Profile
  updateProfile: (patch: Partial<UserProfile>) => void;
  togglePinnedBadge: (badgeId: string) => void;
  /** Alias for togglePinnedBadge */
  togglePinBadge: (badgeId: string) => void;
  addHighlight: (text: string) => void;
  removeHighlight: (text: string) => void;
  togglePinHighlight: (key: HighlightKey) => void;

  // Wallets (full custom CRUD)
  addWallet: (wallet: Omit<Wallet, 'id'>) => Wallet;
  updateWallet: (id: string, patch: Partial<Omit<Wallet, 'id'>>) => void;
  deleteWallet: (id: string) => void;
  setWalletBalance: (id: string, balance: number) => void;
  /** Alias for setWalletBalance */
  updateWalletBalance: (id: string, balance: number) => void;

  // Transactions & transfers
  addTransaction: (t: Omit<Transaction, 'id'>) => { tx: Transaction; duplicate?: boolean };
  transferBetweenWallets: (
    fromOrPayload: string | TransferPayload,
    toWalletId?: string,
    amount?: number,
    note?: string,
  ) => Transaction | null;
  deleteTransaction: (id: string) => void;
  undoDeleteTransaction: () => void;
  clearLastDeleted: () => void;
  updateTransaction: (txId: string, patch: Partial<Omit<Transaction, 'id' | 'kind'>>) => void;
  updateTransactionCategory: (txId: string, category: Category) => void;
  /** Alias for updateTransactionCategory */
  correctTransactionCategory: (txId: string, category: Category) => void;

  // Loans / Utang
  addLoan: (l: Omit<Loan, 'id' | 'createdAt' | 'settled'>, walletId?: string, source?: Transaction['source']) => Loan;
  payLoan: (loanId: string, amount: number, walletId?: string) => boolean;
  settleLoan: (loanId: string, walletId?: string) => boolean;
  updateLoan: (loanId: string, patch: Partial<Omit<Loan, 'id' | 'createdAt'>>) => void;
  deleteLoan: (loanId: string) => void;

  // Subscriptions
  addSubscription: (s: Omit<Subscription, 'id'>) => Subscription;
  paySubscription: (subId: string) => boolean;
  toggleSubscription: (subId: string) => void;
  updateSubscription: (subId: string, patch: Partial<Omit<Subscription, 'id'>>) => void;
  deleteSubscription: (subId: string) => void;

  // Bills
  addBill: (b: Omit<Bill, 'id'>) => Bill;
  payBill: (billId: string, amount?: number, walletId?: string) => boolean;
  updateBill: (billId: string, patch: Partial<Omit<Bill, 'id'>>) => void;
  deleteBill: (billId: string) => void;

  // Budgets
  setBudget: (category: ExpenseCategory, limit: number) => void;

  // Goals
  addGoal: (g: Omit<Goal, 'id'>, walletId?: string) => Goal;
  contributeGoal: (goalId: string, amount: number, walletId?: string) => void;
  withdrawGoal: (goalId: string, amount: number, walletId?: string) => void;
  deleteGoal: (goalId: string) => void;

  // Recurring transactions
  addRecurringRule: (rule: Omit<RecurringRule, 'id' | 'createdAt'>) => RecurringRule;
  toggleRecurringRule: (id: string) => void;
  deleteRecurringRule: (id: string) => void;
  postRecurringRule: (id: string, now?: Date) => Transaction | null;
  skipRecurringRule: (id: string) => void;
  processDueRecurring: (now?: Date) => number;

  // Backup / restore
  buildBackup: () => EggyBackupData;
  importBackup: (data: EggyBackupData) => void;
}

let feedbackSeq = 0;

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function normalizeWallet(w: Omit<Wallet, 'id'>, id: string): Wallet {
  const name = (w.name || 'Wallet').trim();
  return {
    id,
    key: w.key ? slugifyWalletKey(w.key) : slugifyWalletKey(name),
    name,
    type: w.type ?? 'ewallet',
    balance: round2(Number(w.balance) || 0),
    color: w.color || '#00B86B',
    isCustom: w.isCustom,
  };
}

function applyTxToWallets(
  wallets: Wallet[],
  tx: Pick<Transaction, 'kind' | 'amount' | 'walletId' | 'toWalletId' | 'goalId' | 'goalFlow'>,
  dir: 1 | -1,
): Wallet[] {
  return wallets.map((w) => {
    if (tx.kind === 'expense' && w.id === tx.walletId) {
      return { ...w, balance: round2(w.balance - dir * tx.amount) };
    }
    if (tx.kind === 'income' && w.id === tx.walletId) {
      return { ...w, balance: round2(w.balance + dir * tx.amount) };
    }
    if (tx.kind === 'transfer') {
      if (tx.goalId && !tx.toWalletId) {
        if (w.id === tx.walletId) {
          const delta = tx.goalFlow === 'withdraw' ? dir * tx.amount : -dir * tx.amount;
          return { ...w, balance: round2(w.balance + delta) };
        }
        return w;
      }
      if (w.id === tx.walletId) return { ...w, balance: round2(w.balance - dir * tx.amount) };
      if (w.id === tx.toWalletId) return { ...w, balance: round2(w.balance + dir * tx.amount) };
    }
    return w;
  });
}

function sortTransactions(list: Transaction[]): Transaction[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date));
}

function countTransfers(transactions: Transaction[]): number {
  return transactions.filter((t) => t.kind === 'transfer').length;
}

function getBudgetContext(
  transactions: Transaction[],
  budgets: Budget[],
  profile: UserProfile,
  extraExpense = 0,
): { monthlyBudget?: number; remainingBudget?: number } {
  const monthlyBudget = effectiveMonthlyBudget(profile.monthlyBudget, budgets);
  if (monthlyBudget <= 0) return {};
  const now = new Date();
  const { start, end } = monthBounds(now);
  const nowMs = now.getTime();
  const monthSpent = transactions.reduce((sum, item) => {
    const ts = new Date(item.date).getTime();
    if (item.kind === 'expense' && ts >= start && ts < end && ts <= nowMs) {
      return sum + item.amount;
    }
    return sum;
  }, 0);
  return {
    monthlyBudget,
    remainingBudget: monthlyBudget - (monthSpent + extraExpense),
  };
}

function normalizeProfile(patch: Partial<UserProfile>, base: UserProfile = EMPTY_PROFILE): UserProfile {
  const merged: UserProfile = {
    ...EMPTY_PROFILE,
    ...base,
    ...patch,
  };
  const mergedPet: EggyPetConfig = merged.pet
    ? { ...DEFAULT_PET, ...merged.pet }
    : { ...DEFAULT_PET };
  const seenHighlights = new Set<string>();
  const highlights = (Array.isArray(merged.highlights) ? merged.highlights : [])
    .map((h) => String(h).trim())
    .filter((h) => {
      if (!h) return false;
      const key = h.toLowerCase();
      if (seenHighlights.has(key)) return false;
      seenHighlights.add(key);
      return true;
    })
    .slice(0, 6);
  const pinnedBadges = Array.from(new Set(Array.isArray(merged.pinnedBadges) ? merged.pinnedBadges : [])).slice(0, 3);
  const pinnedHighlights = Array.isArray(merged.pinnedHighlights)
    ? Array.from(new Set(merged.pinnedHighlights)).slice(0, 2)
    : undefined;
  return {
    name: (merged.name ?? '').trim(),
    handle: sanitizeHandle(merged.handle),
    bio: (merged.bio ?? '').trim(),
    avatarId: merged.avatarId || 'shiba',
    photoUri: merged.photoUri && merged.photoUri.trim() ? merged.photoUri.trim() : undefined,
    pet: mergedPet,
    cardTheme: merged.cardTheme || 'obsidian',
    monthlyBudget: Math.max(0, round2(Number(merged.monthlyBudget) || 0)),
    primaryGoal: (merged.primaryGoal ?? '').trim(),
    pinnedBadges,
    highlights,
    pinnedHighlights,
  };
}

const initialEmpty = createEmptyState();

export const usePipStore = create<PipState>()(
  persist(
    (set, get) => {
      const toggleBadgeImpl = (badgeId: string) =>
        set((s) => {
          const cur = s.profile.pinnedBadges ?? [];
          if (cur.includes(badgeId)) {
            return { profile: { ...s.profile, pinnedBadges: cur.filter((x) => x !== badgeId) } };
          }
          const next = cur.length >= 3 ? [...cur.slice(1), badgeId] : [...cur, badgeId];
          return { profile: { ...s.profile, pinnedBadges: next } };
        });

      const setBalanceImpl = (id: string, balance: number) =>
        set((s) => {
          const target = s.wallets.find((w) => w.id === id);
          if (!target) return s;
          const nextBalance = round2(Number(balance) || 0);
          const delta = round2(nextBalance - target.balance);
          const wallets = s.wallets.map((w) => (w.id === id ? { ...w, balance: nextBalance } : w));
          if (Math.abs(delta) < 0.005) return { wallets };
          const tx: Transaction = {
            id: uid('tx'),
            kind: delta > 0 ? 'income' : 'expense',
            amount: Math.abs(delta),
            category: 'Others',
            merchant: 'Balance adjustment',
            note: `${target.name} balance updated`,
            walletId: id,
            date: new Date().toISOString(),
            source: 'manual',
          };
          return {
            wallets,
            transactions: sortTransactions([tx, ...s.transactions]),
            mascotPulse: s.mascotPulse + 1,
          };
        });

      const updateCategoryImpl = (txId: string, category: Category) => {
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
          mascotPulse: state.mascotPulse + 1,
        });
        get().awardXp(20);
      };

      return {
        // Transient
        hydrated: false,
        feedback: null,
        mascotPulse: 0,
        levelUpNotice: null,
        petReactionLine: null,
        petReactionSeq: 0,
        lastDeleted: null,

        // Clean empty defaults
        ...initialEmpty,
        profile: normalizeProfile(initialEmpty.profile),
        personality: 'chill',
        inspectMode: false,
        notificationsEnabled: false,
        darkMode: false,
        soundEnabled: true,
        musicEnabled: true,
        xp: 0,
        petCount: 0,
        customizedPet: false,
        smsCount: 0,
        transferCount: 0,
        billPaidCount: 0,
        loanSettledCount: 0,

        setHydrated: (v) => set({ hydrated: v }),
        setPersonality: (personality) => set({ personality }),
        setInspectMode: (inspectMode) => set({ inspectMode }),
        setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
        setDarkMode: (darkMode) => set({ darkMode }),
        setSoundEnabled: (soundEnabled) => {
          configureSoundSettings({ soundEnabled, musicEnabled: get().musicEnabled });
          set({ soundEnabled });
        },
        setMusicEnabled: (musicEnabled) => {
          configureSoundSettings({ soundEnabled: get().soundEnabled, musicEnabled });
          set({ musicEnabled });
        },

        triggerFeedback: (payload) => {
          feedbackSeq += 1;
          playSound(
            (payload.kind ?? 'success') === 'success'
              ? 'save'
              : payload.kind === 'warning'
                ? 'toggle'
                : 'tap',
          );
          set({
            feedback: {
              id: Date.now() * 1000 + (feedbackSeq % 1000),
              title: payload.title,
              subtitle: payload.subtitle,
              kind: payload.kind ?? 'success',
            },
          });
        },
        clearFeedback: () => set({ feedback: null }),
        bumpMascot: () => set((s) => ({ mascotPulse: s.mascotPulse + 1 })),
        clearLevelUp: () => set({ levelUpNotice: null }),
        clearPetReaction: () => set({ petReactionLine: null }),
        awardXp: (amount) => {
          const delta = Math.round(Number(amount) || 0);
          if (delta <= 0) return;
          const prevXp = get().xp;
          const nextXp = prevXp + delta;
          const before = computePetProgress(prevXp);
          const after = computePetProgress(nextXp);
          set({ xp: nextXp });
          if (after.level > before.level) {
            const evolved = after.stage.id !== before.stage.id;
            playSound('levelUp');
            feedbackSeq += 1;
            set((s) => ({
              levelUpNotice: { level: after.level, stageName: after.stage.name },
              mascotPulse: s.mascotPulse + 1,
              feedback: {
                id: Date.now() * 1000 + (feedbackSeq % 1000),
                title: `Level Up! Lv ${after.level}`,
                subtitle: evolved
                  ? `Eggy evolved · ${after.stage.name}`
                  : `${after.stage.name} · ${after.stage.tagline}`,
                kind: 'success',
              },
            }));
          }
        },

        updatePet: (patch) =>
          set((s) => ({
            profile: {
              ...s.profile,
              pet: {
                ...(s.profile.pet ?? DEFAULT_PET),
                ...patch,
              },
            },
            customizedPet: true,
            mascotPulse: s.mascotPulse + 1,
          })),

        recordPetTap: () => {
          set((s) => ({ petCount: s.petCount + 1 }));
        },
        recordSmsParsed: () => {
          set((s) => ({ smsCount: s.smsCount + 1 }));
          get().awardXp(20);
        },

        completeOnboarding: ({ profile: profilePatch, wallets: rawWallets }) => {
          const nextProfile = normalizeProfile(profilePatch, EMPTY_PROFILE);
          const nextWallets: Wallet[] = (rawWallets ?? [])
            .filter((w) => (w.name ?? '').trim().length > 0)
            .map((w) => normalizeWallet(w, uid('w')));

          brain.loadCorrections([]);
          const count = nextWallets.length;
          feedbackSeq += 1;
          set((s) => ({
            wallets: nextWallets,
            transactions: [],
            loans: [],
            subscriptions: [],
            bills: [],
            budgets: [],
            goals: [],
            goalContributions: [],
            recurringRules: [],
            corrections: [],
            profile: nextProfile,
            onboarded: true,
            lastDeleted: null,
            levelUpNotice: null,
            petReactionLine: null,
            xp: 0,
            petCount: 0,
            customizedPet: false,
            smsCount: 0,
            transferCount: 0,
            billPaidCount: 0,
            loanSettledCount: 0,
            mascotPulse: s.mascotPulse + 1,
            feedback: {
              id: Date.now() * 1000 + (feedbackSeq % 1000),
              title: nextProfile.name ? `Welcome, ${nextProfile.name.split(' ')[0]}` : 'Welcome to Eggy',
              subtitle:
                count > 0
                  ? `${count} ${count === 1 ? 'account' : 'accounts'} ready`
                  : 'Your workspace is ready',
              kind: 'success',
            },
          }));
        },

        resetOnboarding: () => set({ onboarded: false }),

        resetAllData: () => {
          brain.loadCorrections([]);
          void clearLockConfig();
          const fresh = createEmptyState();
          feedbackSeq += 1;
          set({
            ...fresh,
            profile: normalizeProfile(fresh.profile),
            personality: 'chill',
            inspectMode: false,
            notificationsEnabled: false,
            lastDeleted: null,
            levelUpNotice: null,
            petReactionLine: null,
            petReactionSeq: 0,
            xp: 0,
            goalContributions: [],
            recurringRules: [],
            petCount: 0,
            customizedPet: false,
            smsCount: 0,
            transferCount: 0,
            billPaidCount: 0,
            loanSettledCount: 0,
            feedback: {
              id: Date.now() * 1000 + (feedbackSeq % 1000),
              title: 'Data cleared',
              subtitle: 'Fresh start ready',
              kind: 'info',
            },
          });
        },

        updateProfile: (patch) =>
          set((s) => ({
            profile: normalizeProfile(patch, s.profile),
            mascotPulse: s.mascotPulse + 1,
          })),

        togglePinnedBadge: toggleBadgeImpl,
        togglePinBadge: toggleBadgeImpl,

        addHighlight: (text) => {
          const clean = text.trim();
          if (!clean) return;
          set((s) => {
            const cur = s.profile.highlights ?? [];
            if (cur.some((h) => h.toLowerCase() === clean.toLowerCase())) return s;
            return {
              profile: { ...s.profile, highlights: [...cur, clean].slice(0, 6) },
              mascotPulse: s.mascotPulse + 1,
            };
          });
        },

        removeHighlight: (text) =>
          set((s) => ({
            profile: {
              ...s.profile,
              highlights: (s.profile.highlights ?? []).filter((h) => h !== text),
            },
          })),

        togglePinHighlight: (key) =>
          set((s) => {
            const cur = s.profile.pinnedHighlights ?? [];
            if (cur.includes(key)) {
              if (cur.length <= 1) return s;
              return { profile: { ...s.profile, pinnedHighlights: cur.filter((x) => x !== key) } };
            }
            const next = cur.length >= 2 ? [cur[1], key] : [...cur, key];
            return { profile: { ...s.profile, pinnedHighlights: next } };
          }),

        // Wallets
        addWallet: (w) => {
          const wallet = normalizeWallet(w, uid('w'));
          set((s) => ({
            wallets: [...s.wallets, wallet],
            mascotPulse: s.mascotPulse + 1,
          }));
          get().awardXp(15);
          return wallet;
        },

        updateWallet: (id, patch) =>
          set((s) => ({
            wallets: s.wallets.map((w) => {
              if (w.id !== id) return w;
              const nextName = patch.name !== undefined ? patch.name.trim() || w.name : w.name;
              const nextKey =
                patch.key !== undefined
                  ? slugifyWalletKey(patch.key)
                  : patch.name !== undefined
                    ? slugifyWalletKey(nextName)
                    : w.key ?? slugifyWalletKey(w.name);
              return {
                ...w,
                ...patch,
                name: nextName,
                key: nextKey,
                balance: patch.balance !== undefined ? round2(Number(patch.balance) || 0) : w.balance,
              };
            }),
            mascotPulse: s.mascotPulse + 1,
          })),

        deleteWallet: (id) =>
          set((s) => {
            const remaining = s.wallets.filter((w) => w.id !== id);
            const fallback = remaining[0]?.id;
            return {
              wallets: remaining,
              subscriptions: s.subscriptions.map((x) =>
                x.walletId === id ? { ...x, walletId: fallback ?? '' } : x,
              ),
              bills: s.bills.map((b) =>
                b.walletId === id ? { ...b, walletId: fallback } : b,
              ),
              recurringRules: s.recurringRules.map((r) =>
                r.walletId === id ? { ...r, walletId: fallback ?? '' } : r,
              ),
              mascotPulse: s.mascotPulse + 1,
            };
          }),

        setWalletBalance: setBalanceImpl,
        updateWalletBalance: setBalanceImpl,

        // Transactions & Transfers
        addTransaction: (t) => {
          const state = get();
          if (t.refNo) {
            const dup = state.transactions.find((x) => x.refNo && x.refNo === t.refNo);
            if (dup) return { tx: dup, duplicate: true };
          }
          const tx: Transaction = {
            ...t,
            id: uid('tx'),
            amount: round2(Math.abs(Number(t.amount) || 0)),
          };
          set((s) => {
            const budgetCtx = getBudgetContext(
              s.transactions,
              s.budgets,
              s.profile,
              tx.kind === 'expense' ? tx.amount : 0,
            );
            const reactionLine = getContextualReaction({
              kind: tx.kind,
              amount: tx.amount,
              category: tx.category,
              merchant: tx.merchant,
              note: tx.note,
              ...budgetCtx,
            });
            return {
              transactions: [tx, ...s.transactions].sort((a, b) => b.date.localeCompare(a.date)),
              wallets: applyTxToWallets(s.wallets, tx, 1),
              mascotPulse: s.mascotPulse + 1,
              petReactionLine: reactionLine,
              petReactionSeq: s.petReactionSeq + 1,
            };
          });
          get().awardXp(15);
          return { tx };
        },

        transferBetweenWallets: (fromOrPayload, toIdArg, amountArg, noteArg) => {
          const payload: TransferPayload =
            typeof fromOrPayload === 'string'
              ? {
                  fromWalletId: fromOrPayload,
                  toWalletId: toIdArg ?? '',
                  amount: amountArg ?? 0,
                  note: noteArg,
                }
              : fromOrPayload;

          const cleanAmount = round2(Math.abs(Number(payload.amount) || 0));
          if (!payload.fromWalletId || !payload.toWalletId || payload.fromWalletId === payload.toWalletId || cleanAmount <= 0) {
            return null;
          }

          const state = get();
          const fromW = state.wallets.find((w) => w.id === payload.fromWalletId);
          const toW = state.wallets.find((w) => w.id === payload.toWalletId);
          if (!fromW || !toW) return null;
          if (fromW.balance < cleanAmount) return null;

          const tx: Transaction = {
            id: uid('tx'),
            kind: 'transfer',
            amount: cleanAmount,
            category: 'Transfer',
            merchant: `${fromW.name} to ${toW.name}`,
            note: payload.note?.trim() || undefined,
            walletId: fromW.id,
            toWalletId: toW.id,
            date: payload.date ?? new Date().toISOString(),
            source: payload.source ?? 'manual',
          };

          const reactionLine = getContextualReaction({
            kind: 'transfer',
            amount: cleanAmount,
            merchant: tx.merchant,
            note: tx.note,
          });
          set((s) => ({
            transactions: [tx, ...s.transactions].sort((a, b) => b.date.localeCompare(a.date)),
            wallets: applyTxToWallets(s.wallets, tx, 1),
            transferCount: s.transferCount + 1,
            mascotPulse: s.mascotPulse + 1,
            petReactionLine: reactionLine,
            petReactionSeq: s.petReactionSeq + 1,
          }));
          get().awardXp(10);
          return tx;
        },

        deleteTransaction: (id) =>
          set((s) => {
            const target = s.transactions.find((t) => t.id === id);
            if (!target) return s;
            const contribution = target.goalId
              ? s.goalContributions.find((c) => c.txId === target.id)
              : undefined;
            let goals = s.goals;
            const goalBefore = target.goalId
              ? s.goals.find((g) => g.id === target.goalId)
              : undefined;
            let goalAfterSaved: number | undefined;
            if (target.goalId) {
              goals = s.goals.map((g) => {
                if (g.id !== target.goalId) return g;
                const delta = target.goalFlow === 'withdraw' ? target.amount : -target.amount;
                const nextSaved = round2(Math.max(0, g.saved + delta));
                goalAfterSaved = nextSaved;
                return { ...g, saved: nextSaved };
              });
            }
            return {
              transactions: s.transactions.filter((t) => t.id !== id),
              wallets: applyTxToWallets(s.wallets, target, -1),
              goals,
              goalContributions: contribution
                ? s.goalContributions.filter((c) => c !== contribution)
                : s.goalContributions,
              lastDeleted: { tx: target, contribution, goalBefore, goalAfterSaved },
            };
          }),

        undoDeleteTransaction: () =>
          set((s) => {
            const last = s.lastDeleted;
            if (!last) return s;
            const { tx, contribution } = last;
            const exists = s.transactions.some((t) => t.id === tx.id);
            let goals = s.goals;
            if (tx.goalId) {
              goals = s.goals.map((g) => {
                if (g.id !== tx.goalId) return g;
                if (
                  last.goalBefore &&
                  last.goalAfterSaved !== undefined &&
                  Math.abs(g.saved - last.goalAfterSaved) < 0.005
                ) {
                  return { ...g, saved: last.goalBefore.saved };
                }
                const delta = tx.goalFlow === 'withdraw' ? -tx.amount : tx.amount;
                return { ...g, saved: round2(Math.max(0, g.saved + delta)) };
              });
            }
            return {
              transactions: exists ? s.transactions : sortTransactions([tx, ...s.transactions]),
              wallets: exists ? s.wallets : applyTxToWallets(s.wallets, tx, 1),
              goals,
              goalContributions:
                contribution && !s.goalContributions.some((c) => c.id === contribution.id)
                  ? [contribution, ...s.goalContributions]
                  : s.goalContributions,
              lastDeleted: null,
              mascotPulse: s.mascotPulse + 1,
            };
          }),

        clearLastDeleted: () => set({ lastDeleted: null }),

        updateTransaction: (txId, patch) =>
          set((s) => {
            const old = s.transactions.find((t) => t.id === txId);
            if (!old) return s;
            const amount =
              patch.amount !== undefined ? round2(Math.abs(Number(patch.amount) || 0)) : old.amount;
            if (!Number.isFinite(amount) || amount <= 0) return s;
            const merged: Transaction = {
              ...old,
              ...patch,
              id: old.id,
              kind: old.kind,
              amount,
              walletId:
                patch.walletId !== undefined
                  ? patch.walletId || old.walletId
                  : old.walletId,
              category:
                old.kind === 'transfer'
                  ? 'Transfer'
                  : ((patch.category ?? old.category) as Category),
              merchant:
                patch.merchant !== undefined ? patch.merchant.trim() || undefined : old.merchant,
              note: patch.note !== undefined ? patch.note.trim() || undefined : old.note,
            };
            if (merged.kind === 'transfer' && !merged.goalId) {
              if (!merged.walletId || !merged.toWalletId || merged.walletId === merged.toWalletId) {
                return s;
              }
            }
            const wallets = applyTxToWallets(
              applyTxToWallets(s.wallets, old, -1),
              merged,
              1,
            );
            let goals = s.goals;
            let goalContributions = s.goalContributions;
            if (old.goalId && merged.goalId && old.goalId === merged.goalId && merged.amount !== old.amount) {
              const delta = round2(merged.amount - old.amount);
              goals = s.goals.map((g) => {
                if (g.id !== merged.goalId) return g;
                const nextSaved = g.saved + (merged.goalFlow === 'withdraw' ? -delta : delta);
                return { ...g, saved: round2(Math.max(0, nextSaved)) };
              });
              goalContributions = s.goalContributions.map((c) =>
                c.txId === old.id ? { ...c, amount: merged.amount } : c,
              );
            }
            return {
              wallets,
              goals,
              goalContributions,
              transactions: sortTransactions(
                s.transactions.map((t) => (t.id === txId ? merged : t)),
              ),
              mascotPulse: s.mascotPulse + 1,
            };
          }),

        updateTransactionCategory: updateCategoryImpl,
        correctTransactionCategory: updateCategoryImpl,

        // Loans
        addLoan: (l, walletId, source = 'manual') => {
          const loan: Loan = {
            ...l,
            id: uid('loan'),
            principal: round2(Math.abs(Number(l.principal) || 0)),
            paid: round2(Math.max(0, Number(l.paid) || 0)),
            createdAt: new Date().toISOString(),
            settled: l.paid >= l.principal,
          };
          set((s) => {
            let wallets = s.wallets;
            let transactions = s.transactions;
            const wid =
              (walletId && s.wallets.some((w) => w.id === walletId) ? walletId : undefined) ??
              s.wallets[0]?.id;
            if (wid && l.kind === 'personal' && loan.principal > 0) {
              const tx: Transaction = {
                id: uid('tx'),
                kind: l.direction === 'owed' ? 'expense' : 'income',
                amount: loan.principal,
                category: 'Utang',
                merchant: l.direction === 'owed' ? `Lent to ${l.person}` : `Borrowed from ${l.person}`,
                person: l.person,
                note: l.note,
                walletId: wid,
                date: new Date().toISOString(),
                source,
                loanId: loan.id,
              };
              wallets = applyTxToWallets(wallets, tx, 1);
              transactions = sortTransactions([tx, ...transactions]);
            }
            return {
              loans: [loan, ...s.loans],
              wallets,
              transactions,
              mascotPulse: s.mascotPulse + 1,
            };
          });
          return loan;
        },

        payLoan: (loanId, amount, walletId) => {
          const s = get();
          const loan = s.loans.find((l) => l.id === loanId);
          if (!loan || loan.settled) return false;
          const remaining = Math.max(0, loan.principal - loan.paid);
          const payAmt = round2(Math.min(remaining, Math.max(0, amount)));
          if (payAmt <= 0) return false;
          const wid =
            (walletId && s.wallets.some((w) => w.id === walletId) ? walletId : undefined) ??
            s.wallets[0]?.id;
          if (!wid) return false;
          const nextPaid = round2(loan.paid + payAmt);
          const settled = nextPaid >= loan.principal - 0.01;
          const nextInstallment = loan.installment
            ? { ...loan.installment, paidCount: Math.min(loan.installment.count, loan.installment.paidCount + 1) }
            : undefined;
          const nextDue =
            !settled && loan.dueDate && loan.installment ? addCycle(loan.dueDate, 'monthly') : loan.dueDate;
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
          set((st) => ({
            loans: st.loans.map((l) =>
              l.id === loanId
                ? { ...l, paid: nextPaid, settled, installment: nextInstallment, dueDate: nextDue }
                : l,
            ),
            wallets: applyTxToWallets(st.wallets, tx, 1),
            transactions: sortTransactions([tx, ...st.transactions]),
            loanSettledCount: settled ? st.loanSettledCount + 1 : st.loanSettledCount,
            mascotPulse: st.mascotPulse + 1,
          }));
          return true;
        },

        settleLoan: (loanId, walletId) => {
          const s = get();
          const loan = s.loans.find((l) => l.id === loanId);
          if (!loan || loan.settled) return false;
          const remaining = Math.max(0, round2(loan.principal - loan.paid));
          if (remaining > 0) {
            const ok = get().payLoan(loanId, remaining, walletId);
            if (ok) {
              const reactionLine = getContextualReaction({
                kind: 'loan',
                amount: remaining,
                merchant: loan.person,
              });
              set((st) => ({
                petReactionLine: reactionLine,
                petReactionSeq: st.petReactionSeq + 1,
              }));
              get().awardXp(30);
            }
            return ok;
          }
          const reactionLine = getContextualReaction({
            kind: 'loan',
            amount: loan.principal,
            merchant: loan.person,
          });
          set((st) => ({
            loans: st.loans.map((l) => (l.id === loanId ? { ...l, settled: true } : l)),
            loanSettledCount: st.loanSettledCount + 1,
            mascotPulse: st.mascotPulse + 1,
            petReactionLine: reactionLine,
            petReactionSeq: st.petReactionSeq + 1,
          }));
          get().awardXp(30);
          return true;
        },

        updateLoan: (loanId, patch) =>
          set((s) => ({
            loans: s.loans.map((l) => {
              if (l.id !== loanId) return l;
              const principal =
                patch.principal !== undefined ? round2(Math.max(0, Number(patch.principal) || 0)) : l.principal;
              const paid = patch.paid !== undefined ? round2(Math.max(0, Number(patch.paid) || 0)) : l.paid;
              return {
                ...l,
                ...patch,
                principal,
                paid,
                person: patch.person !== undefined ? patch.person.trim() || l.person : l.person,
                settled: paid >= principal,
              };
            }),
          })),

        deleteLoan: (loanId) => set((s) => ({ loans: s.loans.filter((l) => l.id !== loanId) })),

        // Subscriptions
        addSubscription: (sub) => {
          const created: Subscription = {
            ...sub,
            id: uid('sub'),
            amount: round2(Math.abs(Number(sub.amount) || 0)),
          };
          set((s) => ({
            subscriptions: [created, ...s.subscriptions],
            mascotPulse: s.mascotPulse + 1,
          }));
          return created;
        },

        paySubscription: (subId) => {
          const s = get();
          const sub = s.subscriptions.find((x) => x.id === subId);
          if (!sub || sub.amount <= 0) return false;
          const wid =
            (s.wallets.some((w) => w.id === sub.walletId) ? sub.walletId : undefined) ??
            s.wallets[0]?.id;
          if (!wid) return false;
          const nowIso = new Date().toISOString();
          const tx: Transaction = {
            id: uid('tx'),
            kind: 'expense',
            amount: round2(Math.abs(sub.amount)),
            category: 'Subscriptions',
            merchant: sub.name,
            walletId: wid,
            date: nowIso,
            source: 'manual',
          };
          set((st) => ({
            subscriptions: st.subscriptions.map((x) =>
              x.id === subId ? { ...x, nextDue: addCycle(x.nextDue, x.cycle), lastUsed: nowIso } : x,
            ),
            transactions: sortTransactions([tx, ...st.transactions]),
            wallets: applyTxToWallets(st.wallets, tx, 1),
            mascotPulse: st.mascotPulse + 1,
          }));
          return true;
        },

        toggleSubscription: (subId) =>
          set((s) => ({
            subscriptions: s.subscriptions.map((x) => (x.id === subId ? { ...x, active: !x.active } : x)),
          })),

        updateSubscription: (subId, patch) =>
          set((s) => ({
            subscriptions: s.subscriptions.map((x) =>
              x.id === subId
                ? {
                    ...x,
                    ...patch,
                    name: patch.name !== undefined ? patch.name.trim() || x.name : x.name,
                    amount:
                      patch.amount !== undefined
                        ? round2(Math.abs(Number(patch.amount) || 0))
                        : x.amount,
                  }
                : x,
            ),
          })),

        deleteSubscription: (subId) =>
          set((s) => ({ subscriptions: s.subscriptions.filter((x) => x.id !== subId) })),

        // Bills
        addBill: (b) => {
          const created: Bill = {
            ...b,
            id: uid('bill'),
            amount: round2(Math.abs(Number(b.amount) || 0)),
          };
          set((s) => ({
            bills: [created, ...s.bills],
            mascotPulse: s.mascotPulse + 1,
          }));
          return created;
        },

        payBill: (billId, amount, walletId) => {
          const s = get();
          const bill = s.bills.find((b) => b.id === billId);
          if (!bill) return false;
          const amt = round2(amount ?? bill.amount);
          if (!Number.isFinite(amt) || amt <= 0) return false;
          const wid =
            (walletId && s.wallets.some((w) => w.id === walletId) ? walletId : undefined) ??
            (bill.walletId && s.wallets.some((w) => w.id === bill.walletId) ? bill.walletId : undefined) ??
            s.wallets[0]?.id;
          if (!wid) return false;
          const nowIso = new Date().toISOString();
          const tx: Transaction = {
            id: uid('tx'),
            kind: 'expense',
            amount: amt,
            category: 'Bills',
            merchant: bill.name,
            walletId: wid,
            date: nowIso,
            source: 'manual',
          };
          set((st) => {
            const budgetCtx = getBudgetContext(st.transactions, st.budgets, st.profile, amt);
            const reactionLine = getContextualReaction({
              kind: 'bill',
              amount: amt,
              category: 'Bills',
              merchant: bill.name,
              ...budgetCtx,
            });
            return {
              bills: st.bills.map((b) =>
                b.id === billId ? { ...b, amount: amt, lastPaid: nowIso, walletId: wid } : b,
              ),
              transactions: sortTransactions([tx, ...st.transactions]),
              wallets: applyTxToWallets(st.wallets, tx, 1),
              billPaidCount: st.billPaidCount + 1,
              mascotPulse: st.mascotPulse + 1,
              petReactionLine: reactionLine,
              petReactionSeq: st.petReactionSeq + 1,
            };
          });
          get().awardXp(25);
          return true;
        },

        updateBill: (billId, patch) =>
          set((s) => ({
            bills: s.bills.map((b) =>
              b.id === billId
                ? {
                    ...b,
                    ...patch,
                    name: patch.name !== undefined ? patch.name.trim() || b.name : b.name,
                    amount:
                      patch.amount !== undefined
                        ? round2(Math.abs(Number(patch.amount) || 0))
                        : b.amount,
                    dueDay:
                      patch.dueDay !== undefined
                        ? Math.min(28, Math.max(1, Math.round(Number(patch.dueDay) || b.dueDay)))
                        : b.dueDay,
                  }
                : b,
            ),
          })),

        deleteBill: (billId) => set((s) => ({ bills: s.bills.filter((b) => b.id !== billId) })),

        // Budgets
        setBudget: (category, limit) =>
          set((s) => {
            const clean = round2(Math.max(0, limit));
            const exists = s.budgets.some((b) => b.category === category);
            return {
              budgets: exists
                ? s.budgets.map((b) => (b.category === category ? { ...b, limit: clean } : b))
                : [...s.budgets, { category, limit: clean }],
            };
          }),

        // Goals
        addGoal: (g, walletId) => {
          const created: Goal = {
            ...g,
            id: uid('goal'),
            emoji: g.emoji ?? '',
            target: round2(Math.max(0, Number(g.target) || 0)),
            saved: round2(Math.max(0, Number(g.saved) || 0)),
          };
          feedbackSeq += 1;
          set((s) => {
            const initial = created.saved;
            const wid = walletId && s.wallets.some((w) => w.id === walletId) ? walletId : undefined;
            let transactions = s.transactions;
            let wallets = s.wallets;
            let goalContributions = s.goalContributions;
            const nowIso = new Date().toISOString();
            if (initial > 0 && wid) {
              const tx: Transaction = {
                id: uid('tx'),
                kind: 'transfer',
                amount: initial,
                category: 'Transfer',
                merchant: `Goal · ${created.name}`,
                note: `Initial savings for ${created.name}`,
                walletId: wid,
                date: nowIso,
                source: 'manual',
                goalId: created.id,
                goalFlow: 'contribute',
              };
              const contribution: GoalContribution = {
                id: uid('gc'),
                goalId: created.id,
                amount: initial,
                kind: 'contribute',
                walletId: wid,
                date: nowIso,
                txId: tx.id,
              };
              transactions = sortTransactions([tx, ...transactions]);
              wallets = applyTxToWallets(wallets, tx, 1);
              goalContributions = [contribution, ...goalContributions];
            }
            return {
              goals: [created, ...s.goals],
              goalContributions,
              transactions,
              wallets,
              mascotPulse: s.mascotPulse + 1,
              feedback: {
                id: Date.now() * 1000 + (feedbackSeq % 1000),
                title: 'Goal created',
                subtitle: `${created.name} · Target ${peso(created.target)}`,
                kind: 'success',
              },
            };
          });
          return created;
        },

        contributeGoal: (goalId, amount, walletId) => {
          let contributed = false;
          set((s) => {
            const goal = s.goals.find((g) => g.id === goalId);
            if (!goal || amount <= 0) return s;
            const remaining = goal.target > 0 ? Math.max(0, round2(goal.target - goal.saved)) : round2(amount);
            const cleanAmt = round2(Math.min(amount, remaining));
            if (cleanAmt <= 0) {
              feedbackSeq += 1;
              return {
                feedback: {
                  id: Date.now() * 1000 + (feedbackSeq % 1000),
                  title: 'Goal already fully funded',
                  subtitle: goal.name,
                  kind: 'info',
                },
              };
            }
            contributed = true;
            const nextSaved = round2(goal.saved + cleanAmt);
            const pct = goal.target > 0 ? Math.min(100, Math.round((nextSaved / goal.target) * 100)) : 100;
            const wid = walletId && s.wallets.some((w) => w.id === walletId) ? walletId : undefined;
            const nowIso = new Date().toISOString();
            let tx: Transaction | undefined;
            if (wid) {
              tx = {
                id: uid('tx'),
                kind: 'transfer',
                amount: cleanAmt,
                category: 'Transfer',
                merchant: `Goal · ${goal.name}`,
                note: `Saved toward ${goal.name}`,
                walletId: wid,
                date: nowIso,
                source: 'manual',
                goalId: goal.id,
                goalFlow: 'contribute',
              };
            }
            const contribution: GoalContribution = {
              id: uid('gc'),
              goalId: goal.id,
              amount: cleanAmt,
              kind: 'contribute',
              walletId: wid,
              date: nowIso,
              ...(tx ? { txId: tx.id } : {}),
            };
            feedbackSeq += 1;
            const reactionLine = getContextualReaction({
              kind: 'goal',
              amount: cleanAmt,
              merchant: goal.name,
            });
            return {
              goals: s.goals.map((g) => (g.id === goalId ? { ...g, saved: nextSaved } : g)),
              goalContributions: [contribution, ...s.goalContributions],
              transactions: tx ? sortTransactions([tx, ...s.transactions]) : s.transactions,
              wallets: tx ? applyTxToWallets(s.wallets, tx, 1) : s.wallets,
              mascotPulse: s.mascotPulse + 1,
              petReactionLine: reactionLine,
              petReactionSeq: s.petReactionSeq + 1,
              feedback: {
                id: Date.now() * 1000 + (feedbackSeq % 1000),
                title: `Added ${peso(cleanAmt)}`,
                subtitle: `${goal.name} · ${pct}% funded`,
                kind: 'success',
              },
            };
          });
          if (contributed) get().awardXp(25);
        },

        withdrawGoal: (goalId, amount, walletId) =>
          set((s) => {
            const goal = s.goals.find((g) => g.id === goalId);
            if (!goal || amount <= 0 || goal.saved <= 0) return s;
            const cleanAmt = round2(Math.min(goal.saved, amount));
            if (cleanAmt <= 0) return s;
            const nextSaved = round2(Math.max(0, goal.saved - cleanAmt));
            const pct = goal.target > 0 ? Math.min(100, Math.round((nextSaved / goal.target) * 100)) : 0;
            const wid = walletId && s.wallets.some((w) => w.id === walletId) ? walletId : undefined;
            const nowIso = new Date().toISOString();
            let tx: Transaction | undefined;
            if (wid) {
              tx = {
                id: uid('tx'),
                kind: 'transfer',
                amount: cleanAmt,
                category: 'Transfer',
                merchant: `From goal · ${goal.name}`,
                note: `Withdrawn from ${goal.name}`,
                walletId: wid,
                date: nowIso,
                source: 'manual',
                goalId: goal.id,
                goalFlow: 'withdraw',
              };
            }
            const contribution: GoalContribution = {
              id: uid('gc'),
              goalId: goal.id,
              amount: cleanAmt,
              kind: 'withdraw',
              walletId: wid,
              date: nowIso,
              ...(tx ? { txId: tx.id } : {}),
            };
            feedbackSeq += 1;
            return {
              goals: s.goals.map((g) => (g.id === goalId ? { ...g, saved: nextSaved } : g)),
              goalContributions: [contribution, ...s.goalContributions],
              transactions: tx ? sortTransactions([tx, ...s.transactions]) : s.transactions,
              wallets: tx ? applyTxToWallets(s.wallets, tx, 1) : s.wallets,
              mascotPulse: s.mascotPulse + 1,
              feedback: {
                id: Date.now() * 1000 + (feedbackSeq % 1000),
                title: `Withdrew ${peso(cleanAmt)}`,
                subtitle: `${goal.name} · ${pct}% funded`,
                kind: 'info',
              },
            };
          }),

        deleteGoal: (goalId) =>
          set((s) => {
            const target = s.goals.find((g) => g.id === goalId);
            if (!target) return s;
            feedbackSeq += 1;
            return {
              goals: s.goals.filter((g) => g.id !== goalId),
              goalContributions: s.goalContributions.filter((c) => c.goalId !== goalId),
              feedback: {
                id: Date.now() * 1000 + (feedbackSeq % 1000),
                title: 'Goal removed',
                subtitle: target.name,
                kind: 'info',
              },
            };
          }),

        // Recurring transactions
        addRecurringRule: (rule) => {
          const now = new Date();
          const amount = round2(Math.abs(Number(rule.amount) || 0));
          const nextDue =
            rule.nextDue && !Number.isNaN(new Date(rule.nextDue).getTime())
              ? new Date(rule.nextDue).toISOString()
              : now.toISOString();
          const created: RecurringRule = {
            ...rule,
            id: uid('rec'),
            name: (rule.name || '').trim() || 'Recurring',
            amount,
            nextDue,
            note: rule.note?.trim() || undefined,
            createdAt: now.toISOString(),
          };
          set((s) => ({
            recurringRules: [created, ...s.recurringRules],
            mascotPulse: s.mascotPulse + 1,
          }));
          return created;
        },

        toggleRecurringRule: (id) =>
          set((s) => ({
            recurringRules: s.recurringRules.map((r) =>
              r.id === id ? { ...r, active: !r.active } : r,
            ),
          })),

        deleteRecurringRule: (id) =>
          set((s) => ({ recurringRules: s.recurringRules.filter((r) => r.id !== id) })),

        postRecurringRule: (id, nowArg) => {
          const state = get();
          const rule = state.recurringRules.find((r) => r.id === id);
          if (!rule) return null;
          const now = nowArg ?? new Date();
          const wid =
            (state.wallets.some((w) => w.id === rule.walletId) ? rule.walletId : undefined) ??
            state.wallets[0]?.id;
          if (!wid) return null;
          const tx: Transaction = {
            id: uid('tx'),
            kind: rule.kind,
            amount: round2(Math.abs(rule.amount)),
            category: rule.category,
            merchant: rule.name,
            note: rule.note || `Recurring · ${rule.frequency}`,
            walletId: wid,
            date: now.toISOString(),
            source: 'recurring',
          };
          set((s) => ({
            transactions: sortTransactions([tx, ...s.transactions]),
            wallets: applyTxToWallets(s.wallets, tx, 1),
            recurringRules: s.recurringRules.map((r) =>
              r.id === id
                ? { ...r, walletId: wid, nextDue: addCycle(r.nextDue, r.frequency), lastPosted: now.toISOString() }
                : r,
            ),
            mascotPulse: s.mascotPulse + 1,
          }));
          return tx;
        },

        skipRecurringRule: (id) =>
          set((s) => ({
            recurringRules: s.recurringRules.map((r) =>
              r.id === id ? { ...r, nextDue: addCycle(r.nextDue, r.frequency) } : r,
            ),
          })),

        processDueRecurring: (nowArg) => {
          const now = nowArg ?? new Date();
          const nowMs = now.getTime();
          let postedCount = 0;
          set((s) => {
            let wallets = s.wallets;
            let transactions = s.transactions;
            let rules = s.recurringRules;
            let changed = false;
            for (const rule of s.recurringRules) {
              if (!rule.active || !rule.autoPost) continue;
              const wid =
                (wallets.some((w) => w.id === rule.walletId) ? rule.walletId : undefined) ??
                wallets[0]?.id;
              if (!wid) continue;
              let dueMs = new Date(rule.nextDue).getTime();
              if (Number.isNaN(dueMs) || dueMs > nowMs) continue;
              let nextDue = rule.nextDue;
              let lastPosted = rule.lastPosted;
              let guard = 0;
              while (dueMs <= nowMs && guard < 500) {
                const postedAt = new Date(dueMs).toISOString();
                const tx: Transaction = {
                  id: uid('tx'),
                  kind: rule.kind,
                  amount: round2(Math.abs(rule.amount)),
                  category: rule.category,
                  merchant: rule.name,
                  note: rule.note || `Recurring · ${rule.frequency}`,
                  walletId: wid,
                  date: postedAt,
                  source: 'recurring',
                };
                wallets = applyTxToWallets(wallets, tx, 1);
                transactions = sortTransactions([tx, ...transactions]);
                nextDue = addCycle(nextDue, rule.frequency);
                lastPosted = postedAt;
                dueMs = new Date(nextDue).getTime();
                postedCount += 1;
                guard += 1;
                changed = true;
              }
              rules = rules.map((r) =>
                r.id === rule.id
                  ? { ...r, walletId: wid, nextDue, lastPosted }
                  : r,
              );
            }
            if (!changed) return s;
            return {
              wallets,
              transactions,
              recurringRules: rules,
              mascotPulse: s.mascotPulse + postedCount,
            };
          });
          return postedCount;
        },

        // Backup / restore
        buildBackup: () => {
          const s = get();
          return {
            wallets: s.wallets,
            transactions: s.transactions,
            loans: s.loans,
            subscriptions: s.subscriptions,
            bills: s.bills,
            budgets: s.budgets,
            goals: s.goals,
            goalContributions: s.goalContributions,
            recurringRules: s.recurringRules,
            corrections: s.corrections,
            personality: s.personality,
            profile: s.profile,
            onboarded: s.onboarded,
            petCount: s.petCount,
            customizedPet: s.customizedPet,
            smsCount: s.smsCount,
            transferCount: countTransfers(s.transactions),
            billPaidCount: s.billPaidCount,
            loanSettledCount: s.loanSettledCount,
          };
        },

        importBackup: (data) => {
          brain.loadCorrections(data.corrections ?? []);
          feedbackSeq += 1;
          set((s) => ({
            wallets: Array.isArray(data.wallets) ? data.wallets : [],
            transactions: Array.isArray(data.transactions)
              ? sortTransactions(data.transactions)
              : [],
            loans: Array.isArray(data.loans) ? data.loans : [],
            subscriptions: Array.isArray(data.subscriptions) ? data.subscriptions : [],
            bills: Array.isArray(data.bills) ? data.bills : [],
            budgets: Array.isArray(data.budgets) ? data.budgets : [],
            goals: Array.isArray(data.goals) ? data.goals : [],
            goalContributions: Array.isArray(data.goalContributions)
              ? data.goalContributions
              : [],
            recurringRules: Array.isArray(data.recurringRules) ? data.recurringRules : [],
            corrections: Array.isArray(data.corrections) ? data.corrections : [],
            personality: data.personality ?? 'chill',
            profile: normalizeProfile(data.profile ?? {}),
            onboarded: Boolean(data.onboarded),
            petCount: Number(data.petCount) || 0,
            customizedPet: Boolean(data.customizedPet),
            smsCount: Number(data.smsCount) || 0,
            transferCount: countTransfers(Array.isArray(data.transactions) ? data.transactions : []),
            billPaidCount: Number(data.billPaidCount) || 0,
            loanSettledCount: Number(data.loanSettledCount) || 0,
            lastDeleted: null,
            mascotPulse: s.mascotPulse + 1,
            feedback: {
              id: Date.now() * 1000 + (feedbackSeq % 1000),
              title: 'Backup restored',
              subtitle: `${Array.isArray(data.transactions) ? data.transactions.length : 0} entries recovered`,
              kind: 'success',
            },
          }));
        },
      };
    },
    {
      name: 'eggy-storage-v5',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        wallets: s.wallets,
        transactions: s.transactions,
        loans: s.loans,
        subscriptions: s.subscriptions,
        bills: s.bills,
        budgets: s.budgets,
        goals: s.goals,
        goalContributions: s.goalContributions,
        recurringRules: s.recurringRules,
        corrections: s.corrections,
        personality: s.personality,
        profile: s.profile,
        onboarded: s.onboarded,
        inspectMode: s.inspectMode,
        notificationsEnabled: s.notificationsEnabled,
        darkMode: s.darkMode,
        soundEnabled: s.soundEnabled,
        musicEnabled: s.musicEnabled,
        xp: s.xp,
        petCount: s.petCount,
        customizedPet: s.customizedPet,
        smsCount: s.smsCount,
        transferCount: s.transferCount,
        billPaidCount: s.billPaidCount,
        loanSettledCount: s.loanSettledCount,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          brain.loadCorrections(state.corrections ?? []);
          configureSoundSettings({
            soundEnabled: state.soundEnabled ?? true,
            musicEnabled: state.musicEnabled ?? true,
          });
          if (!state.profile?.pet) {
            state.updateProfile({ pet: { ...DEFAULT_PET } });
          }
          usePipStore.setState({ transferCount: countTransfers(state.transactions ?? []) });
          state.setHydrated(true);
        }
      },
    },
  ),
);
