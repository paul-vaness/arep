import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Category,
  type RecurringRule,
} from '../types';
import { dueLabel, peso } from '../utils/format';
import { useNow } from '../utils/useNow';
import { ArepIcon } from './ArepIcons';
import { BankLogo } from './BankLogo';
import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

const FREQUENCIES: { id: RecurringRule['frequency']; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

const PRESETS: { name: string; amount: string; kind: 'expense' | 'income'; category: Category }[] = [
  { name: 'Salary', amount: '15000', kind: 'income', category: 'Salary' },
  { name: 'Rent', amount: '5000', kind: 'expense', category: 'Bills' },
  { name: 'Internet', amount: '1299', kind: 'expense', category: 'Bills' },
  { name: 'Netflix', amount: '549', kind: 'expense', category: 'Subscriptions' },
];

function isoToDateInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dateInputToIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d, 9, 0, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date.toISOString();
}

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const n = parseFloat(parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export const RecurringSheet: React.FC<Props> = ({ visible, onClose }) => {
  const rules = usePipStore((s) => s.recurringRules);
  const wallets = usePipStore((s) => s.wallets);
  const addRecurringRule = usePipStore((s) => s.addRecurringRule);
  const toggleRecurringRule = usePipStore((s) => s.toggleRecurringRule);
  const deleteRecurringRule = usePipStore((s) => s.deleteRecurringRule);
  const postRecurringRule = usePipStore((s) => s.postRecurringRule);
  const skipRecurringRule = usePipStore((s) => s.skipRecurringRule);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState<Category>('Bills');
  const [frequency, setFrequency] = useState<RecurringRule['frequency']>('monthly');
  const [dateText, setDateText] = useState('');
  const [walletId, setWalletId] = useState('');
  const [autoPost, setAutoPost] = useState(true);
  const [note, setNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const now = useNow();

  useEffect(() => {
    if (!visible) {
      setFormOpen(false);
      setConfirmDeleteId(null);
      setError('');
      return;
    }
    setWalletId((prev) => (wallets.some((w) => w.id === prev) ? prev : wallets[0]?.id ?? ''));
    setDateText((prev) => prev || isoToDateInput(new Date().toISOString()));
  }, [visible, wallets]);

  const sorted = useMemo(
    () =>
      [...rules].sort(
        (a, b) =>
          Number(b.active) - Number(a.active) ||
          new Date(a.nextDue).getTime() - new Date(b.nextDue).getTime(),
      ),
    [rules],
  );

  const cats = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const formComplete =
    Boolean(name.trim()) &&
    parseAmount(amount) > 0 &&
    Boolean(dateInputToIso(dateText)) &&
    Boolean(walletId);

  const resetForm = () => {
    setName('');
    setAmount('');
    setKind('expense');
    setCategory('Bills');
    setFrequency('monthly');
    setDateText(isoToDateInput(new Date().toISOString()));
    setNote('');
    setError('');
  };

  const handleAdd = () => {
    const cleanName = name.trim();
    const amt = parseAmount(amount);
    const nextDue = dateInputToIso(dateText);
    if (!cleanName) {
      setError('Enter a name.');
      return;
    }
    if (!amt || amt <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!nextDue) {
      setError('Use a valid next date (YYYY-MM-DD).');
      return;
    }
    if (!walletId) {
      setError('Add a wallet first.');
      return;
    }
    addRecurringRule({
      name: cleanName,
      kind,
      amount: amt,
      category,
      walletId,
      frequency,
      nextDue,
      note: note.trim() || undefined,
      active: true,
      autoPost,
    });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    triggerFeedback({
      title: 'Recurring rule added',
      subtitle: `${cleanName} · ${peso(amt)} ${frequency}`,
      kind: 'success',
    });
    resetForm();
    setFormOpen(false);
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setName(p.name);
    setAmount(p.amount);
    setKind(p.kind);
    setCategory(p.category);
    setFrequency('monthly');
    setFormOpen(true);
    setError('');
  };

  const handlePost = (rule: RecurringRule) => {
    const tx = postRecurringRule(rule.id);
    if (!tx) {
      triggerFeedback({
        title: 'Add a wallet first',
        subtitle: 'Recurring entries need an account to post to.',
        kind: 'warning',
      });
      return;
    }
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    triggerFeedback({
      title: 'Posted',
      subtitle: `${rule.name} · ${peso(rule.amount)}`,
      kind: 'success',
    });
  };

  const handleSkip = (rule: RecurringRule) => {
    skipRecurringRule(rule.id);
    triggerFeedback({ title: 'Skipped this cycle', subtitle: rule.name, kind: 'info' });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Recurring transactions"
      subtitle="Salary, rent, bills & subscriptions on autopilot"
      full
      footer={
        formOpen ? (
          <View style={styles.formFooter}>
            <Pressable
              onPress={() => {
                setFormOpen(false);
                resetForm();
              }}
              style={({ pressed }) => [styles.footerCancel, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.footerCancelTxt}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleAdd}
              style={({ pressed }) => [
                styles.footerSave,
                !formComplete && styles.footerSaveIdle,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Save recurring rule"
            >
              <Text style={[styles.footerSaveTxt, !formComplete && styles.footerSaveTxtIdle]}>
                Save recurring rule
              </Text>
            </Pressable>
          </View>
        ) : undefined
      }
    >
      <Pressable
        onPress={() => {
          setFormOpen((v) => !v);
          setError('');
        }}
        style={({ pressed }) => [styles.addToggle, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={formOpen ? 'Close new recurring form' : 'New recurring rule'}
      >
        <ArepIcon name={formOpen ? 'close' : 'plus'} size={15} color={C.obsidian} />
        <Text style={styles.addToggleTxt}>{formOpen ? 'Close form' : 'New recurring rule'}</Text>
      </Pressable>

      {formOpen && (
        <View style={styles.form}>
          <Text style={styles.kicker}>QUICK START</Text>
          <View style={styles.presetRow}>
            {PRESETS.map((p) => (
              <Pressable
                key={p.name}
                onPress={() => applyPreset(p)}
                style={({ pressed }) => [styles.presetChip, pressed && styles.pressed]}
              >
                <Text style={styles.presetTxt}>{p.name}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.kicker}>TYPE</Text>
          <View style={styles.segment}>
            {(['expense', 'income'] as const).map((k) => {
              const on = kind === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    setKind(k);
                    setCategory(k === 'income' ? 'Salary' : 'Bills');
                  }}
                  style={[styles.segBtn, on && styles.segBtnOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.segTxt, on && styles.segTxtOn]}>{k === 'expense' ? 'Expense' : 'Income'}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.kicker}>NAME</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Rent, Salary, Netflix"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
            accessibilityLabel="Recurring rule name"
          />

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>AMOUNT (₱)</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={C.ink3}
                style={[styles.input, TABULAR, webNoOutline]}
                accessibilityLabel="Recurring amount"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>NEXT DATE</Text>
              <TextInput
                value={dateText}
                onChangeText={setDateText}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={C.ink3}
                style={[styles.input, TABULAR, webNoOutline]}
                accessibilityLabel="Next date YYYY-MM-DD"
              />
            </View>
          </View>

          <Text style={styles.kicker}>FREQUENCY</Text>
          <View style={styles.chipRow}>
            {FREQUENCIES.map((f) => {
              const on = frequency === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setFrequency(f.id)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{f.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.kicker}>CATEGORY</Text>
          <View style={styles.chipRow}>
            {cats.map((cat) => {
              const on = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{cat}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.kicker}>ACCOUNT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletRow}>
            {wallets.map((w) => {
              const on = walletId === w.id;
              return (
                <Pressable
                  key={w.id}
                  onPress={() => setWalletId(w.id)}
                  style={[styles.walletChip, on && styles.walletChipOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <BankLogo name={w.name} color={w.color} size={22} rounded={6} />
                  <Text style={[styles.walletChipTxt, on && styles.walletChipTxtOn]}>{w.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.kicker}>NOTE (OPTIONAL)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Due every 15th"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
            accessibilityLabel="Recurring note"
          />

          <Pressable
            onPress={() => setAutoPost((v) => !v)}
            style={({ pressed }) => [styles.autoRow, pressed && styles.pressed]}
            accessibilityRole="switch"
            accessibilityState={{ checked: autoPost }}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.autoTitle}>Auto-post when due</Text>
              <Text style={styles.autoSub}>
                {autoPost
                  ? 'Logs automatically next time you open Eggy'
                  : 'Shows as due — you confirm each cycle'}
              </Text>
            </View>
            <View style={[styles.toggle, autoPost && styles.toggleOn]}>
              <View style={[styles.knob, autoPost && styles.knobOn]} />
            </View>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      )}

      <Text style={[styles.kicker, { marginTop: 18 }]}>
        {sorted.length > 0 ? `YOUR RULES (${sorted.length})` : 'YOUR RULES'}
      </Text>

      {wallets.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Add an account first</Text>
          <Text style={styles.emptySub}>Recurring rules post into one of your wallets or bank accounts.</Text>
        </View>
      ) : sorted.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>Nothing recurring yet</Text>
          <Text style={styles.emptySub}>
            Add your salary, rent, or streaming subscriptions once and Eggy handles the rest.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {sorted.map((rule, idx) => {
            const w = wallets.find((x) => x.id === rule.walletId);
            const overdue = new Date(rule.nextDue).getTime() <= now.getTime();
            return (
              <View key={rule.id} style={[styles.ruleRow, idx > 0 && styles.ruleDiv, !rule.active && { opacity: 0.5 }]}>
                <View style={styles.ruleTop}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.ruleName} numberOfLines={1}>
                      {rule.name}
                    </Text>
                    <Text style={styles.ruleMeta} numberOfLines={1}>
                      {rule.category} · {w?.name ?? 'Account'} · {rule.frequency}
                    </Text>
                  </View>
                  <Text style={[styles.ruleAmt, TABULAR, { color: rule.kind === 'income' ? C.accentDeep : C.ink }]}>
                    {rule.kind === 'income' ? '+' : '-'}
                    {peso(rule.amount)}
                  </Text>
                </View>

                <View style={styles.ruleStatusRow}>
                  <View style={[styles.statusBadge, overdue && styles.statusBadgeDue]}>
                    <Text style={[styles.statusTxt, overdue && { color: C.warn }]}>
                      {rule.active
                        ? dueLabel(rule.nextDue, now).replace(/^./, (ch) => ch.toUpperCase())
                        : 'Paused'}
                    </Text>
                  </View>
                  <Text style={styles.autoBadge}>
                    {rule.active ? (rule.autoPost ? 'Auto-post' : 'Manual') : 'No auto-post'}
                  </Text>
                </View>

                <View style={styles.ruleActions}>
                  {rule.active && (
                    <>
                      <Pressable
                        onPress={() => handlePost(rule)}
                        style={({ pressed }) => [styles.postBtn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={`Log ${rule.name} now`}
                      >
                        <Text style={styles.postTxt}>Log now</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleSkip(rule)}
                        style={({ pressed }) => [styles.smallBtn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={`Skip ${rule.name} this cycle`}
                      >
                        <Text style={styles.smallTxt}>Skip</Text>
                      </Pressable>
                    </>
                  )}
                  <Pressable
                    onPress={() => {
                      toggleRecurringRule(rule.id);
                      triggerFeedback({
                        title: rule.active ? 'Rule paused' : 'Rule resumed',
                        subtitle: rule.name,
                        kind: 'info',
                      });
                    }}
                    style={({ pressed }) => [styles.smallBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={rule.active ? `Pause ${rule.name}` : `Resume ${rule.name}`}
                  >
                    <Text style={styles.smallTxt}>{rule.active ? 'Pause' : 'Resume'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      if (confirmDeleteId === rule.id) {
                        deleteRecurringRule(rule.id);
                        setConfirmDeleteId(null);
                      } else {
                        setConfirmDeleteId(rule.id);
                      }
                    }}
                    style={({ pressed }) => [styles.smallBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={confirmDeleteId === rule.id ? `Confirm delete ${rule.name}` : `Delete ${rule.name}`}
                  >
                    <Text style={[styles.smallTxt, confirmDeleteId === rule.id && { color: C.danger, fontFamily: F.semi }]}>
                      {confirmDeleteId === rule.id ? 'Confirm' : 'Delete'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  addToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingVertical: 12,
  },
  addToggleTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.obsidian },
  form: {
    marginTop: 14,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 14,
  },
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.8, marginTop: 12, marginBottom: 6 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  presetChip: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.mist,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetTxt: { fontFamily: F.semi, fontSize: 12, color: C.ink },
  segment: {
    flexDirection: 'row',
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 3,
  },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9 },
  segBtnOn: { backgroundColor: C.obsidian },
  segTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink2 },
  segTxtOn: { color: '#FFFFFF' },
  input: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 14,
    color: C.ink,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  chipOn: { borderColor: C.obsidian, backgroundColor: C.obsidian },
  chipTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  chipTxtOn: { color: '#FFFFFF' },
  walletRow: { flexDirection: 'row', gap: 7, paddingBottom: 2 },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  walletChipOn: { borderColor: C.accent, backgroundColor: C.accentTint },
  walletChipTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2 },
  walletChipTxtOn: { color: C.accentDeep },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  autoTitle: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  autoSub: { fontFamily: F.regular, fontSize: 12, color: C.ink2, marginTop: 2 },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: C.recessed, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: C.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' },
  error: { fontFamily: F.semi, fontSize: 12.5, color: C.danger, marginBottom: 8 },
  formFooter: { flexDirection: 'row', gap: 9, paddingTop: 4 },
  footerCancel: {
    flex: 0.42,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerCancelTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  footerSave: {
    flex: 1,
    backgroundColor: C.obsidian,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSaveIdle: { backgroundColor: C.recessed },
  footerSaveTxt: { fontFamily: F.bold, fontSize: 14, color: '#FFFFFF' },
  footerSaveTxtIdle: { color: C.ink3 },
  emptyBox: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  emptyTitle: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  emptySub: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: C.ink2, textAlign: 'center', marginTop: 4 },
  list: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  ruleRow: { paddingVertical: 14 },
  ruleDiv: { borderTopWidth: 1, borderTopColor: C.border },
  ruleTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ruleName: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  ruleMeta: { fontFamily: F.regular, fontSize: 12, color: C.ink2, marginTop: 2 },
  ruleAmt: { fontFamily: F.bold, fontSize: 15 },
  ruleStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9 },
  statusBadge: {
    backgroundColor: C.mist,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusBadgeDue: { backgroundColor: C.warnTint },
  statusTxt: { fontFamily: F.semi, fontSize: 11.5, color: C.ink2 },
  autoBadge: { fontFamily: F.medium, fontSize: 11.5, color: C.ink3 },
  ruleActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 11 },
  postBtn: {
    backgroundColor: C.accent,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  postTxt: { fontFamily: F.bold, fontSize: 12.5, color: '#FFFFFF' },
  smallBtn: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  smallTxt: { fontFamily: F.medium, fontSize: 12, color: C.ink2 },
  pressed: { opacity: 0.65 },
});
