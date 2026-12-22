import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { peso } from '../utils/format';
import { playSound } from '../utils/sounds';
import { BankLogo } from './BankLogo';
import { Sheet } from './Sheet';

export interface QuickTransferSheetProps {
  visible: boolean;
  onClose: () => void;
}

function parseAmountText(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
}

export const QuickTransferSheet: React.FC<QuickTransferSheetProps> = ({ visible, onClose }) => {
  const wallets = usePipStore((s) => s.wallets);
  const transferBetweenWallets = usePipStore((s) => s.transferBetweenWallets);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');

  const amountInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (visible) {
      const first = wallets[0]?.id ?? '';
      const second = wallets[1]?.id ?? '';
      setFromId((prev) => (wallets.some((w) => w.id === prev) ? prev : first));
      setToId((prev) => {
        if (wallets.some((w) => w.id === prev) && prev !== first) return prev;
        return second;
      });
      setAmountText('');
      setNote('');
    }
  }, [visible, wallets]);

  const fromWallet = useMemo(
    () => wallets.find((w) => w.id === fromId) ?? wallets[0],
    [wallets, fromId],
  );
  const toWallet = useMemo(
    () =>
      wallets.find((w) => w.id === toId && w.id !== fromWallet?.id) ??
      wallets.find((w) => w.id !== fromWallet?.id),
    [wallets, toId, fromWallet],
  );

  const amount = useMemo(() => parseAmountText(amountText), [amountText]);
  const exceedsBalance = Boolean(fromWallet && amount > fromWallet.balance && fromWallet.balance >= 0);
  const canTransfer = Boolean(fromWallet && toWallet && fromWallet.id !== toWallet.id && amount > 0 && !exceedsBalance);

  const toOptions = useMemo(
    () => wallets.filter((w) => w.id !== fromWallet?.id),
    [wallets, fromWallet?.id],
  );

  const handlePickFrom = (id: string) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (id === toWallet?.id && fromWallet) {
      setToId(fromWallet.id);
    }
    setFromId(id);
  };

  const handlePickTo = (id: string) => {
    if (id === fromWallet?.id) return;
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    setToId(id);
  };

  const handleSwap = () => {
    if (!fromWallet || !toWallet) return;
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    setFromId(toWallet.id);
    setToId(fromWallet.id);
  };

  const handleMax = () => {
    if (!fromWallet || fromWallet.balance <= 0) return;
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    const val = fromWallet.balance;
    setAmountText(val % 1 === 0 ? String(Math.round(val)) : val.toFixed(2));
  };

  const handleTransfer = () => {
    if (!canTransfer || !fromWallet || !toWallet) return;

    const tx = transferBetweenWallets({
      fromWalletId: fromWallet.id,
      toWalletId: toWallet.id,
      amount,
      note: note.trim() || undefined,
      source: 'manual',
    });

    if (!tx) {
      triggerFeedback({
        title: 'Transfer could not be completed',
        subtitle: 'Check the amount and available balance.',
        kind: 'warning',
      });
      return;
    }

    triggerFeedback({
      title: `Transferred ${peso(amount)}`,
      subtitle: `${fromWallet.name} → ${toWallet.name}`,
      kind: 'success',
    });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    playSound('transfer');

    setAmountText('');
    setNote('');
    onClose();
  };

  const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null;

  return (
    <Sheet visible={visible} onClose={onClose} title="Transfer money">
      {wallets.length < 2 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Add a second account first</Text>
          <Text style={styles.emptySub}>
            Transfers move balances between two accounts. Add another bank, e-wallet, or cash account in Wallets to get started.
          </Text>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.emptyBtn, pressed && styles.emptyBtnPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.emptyBtnTxt}>Close</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.body}>
          {/* From Account */}
          <View style={styles.labelRow}>
            <Text style={styles.sectionLabel}>From account</Text>
            {fromWallet && (
              <Text style={[styles.balanceHint, TABULAR]}>Available {peso(fromWallet.balance)}</Text>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.walletStrip}
          >
            {wallets.map((w) => {
              const active = fromWallet?.id === w.id;
              return (
                <Pressable
                  key={`from-${w.id}`}
                  onPress={() => handlePickFrom(w.id)}
                  style={({ pressed }) => [
                    styles.walletCard,
                    active && styles.walletCardActive,
                    pressed && styles.walletCardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <BankLogo name={w.name} color={w.color} size={28} />
                  <View style={styles.walletInfo}>
                    <Text style={styles.walletName} numberOfLines={1}>
                      {w.name}
                    </Text>
                    <Text style={[styles.walletBal, TABULAR]} numberOfLines={1}>
                      {peso(w.balance)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* To Account */}
          <View style={styles.labelRow}>
            <Text style={styles.sectionLabel}>To account</Text>
            <Pressable
              onPress={handleSwap}
              hitSlop={8}
              style={({ pressed }) => pressed && styles.pressed}
              accessibilityRole="button"
              accessibilityLabel="Swap from and to accounts"
            >
              <Text style={styles.swapLink}>Swap accounts</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.walletStrip}
          >
            {toOptions.map((w) => {
              const active = toWallet?.id === w.id;
              return (
                <Pressable
                  key={`to-${w.id}`}
                  onPress={() => handlePickTo(w.id)}
                  style={({ pressed }) => [
                    styles.walletCard,
                    active && styles.walletCardActive,
                    pressed && styles.walletCardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <BankLogo name={w.name} color={w.color} size={28} />
                  <View style={styles.walletInfo}>
                    <Text style={styles.walletName} numberOfLines={1}>
                      {w.name}
                    </Text>
                    <Text style={[styles.walletBal, TABULAR]} numberOfLines={1}>
                      {peso(w.balance)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Unified Tight Amount Input with Max Helper */}
          <Text style={styles.sectionLabel}>Amount</Text>
          <Pressable
            onPress={() => amountInputRef.current?.focus()}
            style={styles.amountBox}
            accessibilityLabel="Transfer amount"
          >
            <View style={styles.amountInline}>
              <Text style={[styles.amountPeso, TABULAR, amount > 0 && styles.amountPesoActive]}>₱</Text>
              <TextInput
                ref={amountInputRef}
                value={amountText}
                onChangeText={(v) => {
                  const cleaned = v.replace(/[^0-9.]/g, '');
                  const parts = cleaned.split('.');
                  setAmountText(parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned);
                }}
                placeholder="0"
                placeholderTextColor="#B8C2BD"
                keyboardType="decimal-pad"
                style={[styles.amountInput, TABULAR, webNoOutline]}
                accessibilityLabel="Amount to transfer"
              />
            </View>
            {fromWallet && fromWallet.balance > 0 && (
              <Pressable
                onPress={handleMax}
                style={({ pressed }) => [styles.maxBtn, pressed && styles.maxBtnPressed]}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Use full balance"
              >
                <Text style={styles.maxBtnTxt}>Max</Text>
              </Pressable>
            )}
          </Pressable>
          {exceedsBalance && (
            <Text style={styles.warnTxt}>
              This exceeds {fromWallet?.name}'s current balance ({peso(fromWallet?.balance ?? 0)}).
            </Text>
          )}

          {/* Optional Note */}
          <Text style={[styles.sectionLabel, { marginTop: 12 }]}>Note (optional)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Cash-in, savings move"
            placeholderTextColor={C.ink3}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (canTransfer) handleTransfer();
            }}
            style={[styles.noteInput, webNoOutline]}
          />

          {/* Primary CTA */}
          <Pressable
            onPress={handleTransfer}
            disabled={!canTransfer}
            style={({ pressed }) => [
              styles.ctaBtn,
              !canTransfer && styles.ctaBtnDisabled,
              pressed && canTransfer && styles.ctaBtnPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canTransfer }}
            accessibilityLabel={amount > 0 ? `Transfer ${peso(amount)}` : 'Transfer money'}
          >
            <Text style={[styles.ctaTxt, TABULAR, !canTransfer && styles.ctaTxtDisabled]}>
              {amount > 0 ? `Transfer ${peso(amount)}` : 'Transfer money'}
            </Text>
          </Pressable>
        </View>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  body: {
    paddingBottom: 8,
  },
  emptyState: {
    paddingVertical: 14,
  },
  emptyTitle: {
    fontFamily: F.bold,
    fontSize: 17,
    color: C.ink,
  },
  emptySub: {
    fontFamily: F.regular,
    fontSize: 14,
    lineHeight: 20,
    color: C.ink2,
    marginTop: 6,
    marginBottom: 18,
  },
  emptyBtn: {
    backgroundColor: '#0E1111',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  emptyBtnPressed: { backgroundColor: '#252B29' },
  emptyBtnTxt: {
    fontFamily: F.bold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionLabel: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink2,
  },
  balanceHint: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink3,
  },
  swapLink: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.accentDeep,
  },
  walletStrip: {
    gap: 8,
    paddingBottom: 12,
  },
  walletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 7,
    minWidth: 122,
    maxWidth: 178,
  },
  walletCardActive: {
    borderColor: C.accent,
    backgroundColor: '#F2FBF6',
  },
  walletCardPressed: { opacity: 0.72 },
  pressed: { opacity: 0.6 },
  walletInfo: {
    flexShrink: 1,
  },
  walletName: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink,
  },
  walletBal: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
    marginTop: 1,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 6,
    minHeight: 54,
  },
  amountInline: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  amountPeso: {
    fontFamily: F.bold,
    fontSize: 30,
    lineHeight: 36,
    color: '#9BA6A0',
  },
  amountPesoActive: {
    color: C.ink,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: F.bold,
    fontSize: 30,
    lineHeight: 36,
    color: C.ink,
    letterSpacing: -0.6,
    textAlign: 'left',
    padding: 0,
  },
  maxBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  maxBtnPressed: { backgroundColor: C.recessed },
  maxBtnTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink,
  },
  warnTxt: {
    fontFamily: F.medium,
    fontSize: 12,
    color: C.warn,
    marginTop: 5,
  },
  noteInput: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 14,
    color: C.ink,
    marginTop: 6,
    marginBottom: 14,
  },
  ctaBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtnDisabled: {
    backgroundColor: C.recessed,
  },
  ctaBtnPressed: {
    backgroundColor: C.accentDeep,
  },
  ctaTxt: {
    fontFamily: F.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  ctaTxtDisabled: {
    color: C.ink2,
  },
});
