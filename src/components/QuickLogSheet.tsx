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
import { C, F, TABULAR } from '../theme';
import type { ExpenseCategory, IncomeCategory } from '../types';
import { peso } from '../utils/format';
import { BankLogo } from './BankLogo';
import { Sheet } from './Sheet';

export interface QuickLogSheetProps {
  visible: boolean;
  onClose: () => void;
  initialKind?: 'expense' | 'income';
  onOpenChat?: () => void;
}

interface CategoryOption<T extends string> {
  label: string;
  value: T;
}

const EXPENSE_OPTIONS: CategoryOption<ExpenseCategory>[] = [
  { label: 'Food', value: 'Food' },
  { label: 'Transport', value: 'Transport' },
  { label: 'Bills', value: 'Bills' },
  { label: 'Shopping', value: 'Shopping' },
  { label: 'Subscriptions', value: 'Subscriptions' },
  { label: 'Health', value: 'Health' },
  { label: 'Leisure', value: 'Entertainment' },
  { label: 'Others', value: 'Others' },
];

const INCOME_OPTIONS: CategoryOption<IncomeCategory>[] = [
  { label: 'Salary', value: 'Salary' },
  { label: 'Allowance', value: 'Allowance' },
  { label: 'Freelance', value: 'Freelance' },
  { label: 'Gift', value: 'Gifts Received' },
  { label: 'Refund', value: 'Other Income' },
  { label: 'Other', value: 'Other Income' },
];

const QUICK_AMOUNTS = [50, 100, 250, 500, 1000];

function parseAmountText(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
}

function formatInputNumber(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  return n % 1 === 0 ? String(Math.round(n)) : n.toFixed(2);
}

export const QuickLogSheet: React.FC<QuickLogSheetProps> = ({
  visible,
  onClose,
  initialKind = 'expense',
  onOpenChat,
}) => {
  const wallets = usePipStore((s) => s.wallets);
  const addTransaction = usePipStore((s) => s.addTransaction);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const bumpMascot = usePipStore((s) => s.bumpMascot);

  const [kind, setKind] = useState<'expense' | 'income'>(initialKind);
  const [amountText, setAmountText] = useState('');
  const [walletId, setWalletId] = useState('');
  const [expenseLabel, setExpenseLabel] = useState<string>(EXPENSE_OPTIONS[0].label);
  const [incomeLabel, setIncomeLabel] = useState<string>(INCOME_OPTIONS[0].label);
  const [note, setNote] = useState('');

  const amountInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (visible) {
      setKind(initialKind);
      setAmountText('');
      setNote('');
      setExpenseLabel(EXPENSE_OPTIONS[0].label);
      setIncomeLabel(INCOME_OPTIONS[0].label);
      setWalletId((prev) => (wallets.some((w) => w.id === prev) ? prev : wallets[0]?.id ?? ''));
    }
  }, [visible, initialKind, wallets]);

  const amount = useMemo(() => parseAmountText(amountText), [amountText]);
  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === walletId) ?? wallets[0],
    [wallets, walletId],
  );

  const activeCategory = useMemo(() => {
    if (kind === 'expense') {
      return EXPENSE_OPTIONS.find((o) => o.label === expenseLabel) ?? EXPENSE_OPTIONS[0];
    }
    return INCOME_OPTIONS.find((o) => o.label === incomeLabel) ?? INCOME_OPTIONS[0];
  }, [kind, expenseLabel, incomeLabel]);

  const canSave = amount > 0 && Boolean(selectedWallet);

  // Tight dynamic width so ₱ sits directly beside the digits as one unified centered figure on Web & Native
  const amountInputWidth = useMemo(() => {
    const display = amountText || '0';
    const dots = (display.match(/\./g) || []).length;
    const digits = display.length - dots;
    return Math.min(220, Math.max(26, digits * 22 + dots * 10 + 6));
  }, [amountText]);

  const handleQuickAdd = (delta: number) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    const next = Math.round((amount + delta) * 100) / 100;
    setAmountText(formatInputNumber(next));
  };

  const handleOpenChat = () => {
    onClose();
    onOpenChat?.();
  };

  const handleSave = () => {
    if (!canSave || !selectedWallet) return;

    const cleanNote = note.trim();
    addTransaction({
      kind,
      amount,
      category: activeCategory.value,
      merchant: cleanNote || activeCategory.label,
      note: cleanNote || undefined,
      walletId: selectedWallet.id,
      date: new Date().toISOString(),
      source: 'manual',
    });

    triggerFeedback({
      title: `Saved ${peso(amount)}`,
      subtitle: `${activeCategory.label} · ${selectedWallet.name}`,
      kind: 'success',
    });
    bumpMascot();

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    setAmountText('');
    setNote('');
    onClose();
  };

  const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Log entry"
      rightAction={
        onOpenChat ? (
          <Pressable
            onPress={handleOpenChat}
            hitSlop={8}
            style={({ pressed }) => [styles.chatLinkBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.chatLinkTxt}>Ask Eggy</Text>
          </Pressable>
        ) : undefined
      }
    >
      <View style={styles.body}>
        {/* 2-Tab Segmented Control (zero icons) */}
        <View style={styles.segmentTrack}>
          {(['expense', 'income'] as const).map((tab) => {
            const active = kind === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setKind(tab);
                }}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.segmentTxt, active && styles.segmentTxtActive]}>
                  {tab === 'expense' ? 'Expense' : 'Income'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Unified Centered Peso Input — ₱ sits tightly right beside the digits */}
        <View style={styles.amountCard}>
          <Pressable
            onPress={() => amountInputRef.current?.focus()}
            style={styles.amountRow}
            accessibilityLabel="Amount input"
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
                style={[styles.amountInput, TABULAR, { width: amountInputWidth }, webNoOutline]}
              />
            </View>
            {amount > 0 && (
              <Pressable
                onPress={() => setAmountText('')}
                hitSlop={8}
                style={({ pressed }) => [styles.clearAmtBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Clear amount"
              >
                <Text style={styles.clearAmtTxt}>Clear</Text>
              </Pressable>
            )}
          </Pressable>

          <View style={styles.quickRow}>
            {QUICK_AMOUNTS.map((val) => (
              <Pressable
                key={val}
                onPress={() => handleQuickAdd(val)}
                style={({ pressed }) => [styles.quickChip, pressed && styles.quickChipPressed]}
              >
                <Text style={[styles.quickChipTxt, TABULAR]}>+{val.toLocaleString('en-US')}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Account Selector */}
        <Text style={styles.sectionLabel}>Account</Text>
        {wallets.length === 0 ? (
          <View style={styles.emptyWalletBox}>
            <Text style={styles.emptyWalletTxt}>Add an account in Wallets first to log an entry.</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.walletStrip}
          >
            {wallets.map((w) => {
              const active = selectedWallet?.id === w.id;
              return (
                <Pressable
                  key={w.id}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    setWalletId(w.id);
                  }}
                  style={({ pressed }) => [styles.walletChip, active && styles.walletChipActive, pressed && styles.walletChipPressed]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <BankLogo name={w.name} color={w.color} size={30} />
                  <View style={styles.walletChipText}>
                    <Text style={styles.walletChipName} numberOfLines={1}>
                      {w.name}
                    </Text>
                    <Text style={[styles.walletChipBal, TABULAR]} numberOfLines={1}>
                      {peso(w.balance)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Category / Source Chip Grid (text-only, zero noisy icons) */}
        <Text style={styles.sectionLabel}>{kind === 'expense' ? 'Category' : 'Source'}</Text>
        <View style={styles.catGrid}>
          {(kind === 'expense' ? EXPENSE_OPTIONS : INCOME_OPTIONS).map((opt) => {
            const active = (kind === 'expense' ? expenseLabel : incomeLabel) === opt.label;
            return (
              <Pressable
                key={opt.label}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  if (kind === 'expense') setExpenseLabel(opt.label);
                  else setIncomeLabel(opt.label);
                }}
                style={({ pressed }) => [styles.catChip, active && styles.catChipActive, pressed && styles.catChipPressed]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.catChipTxt, active && styles.catChipTxtActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Single-line Note / Merchant Input */}
        <Text style={styles.sectionLabel}>Note</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={
            kind === 'expense'
              ? 'What was this for? (e.g. Jollibee, Grab, Rent)'
              : 'Where did this come from? (e.g. Payroll, Client)'
          }
          placeholderTextColor={C.ink3}
          returnKeyType="done"
          onSubmitEditing={() => {
            if (canSave) handleSave();
          }}
          style={[styles.noteInput, webNoOutline]}
        />

        {/* Primary CTA — compactly balanced so it is always 100% visible */}
        <Pressable
          onPress={handleSave}
          disabled={!canSave}
          style={({ pressed }) => [
            styles.saveBtn,
            !canSave && styles.saveBtnDisabled,
            pressed && canSave && styles.saveBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
        >
          <Text style={[styles.saveBtnTxt, TABULAR, !canSave && styles.saveBtnTxtDisabled]}>
            {kind === 'expense' ? 'Save expense' : 'Save income'}
            {amount > 0 ? ` · ${peso(amount)}` : ''}
          </Text>
        </Pressable>
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  body: {
    paddingBottom: 8,
  },
  chatLinkBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  chatLinkTxt: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.accentDeep,
  },
  pressed: { opacity: 0.6 },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: '#F3F5F4',
    borderRadius: 13,
    padding: 3,
    gap: 3,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0E1111',
  },
  segmentTxt: {
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.ink2,
  },
  segmentTxtActive: {
    color: '#FFFFFF',
  },
  amountCard: {
    backgroundColor: C.mist,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    marginBottom: 12,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    position: 'relative',
  },
  amountInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  amountPeso: {
    fontFamily: F.bold,
    fontSize: 34,
    lineHeight: 40,
    color: '#9BA6A0',
  },
  amountPesoActive: {
    color: C.ink,
  },
  amountInput: {
    fontFamily: F.bold,
    fontSize: 34,
    lineHeight: 40,
    color: C.ink,
    letterSpacing: -0.6,
    textAlign: 'left',
    padding: 0,
  },
  clearAmtBtn: {
    position: 'absolute',
    right: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E7ECE9',
  },
  clearAmtTxt: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  quickChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickChipPressed: {
    backgroundColor: C.accentTint,
    borderColor: C.accent,
  },
  quickChipTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink,
  },
  sectionLabel: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink2,
    marginBottom: 6,
  },
  emptyWalletBox: {
    backgroundColor: C.mist,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  emptyWalletTxt: {
    fontFamily: F.regular,
    fontSize: 12.5,
    color: C.ink2,
  },
  walletStrip: {
    gap: 8,
    paddingBottom: 12,
  },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 7,
    minWidth: 120,
    maxWidth: 176,
  },
  walletChipActive: {
    borderColor: C.accent,
    backgroundColor: '#F2FBF6',
  },
  walletChipPressed: { opacity: 0.72 },
  walletChipText: {
    flexShrink: 1,
  },
  walletChipName: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink,
  },
  walletChipBal: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
    marginTop: 1,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  catChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  catChipActive: {
    backgroundColor: '#0E1111',
    borderColor: '#0E1111',
  },
  catChipPressed: { opacity: 0.7 },
  catChipTxt: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.ink2,
  },
  catChipTxtActive: {
    fontFamily: F.semi,
    color: '#FFFFFF',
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
    marginBottom: 14,
  },
  saveBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    backgroundColor: C.recessed,
  },
  saveBtnPressed: {
    backgroundColor: C.accentDeep,
  },
  saveBtnTxt: {
    fontFamily: F.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  saveBtnTxtDisabled: {
    color: C.ink2,
  },
});
