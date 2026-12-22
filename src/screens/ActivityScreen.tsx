import * as Haptics from 'expo-haptics';
import React, { useDeferredValue, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArepIcon } from '../components/ArepIcons';
import { BankLogo } from '../components/BankLogo';
import { ArepLogo } from '../components/BrandMark';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { Transaction } from '../types';
import { DAY, dayLabel, monthBounds, peso, startOfDay, timeLabel } from '../utils/format';
import { useNow } from '../utils/useNow';

interface Props {
  onSelectTx: (tx: Transaction) => void;
  onQuickAdd: () => void;
  onOpenReport?: () => void;
}

type KindFilter = 'all' | 'expense' | 'income' | 'transfer';
type DateRange = 'all' | 'month' | 'week' | 'today';
type SortMode = 'newest' | 'highest';

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

const KIND_TABS: { id: KindFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
  { id: 'transfer', label: 'Transfers' },
];

const DATE_RANGES: { id: DateRange; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'today', label: 'Today' },
];

export const ActivityScreen: React.FC<Props> = ({ onSelectTx, onQuickAdd, onOpenReport }) => {
  const transactions = usePipStore((s) => s.transactions);
  const wallets = usePipStore((s) => s.wallets);
  const darkMode = usePipStore((s) => s.darkMode);
  const primaryBtnBg = darkMode ? '#168053' : C.accent;
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [q, setQ] = useState('');
  const deferredQ = useDeferredValue(q);
  const [limit, setLimit] = useState(35);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const insets = useSafeAreaInsets();
  const now = useNow();

  const filtered = useMemo(() => {
    const s = deferredQ.trim().toLowerCase();
    const todayStart = startOfDay(now).getTime();
    const nowMs = now.getTime();
    const weekStart = todayStart - 6 * DAY;
    const { start: monthStart, end: monthEnd } = monthBounds(now);

    const list = transactions.filter((t) => {
      if (kindFilter !== 'all' && t.kind !== kindFilter) return false;
      if (walletFilter !== 'all' && t.walletId !== walletFilter && t.toWalletId !== walletFilter) return false;

      if (dateRange !== 'all') {
        const ts = new Date(t.date).getTime();
        if (ts > nowMs) return false;
        if (dateRange === 'today' && ts < todayStart) return false;
        if (dateRange === 'week' && ts < weekStart) return false;
        if (dateRange === 'month' && (ts < monthStart || ts >= monthEnd)) return false;
      }

      if (!s) return true;
      const wName = walletMap.get(t.walletId)?.name ?? '';
      const toWName = t.toWalletId ? walletMap.get(t.toWalletId)?.name ?? '' : '';
      return (
        (t.merchant ?? '').toLowerCase().includes(s) ||
        t.category.toLowerCase().includes(s) ||
        (t.person ?? '').toLowerCase().includes(s) ||
        (t.note ?? '').toLowerCase().includes(s) ||
        wName.toLowerCase().includes(s) ||
        toWName.toLowerCase().includes(s)
      );
    });

    if (sortBy === 'highest') {
      return [...list].sort((a, b) => b.amount - a.amount);
    }
    return list;
  }, [transactions, kindFilter, walletFilter, dateRange, sortBy, deferredQ, walletMap, now]);

  const summary = useMemo(() => {
    let spent = 0;
    let received = 0;
    for (const tx of filtered) {
      if (tx.kind === 'expense') spent += tx.amount;
      else if (tx.kind === 'income') received += tx.amount;
    }
    return { spent, received, net: received - spent };
  }, [filtered]);

  const grouped = useMemo(() => {
    const slice = filtered.slice(0, limit);
    if (sortBy === 'highest') {
      return slice.length > 0 ? [{ label: 'Highest amount', items: slice }] : [];
    }
    const out: { label: string; items: Transaction[] }[] = [];
    for (const tx of slice) {
      const lbl = dayLabel(tx.date, now);
      const last = out[out.length - 1];
      if (last && last.label === lbl) last.items.push(tx);
      else out.push({ label: lbl, items: [tx] });
    }
    return out;
  }, [filtered, limit, now, sortBy]);

  const hasActiveFilter =
    kindFilter !== 'all' || walletFilter !== 'all' || dateRange !== 'all' || q.trim().length > 0;

  const clearFilters = () => {
    setKindFilter('all');
    setWalletFilter('all');
    setDateRange('all');
    setSortBy('newest');
    setQ('');
    setLimit(35);
  };

  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <View style={styles.topBarActions}>
          {onOpenReport && (
            <Pressable
              onPress={onOpenReport}
              style={({ pressed }) => [
                styles.reportBtn,
                { backgroundColor: C.surface, borderColor: C.border },
                pressed && styles.pressed,
              ]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Open monthly report"
            >
              <Text style={styles.reportBtnTxt}>Report</Text>
            </Pressable>
          )}
          <Pressable
            onPress={onQuickAdd}
            style={({ pressed }) => [styles.addBtn, { backgroundColor: primaryBtnBg }, pressed && styles.pressed]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Add transaction"
          >
            <ArepIcon name="plus" size={14} color="#FFFFFF" />
            <Text style={styles.addTxt}>Log</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.controls}>
        {/* Search Input */}
        <View style={[styles.searchWrap, { backgroundColor: C.surface, borderColor: C.border }]}>
          <ArepIcon name="search" size={16} color={C.ink3} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search coffee, GCash, Grab..."
            placeholderTextColor={C.ink3}
            style={[styles.searchInput, webNoOutline]}
          />
          {q.length > 0 && (
            <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel="Clear search" accessibilityRole="button">
              <ArepIcon name="close" size={15} color={C.ink3} />
            </Pressable>
          )}
        </View>

        {/* Single-Row Type Underline Tabs (ZERO pill-on-pills) */}
        <View style={[styles.filterRow, { borderBottomColor: C.border }]}>
          {KIND_TABS.map((tab) => {
            const on = kindFilter === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setKindFilter(tab.id);
                  setLimit(35);
                }}
                style={[styles.filterTab, on && { borderBottomColor: C.accent }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.filterTxt, on && styles.filterTxtOn]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Compact Account Filter Bar with Mini Bank Logos */}
        {wallets.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.accountFilterRow}
          >
            <Pressable
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                setWalletFilter('all');
              }}
              style={[
                styles.accountChip,
                { borderColor: C.border, backgroundColor: C.surface },
                walletFilter === 'all' && { borderColor: C.accent, backgroundColor: C.accentTint },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: walletFilter === 'all' }}
            >
              <Text
                style={[
                  styles.accountChipTxt,
                  walletFilter === 'all' && { fontFamily: F.bold, color: C.accentDeep },
                ]}
              >
                All accounts
              </Text>
            </Pressable>
            {wallets.map((w) => {
              const on = walletFilter === w.id;
              return (
                <Pressable
                  key={w.id}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    setWalletFilter(on ? 'all' : w.id);
                    setLimit(35);
                  }}
                  style={[
                    styles.accountChip,
                    { borderColor: C.border, backgroundColor: C.surface },
                    on && { borderColor: C.accent, backgroundColor: C.accentTint },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <BankLogo name={w.name} color={w.color} size={16} rounded={5} />
                  <Text style={[styles.accountChipTxt, on && { fontFamily: F.bold, color: C.accentDeep }]}>
                    {w.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Date Range + Sort Bar */}
        <View style={styles.metaFilterRow}>
          <View style={styles.dateRow}>
            {DATE_RANGES.map((d) => {
              const on = dateRange === d.id;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    setDateRange(d.id);
                    setLimit(35);
                  }}
                  style={[styles.dateChip, on && { backgroundColor: C.accentTint }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.dateChipTxt, on && { fontFamily: F.bold, color: C.accentDeep }]}>
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              setSortBy((s) => (s === 'newest' ? 'highest' : 'newest'));
            }}
            style={({ pressed }) => [
              styles.sortToggle,
              { borderColor: C.border, backgroundColor: C.surface },
              pressed && styles.pressed,
            ]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Sort by ${sortBy === 'newest' ? 'newest' : 'highest amount'}. Switch to ${sortBy === 'newest' ? 'highest amount' : 'newest'}`}
          >
            <Text style={styles.sortToggleTxt}>
              {sortBy === 'newest' ? 'Newest' : 'Highest'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 78 + insets.bottom }]}
      >
        {/* Live Filtered Summary Strip (when entries exist) */}
        {transactions.length > 0 && filtered.length > 0 && (
          <View style={[styles.summaryStrip, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLbl}>Spent</Text>
              <Text style={[styles.summaryVal, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
                {peso(summary.spent)}
              </Text>
            </View>
            <View style={[styles.summaryDiv, { backgroundColor: C.border }]} />
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLbl}>Received</Text>
              <Text
                style={[styles.summaryVal, TABULAR, { color: C.accentDeep }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {peso(summary.received)}
              </Text>
            </View>
            <View style={[styles.summaryDiv, { backgroundColor: C.border }]} />
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLbl}>Net</Text>
              <Text
                style={[
                  styles.summaryVal,
                  TABULAR,
                  { color: summary.net >= 0 ? C.accentDeep : C.ink },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {summary.net > 0 ? '+' : ''}
                {peso(summary.net)}
              </Text>
            </View>
          </View>
        )}

        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No activity yet</Text>
            <Text style={styles.emptySub}>
              Your transactions will appear here by date.
            </Text>
            <View style={styles.emptyCtaRow}>
              <Pressable
                onPress={onQuickAdd}
                style={({ pressed }) => [styles.emptyCta, { backgroundColor: primaryBtnBg }, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.emptyCtaTxt}>Add transaction</Text>
              </Pressable>
            </View>
          </View>
        ) : grouped.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTxt}>No matching activity.</Text>
            {hasActiveFilter && (
              <Pressable
                onPress={clearFilters}
                style={({ pressed }) => [{ marginTop: 10 }, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={[styles.resetFilterTxt, { color: C.accentDeep }]}>Clear filters</Text>
              </Pressable>
            )}
          </View>
        ) : (
          grouped.map((g) => (
            <View key={g.label} style={styles.daySection}>
              <View style={[styles.dayHdrRow, { borderBottomColor: C.border }]}>
                <Text style={styles.dayHdr}>{g.label.toUpperCase()}</Text>
                <Text style={styles.dayCount}>{g.items.length}</Text>
              </View>
              <View>
                {g.items.map((tx, idx) => {
                  const w = walletMap.get(tx.walletId);
                  const toW = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
                  const timePart = sortBy === 'highest' ? dayLabel(tx.date, now) : timeLabel(tx.date);
                  return (
                    <Pressable
                      key={tx.id}
                      onPress={() => onSelectTx(tx)}
                      style={({ pressed }) => [
                        styles.row,
                        idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                        pressed && styles.rowPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${tx.merchant || tx.category}, ${peso(tx.amount)}`}
                    >
                      <BankLogo name={w?.name ?? tx.category} color={w?.color} size={36} rounded={11} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.title} numberOfLines={1}>
                          {tx.merchant || tx.category}
                        </Text>
                        <Text style={styles.meta} numberOfLines={1}>
                          {tx.kind === 'transfer' && toW
                            ? `${w?.name ?? 'Account'} → ${toW.name} · ${timePart}`
                            : `${tx.category} · ${w?.name ?? 'Account'} · ${timePart}`}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.amt,
                          TABULAR,
                          { color: tx.kind === 'income' ? C.accentDeep : C.ink },
                        ]}
                      >
                        {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                        {peso(tx.amount)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))
        )}

        {filtered.length > limit && (
          <Pressable
            onPress={() => setLimit((n) => n + 40)}
            style={({ pressed }) => [styles.moreBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.moreTxt}>Show older ({filtered.length - limit} more)</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
};

const styles = themedStyles({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 10,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnPressed: { backgroundColor: C.accentDeep },
  topBarActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reportBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  reportBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  addTxt: { fontFamily: F.bold, fontSize: 13, color: '#FFFFFF' },
  controls: { paddingHorizontal: 20, marginBottom: 4 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    marginBottom: 8,
  },
  searchInput: { flex: 1, fontFamily: F.medium, fontSize: 14, color: C.ink, padding: 0 },
  filterRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    gap: 20,
  },
  filterTab: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  filterTabOn: { borderBottomColor: C.accent },
  filterTxt: { fontFamily: F.medium, fontSize: 13.5, color: C.ink3 },
  filterTxtOn: { fontFamily: F.bold, color: C.ink },

  accountFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingTop: 11,
    paddingBottom: 2,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  accountChipOn: {
    borderColor: C.accent,
    backgroundColor: C.accentTint,
  },
  accountChipTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2 },
  accountChipTxtOn: { fontFamily: F.bold, color: C.accentDeep },

  metaFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 9,
    paddingBottom: 4,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  dateChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: C.mist,
  },
  dateChipOn: {
    backgroundColor: C.accentTint,
  },
  dateChipTxt: { fontFamily: F.medium, fontSize: 12, color: C.ink2 },
  dateChipTxtOn: { fontFamily: F.bold, color: C.accentDeep },

  sortToggle: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  sortToggleTxt: { fontFamily: F.semi, fontSize: 12, color: C.ink },

  scroll: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 112 },

  /* Filtered Summary Strip */
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 18,
  },
  summaryCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  summaryDiv: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: C.border,
  },
  summaryLbl: {
    fontFamily: F.medium,
    fontSize: 11,
    color: C.ink3,
  },
  summaryVal: {
    fontFamily: F.bold,
    fontSize: 14,
    color: C.ink,
    marginTop: 2,
  },

  daySection: { marginBottom: 20 },
  dayHdrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 2,
  },
  dayHdr: { fontFamily: F.bold, fontSize: 11, color: C.ink3, letterSpacing: 0.9 },
  dayCount: { fontFamily: F.medium, fontSize: 11.5, color: C.ink3 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 12 },
  rowPressed: { opacity: 0.65 },
  pressed: { opacity: 0.6 },
  title: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  meta: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  amt: { fontFamily: F.bold, fontSize: 15 },

  emptyCard: {
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 16,
    padding: 18,
    alignItems: 'flex-start',
    marginTop: 6,
  },
  emptyTitle: { fontFamily: F.semi, fontSize: 16, color: C.ink },
  emptySub: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 19.5, color: C.ink2, marginTop: 4 },
  emptyCtaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  emptyCta: {
    backgroundColor: C.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyCtaTxt: { fontFamily: F.bold, fontSize: 13.5, color: '#FFFFFF' },

  emptyBox: { paddingVertical: 44, alignItems: 'center' },
  emptyTxt: { fontFamily: F.medium, fontSize: 14, color: C.ink3 },
  resetFilterTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.accentDeep },
  moreBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  moreTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink2 },
});
