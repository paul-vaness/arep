import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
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
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Transaction } from '../types';
import { dayLabel, peso, timeLabel } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { BankLogo } from './BankLogo';
import { Sheet } from './Sheet';

interface Props {
  tx: Transaction | null;
  onClose: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

function toDateInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fromDateInput(value: string, originalIso: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) return null;
  const original = new Date(originalIso);
  check.setHours(
    Number.isNaN(original.getTime()) ? 12 : original.getHours(),
    Number.isNaN(original.getTime()) ? 0 : original.getMinutes(),
    0,
    0,
  );
  return check.toISOString();
}

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export const TxDetailSheet: React.FC<Props> = ({ tx, onClose }) => {
  const wallets = usePipStore((s) => s.wallets);
  const updateTransactionCategory = usePipStore((s) => s.updateTransactionCategory);
  const updateTransaction = usePipStore((s) => s.updateTransaction);
  const deleteTransaction = usePipStore((s) => s.deleteTransaction);
  const goals = usePipStore((s) => s.goals);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);

  const [amountText, setAmountText] = useState('');
  const [merchantText, setMerchantText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [dateText, setDateText] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [category, setCategory] = useState<Category>('Others');

  const startEdit = () => {
    if (!tx) return;
    setAmountText(String(tx.amount));
    setMerchantText(tx.merchant ?? '');
    setNoteText(tx.note ?? '');
    setDateText(toDateInput(tx.date));
    setWalletId(
      wallets.some((w) => w.id === tx.walletId) ? (tx.walletId ?? '') : (wallets[0]?.id ?? ''),
    );
    setToWalletId(
      wallets.some((w) => w.id === tx.toWalletId) ? (tx.toWalletId ?? '') : (wallets[0]?.id ?? ''),
    );
    setCategory(tx.category);
    setConfirmDelete(false);
    setEditing(true);
  };

  useEffect(() => {
    setConfirmDelete(false);
    setEditing(false);
  }, [tx?.id]);

  if (!tx) return null;

  const wallet = wallets.find((w) => w.id === tx.walletId);
  const toWallet = tx.toWalletId ? wallets.find((w) => w.id === tx.toWalletId) : undefined;
  const goal = tx.goalId ? goals.find((g) => g.id === tx.goalId) : undefined;
  const cats: readonly Category[] = tx.kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const isGoalTransfer = tx.kind === 'transfer' && Boolean(tx.goalId);
  const isTransfer = tx.kind === 'transfer';

  const saveEdit = () => {
    const amount = parseAmount(amountText);
    if (!amount || amount <= 0) {
      triggerFeedback({ title: 'Enter an amount greater than zero', kind: 'warning' });
      return;
    }
    const nextDate = fromDateInput(dateText, tx.date);
    if (!nextDate) {
      triggerFeedback({ title: 'Use a valid date (YYYY-MM-DD)', kind: 'warning' });
      return;
    }
    if (!walletId || !wallets.some((w) => w.id === walletId)) {
      triggerFeedback({ title: 'Pick an existing account', kind: 'warning' });
      return;
    }
    if (isTransfer && !isGoalTransfer) {
      if (
        !toWalletId ||
        toWalletId === walletId ||
        !wallets.some((w) => w.id === toWalletId)
      ) {
        triggerFeedback({ title: 'Pick a different destination account', kind: 'warning' });
        return;
      }
    }
    const categoryChanged = !isTransfer && category !== tx.category;
    updateTransaction(tx.id, {
      amount,
      merchant: isGoalTransfer ? tx.merchant : merchantText.trim() || undefined,
      note: noteText.trim() || undefined,
      date: nextDate,
      walletId,
      toWalletId: isTransfer && !isGoalTransfer ? toWalletId : tx.toWalletId,
      category: isTransfer ? 'Transfer' : category,
    });
    if (categoryChanged) updateTransactionCategory(tx.id, category);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    triggerFeedback({
      title: 'Entry updated',
      subtitle: categoryChanged
        ? `${peso(amount)} · Eggy will remember this category`
        : `${peso(amount)} · ${dayLabel(nextDate)}`,
      kind: 'success',
    });
    setEditing(false);
    onClose();
  };

  return (
    <Sheet
      visible={!!tx}
      onClose={onClose}
      title={editing ? 'Edit entry' : tx.merchant || tx.category}
      subtitle={editing ? 'Fix the details and Eggy recalculates balances' : `${dayLabel(tx.date)} · ${timeLabel(tx.date)}`}
      footer={
        editing ? (
          <View style={styles.editBtns}>
            <Pressable
              onPress={() => setEditing(false)}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.cancelTxt}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={saveEdit}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.saveTxt}>Save changes</Text>
            </Pressable>
          </View>
        ) : undefined
      }
    >
      {editing ? (
        <View>
          <Text style={styles.kicker}>AMOUNT (₱)</Text>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={C.ink3}
            style={[styles.input, TABULAR, webNoOutline]}
            accessibilityLabel="Amount"
          />

          {!isGoalTransfer && (
            <>
              <Text style={styles.kicker}>MERCHANT / LABEL</Text>
              <TextInput
                value={merchantText}
                onChangeText={setMerchantText}
                placeholder={tx.category}
                placeholderTextColor={C.ink3}
                style={[styles.input, webNoOutline]}
                accessibilityLabel="Merchant or label"
              />
            </>
          )}

          <Text style={styles.kicker}>DATE</Text>
          <TextInput
            value={dateText}
            onChangeText={setDateText}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={C.ink3}
            style={[styles.input, TABULAR, webNoOutline]}
            accessibilityLabel="Date YYYY-MM-DD"
          />

          <Text style={styles.kicker}>{isTransfer ? 'FROM ACCOUNT' : 'ACCOUNT'}</Text>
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

          {isTransfer && !isGoalTransfer && (
            <>
              <Text style={styles.kicker}>TO ACCOUNT</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletRow}>
                {wallets.map((w) => {
                  const on = toWalletId === w.id;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => setToWalletId(w.id)}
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
            </>
          )}

          {!isTransfer && (
            <>
              <Text style={styles.kicker}>Category</Text>
              <View style={styles.chipRow}>
                {cats.map((cat) => {
                  const on = cat === category;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setCategory(cat);
                      }}
                      style={[styles.chip, on && styles.chipOn]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{cat}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <Text style={styles.kicker}>NOTE</Text>
          <TextInput
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Optional note"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
            accessibilityLabel="Note"
          />
        </View>
      ) : (
        <>
          <View style={styles.heroRow}>
            <Text style={[styles.amt, TABULAR, { color: tx.kind === 'income' ? C.accentDeep : C.ink }]}>
              {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
              {peso(tx.amount)}
            </Text>
            <View style={styles.metaRow}>
              {wallet && <BankLogo name={wallet.name} color={wallet.color} size={20} rounded={6} />}
              <Text style={styles.meta}>
                {isTransfer
                  ? isGoalTransfer
                    ? tx.goalFlow === 'withdraw'
                      ? `${goal?.name ?? 'Goal'} → ${wallet?.name ?? 'Account'}`
                      : `${wallet?.name ?? 'Account'} → ${goal?.name ?? 'Goal'}`
                    : `${wallet?.name ?? 'Account'} → ${toWallet?.name ?? 'Account'}`
                  : `${tx.category} · ${wallet?.name ?? 'Account'}`}
              </Text>
            </View>
            {tx.note ? <Text style={styles.note}>{tx.note}</Text> : null}
            {tx.refNo ? <Text style={styles.ref}>Ref. {tx.refNo}</Text> : null}
            {tx.source === 'recurring' ? <Text style={styles.ref}>From a recurring rule</Text> : null}
          </View>

          {(tx.kind === 'expense' || tx.kind === 'income') && (
            <View style={{ marginTop: 18 }}>
              <Text style={styles.kicker}>Category</Text>
              <Text style={styles.kickerHelp}>Tap to correct — Eggy remembers this merchant.</Text>
              <View style={styles.chipRow}>
                {cats.map((cat) => {
                  const on = cat === tx.category;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        if (cat === tx.category) return;
                        updateTransactionCategory(tx.id, cat);
                        if (Platform.OS !== 'web') {
                          Haptics.selectionAsync().catch(() => {});
                        }
                        triggerFeedback({
                          title: `Saved as ${cat}`,
                          subtitle: tx.merchant ? `Eggy will remember ${tx.merchant}` : 'Category updated',
                          kind: 'success',
                        });
                        onClose();
                      }}
                      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{cat}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {!confirmDelete ? (
            <View style={styles.actionRow}>
              <Pressable
                onPress={startEdit}
                style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Edit entry"
              >
                <ArepIcon name="edit" size={15} color={C.ink} />
                <Text style={styles.editTxt}>Edit entry</Text>
              </Pressable>
              <Pressable
                onPress={() => setConfirmDelete(true)}
                style={({ pressed }) => [styles.delBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Delete entry"
              >
                <ArepIcon name="trash" size={15} color={C.danger} />
                <Text style={styles.delTxt}>Delete</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Delete this entry?</Text>
              <Text style={styles.confirmSub}>The wallet balance will be restored. You can undo right after.</Text>
              <View style={styles.confirmRow}>
                <Pressable
                  onPress={() => setConfirmDelete(false)}
                  style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelTxt}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    deleteTransaction(tx.id);
                    if (Platform.OS !== 'web') {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
                    }
                    triggerFeedback({
                      title: 'Entry deleted',
                      subtitle: 'Tap Undo to restore it',
                      kind: 'info',
                    });
                    onClose();
                  }}
                  style={({ pressed }) => [styles.confirmDelBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.confirmDelTxt}>Delete entry</Text>
                </Pressable>
              </View>
            </View>
          )}
        </>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  heroRow: {
    paddingTop: 8,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    alignItems: 'center',
  },
  amt: { fontFamily: F.bold, fontSize: 34, letterSpacing: -0.9 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6 },
  meta: { fontFamily: F.medium, fontSize: 13.5, color: C.ink2 },
  note: { fontFamily: F.regular, fontSize: 13, color: C.ink2, marginTop: 4, textAlign: 'center' },
  ref: { fontFamily: F.regular, fontSize: 12, color: C.ink3, marginTop: 3 },
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.8, marginTop: 16, marginBottom: 6 },
  kickerHelp: { fontFamily: F.regular, fontSize: 12.5, color: C.ink3, marginBottom: 10 },
  pressed: { opacity: 0.6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 12,
  },
  chipOn: { backgroundColor: C.obsidian, borderColor: C.obsidian },
  chipTxt: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 16, color: C.ink },
  chipTxtOn: { color: '#FFFFFF' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 22 },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editTxt: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  delBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    backgroundColor: C.dangerTint,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delTxt: { fontFamily: F.semi, fontSize: 14, color: C.danger },
  confirmBox: {
    marginTop: 22,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 16,
  },
  confirmTitle: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  confirmSub: { fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: C.ink2, marginTop: 3 },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    alignItems: 'center',
  },
  cancelTxt: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  confirmDelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: C.danger,
    alignItems: 'center',
  },
  confirmDelTxt: { fontFamily: F.bold, fontSize: 14, color: '#FFFFFF' },
  input: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: F.medium,
    fontSize: 14.5,
    color: C.ink,
  },
  walletRow: { flexDirection: 'row', gap: 8, paddingBottom: 2 },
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
  editBtns: { flexDirection: 'row', gap: 10 },
  saveBtn: {
    flex: 1,
    backgroundColor: C.obsidian,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveTxt: { fontFamily: F.bold, fontSize: 14, color: '#FFFFFF' },
});
