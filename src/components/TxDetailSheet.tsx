import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR } from '../theme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Transaction } from '../types';
import { dayLabel, peso, timeLabel } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { BankLogo } from './BankLogo';
import { Sheet } from './Sheet';

interface Props {
  tx: Transaction | null;
  onClose: () => void;
}

export const TxDetailSheet: React.FC<Props> = ({ tx, onClose }) => {
  const wallets = usePipStore((s) => s.wallets);
  const updateTransactionCategory = usePipStore((s) => s.updateTransactionCategory);
  const deleteTransaction = usePipStore((s) => s.deleteTransaction);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [tx?.id]);

  if (!tx) return null;

  const wallet = wallets.find((w) => w.id === tx.walletId);
  const toWallet = tx.toWalletId ? wallets.find((w) => w.id === tx.toWalletId) : undefined;
  const cats: readonly Category[] = tx.kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Sheet
      visible={!!tx}
      onClose={onClose}
      title={tx.merchant || tx.category}
      subtitle={`${dayLabel(tx.date)} · ${timeLabel(tx.date)}`}
    >
      <View style={styles.heroRow}>
        <Text style={[styles.amt, TABULAR, { color: tx.kind === 'income' ? C.accentDeep : C.ink }]}>
          {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
          {peso(tx.amount)}
        </Text>
        <View style={styles.metaRow}>
          {wallet && <BankLogo name={wallet.name} color={wallet.color} size={20} rounded={6} />}
          <Text style={styles.meta}>
            {tx.kind === 'transfer'
              ? `${wallet?.name ?? 'Account'} → ${toWallet?.name ?? 'Account'}`
              : `${tx.category} · ${wallet?.name ?? 'Account'}`}
          </Text>
        </View>
        {tx.note ? <Text style={styles.note}>{tx.note}</Text> : null}
        {tx.refNo ? <Text style={styles.ref}>Ref. {tx.refNo}</Text> : null}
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
        <Pressable
          onPress={() => setConfirmDelete(true)}
          style={({ pressed }) => [styles.delBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <ArepIcon name="trash" size={15} color={C.danger} />
          <Text style={styles.delTxt}>Delete entry</Text>
        </Pressable>
      ) : (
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
              triggerFeedback({ title: 'Entry deleted', subtitle: `${tx.merchant || tx.category} · ${peso(tx.amount)}`, kind: 'info' });
              onClose();
            }}
            style={({ pressed }) => [styles.confirmDelBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.confirmDelTxt}>Confirm delete</Text>
          </Pressable>
        </View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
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
  kicker: { fontFamily: F.semi, fontSize: 12, color: C.ink2, marginBottom: 2 },
  kickerHelp: { fontFamily: F.regular, fontSize: 12.5, color: C.ink3, marginBottom: 10 },
  pressed: { opacity: 0.6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
  delBtn: {
    marginTop: 22,
    flexDirection: 'row',
    gap: 7,
    backgroundColor: C.dangerTint,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delTxt: { fontFamily: F.semi, fontSize: 14, color: C.danger },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 22 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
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
});
