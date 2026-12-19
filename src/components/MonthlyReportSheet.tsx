import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, catIcon, themedStyles } from '../theme';
import { effectiveMonthlyBudget } from '../utils/budget';
import { MONTHS_LONG } from '../utils/format';
import { useNow } from '../utils/useNow';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

// Re-exported from format for convenience
import { peso } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { Sheet } from './Sheet';

function monthRange(year: number, month: number) {
  const start = new Date(year, month, 1).getTime();
  const end = new Date(year, month + 1, 1).getTime();
  return { start, end };
}

export const MonthlyReportSheet: React.FC<Props> = ({ visible, onClose }) => {
  const transactions = usePipStore((s) => s.transactions);
  const profile = usePipStore((s) => s.profile);
  const budgets = usePipStore((s) => s.budgets);
  const [offset, setOffset] = useState(0);
  const now = useNow();

  useEffect(() => {
    if (visible) setOffset(0);
  }, [visible]);
  const selected = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const isCurrentMonth = offset === 0;

  const report = useMemo(() => {
    const baseRange = monthRange(year, month);
    const range = isCurrentMonth
      ? { start: baseRange.start, end: Math.min(baseRange.end, now.getTime() + 1) }
      : baseRange;
    const prev = new Date(year, month - 1, 1);
    const prevRange = monthRange(prev.getFullYear(), prev.getMonth());

    const inRange = (iso: string, r: { start: number; end: number }) => {
      const t = new Date(iso).getTime();
      return t >= r.start && t < r.end;
    };

    let income = 0;
    let spent = 0;
    let prevIncome = 0;
    let prevSpent = 0;
    const catTotals = new Map<string, number>();
    const merchantTotals = new Map<string, { total: number; count: number }>();
    const spendDays = new Set<number>();
    let count = 0;

    for (const tx of transactions) {
      if (tx.kind !== 'expense' && tx.kind !== 'income') continue;
      const cur = inRange(tx.date, range);
      const old = inRange(tx.date, prevRange);
      if (!cur && !old) continue;
      if (cur) {
        count += 1;
        if (tx.kind === 'income') income += tx.amount;
        else {
          spent += tx.amount;
          spendDays.add(new Date(tx.date).getDate());
          catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount);
          const mName = (tx.merchant || tx.category).trim();
          const prevM = merchantTotals.get(mName) ?? { total: 0, count: 0 };
          merchantTotals.set(mName, { total: prevM.total + tx.amount, count: prevM.count + 1 });
        }
      }
      if (old) {
        if (tx.kind === 'income') prevIncome += tx.amount;
        else prevSpent += tx.amount;
      }
    }

    const categories = Array.from(catTotals.entries())
      .map(([name, total]) => ({
        name,
        total,
        share: spent > 0 ? total / spent : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const merchants = Array.from(merchantTotals.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const elapsedDays = isCurrentMonth ? Math.min(daysInMonth, now.getDate()) : daysInMonth;
    const dailyAvg = elapsedDays > 0 ? spent / elapsedDays : 0;
    const projected = dailyAvg * daysInMonth;
    const net = income - spent;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : null;

    const spentDelta =
      prevSpent > 0 ? Math.round(((spent - prevSpent) / prevSpent) * 100) : null;
    const incomeDelta =
      prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null;

    return {
      income,
      spent,
      net,
      prevIncome,
      prevSpent,
      categories,
      merchants,
      dailyAvg,
      projected,
      savingsRate,
      spentDelta,
      incomeDelta,
      count,
      daysInMonth,
      noSpendDays: Math.max(0, elapsedDays - spendDays.size),
    };
  }, [transactions, year, month, isCurrentMonth, now]);

  const effectiveBudget = useMemo(
    () => effectiveMonthlyBudget(profile.monthlyBudget, budgets),
    [profile, budgets],
  );

  const budgetPct = effectiveBudget > 0 ? Math.round((report.spent / effectiveBudget) * 100) : null;
  const budgetColor =
    budgetPct === null ? C.ink3 : budgetPct >= 100 ? C.danger : budgetPct >= 80 ? C.warn : C.accent;

  const shiftMonth = (delta: number) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    setOffset((v) => Math.min(0, v + delta));
  };

  const formatDelta = (delta: number | null, invert = false) => {
    if (delta === null) return { text: 'No prior month data', color: C.ink3 };
    const good = invert ? delta <= 0 : delta >= 0;
    return {
      text: `${delta > 0 ? '+' : ''}${delta}% vs last month`,
      color: delta === 0 ? C.ink2 : good ? C.accentDeep : C.warn,
    };
  };
  const incomeDelta = formatDelta(report.incomeDelta);
  const spentDelta = formatDelta(report.spentDelta, true);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Monthly report"
      subtitle="Where your money went, and how it compares"
      full
    >
      <View style={styles.monthNav}>
        <Pressable
          onPress={() => shiftMonth(-1)}
          style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <ArepIcon name="back" size={15} color={C.ink} />
        </Pressable>
        <Text style={styles.monthLabel}>
          {MONTHS_LONG[month]} {year}
        </Text>
        <Pressable
          onPress={() => shiftMonth(1)}
          disabled={isCurrentMonth}
          style={({ pressed }) => [styles.navBtn, pressed && styles.pressed, isCurrentMonth && { opacity: 0.35 }]}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: isCurrentMonth }}
        >
          <ArepIcon name="forward" size={15} color={C.ink} />
        </Pressable>
      </View>

      {report.count === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No income or expenses</Text>
          <Text style={styles.emptySub}>
            Nothing was logged for {MONTHS_LONG[month]}. Transfers and goal moves don't count as
            spending, so they stay out of this report.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.netCard}>
            <Text style={styles.netEyebrow}>{report.net >= 0 ? 'Net saved' : 'Net overspend'}</Text>
            <Text style={[styles.netValue, TABULAR, { color: report.net >= 0 ? C.accentDeep : C.danger }]}>
              {report.net > 0 ? '+' : ''}
              {peso(report.net)}
            </Text>
            <Text style={styles.netMeta}>
              {report.count} {report.count === 1 ? 'entry' : 'entries'} this month
              {report.savingsRate !== null ? ` · ${report.savingsRate}% savings rate` : ''}
            </Text>
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLbl}>Income</Text>
              <Text style={[styles.statVal, TABULAR, { color: C.accentDeep }]} numberOfLines={1}>
                {peso(report.income)}
              </Text>
              <Text style={[styles.statDelta, { color: incomeDelta.color }]}>{incomeDelta.text}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLbl}>Spent</Text>
              <Text style={[styles.statVal, TABULAR]} numberOfLines={1}>
                {peso(report.spent)}
              </Text>
              <Text style={[styles.statDelta, { color: spentDelta.color }]}>{spentDelta.text}</Text>
            </View>
          </View>

          <View style={styles.insightRow}>
            <View style={styles.insightCard}>
              <Text style={styles.insightLbl}>{isCurrentMonth ? 'Daily average' : 'Avg / day'}</Text>
              <Text style={[styles.insightVal, TABULAR]}>{peso(report.dailyAvg)}</Text>
            </View>
            <View style={styles.insightCard}>
              <Text style={styles.insightLbl}>
                {isCurrentMonth ? 'Projected spend' : 'No-spend days'}
              </Text>
              <Text style={[styles.insightVal, TABULAR]}>
                {isCurrentMonth ? peso(report.projected) : report.noSpendDays}
              </Text>
            </View>
          </View>

          {effectiveBudget > 0 && budgetPct !== null && (
            <View style={styles.budgetCard}>
              <View style={styles.budgetHeader}>
                <Text style={styles.budgetTitle}>Monthly budget</Text>
                <Text style={[styles.budgetPct, TABULAR, { color: budgetColor }]}>{budgetPct}% used</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.min(100, Math.max(0, budgetPct))}%`, backgroundColor: budgetColor },
                  ]}
                />
              </View>
              <Text style={styles.budgetFoot}>
                {budgetPct >= 100
                  ? `${peso(report.spent - effectiveBudget)} over ${peso(effectiveBudget)}`
                  : `${peso(effectiveBudget - report.spent)} left of ${peso(effectiveBudget)}`}
              </Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>Spending by category</Text>
          {report.categories.length === 0 ? (
            <Text style={styles.muted}>No expenses recorded this month.</Text>
          ) : (
            <View style={styles.catList}>
              {report.categories.map((cat) => {
                const ci = catIcon(cat.name);
                return (
                  <View key={cat.name} style={styles.catRow}>
                    <View style={styles.catTop}>
                      <View style={styles.catNameRow}>
                        <View style={[styles.catDot, { backgroundColor: ci.color }]} />
                        <Text style={styles.catName}>{cat.name}</Text>
                      </View>
                      <Text style={[styles.catAmt, TABULAR]}>
                        {peso(cat.total)}{' '}
                        <Text style={styles.catPct}>{Math.round(cat.share * 100)}%</Text>
                      </Text>
                    </View>
                    <View style={styles.catTrack}>
                      <View
                        style={[
                          styles.catFill,
                          { width: `${Math.max(2, Math.round(cat.share * 100))}%`, backgroundColor: ci.color },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {report.merchants.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Top spending spots</Text>
              <View style={styles.merchantList}>
                {report.merchants.map((m, idx) => (
                  <View key={m.name} style={[styles.merchantRow, idx > 0 && styles.merchantDiv]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.merchantName} numberOfLines={1}>
                        {m.name}
                      </Text>
                      <Text style={styles.merchantMeta}>
                        {m.count} {m.count === 1 ? 'entry' : 'entries'}
                      </Text>
                    </View>
                    <Text style={[styles.merchantAmt, TABULAR]}>{peso(m.total)}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontFamily: F.bold, fontSize: 16, color: C.ink },
  emptyBox: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  emptySub: { fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: C.ink2, textAlign: 'center', marginTop: 4 },
  netCard: {
    backgroundColor: C.obsidian,
    borderRadius: 20,
    padding: 18,
  },
  netEyebrow: { fontFamily: F.medium, fontSize: 12, color: '#9BA8A2', letterSpacing: 0.2 },
  netValue: { fontFamily: F.bold, fontSize: 34, letterSpacing: -0.9, marginTop: 3 },
  netMeta: { fontFamily: F.regular, fontSize: 12.5, color: '#B8C4BF', marginTop: 4 },
  statGrid: { flexDirection: 'row', gap: 10, marginTop: 10 },
  statCard: {
    flex: 1,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 13,
  },
  statLbl: { fontFamily: F.medium, fontSize: 11.5, color: C.ink3 },
  statVal: { fontFamily: F.bold, fontSize: 18, color: C.ink, marginTop: 3, letterSpacing: -0.3 },
  statDelta: { fontFamily: F.medium, fontSize: 11, color: C.ink3, marginTop: 3 },
  insightRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  insightCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 12,
  },
  insightLbl: { fontFamily: F.medium, fontSize: 11.5, color: C.ink3 },
  insightVal: { fontFamily: F.semi, fontSize: 14.5, color: C.ink, marginTop: 2 },
  budgetCard: {
    marginTop: 12,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 14,
  },
  budgetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  budgetTitle: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  budgetPct: { fontFamily: F.bold, fontSize: 12.5 },
  track: { height: 7, borderRadius: 4, backgroundColor: C.recessed, overflow: 'hidden', marginTop: 9 },
  fill: { height: '100%', borderRadius: 4 },
  budgetFoot: { fontFamily: F.regular, fontSize: 12, color: C.ink2, marginTop: 7 },
  sectionTitle: {
    fontFamily: F.bold,
    fontSize: 16,
    color: C.ink,
    marginTop: 22,
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  muted: { fontFamily: F.regular, fontSize: 13, color: C.ink2 },
  catList: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 14,
    gap: 14,
  },
  catRow: { gap: 7 },
  catTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catName: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  catAmt: { fontFamily: F.bold, fontSize: 13, color: C.ink },
  catPct: { fontFamily: F.medium, color: C.ink3, fontSize: 12 },
  catTrack: { height: 6, borderRadius: 3, backgroundColor: C.recessed, overflow: 'hidden' },
  catFill: { height: '100%', borderRadius: 3 },
  merchantList: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  merchantRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  merchantDiv: { borderTopWidth: 1, borderTopColor: C.border },
  merchantName: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  merchantMeta: { fontFamily: F.regular, fontSize: 11.5, color: C.ink3, marginTop: 2 },
  merchantAmt: { fontFamily: F.bold, fontSize: 13.5, color: C.ink },
  pressed: { opacity: 0.6 },
});
