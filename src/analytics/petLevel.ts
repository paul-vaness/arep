import type { Goal, Transaction } from '../types';
import { monthBounds, startOfDay } from '../utils/format';

export type EvolutionStageId = 'sprout' | 'buddy' | 'keeper' | 'guardian' | 'legend';

export interface EvolutionStage {
  id: EvolutionStageId;
  name: string;
  minLevel: number;
  badge: string; // short typographic symbol: '·' | '✦' | '◆' | '▲' | '★'
  accent: string;
  tagline: string;
  accessory: 'none' | 'sprout' | 'ribbon' | 'crown' | 'halo';
}

export interface PetProgress {
  xp: number;
  level: number;
  stage: EvolutionStage;
  nextStage: EvolutionStage | null;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number; // 0..100
}

export const EVOLUTION_STAGES: EvolutionStage[] = [
  {
    id: 'sprout',
    name: 'Sprout',
    minLevel: 1,
    badge: '·',
    accent: '#00B86B',
    tagline: 'Just getting started',
    accessory: 'sprout',
  },
  {
    id: 'buddy',
    name: 'Buddy',
    minLevel: 3,
    badge: '✦',
    accent: '#009958',
    tagline: 'Building steady habits',
    accessory: 'ribbon',
  },
  {
    id: 'keeper',
    name: 'Keeper',
    minLevel: 5,
    badge: '◆',
    accent: '#D4A853',
    tagline: 'Sharp with every peso',
    accessory: 'crown',
  },
  {
    id: 'guardian',
    name: 'Guardian',
    minLevel: 8,
    badge: '▲',
    accent: '#0F766E',
    tagline: 'Protecting your goals',
    accessory: 'crown',
  },
  {
    id: 'legend',
    name: 'Legend',
    minLevel: 12,
    badge: '★',
    accent: '#7C3AED',
    tagline: 'Master of your money',
    accessory: 'halo',
  },
];

/**
 * XP required to advance from `level` to `level + 1`.
 * Smooth, rewarding early curve: Lv 1 -> 60 XP, Lv 2 -> 100 XP, Lv 3 -> 140 XP...
 */
export function xpForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 60 + (safeLevel - 1) * 40;
}

export function getStageForLevel(level: number): { stage: EvolutionStage; nextStage: EvolutionStage | null } {
  let idx = 0;
  for (let i = 0; i < EVOLUTION_STAGES.length; i++) {
    if (level >= EVOLUTION_STAGES[i].minLevel) idx = i;
  }
  return {
    stage: EVOLUTION_STAGES[idx],
    nextStage: idx < EVOLUTION_STAGES.length - 1 ? EVOLUTION_STAGES[idx + 1] : null,
  };
}

export function computePetProgress(rawXp: number): PetProgress {
  const xp = Math.max(0, Math.floor(Number.isFinite(rawXp) ? rawXp : 0));
  let level = 1;
  let remaining = xp;
  let needed = xpForLevel(level);

  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = xpForLevel(level);
  }

  const { stage, nextStage } = getStageForLevel(level);
  const progressPct = needed > 0 ? Math.min(100, Math.max(0, Math.round((remaining / needed) * 100))) : 100;

  return {
    xp,
    level,
    stage,
    nextStage,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progressPct,
  };
}

export type PetCharmId = 'zenLeaf' | 'goldCoin' | 'budgetCrown' | 'billGlasses';

export interface PetCharm {
  id: PetCharmId;
  name: string;
  reason: string;
  unlocked: boolean;
  accent: string;
}

export function computePetCharms(
  input: {
    transactions: Transaction[];
    goals: Goal[];
    monthlyBudget: number;
    billPaidCount?: number;
  },
  now: Date = new Date(),
): PetCharm[] {
  const { transactions, goals, monthlyBudget, billPaidCount = 0 } = input;
  const { start: monthStart, end: monthEnd } = monthBounds(now);
  const nowMs = now.getTime();
  const todayStartMs = startOfDay(now).getTime();
  const todayDate = now.getDate();

  const monthTxs = transactions.filter((t) => {
    const ts = new Date(t.date).getTime();
    return !Number.isNaN(ts) && ts >= monthStart && ts < monthEnd && ts <= nowMs;
  });
  const monthExpenses = monthTxs.filter((t) => t.kind === 'expense');
  const monthlySpent = monthExpenses.reduce((sum, t) => sum + t.amount, 0);

  const expDaySet = new Set(monthExpenses.map((t) => new Date(t.date).getDate()));
  const hasEntry = transactions.length >= 1;
  const loggedEarlier = transactions.some((t) => {
    const ts = new Date(t.date).getTime();
    return !Number.isNaN(ts) && ts < todayStartMs;
  });
  const loggedBeforeMonth = transactions.some((t) => {
    const ts = new Date(t.date).getTime();
    return !Number.isNaN(ts) && ts < monthStart;
  });

  let hasZeroSpendDayThisMonth = false;
  if (hasEntry) {
    if (loggedEarlier && !expDaySet.has(todayDate)) {
      hasZeroSpendDayThisMonth = true;
    } else if (monthTxs.length > 0 && !expDaySet.has(todayDate)) {
      hasZeroSpendDayThisMonth = true;
    } else if (loggedBeforeMonth || monthTxs.length > 0) {
      const earliestDay = loggedBeforeMonth
        ? 1
        : monthTxs.reduce((minD, t) => Math.min(minD, new Date(t.date).getDate()), todayDate);
      for (let d = earliestDay; d < todayDate; d++) {
        if (!expDaySet.has(d)) {
          hasZeroSpendDayThisMonth = true;
          break;
        }
      }
    }
  }

  const zenLeafUnlocked = hasEntry && hasZeroSpendDayThisMonth;
  const goldCoinUnlocked = goals.some((g) => Number(g.saved) > 0);
  const budgetCrownUnlocked = monthlyBudget > 0 && transactions.length >= 3 && monthlySpent <= monthlyBudget;
  const billGlassesUnlocked = billPaidCount >= 1;

  return [
    {
      id: 'zenLeaf',
      name: 'Zen Leaf',
      reason: 'Keep a ₱0 spend day this month',
      unlocked: zenLeafUnlocked,
      accent: '#00B86B',
    },
    {
      id: 'goldCoin',
      name: 'Saver Coin',
      reason: 'Fund any savings goal',
      unlocked: goldCoinUnlocked,
      accent: '#D4A853',
    },
    {
      id: 'budgetCrown',
      name: 'Budget Crown',
      reason: 'Log 3+ entries & stay under budget',
      unlocked: budgetCrownUnlocked,
      accent: '#D4A853',
    },
    {
      id: 'billGlasses',
      name: 'On-Time Glasses',
      reason: 'Pay a tracked bill on time',
      unlocked: billGlassesUnlocked,
      accent: '#0284C7',
    },
  ];
}
