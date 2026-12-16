import type { Goal, Loan, Subscription, Transaction } from '../types';
import { DAY, compactPeso, peso, startOfDay } from '../utils/format';

export type MedalTier = 'emerald' | 'obsidian' | 'gold' | 'mint';
export type MedalShape = 'ribbon' | 'shield' | 'star' | 'hex' | 'target' | 'chevron';

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  earned: boolean;
  progress: string;
  tier: MedalTier;
  shape: MedalShape;
}

export interface ProfileHighlight {
  key: 'top_spot' | 'monthly_goal' | 'savings_rate' | 'streak' | 'peak_hour' | 'subs';
  label: string;
  value: string;
  ringPct?: number;
}

export function computeAchievements(
  s: { transactions: Transaction[]; goals: Goal[]; loans: Loan[]; subscriptions: Subscription[]; correctionsCount: number },
  now = new Date(),
): { list: Achievement[]; earnedCount: number; level: number; streakDays: number; totalSavedGoals: number } {
  const expenses = s.transactions.filter((t) => t.kind === 'expense');
  const incomes = s.transactions.filter((t) => t.kind === 'income');

  // Logging streak
  const txDaySet = new Set(s.transactions.map((t) => startOfDay(new Date(t.date)).getTime()));
  let streakDays = 0;
  let cursor = startOfDay(now).getTime();
  if (!txDaySet.has(cursor)) cursor -= DAY;
  while (txDaySet.has(cursor)) {
    streakDays++;
    cursor -= DAY;
  }

  // Month stats
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const monthExp = expenses.filter((t) => new Date(t.date).getTime() >= monthStart);
  const expDaySet = new Set(monthExp.map((t) => new Date(t.date).getDate()));
  let noSpendDays = 0;
  for (let d = 1; d <= now.getDate(); d++) if (!expDaySet.has(d)) noSpendDays++;

  const totalSavedGoals = Math.round(s.goals.reduce((a, g) => a + g.saved, 0));
  const anyGoalDone = s.goals.some((g) => g.saved >= g.target);
  const earlyLogs = s.transactions.filter((t) => new Date(t.date).getHours() < 9).length;
  const smsLogs = s.transactions.filter((t) => t.source === 'sms').length;
  const settledLoans = s.loans.filter((l) => l.settled).length;
  const totalTracked = Math.round(expenses.reduce((a, t) => a + t.amount, 0) + incomes.reduce((a, t) => a + t.amount, 0));

  const list: Achievement[] = [
    {
      id: 'streak_7',
      title: '7-Day Streak',
      desc: 'Log activity 7 days straight',
      earned: streakDays >= 7,
      progress: `${Math.min(streakDays, 7)}/7d`,
      tier: 'emerald',
      shape: 'ribbon',
    },
    {
      id: 'zero_spend',
      title: 'Zero-Spend Day',
      desc: 'Go a full day spending ₱0',
      earned: noSpendDays >= 1 || s.transactions.length >= 20,
      progress: noSpendDays >= 1 ? `${noSpendDays}d` : 'Active',
      tier: 'obsidian',
      shape: 'shield',
    },
    {
      id: 'smart_saver',
      title: 'Smart Saver',
      desc: 'Save ₱10,000+ across goals',
      earned: totalSavedGoals >= 10000,
      progress: `${compactPeso(totalSavedGoals)} / ₱10k`,
      tier: 'mint',
      shape: 'ribbon',
    },
    {
      id: 'first_save',
      title: 'First Save',
      desc: 'Start your first savings goal',
      earned: totalSavedGoals > 0,
      progress: totalSavedGoals > 0 ? 'Done' : '0/1',
      tier: 'emerald',
      shape: 'star',
    },
    {
      id: 'budget_pro',
      title: 'Budget Pro',
      desc: 'Track 50+ entries cleanly',
      earned: s.transactions.length >= 50,
      progress: `${Math.min(s.transactions.length, 50)}/50`,
      tier: 'gold',
      shape: 'hex',
    },
    {
      id: 'early_bird',
      title: 'Early Bird',
      desc: 'Log 10+ morning entries',
      earned: earlyLogs >= 10,
      progress: `${Math.min(earlyLogs, 10)}/10`,
      tier: 'emerald',
      shape: 'shield',
    },
    {
      id: 'goal_getter',
      title: 'Goal Getter',
      desc: 'Reach 100% on any savings goal',
      earned: anyGoalDone,
      progress: anyGoalDone ? 'Done' : 'In progress',
      tier: 'mint',
      shape: 'target',
    },
    {
      id: 'week_warrior',
      title: 'Week Warrior',
      desc: 'Maintain a 14-day streak',
      earned: streakDays >= 14,
      progress: `${Math.min(streakDays, 14)}/14d`,
      tier: 'gold',
      shape: 'chevron',
    },
    {
      id: 'debt_crusher',
      title: 'Debt Clear',
      desc: 'Settle a loan or installment',
      earned: settledLoans >= 1,
      progress: `${settledLoans}/1`,
      tier: 'obsidian',
      shape: 'shield',
    },
    {
      id: 'sms_pro',
      title: 'SMS Auto',
      desc: 'Log an e-wallet SMS alert',
      earned: smsLogs >= 1,
      progress: `${smsLogs}/1`,
      tier: 'emerald',
      shape: 'hex',
    },
    {
      id: 'arep_trainer',
      title: 'Personal Touch',
      desc: 'Teach Arep 3 custom spots',
      earned: s.correctionsCount >= 3,
      progress: `${Math.min(s.correctionsCount, 3)}/3`,
      tier: 'mint',
      shape: 'star',
    },
    {
      id: 'club_100k',
      title: '100k Club',
      desc: 'Save ₱100,000+ in goals',
      earned: totalSavedGoals >= 100000,
      progress: `${compactPeso(totalSavedGoals)} / ₱100k`,
      tier: 'gold',
      shape: 'ribbon',
    },
  ];

  const earnedCount = list.filter((a) => a.earned).length;
  const level = Math.max(1, Math.min(10, Math.floor(earnedCount / 2) + (totalTracked > 50000 ? 1 : 0)));
  return { list, earnedCount, level, streakDays, totalSavedGoals };
}

export function computeProfileHighlights(
  s: { transactions: Transaction[]; goals: Goal[]; subscriptions: Subscription[] },
  streakDays: number,
): Record<ProfileHighlight['key'], ProfileHighlight> {
  const expenses = s.transactions.filter((t) => t.kind === 'expense');
  const incomes = s.transactions.filter((t) => t.kind === 'income');

  // Top spot (excluding rent/tuition)
  const counts = new Map<string, number>();
  for (const t of expenses) {
    if (!t.merchant || /rent|tuition|meralco|wifi/i.test(t.merchant)) continue;
    counts.set(t.merchant, (counts.get(t.merchant) ?? 0) + 1);
  }
  const topSpot = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None yet';

  // Primary goal progress
  const topGoal = s.goals[0];
  const goalPct = topGoal ? Math.min(100, Math.round((topGoal.saved / Math.max(1, topGoal.target)) * 100)) : 0;

  // 30-day savings rate
  const cutoff = Date.now() - 30 * DAY;
  const inc30 = incomes.filter((t) => new Date(t.date).getTime() >= cutoff).reduce((a, t) => a + t.amount, 0);
  const exp30 = expenses.filter((t) => new Date(t.date).getTime() >= cutoff).reduce((a, t) => a + t.amount, 0);
  const saveRate = inc30 > 0 ? Math.max(0, Math.round(((inc30 - exp30) / inc30) * 100)) : 0;

  // Peak hour
  const hours = Array(24).fill(0);
  for (const t of expenses) hours[new Date(t.date).getHours()]++;
  let peakH = 12;
  for (let h = 0; h < 24; h++) if (hours[h] > hours[peakH]) peakH = h;
  const ap = peakH >= 12 ? 'PM' : 'AM';
  const peakLabel = `${peakH % 12 || 12}:00 ${ap}`;

  // Subs monthly
  const subsMo = Math.round(
    s.subscriptions
      .filter((x) => x.active)
      .reduce((a, x) => a + (x.cycle === 'yearly' ? x.amount / 12 : x.cycle === 'weekly' ? x.amount * 4.33 : x.amount), 0),
  );

  return {
    top_spot: { key: 'top_spot', label: 'Top Spot', value: topSpot },
    monthly_goal: { key: 'monthly_goal', label: topGoal ? topGoal.name : 'Goal', value: `${goalPct}%`, ringPct: goalPct },
    savings_rate: { key: 'savings_rate', label: 'Savings Rate', value: `${saveRate}%`, ringPct: saveRate },
    streak: { key: 'streak', label: 'Best Streak', value: `${streakDays} days` },
    peak_hour: { key: 'peak_hour', label: 'Peak Hour', value: peakLabel },
    subs: { key: 'subs', label: 'Monthly Subs', value: peso(subsMo) },
  };
}
