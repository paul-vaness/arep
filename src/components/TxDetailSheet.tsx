import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, catIcon } from '../theme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Transaction } from '../types';
import { dayLabel, peso, timeLabel } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { Sheet } from './Sheet';

interface Props {
  tx: Transaction | null;
  onClose: () => void;
  onToast: (m: string) => void;
}

export const TxDetailSheet: React.FC<Props> = ({ tx, onClose, onToast }) => {
  const { wallets, correctTransactionCategory, deleteTransaction } = usePipStore();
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
        <Text style={[styles.amt, TABULAR, { color: tx.kind === 'income' ? C.accent : C.ink }]}>
          {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
          {peso(tx.amount)}
        </Text>
        <Text style={styles.meta}>
          {tx.kind === 'transfer'
            ? `${wallet?.name ?? 'Account'} → ${toWallet?.name ?? 'Account'}`
            : `${tx.category} · ${wallet?.name ?? 'Account'}`}
        </Text>
        {tx.refNo ? <Text style={styles.ref}>Ref. {tx.refNo}</Text> : null}
      </View>

      {(tx.kind === 'expense' || tx.kind === 'income') && (
        <View style={{ marginTop: 18 }}>
          <Text style={styles.kicker}>CATEGORY</Text>
          <View style={styles.chipRow}>
            {cats.map((cat) => {
              const on = cat === tx.category;
              const ci = catIcon(cat);
              return (
                <Pressable
                  key={cat}
                  onPress={() => {
                    if (cat === tx.category) return;
                    correctTransactionCategory(tx.id, cat);
                    onToast(`Updated to ${cat}`);
                    onClose();
                  }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <ArepIcon name={ci.icon} size={13} color={on ? '#FFFFFF' : C.ink2} active={on} />
                  <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{cat}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <Pressable
        onPress={() => {
          deleteTransaction(tx.id);
          onToast('Entry deleted');
          onClose();
        }}
        style={styles.delBtn}
      >
        <Text style={styles.delTxt}>Delete Entry</Text>
      </Pressable>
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
  meta: { fontFamily: F.medium, fontSize: 13.5, color: C.ink2, marginTop: 4 },
  ref: { fontFamily: F.regular, fontSize: 12, color: C.ink3, marginTop: 3 },
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.9, marginBottom: 10 },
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
    backgroundColor: C.dangerTint,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delTxt: { fontFamily: F.semi, fontSize: 14, color: C.danger },
});
