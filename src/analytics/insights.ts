/**
 * Plain-language analytics, reminders, habits, milestones, conversational Eggy speech bubbles, and Year in Review for eggy.
 * Zero emojis, zero unnecessary jargon, and honest empty-state handling when 0 entries exist.
 */
import { nextBillDue } from '../ai/fuzzy/moneyHealth';
import type { Bill, Budget, Category, Goal, Loan, Personality, Subscription, Transaction, UserProfile, Wallet } from '../types';
import { effectiveMonthlyBudget } from '../utils/budget';
import { DAY, MONTHS_LONG, WEEKDAYS_LONG, dueLabel, monthBounds, peso, startOfDay } from '../utils/format';

export interface QuickLogItem {
  label: string;
  merchant: string;
  amount: number;
  category: Category;
  walletId: string;
  count: number;
}

/**
 * Year in Review only surfaces on December 31 or January 1.
 */
export function isWrappedSeason(now: Date = new Date()): boolean {
  return (now.getMonth() === 11 && now.getDate() === 31) || (now.getMonth() === 0 && now.getDate() === 1);
}

const EXCLUDED_QUICK_CATS = new Set<Category>(['Bills', 'Subscriptions', 'Utang', 'Transfer']);
const EXCLUDED_QUICK_MERCHANT = /rent|tuition|meralco|converge|maynilad|pldt|netflix|spotify|youtube|icloud/i;

function safeRound(n: number): number {
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function shortMerchantLabel(merchant: string): string {
  const cleaned = merchant
    .trim()
    .replace(/^Aling\s+\w+'s\s+/i, '')
    .replace(/\s+Supermarket$/i, '')
    .replace(/\s+Imperial$/i, '')
    .replace(/^Globe\s+/i, '');
  return cleaned.length > 15 ? cleaned.slice(0, 14).trimEnd() : cleaned;
}

function representativeAmount(amounts: number[]): number {
  if (amounts.length === 0) return 0;
  const rounded = amounts.map((a) => safeRound(a));
  const freq = new Map<number, number>();
  let modeVal = rounded[0];
  let modeCount = 0;
  for (const v of rounded) {
    const c = (freq.get(v) ?? 0) + 1;
    freq.set(v, c);
    if (c > modeCount || (c === modeCount && v < modeVal)) {
      modeVal = v;
      modeCount = c;
    }
  }
  if (modeCount >= 2 && modeCount / rounded.length >= 0.35) {
    return modeVal;
  }
  const sorted = [...rounded].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function mostCommon<T>(items: T[]): T {
  const freq = new Map<T, number>();
  let best = items[0];
  let bestCount = 0;
  for (const item of items) {
    const c = (freq.get(item) ?? 0) + 1;
    freq.set(item, c);
    if (c > bestCount) {
      best = item;
      bestCount = c;
    }
  }
  return best;
}

/**
 * Computes the user's top recurring everyday expenses for 1-tap quick logging.
 * Excludes rent/tuition/bills and entries over ₱1,500 so quick-logs stay everyday.
 */
export function getFrequentQuickLogs(transactions: Transaction[], limit = 4): QuickLogItem[] {
  if (limit <= 0 || transactions.length === 0) return [];

  const groups = new Map<
    string,
    { merchants: string[]; amounts: number[]; categories: Category[]; walletIds: string[] }
  >();

  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    if (tx.amount <= 0 || tx.amount > 1500) continue;
    if (EXCLUDED_QUICK_CATS.has(tx.category)) continue;
    const merch = tx.merchant?.trim();
    if (!merch || EXCLUDED_QUICK_MERCHANT.test(merch)) continue;

    const key = merch.toLowerCase();
    const g = groups.get(key) ?? { merchants: [], amounts: [], categories: [], walletIds: [] };
    g.merchants.push(merch);
    g.amounts.push(tx.amount);
    g.categories.push(tx.category);
    g.walletIds.push(tx.walletId);
    groups.set(key, g);
  }

  const allEntries = Array.from(groups.values());
  const hasRepeats = allEntries.some((g) => g.amounts.length >= 2);
  const filtered = hasRepeats ? allEntries.filter((g) => g.amounts.length >= 2) : allEntries;

  const ranked = filtered
    .map((g) => {
      const merchant = mostCommon(g.merchants);
      return {
        label: shortMerchantLabel(merchant),
        merchant,
        amount: representativeAmount(g.amounts),
        category: mostCommon(g.categories),
        walletId: mostCommon(g.walletIds),
        count: g.amounts.length,
      };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const out: QuickLogItem[] = [];
  const seenLabels = new Set<string>();
  for (const item of ranked) {
    const lk = item.label.toLowerCase();
    if (seenLabels.has(lk)) continue;
    seenLabels.add(lk);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

export interface Reminder {
  id: string;
  kind: 'sub' | 'bill' | 'loan' | 'budget' | 'anomaly' | 'nudge' | 'recurring';
  urgency: 'high' | 'med' | 'low';
  title: string;
  subtitle: string;
  amount?: number;
  dueDate?: string;
  targetId?: string;
}

export interface RecurringCandidate {
  merchant: string;
  avgAmount: number;
  avgGapDays: number;
  occurrences: number;
}

export interface HabitSummary {
  topWeekday: { day: string; avg: number; ratio: number };
  peakHour: { hour: number; label: string; count: number };
  monthForecast: number;
  dailyAvg: number;
  anomalies: { tx: Transaction; zScore: number; catMean: number }[];
  recurringCandidates: RecurringCandidate[];
  streakDays: number;
  noSpendDaysThisMonth: number;
  milestones: { id: string; title: string; desc: string; earned: boolean }[];
}

export interface FunConversion {
  item: string;
  unitPrice: number;
  count: number;
  sentence: string;
}

export interface WrappedData {
  year: number;
  totalSpent: number;
  totalIncome: number;
  totalSaved: number;
  txCount: number;
  expenseCount: number;
  topMerchants: { name: string; total: number; count: number }[];
  topCategory: { name: string; total: number; share: number; conversion: FunConversion };
  biggestDay: { date: string; label: string; total: number; highlights: string[] };
  peakHour: { hour: number; label: string; count: number; quip: string };
  subsYearly: number;
  subsCount: number;
  unusedSubs: string[];
  utangLent: number;
  utangBorrowed: number;
  monthlyTotals: { month: string; total: number }[];
  bestMonth: { month: string; total: number };
  worstMonth: { month: string; total: number };
  personality: { title: string; tagline: string; tag: string };
}

export function getReminders(
  s: { transactions: Transaction[]; subscriptions: Subscription[]; bills: Bill[]; loans: Loan[]; budgets: Budget[] },
  now = new Date(),
): Reminder[] {
  const out: Reminder[] = [];
  const t = startOfDay(now).getTime();

  for (const sub of s.subscriptions) {
    if (!sub.active) continue;
    const diff = Math.round((startOfDay(new Date(sub.nextDue)).getTime() - t) / DAY);
    if (diff <= 7) {
      out.push({
        id: `rem_sub_${sub.id}`,
        kind: 'sub',
        urgency: diff <= 1 ? 'high' : 'med',
        title: `${sub.name} · ${peso(sub.amount)} ${dueLabel(sub.nextDue, now)}`,
        subtitle: `Renews ${sub.cycle}`,
        amount: sub.amount,
        dueDate: sub.nextDue,
        targetId: sub.id,
      });
    }
  }

  for (const b of s.bills) {
    const due = nextBillDue(b, now);
    const diff = Math.round((startOfDay(due).getTime() - t) / DAY);
    if (diff <= 7) {
      out.push({
        id: `rem_bill_${b.id}`,
        kind: 'bill',
        urgency: diff <= 2 ? 'high' : 'med',
        title: `${b.name} · ${peso(b.amount)} ${dueLabel(due.toISOString(), now)}`,
        subtitle: 'Monthly bill',
        amount: b.amount,
        dueDate: due.toISOString(),
        targetId: b.id,
      });
    }
  }

  for (const l of s.loans) {
    if (l.settled) continue;
    if (l.direction === 'owe' && l.dueDate) {
      const diff = Math.round((startOfDay(new Date(l.dueDate)).getTime() - t) / DAY);
      if (diff <= 10) {
        const amt = l.installment ? l.installment.amountEach : Math.max(0, l.principal - l.paid);
        out.push({
          id: `rem_loan_${l.id}`,
          kind: 'loan',
          urgency: diff <= 3 ? 'high' : 'med',
          title: `${l.person} · ${peso(amt)} ${dueLabel(l.dueDate, now)}`,
          subtitle: l.installment
            ? `Installment ${l.installment.paidCount + 1} of ${l.installment.count}`
            : 'Remaining balance',
          amount: amt,
          dueDate: l.dueDate,
          targetId: l.id,
        });
      }
    }
    if (l.direction === 'owed') {
      const ageDays = Math.floor((now.getTime() - new Date(l.createdAt).getTime()) / DAY);
      if (ageDays >= 7) {
        const remaining = Math.max(0, l.principal - l.paid);
        out.push({
          id: `rem_collect_${l.id}`,
          kind: 'loan',
          urgency: 'low',
          title: `${l.person} owes you ${peso(remaining)}`,
          subtitle: `${ageDays} days ago${l.note ? ` · ${l.note}` : ''}`,
          amount: remaining,
          targetId: l.id,
        });
      }
    }
  }

  const { start: monthStart, end: monthEnd } = monthBounds(now);
  const nowMs = now.getTime();
  const byCat = new Map<string, number>();
  for (const tx of s.transactions) {
    const ts = new Date(tx.date).getTime();
    if (tx.kind === 'expense' && ts >= monthStart && ts < monthEnd && ts <= nowMs) {
      byCat.set(tx.category, (byCat.get(tx.category) ?? 0) + tx.amount);
    }
  }
  for (const b of s.budgets) {
    if (b.limit <= 0) continue;
    const spent = byCat.get(b.category) ?? 0;
    const ratio = spent / b.limit;
    if (ratio >= 0.8) {
      out.push({
        id: `rem_bud_${b.category}`,
        kind: 'budget',
        urgency: ratio >= 1 ? 'high' : 'med',
        title: ratio >= 1 ? `${b.category} is over budget` : `${b.category} at ${Math.round(ratio * 100)}% of limit`,
        subtitle: `${peso(spent)} of ${peso(b.limit)} this month`,
        amount: spent,
      });
    }
  }

  for (const sub of s.subscriptions) {
    if (!sub.active || !sub.lastUsed) continue;
    const unusedDays = Math.floor((now.getTime() - new Date(sub.lastUsed).getTime()) / DAY);
    if (unusedDays >= 45) {
      out.push({
        id: `rem_unused_${sub.id}`,
        kind: 'nudge',
        urgency: 'low',
        title: `Still using ${sub.name}?`,
        subtitle: `Inactive ${unusedDays} days · ${peso(sub.amount * 12)}/year`,
        amount: sub.amount,
        targetId: sub.id,
      });
    }
  }

  const order = { high: 0, med: 1, low: 2 };
  return out.sort((a, b) => order[a.urgency] - order[b.urgency]);
}

export function computeHabits(
  transactions: Transaction[],
  subscriptions: Subscription[],
  goals: Goal[],
  now = new Date(),
): HabitSummary {
  const expenses = transactions.filter((t) => t.kind === 'expense');

  if (expenses.length === 0 && transactions.length === 0) {
    const totalSavedGoals = safeRound(goals.reduce((a, g) => a + g.saved, 0));
    return {
      topWeekday: { day: 'None', avg: 0, ratio: 0 },
      peakHour: { hour: 0, label: '—', count: 0 },
      monthForecast: 0,
      dailyAvg: 0,
      anomalies: [],
      recurringCandidates: [],
      streakDays: 0,
      noSpendDaysThisMonth: 0,
      milestones: [
        { id: 'streak7', title: '7-Day Streak', desc: 'Log activity 7 days straight', earned: false },
        { id: 'mtmonk', title: 'Milk Tea Pause', desc: '5+ days without milk tea', earned: false },
        { id: 'saved5k', title: '5K Saved', desc: '₱5,000+ across savings goals', earned: totalSavedGoals >= 5000 },
        { id: 'nospend', title: 'Zero-Spend Day', desc: 'At least one ₱0 spend day this month', earned: false },
        { id: 'tracker', title: 'Consistent Logger', desc: 'Track 50+ entries', earned: false },
      ],
    };
  }

  const dowTotals = Array(7).fill(0);
  const dowDays = Array.from({ length: 7 }, () => new Set<string>());
  const hourCounts = Array(24).fill(0);

  for (const tx of expenses) {
    const d = new Date(tx.date);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    dowTotals[d.getDay()] += tx.amount;
    dowDays[d.getDay()].add(key);
    hourCounts[d.getHours()]++;
  }

  const dowAvgs = dowTotals.map((tot, i) => (dowDays[i].size ? tot / dowDays[i].size : 0));
  const activeDowCount = dowAvgs.filter((x) => x > 0).length;
  const overallDowAvg = activeDowCount > 0 ? dowAvgs.reduce((a, b) => a + b, 0) / activeDowCount : 0;
  let bestDow = 0;
  for (let i = 1; i < 7; i++) if (dowAvgs[i] > dowAvgs[bestDow]) bestDow = i;

  let peakH = 0;
  for (let h = 1; h < 24; h++) if (hourCounts[h] > hourCounts[peakH]) peakH = h;

  const { start: monthStart, end: monthEnd, daysInMonth } = monthBounds(now);
  const nowMs = now.getTime();
  const daysElapsed = Math.max(1, now.getDate());
  const inMonthUpToNow = (t: Transaction) => {
    const ts = new Date(t.date).getTime();
    return ts >= monthStart && ts < monthEnd && ts <= nowMs;
  };
  const monthExpenses = expenses.filter(inMonthUpToNow);
  const monthTotal = monthExpenses.reduce((a, t) => a + t.amount, 0);
  const dailyAvg = monthTotal / daysElapsed;
  const monthForecast = safeRound(dailyAvg * daysInMonth);

  const byCat = new Map<string, number[]>();
  for (const tx of expenses) {
    const arr = byCat.get(tx.category) ?? [];
    arr.push(tx.amount);
    byCat.set(tx.category, arr);
  }
  const anomalies: { tx: Transaction; zScore: number; catMean: number }[] = [];
  const cutoff14 = now.getTime() - 14 * DAY;
  for (const tx of expenses) {
    if (new Date(tx.date).getTime() < cutoff14) continue;
    const vals = byCat.get(tx.category) ?? [];
    if (vals.length < 5) continue;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    if (sd > 10) {
      const z = (tx.amount - mean) / sd;
      if (z >= 2.2) anomalies.push({ tx, zScore: Math.round(z * 10) / 10, catMean: safeRound(mean) });
    }
  }
  anomalies.sort((a, b) => b.zScore - a.zScore);

  const trackedNames = new Set(subscriptions.map((s) => s.name.toLowerCase()));
  const byMerchant = new Map<string, Transaction[]>();
  for (const tx of expenses) {
    if (!tx.merchant) continue;
    const k = tx.merchant.toLowerCase();
    if (trackedNames.has(k)) continue;
    const arr = byMerchant.get(tx.merchant) ?? [];
    arr.push(tx);
    byMerchant.set(tx.merchant, arr);
  }
  const recurringCandidates: RecurringCandidate[] = [];
  for (const [merchant, list] of byMerchant) {
    if (list.length < 3) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push((new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime()) / DAY);
    }
    const avgGap = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
    const avgAmt = list.reduce((a, t) => a + t.amount, 0) / list.length;
    const consistentAmt = list.every((t) => Math.abs(t.amount - avgAmt) / Math.max(1, avgAmt) < 0.25);
    if (consistentAmt && avgGap >= 24 && avgGap <= 36) {
      recurringCandidates.push({
        merchant,
        avgAmount: safeRound(avgAmt),
        avgGapDays: safeRound(avgGap),
        occurrences: list.length,
      });
    }
  }

  const txDaySet = new Set(transactions.map((t) => startOfDay(new Date(t.date)).getTime()));
  let streakDays = 0;
  let cursor = startOfDay(now).getTime();
  if (!txDaySet.has(cursor)) cursor -= DAY;
  while (txDaySet.has(cursor)) {
    streakDays++;
    cursor -= DAY;
  }

  // Count completed zero-spend days only from the user's earliest activity day this month
  const monthTxs = transactions.filter(inMonthUpToNow);
  let noSpendDaysThisMonth = 0;
  if (monthTxs.length > 0) {
    const earliestDay = monthTxs.reduce(
      (minD, t) => Math.min(minD, new Date(t.date).getDate()),
      now.getDate(),
    );
    const expDaySet = new Set(monthExpenses.map((t) => new Date(t.date).getDate()));
    for (let d = earliestDay; d < now.getDate(); d++) {
      if (!expDaySet.has(d)) noSpendDaysThisMonth++;
    }
  }

  const lastMt = expenses.find((t) =>
    /milk ?tea|coco|macao|gong cha|tiger sugar|chatime/i.test(`${t.merchant ?? ''} ${t.note ?? ''}`),
  );
  const mtDays = lastMt ? Math.floor((now.getTime() - new Date(lastMt.date).getTime()) / DAY) : 0;
  const totalSavedGoals = safeRound(goals.reduce((a, g) => a + g.saved, 0));

  const milestones = [
    { id: 'streak7', title: '7-Day Streak', desc: 'Log activity 7 days straight', earned: streakDays >= 7 },
    {
      id: 'mtmonk',
      title: 'Milk Tea Pause',
      desc: '5+ days without milk tea',
      earned: expenses.length >= 5 && (!lastMt || mtDays >= 5),
    },
    { id: 'saved5k', title: '5K Saved', desc: '₱5,000+ across savings goals', earned: totalSavedGoals >= 5000 },
    { id: 'nospend', title: 'Zero-Spend Day', desc: 'At least one ₱0 spend day this month', earned: noSpendDaysThisMonth >= 1 },
    { id: 'tracker', title: 'Consistent Logger', desc: 'Track 50+ entries', earned: transactions.length >= 50 },
  ];

  const hasExpenses = expenses.length > 0;
  const topRatio =
    hasExpenses && overallDowAvg > 0 ? Math.round((dowAvgs[bestDow] / overallDowAvg) * 10) / 10 : 0;

  return {
    topWeekday: {
      day: hasExpenses ? WEEKDAYS_LONG[bestDow] : 'None',
      avg: hasExpenses ? safeRound(dowAvgs[bestDow]) : 0,
      ratio: topRatio,
    },
    peakHour: {
      hour: peakH,
      label: hasExpenses && hourCounts[peakH] > 0 ? formatHour(peakH) : '—',
      count: hourCounts[peakH],
    },
    monthForecast,
    dailyAvg: safeRound(dailyAvg),
    anomalies: anomalies.slice(0, 3),
    recurringCandidates: recurringCandidates.slice(0, 3),
    streakDays,
    noSpendDaysThisMonth,
    milestones,
  };
}

export function funConversion(amount: number, seed = 0): FunConversion {
  const items = [
    { item: 'Chickenjoy buckets', unitPrice: 549 },
    { item: 'cups of milk tea', unitPrice: 135 },
    { item: 'jeepney rides', unitPrice: 13 },
    { item: 'iced coffees', unitPrice: 165 },
  ];
  const choice = items[seed % items.length];
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ...choice, count: 0, sentence: `0 ${choice.item}` };
  }
  const count = Math.max(1, Math.round(amount / choice.unitPrice));
  return {
    ...choice,
    count,
    sentence: `Roughly ${count.toLocaleString()} ${choice.item}`,
  };
}

export function healthStatusLabel(score: number): string {
  if (score >= 82) return 'Strong';
  if (score >= 62) return 'Steady';
  if (score >= 42) return 'Watch';
  return 'Tight';
}

export function arepRemark(
  personality: Personality,
  healthScore: number,
  topReminder: Reminder | undefined,
  streak: number,
): string {
  if (topReminder && topReminder.urgency === 'high') {
    if (personality === 'roast') return `${topReminder.title}. Clear this before any impulse orders.`;
    if (personality === 'nanay') return `Handle ${topReminder.title} first before anything else.`;
    return topReminder.title;
  }
  if (personality === 'roast') {
    if (healthScore >= 75) return `Score ${healthScore}/100. Rare disciplined streak — keep it going.`;
    if (healthScore >= 50) return `${healthScore}/100. Holding together, barely. Close your shopping cart.`;
    return `${healthScore}/100. Balance is taking hits — pause food delivery this week.`;
  }
  if (personality === 'nanay') {
    if (healthScore >= 75) return `Solid pace at ${healthScore}/100. Keep setting savings aside.`;
    if (healthScore >= 50) return `Watch the small expenses (${healthScore}/100). Cook at home when you can.`;
    return `${healthScore}/100 is getting tight. Cut non-essentials this week.`;
  }
  if (healthScore >= 80) return streak > 0 ? `Strong shape · ${streak}-day logging streak.` : 'Strong shape so far.';
  if (healthScore >= 55) return 'On pace and upcoming bills are covered.';
  return 'Balance is running lean against upcoming bills.';
}

export function computeWrapped(
  s: { transactions: Transaction[]; subscriptions: Subscription[]; loans: Loan[]; wallets: Wallet[] },
  year = new Date().getFullYear(),
): WrappedData {
  const yearTxs = s.transactions.filter((t) => new Date(t.date).getFullYear() === year);
  const expenses = yearTxs.filter((t) => t.kind === 'expense');
  const incomes = yearTxs.filter((t) => t.kind === 'income');

  const totalSpent = safeRound(expenses.reduce((a, t) => a + t.amount, 0));
  const totalIncome = safeRound(incomes.reduce((a, t) => a + t.amount, 0));
  const totalSaved = Math.max(0, totalIncome - totalSpent);

  const byMerch = new Map<string, { total: number; count: number }>();
  for (const t of expenses) {
    const k = t.merchant?.trim();
    if (!k) continue;
    const prev = byMerch.get(k) ?? { total: 0, count: 0 };
    byMerch.set(k, { total: prev.total + t.amount, count: prev.count + 1 });
  }
  const topMerchants = Array.from(byMerch.entries())
    .map(([name, v]) => ({ name, total: safeRound(v.total), count: v.count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const byCat = new Map<string, number>();
  for (const t of expenses) byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
  const topCatEntry = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1])[0];
  const topCategory = {
    name: topCatEntry?.[0] ?? 'None yet',
    total: safeRound(topCatEntry?.[1] ?? 0),
    share: totalSpent > 0 && topCatEntry ? Math.round((topCatEntry[1] / totalSpent) * 100) : 0,
    conversion: funConversion(topCatEntry?.[1] ?? 0, 0),
  };

  const byDay = new Map<string, { total: number; items: string[] }>();
  for (const t of expenses) {
    const d = new Date(t.date);
    if (Number.isNaN(d.getTime())) continue;
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const prev = byDay.get(k) ?? { total: 0, items: [] };
    prev.total += t.amount;
    if (t.merchant) prev.items.push(t.merchant);
    byDay.set(k, prev);
  }
  const bigDayEntry = Array.from(byDay.entries()).sort((a, b) => b[1].total - a[1].total)[0];
  const bigDate = bigDayEntry ? new Date(bigDayEntry[0] + 'T12:00:00') : null;
  const biggestDay = {
    date: bigDayEntry?.[0] ?? '',
    label: bigDate ? `${MONTHS_LONG[bigDate.getMonth()]} ${bigDate.getDate()}` : '—',
    total: safeRound(bigDayEntry?.[1].total ?? 0),
    highlights: Array.from(new Set(bigDayEntry?.[1].items ?? [])).slice(0, 3),
  };

  const hours = Array(24).fill(0);
  for (const t of expenses) {
    const d = new Date(t.date);
    if (!Number.isNaN(d.getTime())) hours[d.getHours()]++;
  }
  let peakH = 0;
  for (let h = 1; h < 24; h++) if (hours[h] > hours[peakH]) peakH = h;
  const hasExp = expenses.length > 0;
  const quip = hasExp ? 'Based on the time recorded for each expense.' : 'No expenses recorded.';

  const activeSubs = s.subscriptions.filter((x) => x.active);
  const subsYearly = safeRound(
    activeSubs.reduce(
      (a, x) => a + (x.cycle === 'yearly' ? x.amount : x.cycle === 'weekly' ? x.amount * 52 : x.amount * 12),
      0,
    ),
  );
  const now = new Date();
  const unusedSubs = activeSubs
    .filter((x) => x.lastUsed && (now.getTime() - new Date(x.lastUsed).getTime()) / DAY >= 45)
    .map((x) => x.name);

  const utangLent = safeRound(s.loans.filter((l) => l.direction === 'owed').reduce((a, l) => a + l.principal, 0));
  const utangBorrowed = safeRound(s.loans.filter((l) => l.direction === 'owe').reduce((a, l) => a + l.principal, 0));

  const mTotals = Array(12).fill(0);
  for (const t of expenses) {
    const d = new Date(t.date);
    if (!Number.isNaN(d.getTime())) mTotals[d.getMonth()] += t.amount;
  }
  const monthlyTotals = mTotals.map((total, i) => ({ month: MONTHS_LONG[i].slice(0, 3), total: safeRound(total) }));
  const nonZeroMonths = monthlyTotals.filter((m) => m.total > 0);
  const bestMonth = nonZeroMonths.length ? nonZeroMonths.reduce((a, b) => (b.total < a.total ? b : a)) : { month: '—', total: 0 };
  const worstMonth = nonZeroMonths.length ? nonZeroMonths.reduce((a, b) => (b.total > a.total ? b : a)) : { month: '—', total: 0 };

  const lateNightCount = expenses.filter((t) => {
    const h = new Date(t.date).getHours();
    return h >= 22 || h <= 3;
  }).length;
  const savingsRate = totalIncome > 0 ? (totalIncome - totalSpent) / totalIncome : 0;
  let personality = !hasExp
    ? {
        title: 'Fresh Slate',
        tag: 'NEW START',
        tagline: 'Your year in review builds automatically as you log.',
      }
    : {
        title: 'The Steady Planner',
        tag: 'BALANCED',
        tagline: 'Consistent habits without losing sight of your limits.',
      };

  if (hasExp && savingsRate >= 0.3) {
    personality = {
      title: 'The Quiet Saver',
      tag: 'HIGH SAVINGS',
      tagline: `Kept ${Math.round(savingsRate * 100)}% of your total income intact this year.`,
    };
  } else if (lateNightCount >= 35) {
    personality = {
      title: 'The Night Owl',
      tag: 'LATE ORDERS',
      tagline: `${lateNightCount} late-night expenses shaped your year.`,
    };
  } else if (topCategory.name === 'Food' && topCategory.share >= 35) {
    personality = {
      title: 'The Daily Foodie',
      tag: 'FOOD FIRST',
      tagline: `${topCategory.share}% of your spending went toward meals and coffee.`,
    };
  } else if (activeSubs.length >= 4) {
    personality = {
      title: 'The Subscriber',
      tag: 'RECURRING',
      tagline: `${activeSubs.length} active plans quietly adding up to ${peso(subsYearly)}/year.`,
    };
  }

  return {
    year,
    totalSpent,
    totalIncome,
    totalSaved,
    expenseCount: expenses.length,
    txCount: yearTxs.length,
    topMerchants,
    topCategory,
    biggestDay,
    peakHour: { hour: peakH, label: hasExp ? formatHour(peakH) : '—', count: hours[peakH], quip },
    subsYearly,
    subsCount: activeSubs.length,
    unusedSubs,
    utangLent,
    utangBorrowed,
    monthlyTotals,
    bestMonth,
    worstMonth,
    personality,
  };
}

export interface SmartObservation {
  id: string;
  title: string;
  detail: string;
  tag: string;
}

/**
 * Generates crisp, plain-English observations that reflect real logged data.
 * Returns an empty array when no transactions or subscriptions exist yet.
 */
export function getSmartObservations(
  s: {
    transactions: Transaction[];
    subscriptions: Subscription[];
    budgets: Budget[];
    goals: Goal[];
    monthlyBudget?: number;
  },
  now = new Date(),
): SmartObservation[] {
  const expenses = s.transactions.filter((t) => t.kind === 'expense');
  const out: SmartObservation[] = [];

  if (s.transactions.length === 0 && s.subscriptions.length === 0) {
    return out;
  }

  const habits = computeHabits(s.transactions, s.subscriptions, s.goals, now);

  // Distinct spending days required before claiming a weekday pattern
  const distinctExpDays = new Set(
    expenses.map((t) => {
      const d = new Date(t.date);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    }),
  ).size;

  if (distinctExpDays >= 2 && habits.topWeekday.avg > 0 && habits.topWeekday.ratio >= 1.2) {
    out.push({
      id: 'obs_day',
      tag: 'HABIT',
      title: `${habits.topWeekday.day}s cost ${habits.topWeekday.ratio}× your usual day`,
      detail: `Average ${peso(habits.topWeekday.avg)} on ${habits.topWeekday.day}s · peak activity around ${habits.peakHour.label}.`,
    });
  }

  const totalBudget = effectiveMonthlyBudget(s.monthlyBudget, s.budgets);
  if (totalBudget > 0 && habits.monthForecast > 0) {
    const diff = totalBudget - habits.monthForecast;
    out.push({
      id: 'obs_pace',
      tag: 'FORECAST',
      title:
        diff >= 0
          ? `On track to finish ${peso(diff)} under plan`
          : `At this pace, you'll exceed plan by ${peso(-diff)}`,
      detail: `Averaging ${peso(habits.dailyAvg)}/day · projected month-end ${peso(habits.monthForecast)}.`,
    });
  }

  const unused = s.subscriptions.find(
    (sub) => sub.active && sub.lastUsed && (now.getTime() - new Date(sub.lastUsed).getTime()) / DAY >= 45,
  );
  if (unused && unused.lastUsed) {
    const days = Math.floor((now.getTime() - new Date(unused.lastUsed).getTime()) / DAY);
    out.push({
      id: 'obs_sub',
      tag: 'SAVINGS',
      title: `${unused.name} has been quiet for ${days} days`,
      detail: `Pausing or cancelling it would free up ${peso(unused.amount * 12)}/year.`,
    });
  }

  if (habits.anomalies[0]) {
    const a = habits.anomalies[0];
    out.push({
      id: 'obs_anom',
      tag: 'UNUSUAL',
      title: `${a.tx.merchant || a.tx.category} (${peso(a.tx.amount)}) stood out`,
      detail: `Well above your usual ${peso(a.catMean)} average for ${a.tx.category}.`,
    });
  }

  const lateCount = expenses.filter((t) => {
    const h = new Date(t.date).getHours();
    return h >= 22 || h <= 3;
  }).length;
  if (lateCount >= 10) {
    out.push({
      id: 'obs_late',
      tag: 'PATTERN',
      title: `${lateCount} late-night expenses`,
      detail: 'Most impulse spending happens late — try a 10 PM pause.',
    });
  }

  // Early-stage honest observation as soon as the user logs their first real expenses
  if (out.length === 0 && expenses.length > 0) {
    const { start: monthStart, end: monthEnd } = monthBounds(now);
    const nowMs = now.getTime();
    const monthExp = expenses.filter((t) => {
      const ts = new Date(t.date).getTime();
      return ts >= monthStart && ts < monthEnd && ts <= nowMs;
    });
    const sample = monthExp.length > 0 ? monthExp : expenses;
    const byCat = new Map<string, { total: number; count: number }>();
    for (const tx of sample) {
      const prev = byCat.get(tx.category) ?? { total: 0, count: 0 };
      byCat.set(tx.category, { total: prev.total + tx.amount, count: prev.count + 1 });
    }
    const top = Array.from(byCat.entries()).sort((a, b) => b[1].total - a[1].total)[0];
    if (top) {
      const [cat, info] = top;
      out.push({
        id: 'obs_top_cat',
        tag: 'FOCUS',
        title: `${cat} leads your spending at ${peso(info.total)}`,
        detail: `${info.count} ${info.count === 1 ? 'entry' : 'entries'} logged${monthExp.length > 0 ? ' this month' : ''}.`,
      });
    }
  }

  return out.slice(0, 4);
}

function formatHour(h: number): string {
  const ap = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 || 12;
  return `${hr}:00 ${ap}`;
}

/**
 * Generates fresh, friendly conversational speech bubble lines for Eggy
 * based on the user's real wallets, spending, goals, bills, and loans.
 */
export function getEggySpeechLines(
  state: {
    wallets: Wallet[];
    transactions: Transaction[];
    loans: Loan[];
    subscriptions: Subscription[];
    bills: Bill[];
    goals: Goal[];
    profile: UserProfile;
    budgets: Budget[];
  },
  now = new Date(),
): string[] {
  const lines: string[] = [];
  const { wallets, transactions, loans, subscriptions, bills, goals, profile, budgets } = state;

  const expenses = transactions.filter((t) => t.kind === 'expense');
  const { start: monthStart, end: monthEnd } = monthBounds(now);
  const nowMs = now.getTime();
  const todayStart = startOfDay(now).getTime();
  const monthExpenses = expenses.filter((t) => {
    const ts = new Date(t.date).getTime();
    return ts >= monthStart && ts < monthEnd && ts <= nowMs;
  });
  const monthSpent = monthExpenses.reduce((a, t) => a + t.amount, 0);
  const todaySpent = expenses
    .filter((t) => {
      const ts = new Date(t.date).getTime();
      return ts >= todayStart && ts <= nowMs;
    })
    .reduce((a, t) => a + t.amount, 0);

  // 1. Top spending category
  const sampleExp = monthExpenses.length > 0 ? monthExpenses : expenses;
  if (sampleExp.length > 0) {
    const byCat = new Map<string, number>();
    for (const tx of sampleExp) {
      byCat.set(tx.category, (byCat.get(tx.category) ?? 0) + tx.amount);
    }
    const top = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1])[0];
    if (top) {
      lines.push(`${top[0]} is your top spend at ${peso(top[1])} so far.`);
    }
  }

  // 2. Monthly budget pace
  const monthlyBudget = effectiveMonthlyBudget(profile.monthlyBudget, budgets);
  if (monthlyBudget > 0) {
    const pct = Math.round((monthSpent / monthlyBudget) * 100);
    const left = monthlyBudget - monthSpent;
    if (left < 0) {
      lines.push(`Heads up — you're ${peso(Math.abs(left))} over this month's budget.`);
    } else if (pct >= 80) {
      lines.push(`Heads up — you're past ${pct}% of this month's budget.`);
    } else {
      lines.push(`${peso(left)} left in this month's budget — cruising nicely!`);
    }
  }

  // 3. Savings goal progress
  if (goals.length > 0) {
    const g = goals[0];
    const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    if (pct >= 100) {
      lines.push(`${g.name} hit 100% — amazing work!`);
    } else {
      lines.push(`${g.name} is ${pct}% there — keep going!`);
    }
  }

  // 4. Upcoming subscription or bill
  const upcomingSub = subscriptions
    .filter((s) => s.active)
    .find((s) => {
      const diff = Math.round((startOfDay(new Date(s.nextDue)).getTime() - todayStart) / DAY);
      return diff >= 0 && diff <= 10;
    });
  if (upcomingSub) {
    lines.push(`Quick reminder: ${upcomingSub.name} (${peso(upcomingSub.amount)}) is coming up.`);
  } else {
    const upcomingBill = bills.find((b) => {
      const due = nextBillDue(b, now);
      const diff = Math.round((startOfDay(due).getTime() - todayStart) / DAY);
      return diff >= 0 && diff <= 10;
    });
    if (upcomingBill) {
      lines.push(`Quick reminder: ${upcomingBill.name} (${peso(upcomingBill.amount)}) is due soon.`);
    }
  }

  // 5. Open loan / IOU
  const openLoan = loans.find((l) => !l.settled && l.principal - l.paid > 0);
  if (openLoan) {
    const rem = Math.max(0, openLoan.principal - openLoan.paid);
    if (openLoan.direction === 'owed') {
      lines.push(`${openLoan.person} still owes you ${peso(rem)}.`);
    } else {
      lines.push(`Heads up: ${peso(rem)} left to pay ${openLoan.person}.`);
    }
  }

  // 6. Multi-wallet tip
  const liquidWallets = wallets.filter((w) => w.type !== 'credit' && w.balance > 0);
  if (liquidWallets.length >= 2) {
    const topWallet = [...liquidWallets].sort((a, b) => b.balance - a.balance)[0];
    if (topWallet) {
      lines.push(`${topWallet.name} holds most of your balance right now.`);
    }
  }

  // 7. Today's spend check & friendly companion nudges
  if (transactions.length === 0) {
    lines.unshift(
      'Tap me! Or hit Log to add your first coffee.',
      'Tell me what you spent in plain Taglish anytime.',
      'You can edit my face anytime — tap Customize!',
    );
    lines.push('Zero entries today — staying disciplined!');
  } else {
    if (todaySpent === 0) {
      lines.push('Zero entries today — staying disciplined!');
    } else {
      lines.push(`${peso(todaySpent)} logged today — keeping things tidy!`);
    }
    lines.push(
      'You can edit my face anytime — tap Customize!',
      'Tell me what you spent in plain Taglish anytime.',
    );
  }

  return Array.from(new Set(lines));
}

export interface ContextualReactionEvent {
  kind: 'expense' | 'income' | 'transfer' | 'goal' | 'bill' | 'loan';
  amount: number;
  category?: string;
  merchant?: string;
  note?: string;
  remainingBudget?: number;
  monthlyBudget?: number;
}

/**
 * Generates a warm, witty, human one-liner reacting to what the user just logged.
 */
export function getContextualReaction(event: ContextualReactionEvent): string {
  const { kind, amount, category, merchant, note, remainingBudget, monthlyBudget } = event;

  if (kind === 'income') {
    return amount >= 10000 ? 'Fresh inflow! Solid cushion for the month.' : 'Fresh inflow! Solid cushion.';
  }
  if (kind === 'transfer') {
    return 'Clean move between accounts.';
  }
  if (kind === 'goal') {
    return 'Closer to your goal — proud of you!';
  }
  if (kind === 'bill') {
    return 'Bill cleared right on time.';
  }
  if (kind === 'loan') {
    return 'Clean slate — one less thing to track.';
  }

  const hay = `${merchant ?? ''} ${note ?? ''}`.toLowerCase();
  const isOverBudget = remainingBudget !== undefined && remainingBudget < 0;
  const isBigPurchase =
    amount >= 1500 ||
    (monthlyBudget !== undefined && monthlyBudget > 0 && amount / monthlyBudget >= 0.25);

  if (
    /coffee|sbux|starbucks|cafe|café|milk\s?tea|boba|kape|latte|espresso|matcha|zus|pickup\s?coffee|bo'?s|tim\s?hortons|coco|macao|gong\s?cha|chatime|tiger\s?sugar/i.test(
      hay,
    )
  ) {
    if (isOverBudget) return 'Kape secured — let’s keep the rest of the week light.';
    if (/kape|milk\s?tea|boba|coco|macao/i.test(hay)) return 'Kape secured. Back to saving!';
    return 'Caffeine funded — smooth pace today.';
  }

  if (isBigPurchase) {
    return isOverBudget
      ? 'Big move logged — that puts us over plan, so let’s coast light.'
      : 'Big move logged — we can cruise lighter tomorrow.';
  }

  if (category === 'Food') {
    return isOverBudget
      ? 'Good meal logged — let’s balance it out tomorrow.'
      : 'Good meal logged — still watching your pace.';
  }

  if (
    category === 'Transport' ||
    /grab|angkas|joyride|move\s?it|jeep|mrt|lrt|bus|commute|taxi|gas|fuel|parking|toll/i.test(hay)
  ) {
    return 'Safe travels — commute logged.';
  }

  if (category === 'Groceries') return 'Stocked up — groceries logged.';
  if (category === 'Bills') return 'Bill cleared right on time.';
  if (category === 'Subscriptions') return 'Subscription logged — keeping an eye on renewals.';
  if (category === 'Shopping') return 'Treat logged — keeping tabs on the pace.';
  if (category === 'Load & Data') return 'Load topped up — staying connected.';
  if (category === 'Health') return 'Health first — logged and tracked.';
  if (category === 'Education') return 'Investing in yourself — nicely logged.';
  if (category === 'Entertainment') return 'Well-earned break — logged cleanly.';
  if (category === 'Personal Care') return 'Self-care logged — looking sharp.';
  if (category === 'Gifts & Family') return 'Thoughtful spend — logged for you.';

  if (isOverBudget) return 'Logged — budget’s tight now, let’s cruise easy.';
  if (monthlyBudget !== undefined && monthlyBudget > 0 && remainingBudget !== undefined) {
    return `Logged cleanly — ${peso(Math.max(0, remainingBudget))} left in this month’s plan.`;
  }
  return 'Logged cleanly — keeping your money tidy.';
}
