import type { Bill, Budget, Goal, Loan, Subscription, Transaction, Wallet } from '../types';
import { effectiveMonthlyBudget } from '../utils/budget';
import { DAY, monthBounds, peso, startOfDay } from '../utils/format';

export type MedalTier = 'emerald' | 'obsidian' | 'gold' | 'mint';
export type MedalShape = 'ribbon' | 'shield' | 'star' | 'hex' | 'target' | 'chevron';
export type AchievementCategory = 'start' | 'habits' | 'saving' | 'accounts' | 'eggy';

export const ACHIEVEMENT_CATEGORIES: { id: AchievementCategory; label: string }[] = [
  { id: 'start', label: 'Getting Started' },
  { id: 'habits', label: 'Habits' },
  { id: 'saving', label: 'Saving' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'eggy', label: 'Eggy' },
];

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  category: AchievementCategory;
  earned: boolean;
  unlocked: boolean;
  progress: number;
  target: number;
  progressLabel: string;
  tier: MedalTier;
  shape: MedalShape;
}

export interface ProfileHighlight {
  key: 'top_spot' | 'monthly_goal' | 'savings_rate' | 'streak' | 'peak_hour' | 'subs';
  label: string;
  value: string;
  ringPct?: number;
}

export interface AchievementsInput {
  transactions: Transaction[];
  goals: Goal[];
  loans: Loan[];
  subscriptions: Subscription[];
  wallets?: Wallet[];
  bills?: Bill[];
  budgets?: Budget[];
  monthlyBudget?: number;
  correctionsCount?: number;
  petCount?: number;
  customizedPet?: boolean;
  smsCount?: number;
  transferCount?: number;
  billPaidCount?: number;
  loanSettledCount?: number;
}

function makeBadge(
  id: string,
  title: string,
  desc: string,
  category: AchievementCategory,
  rawProgress: number,
  target: number,
  tier: MedalTier,
  shape: MedalShape,
  opts?: { unlocked?: boolean; unit?: string; customLabel?: string },
): Achievement {
  const safeTarget = Math.max(1, target);
  const clamped = Math.max(0, Math.min(safeTarget, Math.floor(rawProgress)));
  const unlocked = opts?.unlocked !== undefined ? opts.unlocked : rawProgress >= safeTarget;
  const suffix = opts?.unit ?? '';
  const progressLabel = opts?.customLabel ?? `${unlocked ? safeTarget : clamped} / ${safeTarget}${suffix}`;
  return {
    id,
    title,
    desc,
    category,
    earned: unlocked,
    unlocked,
    progress: unlocked ? safeTarget : clamped,
    target: safeTarget,
    progressLabel,
    tier,
    shape,
  };
}

export function computeAchievements(
  s: AchievementsInput,
  now = new Date(),
): { list: Achievement[]; earnedCount: number; level: number; streakDays: number; totalSavedGoals: number } {
  const transactions = s.transactions ?? [];
  const goals = s.goals ?? [];
  const loans = s.loans ?? [];
  const wallets = s.wallets ?? [];
  const bills = s.bills ?? [];
  const budgets = s.budgets ?? [];
  const correctionsCount = s.correctionsCount ?? 0;

  const expenses = transactions.filter((t) => t.kind === 'expense');
  const incomes = transactions.filter((t) => t.kind === 'income');

  // Logging streak (consecutive days with any transaction)
  const txDaySet = new Set(transactions.map((t) => startOfDay(new Date(t.date)).getTime()));
  let streakDays = 0;
  if (txDaySet.size > 0) {
    let cursor = startOfDay(now).getTime();
    if (!txDaySet.has(cursor)) cursor -= DAY;
    while (txDaySet.has(cursor)) {
      streakDays++;
      cursor -= DAY;
    }
  }

  // Current month activity & completed zero-spend days (excluding today, which is not over yet)
  const { start: monthStart, daysInMonth } = monthBounds(now);
  const nowMs = now.getTime();
  const inMonth = (t: Transaction) => {
    const ts = new Date(t.date).getTime();
    return ts >= monthStart && ts <= nowMs;
  };
  const monthTxs = transactions.filter(inMonth);
  const monthExp = expenses.filter(inMonth);
  const monthSpent = monthExp.reduce((a, t) => a + t.amount, 0);

  let noSpendDays = 0;
  if (monthTxs.length > 0) {
    const earliestDay = monthTxs.reduce(
      (minD, t) => Math.min(minD, new Date(t.date).getDate()),
      now.getDate(),
    );
    const expDaySet = new Set(monthExp.map((t) => new Date(t.date).getDate()));
    for (let d = earliestDay; d < now.getDate(); d++) {
      if (!expDaySet.has(d)) noSpendDays++;
    }
  }

  // Time-of-day logging checks
  const earlyLogs = transactions.filter((t) => {
    const d = new Date(t.date);
    return !Number.isNaN(d.getTime()) && d.getHours() < 9;
  }).length;
  const lateLogs = transactions.filter((t) => {
    const d = new Date(t.date);
    return !Number.isNaN(d.getTime()) && d.getHours() >= 21;
  }).length;

  // Savings rate (30-day income vs expenses)
  const cutoff30 = now.getTime() - 30 * DAY;
  const inc30 = incomes
    .filter((t) => new Date(t.date).getTime() >= cutoff30)
    .reduce((a, t) => a + t.amount, 0);
  const exp30 = expenses
    .filter((t) => new Date(t.date).getTime() >= cutoff30)
    .reduce((a, t) => a + t.amount, 0);
  const savingsRatePct =
    inc30 > 0 ? Math.max(0, Math.min(100, Math.round(((inc30 - exp30) / inc30) * 100))) : 0;

  // Budget check — only earn after a meaningful period under the limit
  const effectiveBudget = effectiveMonthlyBudget(s.monthlyBudget, budgets);
  const budgetPeriodElapsed = now.getDate() >= daysInMonth || now.getDate() >= 7;
  const budgetKeeperUnlocked = effectiveBudget > 0 && monthSpent <= effectiveBudget && budgetPeriodElapsed;

  // Goals
  const totalSavedGoals = Math.round(goals.reduce((a, g) => a + (Number.isFinite(g.saved) ? g.saved : 0), 0));
  const fundedGoalsCount = goals.filter((g) => g.saved > 0).length;
  const completedGoalsCount = goals.filter((g) => g.target > 0 && g.saved >= g.target).length;

  // Accounts, transfers, bills, loans
  const customWalletsCount = wallets.filter((w) => w.isCustom).length;
  const transferTotal = transactions.filter((t) => t.kind === 'transfer').length;
  const billsPaidTotal = Math.max(
    s.billPaidCount ?? 0,
    bills.filter((b) => !!b.lastPaid).length,
  );
  const loansSettledTotal = Math.max(
    s.loanSettledCount ?? 0,
    loans.filter((l) => l.settled).length,
  );

  // Eggy companion & AI telemetry
  const petTaps = s.petCount ?? 0;
  const customizedPet = !!s.customizedPet;
  const smsTotal = Math.max(
    s.smsCount ?? 0,
    transactions.filter((t) => t.source === 'sms').length,
  );

  const txCount = transactions.length;
  const totalTracked = Math.round(
    expenses.reduce((a, t) => a + t.amount, 0) + incomes.reduce((a, t) => a + t.amount, 0),
  );

  // 24 crisp, non-overlapping achievements across 5 categories (4 + 5 + 5 + 6 + 4 = 24)
  const list: Achievement[] = [
    // ── Getting Started (4) ──────────────────────────────────────────────
    makeBadge('first-log', 'First Entry', 'Log your very first transaction', 'start', txCount, 1, 'emerald', 'star'),
    makeBadge('five-logs', 'Getting Warm', 'Track 5 transactions in Eggy', 'start', txCount, 5, 'mint', 'ribbon'),
    makeBadge('twenty-logs', 'Steady Tracker', 'Track 20 transactions cleanly', 'start', txCount, 20, 'obsidian', 'hex'),
    makeBadge('fifty-logs', 'Half Century', 'Track 50 transactions across accounts', 'start', txCount, 50, 'gold', 'ribbon'),

    // ── Habits & Streaks (5) ─────────────────────────────────────────────
    makeBadge('streak-3', '3-Day Rhythm', 'Log activity 3 days in a row', 'habits', streakDays, 3, 'mint', 'chevron', { unit: 'd' }),
    makeBadge('streak-7', '7-Day Streak', 'Log activity 7 days straight', 'habits', streakDays, 7, 'emerald', 'ribbon', { unit: 'd' }),
    makeBadge('zero-day', 'Zero-Spend Day', 'Complete a full day spending ₱0', 'habits', txCount > 0 ? noSpendDays : 0, 1, 'obsidian', 'shield', { unit: 'd' }),
    makeBadge('early-bird', 'Morning Check', 'Log an entry before 9 AM', 'habits', earlyLogs, 1, 'emerald', 'star'),
    makeBadge('night-owl', 'Late Logger', 'Log an entry after 9 PM', 'habits', lateLogs, 1, 'obsidian', 'hex'),

    // ── Saving & Budget (5) ──────────────────────────────────────────────
    makeBadge('smart-saver', 'Smart Saver', 'Save 20% or more of your 30-day income', 'saving', savingsRatePct, 20, 'emerald', 'ribbon', {
      unlocked: inc30 > 0 && savingsRatePct >= 20,
      customLabel: `${Math.min(savingsRatePct, 20)}% / 20%`,
    }),
    makeBadge('budget-keeper', 'Budget Keeper', 'Stay under your monthly budget for a week', 'saving', budgetKeeperUnlocked ? 1 : 0, 1, 'mint', 'shield', {
      unlocked: budgetKeeperUnlocked,
      customLabel: budgetKeeperUnlocked
        ? 'On track'
        : effectiveBudget > 0
          ? monthSpent > effectiveBudget
            ? 'Over limit'
            : 'Keep going'
          : '0 / 1',
    }),
    makeBadge('goal-setter', 'Goal Setter', 'Create your first savings goal', 'saving', goals.length, 1, 'emerald', 'target'),
    makeBadge('goal-funded', 'Goal Booster', 'Contribute money toward a savings goal', 'saving', fundedGoalsCount, 1, 'mint', 'star'),
    makeBadge('goal-crusher', 'Goal Crusher', 'Reach 100% of any savings goal', 'saving', completedGoalsCount, 1, 'gold', 'target'),

    // ── Accounts & Bills (6) ─────────────────────────────────────────────
    makeBadge('multi-wallet', 'Multi-Wallet', 'Connect 2 or more accounts', 'accounts', wallets.length, 2, 'emerald', 'hex'),
    makeBadge('bank-pro', 'Account Pro', 'Connect 4 or more banks or e-wallets', 'accounts', wallets.length, 4, 'gold', 'chevron'),
    makeBadge('custom-bank', 'Custom Banker', 'Create a custom bank or wallet', 'accounts', customWalletsCount, 1, 'mint', 'star'),
    makeBadge('first-transfer', 'Smooth Move', 'Transfer money between two wallets', 'accounts', transferTotal, 1, 'emerald', 'chevron'),
    makeBadge('bill-boss', 'Bill Boss', 'Mark a monthly bill as paid', 'accounts', billsPaidTotal, 1, 'obsidian', 'shield'),
    makeBadge('debt-clear', 'Clean Slate', 'Settle a loan or personal IOU', 'accounts', loansSettledTotal, 1, 'gold', 'shield'),

    // ── Eggy Companion & AI (4) ──────────────────────────────────────────
    makeBadge('pet-friend', 'Best Friend', 'Tap and play with Eggy 5 times', 'eggy', petTaps, 5, 'emerald', 'star'),
    makeBadge('style-icon', 'Fresh Look', 'Customize your Eggy kaomoji pet', 'eggy', customizedPet ? 1 : 0, 1, 'gold', 'ribbon'),
    makeBadge('ai-teacher', 'AI Teacher', 'Recategorize an entry so Eggy learns', 'eggy', correctionsCount, 1, 'mint', 'hex'),
    makeBadge('sms-reader', 'SMS Reader', 'Parse a real bank or e-wallet SMS', 'eggy', smsTotal, 1, 'obsidian', 'target'),
  ];

  const earnedCount = list.filter((a) => a.unlocked).length;
  const level = Math.max(1, Math.min(12, Math.floor(earnedCount / 2) + 1 + (totalTracked > 50000 ? 1 : 0)));
  return { list, earnedCount, level, streakDays, totalSavedGoals };
}

/** Alias for computeAchievements. */
export const evaluateAchievements = computeAchievements;

export function computeProfileHighlights(
  s: { transactions: Transaction[]; goals: Goal[]; subscriptions: Subscription[] },
  streakDays: number,
): Record<ProfileHighlight['key'], ProfileHighlight> {
  const expenses = s.transactions.filter((t) => t.kind === 'expense');
  const incomes = s.transactions.filter((t) => t.kind === 'income');

  const counts = new Map<string, number>();
  for (const t of expenses) {
    if (!t.merchant || /rent|tuition|meralco|wifi/i.test(t.merchant)) continue;
    counts.set(t.merchant, (counts.get(t.merchant) ?? 0) + 1);
  }
  const topSpot = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None yet';

  const topGoal = s.goals[0];
  const goalPct =
    topGoal && topGoal.target > 0
      ? Math.min(100, Math.max(0, Math.round((topGoal.saved / topGoal.target) * 100)))
      : 0;

  const cutoff = Date.now() - 30 * DAY;
  const inc30 = incomes.filter((t) => new Date(t.date).getTime() >= cutoff).reduce((a, t) => a + t.amount, 0);
  const exp30 = expenses.filter((t) => new Date(t.date).getTime() >= cutoff).reduce((a, t) => a + t.amount, 0);
  const saveRate = inc30 > 0 ? Math.max(0, Math.min(100, Math.round(((inc30 - exp30) / inc30) * 100))) : 0;

  let peakLabel = '—';
  if (expenses.length > 0) {
    const hours = Array(24).fill(0);
    for (const t of expenses) {
      const d = new Date(t.date);
      if (!Number.isNaN(d.getTime())) hours[d.getHours()]++;
    }
    let peakH = 0;
    for (let h = 1; h < 24; h++) if (hours[h] > hours[peakH]) peakH = h;
    const ap = peakH >= 12 ? 'PM' : 'AM';
    peakLabel = `${peakH % 12 || 12}:00 ${ap}`;
  }

  const subsMo = Math.round(
    s.subscriptions
      .filter((x) => x.active)
      .reduce((a, x) => a + (x.cycle === 'yearly' ? x.amount / 12 : x.cycle === 'weekly' ? x.amount * 4.33 : x.amount), 0),
  );

  return {
    top_spot: { key: 'top_spot', label: 'Top Spot', value: topSpot },
    monthly_goal: { key: 'monthly_goal', label: topGoal ? topGoal.name : 'Goal', value: `${goalPct}%`, ringPct: goalPct },
    savings_rate: { key: 'savings_rate', label: 'Savings Rate', value: `${saveRate}%`, ringPct: saveRate },
    streak: { key: 'streak', label: 'Best Streak', value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}` },
    peak_hour: { key: 'peak_hour', label: 'Peak Hour', value: peakLabel },
    subs: { key: 'subs', label: 'Monthly Subs', value: peso(subsMo) },
  };
}
