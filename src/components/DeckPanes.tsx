import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, catIcon, themedStyles } from '../theme';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '../types';
import { monthBounds, peso } from '../utils/format';
import { useNow } from '../utils/useNow';
import { ArepIcon } from './ArepIcons';

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

/**
 * Clean monthly budget limits list rendered inside the Budgets sheet.
 */
export const BudgetLimitsList: React.FC = () => {
  const transactions = usePipStore((s) => s.transactions);
  const budgets = usePipStore((s) => s.budgets);
  const setBudget = usePipStore((s) => s.setBudget);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [val, setVal] = useState('');
  const now = useNow();

  const byCat = useMemo(() => {
    const { start, end } = monthBounds(now);
    const nowMs = now.getTime();
    const m = new Map<string, number>();
    for (const t of transactions) {
      const ts = new Date(t.date).getTime();
      if (t.kind === 'expense' && ts >= start && ts < end && ts <= nowMs) {
        m.set(t.category, (m.get(t.category) ?? 0) + t.amount);
      }
    }
    return m;
  }, [transactions, now]);

  const commitEdit = (cat: ExpenseCategory) => {
    const n = parseFloat(val.replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) {
      setBudget(cat, Math.round(n));
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      triggerFeedback({
        title: 'Budget updated',
        subtitle: `${cat} · ${peso(Math.round(n))}/mo`,
        kind: 'success',
      });
    }
    setEditing(null);
  };

  return (
    <View style={styles.wrap}>
      {EXPENSE_CATEGORIES.map((cat, idx) => {
        const spent = byCat.get(cat) ?? 0;
        const limit = budgets.find((b) => b.category === cat)?.limit ?? 0;
        const r = limit > 0 ? spent / limit : 0;
        const pct = limit > 0 ? Math.round(r * 100) : null;
        const statusColor = r >= 1 ? C.danger : r >= 0.8 ? C.warn : C.ink2;
        const ci = catIcon(cat);

        return (
          <Pressable
            key={cat}
            onPress={() => {
              if (editing === cat) return;
              setEditing(cat);
              setVal(limit > 0 ? String(limit) : '');
            }}
            style={({ pressed }) => [styles.row, idx > 0 && styles.rowDiv, pressed && styles.rowPressed]}
            accessibilityRole="button"
            accessibilityLabel={`${cat}, ${limit > 0 ? `${peso(limit)} budget` : 'no limit set'}`}
          >
            <View style={styles.iconTile}>
              <ArepIcon name={ci.icon} size={16} color={ci.color} />
            </View>
            <Text style={styles.catName}>{cat}</Text>
            {editing === cat ? (
              <View style={styles.editRow}>
                <TextInput
                  value={val}
                  onChangeText={setVal}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={C.ink3}
                  returnKeyType="done"
                  onSubmitEditing={() => commitEdit(cat)}
                  style={[styles.miniInput, TABULAR, webNoOutline]}
                  autoFocus
                  accessibilityLabel={`Monthly limit for ${cat}`}
                />
                <Pressable
                  onPress={() => commitEdit(cat)}
                  style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Save ${cat} budget`}
                >
                  <Text style={styles.saveTxt}>Save</Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.amtTxt, TABULAR]}>
                  {limit > 0 ? `${peso(spent)} / ${peso(limit)}` : 'No limit'}
                </Text>
                <Text style={[styles.pctTxt, TABULAR, { color: statusColor }]}>
                  {pct !== null ? `${pct}% used` : 'Tap to set'}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = themedStyles({
  wrap: { paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  rowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  rowPressed: { opacity: 0.7 },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: { flex: 1, fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniInput: {
    width: 88,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.ink,
  },
  saveBtn: {
    backgroundColor: C.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveBtnPressed: { backgroundColor: C.accentDeep },
  saveTxt: { fontFamily: F.bold, fontSize: 12.5, color: '#FFFFFF' },
  amtTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  pctTxt: { fontFamily: F.regular, fontSize: 12, marginTop: 1 },
});
