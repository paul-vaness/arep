import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArepLogo } from '../components/BrandMark';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, catIcon } from '../theme';
import type { Transaction } from '../types';
import { dayLabel, peso, timeLabel } from '../utils/format';

interface Props {
  onSelectTx: (tx: Transaction) => void;
  onQuickAdd: () => void;
}

export const ActivityScreen: React.FC<Props> = ({ onSelectTx, onQuickAdd }) => {
  const { transactions, wallets } = usePipStore();
  const [filter, setFilter] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(30);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const now = new Date();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filter !== 'all' && t.kind !== filter) return false;
      if (!s) return true;
      return (
        (t.merchant ?? '').toLowerCase().includes(s) ||
        t.category.toLowerCase().includes(s) ||
        (t.person ?? '').toLowerCase().includes(s)
      );
    });
  }, [transactions, filter, q]);

  const grouped = useMemo(() => {
    const out: { label: string; items: Transaction[] }[] = [];
    for (const tx of filtered.slice(0, limit)) {
      const lbl = dayLabel(tx.date, now);
      const last = out[out.length - 1];
      if (last && last.label === lbl) last.items.push(tx);
      else out.push({ label: lbl, items: [tx] });
    }
    return out;
  }, [filtered, limit, now]);

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <ArepLogo size={26} />
        <Pressable onPress={onQuickAdd} style={styles.addBtn}>
          <Feather name="plus" size={16} color="#FFFFFF" />
          <Text style={styles.addTxt}>Log</Text>
        </Pressable>
      </View>

      <View style={styles.controls}>
        <View style={styles.searchWrap}>
          <Feather name="search" size={16} color={C.ink3} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search merchants, people, categories"
            placeholderTextColor={C.ink3}
            style={styles.searchInput}
          />
          {q.length > 0 && (
            <Pressable onPress={() => setQ('')}>
              <Feather name="x" size={15} color={C.ink3} />
            </Pressable>
          )}
        </View>

        <View style={styles.filterRow}>
          {(['all', 'expense', 'income', 'transfer'] as const).map((f) => {
            const on = filter === f;
            return (
              <Pressable key={f} onPress={() => { setFilter(f); setLimit(30); }} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>
                  {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {grouped.map((g) => (
          <View key={g.label} style={{ marginBottom: 16 }}>
            <Text style={styles.dayHdr}>{g.label}</Text>
            <View style={styles.dayBlock}>
              {g.items.map((tx, idx) => {
                const ci = catIcon(tx.category);
                const w = walletMap.get(tx.walletId);
                return (
                  <Pressable key={tx.id} onPress={() => onSelectTx(tx)} style={[styles.row, idx > 0 && styles.rowDiv]}>
                    <View style={styles.iconCircle}>
                      <Feather name={ci.icon} size={16} color={ci.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title} numberOfLines={1}>
                        {tx.merchant || tx.category}
                      </Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {tx.category} · {w?.name ?? 'Wallet'} · {timeLabel(tx.date)}
                      </Text>
                    </View>
                    <Text style={[styles.amt, TABULAR, { color: tx.kind === 'income' ? C.accent : C.ink }]}>
                      {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                      {peso(tx.amount)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        {filtered.length > limit && (
          <Pressable onPress={() => setLimit((n) => n + 40)} style={styles.moreBtn}>
            <Text style={styles.moreTxt}>Show older ({filtered.length - limit} more)</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 10 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.obsidian, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 18 },
  addTxt: { fontFamily: F.semi, fontSize: 13, color: '#FFFFFF' },
  controls: { paddingHorizontal: 22, gap: 10, marginBottom: 12 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.mist, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16 },
  searchInput: { flex: 1, fontFamily: F.medium, fontSize: 14, color: C.ink, padding: 0 },
  filterRow: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: C.mist },
  chipOn: { backgroundColor: C.obsidian },
  chipTxt: { fontFamily: F.medium, fontSize: 12.5, color: C.ink2 },
  chipTxtOn: { fontFamily: F.semi, color: '#FFFFFF' },
  scroll: { paddingHorizontal: 22, paddingBottom: 112 },
  dayHdr: { fontFamily: F.semi, fontSize: 12.5, color: C.ink3, marginBottom: 8, marginLeft: 2 },
  dayBlock: { backgroundColor: C.mist, borderRadius: 20, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 12 },
  rowDiv: { borderTopWidth: 1, borderTopColor: '#E9EEEC' },
  iconCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  meta: { fontFamily: F.regular, fontSize: 12, color: C.ink2, marginTop: 1 },
  amt: { fontFamily: F.bold, fontSize: 15 },
  moreBtn: { backgroundColor: C.mist, paddingVertical: 12, borderRadius: 16, alignItems: 'center' },
  moreTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink2 },
});
