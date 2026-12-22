import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nextBillDue } from '../ai/fuzzy/moneyHealth';
import { ArepIcon } from '../components/ArepIcons';
import { BankLogo } from '../components/BankLogo';
import { ArepLogo } from '../components/BrandMark';
import { Sheet } from '../components/Sheet';
import { WALLET_TYPE_LABELS } from '../data/seed';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { Wallet } from '../types';
import { compactPeso, dueLabel, peso } from '../utils/format';
import { useNow } from '../utils/useNow';

type WalletFilter = 'all' | 'ewallet' | 'bank' | 'other';

interface Props {
  onOpenBudgets: () => void;
  onOpenAddWallet: () => void;
  onOpenEditWallet: (wallet: Wallet) => void;
  onOpenTransfer: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

export const WalletsScreen: React.FC<Props> = ({
  onOpenBudgets,
  onOpenAddWallet,
  onOpenEditWallet,
  onOpenTransfer,
}) => {
  const wallets = usePipStore((s) => s.wallets);
  const loans = usePipStore((s) => s.loans);
  const subscriptions = usePipStore((s) => s.subscriptions);
  const bills = usePipStore((s) => s.bills);
  const addLoan = usePipStore((s) => s.addLoan);
  const payLoan = usePipStore((s) => s.payLoan);
  const settleLoan = usePipStore((s) => s.settleLoan);
  const updateLoan = usePipStore((s) => s.updateLoan);
  const deleteLoan = usePipStore((s) => s.deleteLoan);
  const addSubscription = usePipStore((s) => s.addSubscription);
  const toggleSubscription = usePipStore((s) => s.toggleSubscription);
  const paySubscription = usePipStore((s) => s.paySubscription);
  const updateSubscription = usePipStore((s) => s.updateSubscription);
  const deleteSubscription = usePipStore((s) => s.deleteSubscription);
  const addBill = usePipStore((s) => s.addBill);
  const payBill = usePipStore((s) => s.payBill);
  const updateBill = usePipStore((s) => s.updateBill);
  const deleteBill = usePipStore((s) => s.deleteBill);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const darkMode = usePipStore((s) => s.darkMode);

  const primaryBtnBg = darkMode ? '#168053' : C.accent;
  const invertedPillBg = darkMode ? C.ink : C.obsidian;
  const invertedPillInk = darkMode ? C.bg : '#FFFFFF';

  const [filter, setFilter] = useState<WalletFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingLoanId, setEditingLoanId] = useState<string | null>(null);
  const [editingRecurringId, setEditingRecurringId] = useState<string | null>(null);

  // Add Loan Sheet state
  const [loanOpen, setLoanOpen] = useState(false);
  const [loanDir, setLoanDir] = useState<'owed' | 'owe' | 'installment'>('owed');
  const [loanPerson, setLoanPerson] = useState('');
  const [loanAmt, setLoanAmt] = useState('');
  const [loanMonths, setLoanMonths] = useState('3');

  // Add Bill / Subscription Sheet state
  const [recurringOpen, setRecurringOpen] = useState<'sub' | 'bill' | null>(null);
  const [recName, setRecName] = useState('');
  const [recAmt, setRecAmt] = useState('');
  const [recDay, setRecDay] = useState('15');

  const insets = useSafeAreaInsets();
  const now = useNow();

  const totalLiquid = useMemo(
    () => wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0),
    [wallets],
  );

  const filteredWallets = useMemo(() => {
    if (filter === 'all') return wallets;
    if (filter === 'ewallet') return wallets.filter((w) => w.type === 'ewallet');
    if (filter === 'bank') return wallets.filter((w) => w.type === 'bank');
    return wallets.filter((w) => w.type === 'cash' || w.type === 'savings' || w.type === 'credit');
  }, [wallets, filter]);

  const activeLoans = useMemo(() => loans.filter((l) => !l.settled), [loans]);

  const openLoanSheet = (loan?: (typeof loans)[number]) => {
    setConfirmDeleteId(null);
    if (!loan && wallets.length === 0) {
      triggerFeedback({ title: 'Add a wallet first', subtitle: 'Loans need an account to settle against.', kind: 'warning' });
      return;
    }
    if (loan) {
      setEditingLoanId(loan.id);
      setLoanDir(loan.kind === 'installment' ? 'installment' : loan.direction === 'owed' ? 'owed' : 'owe');
      setLoanPerson(loan.person);
      setLoanAmt(String(loan.principal));
      setLoanMonths(String(loan.installment?.count ?? 3));
    } else {
      setEditingLoanId(null);
      setLoanDir('owed');
      setLoanPerson('');
      setLoanAmt('');
      setLoanMonths('3');
    }
    setLoanOpen(true);
  };

  const openRecurringSheet = (kind: 'sub' | 'bill', subscriptionId?: string, billId?: string) => {
    setConfirmDeleteId(null);
    if (wallets.length === 0) {
      triggerFeedback({ title: 'Add a wallet first', subtitle: 'Bills and subscriptions pay from an account.', kind: 'warning' });
      return;
    }
    if (kind === 'sub' && subscriptionId) {
      const sub = subscriptions.find((x) => x.id === subscriptionId);
      if (!sub) return;
      setEditingRecurringId(sub.id);
      setRecName(sub.name);
      setRecAmt(String(sub.amount));
      setRecDay(String(Math.min(28, Math.max(1, new Date(sub.nextDue).getDate()))));
    } else if (kind === 'bill' && billId) {
      const bill = bills.find((x) => x.id === billId);
      if (!bill) return;
      setEditingRecurringId(bill.id);
      setRecName(bill.name);
      setRecAmt(String(bill.amount));
      setRecDay(String(bill.dueDay));
    } else {
      setEditingRecurringId(null);
      setRecName('');
      setRecAmt('');
      setRecDay('15');
    }
    setRecurringOpen(kind);
  };

  const handleCreateLoan = () => {
    if (wallets.length === 0) {
      triggerFeedback({ title: 'Add a wallet first', kind: 'warning' });
      return;
    }
    const amt = parseFloat(loanAmt.replace(/,/g, ''));
    const person = loanPerson.trim();
    if (!person || !Number.isFinite(amt) || amt <= 0) {
      triggerFeedback({ title: 'Enter name and amount', kind: 'warning' });
      return;
    }
    const cnt = Math.max(2, parseInt(loanMonths, 10) || 3);
    const existing = editingLoanId ? loans.find((l) => l.id === editingLoanId) : null;
    if (existing) {
      updateLoan(existing.id, {
        direction: loanDir === 'owed' ? 'owed' : 'owe',
        kind: loanDir === 'installment' ? 'installment' : 'personal',
        person,
        principal: amt,
        paid: Math.min(existing.paid, amt),
        installment:
          loanDir === 'installment'
            ? {
                count: cnt,
                paidCount: Math.min(existing.installment?.paidCount ?? 0, cnt),
                amountEach: Math.round(amt / cnt),
              }
            : undefined,
      });
      triggerFeedback({ title: 'Loan updated', subtitle: `${person} · ${peso(amt)}`, kind: 'success' });
    } else {
      addLoan(
        {
          direction: loanDir === 'owed' ? 'owed' : 'owe',
          kind: loanDir === 'installment' ? 'installment' : 'personal',
          person,
          principal: amt,
          paid: 0,
          dueDate: new Date(Date.now() + 14 * 86400000).toISOString(),
          installment:
            loanDir === 'installment'
              ? { count: cnt, paidCount: 0, amountEach: Math.round(amt / cnt) }
              : undefined,
        },
        wallets[0].id,
      );
      triggerFeedback({ title: 'Loan saved', subtitle: `${person} · ${peso(amt)}`, kind: 'success' });
    }
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setEditingLoanId(null);
    setLoanPerson('');
    setLoanAmt('');
    setLoanMonths('3');
    setLoanOpen(false);
  };

  const handleCreateRecurring = () => {
    if (wallets.length === 0) {
      triggerFeedback({ title: 'Add a wallet first', kind: 'warning' });
      return;
    }
    const amt = parseFloat(recAmt.replace(/,/g, ''));
    const name = recName.trim();
    const dNum = Math.min(28, Math.max(1, parseInt(recDay, 10) || 15));
    if (!name || !Number.isFinite(amt) || amt <= 0 || !recurringOpen) {
      triggerFeedback({ title: 'Enter a name and amount', kind: 'warning' });
      return;
    }
    const due = new Date(now.getFullYear(), now.getMonth(), dNum, 9);
    if (due < now) due.setMonth(due.getMonth() + 1);
    if (recurringOpen === 'sub') {
      if (editingRecurringId) {
        updateSubscription(editingRecurringId, { name, amount: amt, nextDue: due.toISOString() });
        triggerFeedback({ title: 'Subscription updated', subtitle: `${name} · ${peso(amt)}/mo`, kind: 'success' });
      } else {
        addSubscription({
          name,
          amount: amt,
          cycle: 'monthly',
          nextDue: due.toISOString(),
          walletId: wallets[0].id,
          active: true,
          lastUsed: now.toISOString(),
        });
        triggerFeedback({ title: 'Subscription added', subtitle: `${name} · ${peso(amt)}/mo`, kind: 'success' });
      }
    } else {
      if (editingRecurringId) {
        updateBill(editingRecurringId, { name, amount: amt, dueDay: dNum });
        triggerFeedback({ title: 'Bill updated', subtitle: `${name} · Due day ${dNum}`, kind: 'success' });
      } else {
        addBill({ name, amount: amt, dueDay: dNum, walletId: wallets[0].id });
        triggerFeedback({ title: 'Bill added', subtitle: `${name} · Due day ${dNum}`, kind: 'success' });
      }
    }
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setEditingRecurringId(null);
    setRecName('');
    setRecAmt('');
    setRecDay('15');
    setRecurringOpen(null);
  };

  const confirmDelete = (id: string, run: () => void, title: string, subtitle?: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setConfirmDeleteId(null);
    run();
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    triggerFeedback({ title, subtitle, kind: 'info' });
  };

  const payLoanFrom = (loan: (typeof loans)[number], amount: number) => {
    const ok = loan.installment ? payLoan(loan.id, amount) : settleLoan(loan.id);
    if (!ok) {
      triggerFeedback({ title: 'Add a wallet first', subtitle: 'Payments need an account.', kind: 'warning' });
      return;
    }
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    triggerFeedback({
      title: loan.installment ? 'Installment paid' : 'Loan settled',
      subtitle: `${loan.person} · ${peso(amount)}`,
      kind: 'success',
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <View style={styles.topActions}>
          {wallets.length >= 2 && (
            <Pressable
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                onOpenTransfer();
              }}
              style={({ pressed }) => [styles.topActionBtn, pressed && styles.topActionBtnPressed]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Transfer between accounts"
            >
              <Text style={styles.topActionTxt}>Transfer</Text>
            </Pressable>
          )}
          <Pressable
            onPress={onOpenBudgets}
            style={({ pressed }) => [styles.topActionBtn, pressed && styles.topActionBtnPressed]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Monthly budgets"
          >
            <Text style={styles.topActionTxt}>Budgets</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 78 + insets.bottom }]}
      >
        {/* Total Balance Summary Header */}
        <View style={styles.summaryBlock}>
          <Text style={styles.summaryEyebrow}>Total balance</Text>
          <Text style={[styles.summaryAmount, TABULAR]}>{peso(totalLiquid)}</Text>
          <Text style={styles.summaryMeta}>
            {wallets.length === 0
              ? 'No accounts yet'
              : `Across ${wallets.length} ${wallets.length === 1 ? 'account' : 'accounts'}`}
          </Text>
        </View>

        {/* Primary Add Wallet or Bank CTA */}
        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            onOpenAddWallet();
          }}
          style={({ pressed }) => [
            styles.addPrimaryBtn,
            wallets.length === 0
              ? { backgroundColor: primaryBtnBg }
              : { backgroundColor: C.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Add wallet or bank"
        >
          <ArepIcon name="plus" size={16} color={wallets.length > 0 ? C.ink : '#FFFFFF'} />
          <Text style={[styles.addPrimaryTxt, wallets.length > 0 && { color: C.ink }]}>
            Add wallet or bank
          </Text>
        </Pressable>

        {/* Clean Type Filter Tabs — Underline Only */}
        <View style={[styles.filterTabs, { borderBottomColor: C.border }]}>
          {([
            ['all', 'All'],
            ['ewallet', 'E-Wallets'],
            ['bank', 'Banks'],
            ['other', 'Cash & More'],
          ] as const).map(([id, label]) => {
            const on = filter === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setFilter(id);
                }}
                style={[styles.filterTab, on && { borderBottomColor: C.accent }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.filterTabTxt, on && styles.filterTabTxtOn]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Wallets & Banks List — Crisp Company Logos via BankLogo */}
        {filteredWallets.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {wallets.length === 0 ? 'Add a wallet or bank' : 'No accounts in this filter'}
            </Text>
            <Text style={styles.emptySub}>
              {wallets.length === 0
                ? 'Pick popular PH banks like GCash, Maya, BPI, or SeaBank — or create any custom account.'
                : 'Try another filter to see the rest of your accounts.'}
            </Text>
            {wallets.length > 0 && (
              <Pressable
                onPress={() => setFilter('all')}
                style={({ pressed }) => [styles.emptyResetBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.emptyResetTxt}>Show all accounts</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={[styles.groupCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            {filteredWallets.map((w, idx) => (
              <Pressable
                key={w.id}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  onOpenEditWallet(w);
                }}
                style={({ pressed }) => [
                  styles.walletRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                  pressed && styles.walletCardPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${w.name}, ${WALLET_TYPE_LABELS[w.type] ?? 'Account'}, balance ${peso(w.balance)}`}
                accessibilityHint="Opens account editor"
              >
                <BankLogo name={w.name} color={w.color} size={40} rounded={12} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.walletName} numberOfLines={1}>
                    {w.name}
                  </Text>
                  <Text style={styles.walletType}>{WALLET_TYPE_LABELS[w.type] ?? 'Account'}</Text>
                </View>
                <View style={styles.walletRight}>
                  <Text style={[styles.walletBal, TABULAR]}>{peso(w.balance)}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {/* Loans & IOUs Section */}
        <View style={styles.section}>
          <View style={styles.secHeader}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.secTitle}>Loans & IOUs</Text>
              <Text style={styles.secSub}>Money you lent, borrowed, or pay in installments</Text>
            </View>
            <Pressable
              onPress={() => openLoanSheet()}
              style={({ pressed }) => [styles.secAddBtn, { backgroundColor: C.accentTint }, pressed && styles.pressed]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Add loan or IOU"
            >
              <Text style={[styles.secAddTxt, { color: C.accentDeep }]}>+ Add</Text>
            </Pressable>
          </View>

          {activeLoans.length === 0 ? (
            <View style={[styles.compactEmpty, { borderTopColor: C.border }]}>
              <Text style={styles.compactEmptyTxt}>No outstanding loans.</Text>
            </View>
          ) : (
            <View style={[styles.groupCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              {activeLoans.map((l, idx) => {
                const rem = Math.max(0, l.principal - l.paid);
                const step = l.installment ? l.installment.amountEach : rem;
                return (
                  <View
                    key={l.id}
                    style={[
                      styles.itemRow,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {l.person}
                      </Text>
                      <Text style={styles.itemSub} numberOfLines={1}>
                        {l.installment
                          ? `${l.installment.paidCount}/${l.installment.count} paid${l.dueDate ? ` · ${dueLabel(l.dueDate)}` : ''}`
                          : l.direction === 'owed'
                            ? 'Owes you'
                            : `You owe${l.dueDate ? ` · ${dueLabel(l.dueDate)}` : ''}`}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 5 }}>
                      <Text style={[styles.itemAmt, TABULAR, l.direction === 'owed' && { color: C.accentDeep }]}>
                        {peso(rem)}
                      </Text>
                      <View style={styles.inlineActions}>
                        <Pressable
                          onPress={() => payLoanFrom(l, step)}
                          hitSlop={6}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                        >
                          <Text style={[styles.actionLink, { color: C.accentDeep }]}>
                            {l.installment ? `Pay ${compactPeso(step)}` : 'Settle'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => openLoanSheet(l)}
                          hitSlop={6}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${l.person}`}
                        >
                          <Text style={styles.mutedLink}>Edit</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            confirmDelete(l.id, () => deleteLoan(l.id), 'Loan removed', l.person)
                          }
                          hitSlop={6}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${l.person}`}
                        >
                          <Text style={[styles.mutedLink, confirmDeleteId === l.id && { color: C.danger }]}>
                            {confirmDeleteId === l.id ? 'Confirm?' : 'Remove'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Bills & Subscriptions Section */}
        <View style={styles.section}>
          <View style={styles.secHeader}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.secTitle}>Bills & Subscriptions</Text>
              <Text style={styles.secSub}>Recurring bills and plans</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={() => openRecurringSheet('bill')}
                style={({ pressed }) => [styles.secAddBtn, { backgroundColor: C.accentTint }, pressed && styles.pressed]}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Add bill"
              >
                <Text style={[styles.secAddTxt, { color: C.accentDeep }]}>+ Bill</Text>
              </Pressable>
              <Pressable
                onPress={() => openRecurringSheet('sub')}
                style={({ pressed }) => [styles.secAddBtn, { backgroundColor: C.accentTint }, pressed && styles.pressed]}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Add subscription"
              >
                <Text style={[styles.secAddTxt, { color: C.accentDeep }]}>+ Sub</Text>
              </Pressable>
            </View>
          </View>

          {subscriptions.length === 0 && bills.length === 0 ? (
            <View style={[styles.compactEmpty, { borderTopColor: C.border }]}>
              <Text style={styles.compactEmptyTxt}>No bills or subscriptions yet.</Text>
            </View>
          ) : (
            <View style={[styles.groupCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              {subscriptions.map((s, idx) => (
                <View
                  key={s.id}
                  style={[
                    styles.itemRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                    !s.active && { opacity: 0.48 },
                  ]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text style={[styles.itemSub, TABULAR]} numberOfLines={1}>
                      {peso(s.amount)}/{s.cycle} · {s.active ? dueLabel(s.nextDue, now) : 'Paused'}
                    </Text>
                  </View>
                  <View style={styles.itemActionsCol}>
                    <View style={styles.inlineActions}>
                      {s.active && (
                        <Pressable
                          onPress={() => {
                            const ok = paySubscription(s.id);
                            if (!ok) {
                              triggerFeedback({ title: 'Add a wallet first', subtitle: 'Payments need an account.', kind: 'warning' });
                              return;
                            }
                            if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                            triggerFeedback({ title: `Paid ${s.name}`, subtitle: peso(s.amount), kind: 'success' });
                          }}
                          hitSlop={6}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                          accessibilityLabel={`Pay ${s.name}`}
                        >
                          <Text style={[styles.actionLink, { color: C.accentDeep }]}>Pay</Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => {
                          toggleSubscription(s.id);
                          triggerFeedback({
                            title: s.active ? `Paused ${s.name}` : `Resumed ${s.name}`,
                            kind: 'info',
                          });
                        }}
                        hitSlop={6}
                        style={({ pressed }) => pressed && styles.pressed}
                        accessibilityRole="button"
                        accessibilityLabel={`${s.active ? 'Pause' : 'Resume'} ${s.name}`}
                      >
                        <Text style={styles.mutedLink}>{s.active ? 'Pause' : 'Resume'}</Text>
                      </Pressable>
                    </View>
                    <View style={styles.inlineActions}>
                      <Pressable
                        onPress={() => openRecurringSheet('sub', s.id)}
                        hitSlop={6}
                        style={({ pressed }) => pressed && styles.pressed}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${s.name}`}
                      >
                        <Text style={styles.mutedLink}>Edit</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          confirmDelete(s.id, () => deleteSubscription(s.id), 'Subscription removed', s.name)
                        }
                        hitSlop={6}
                        style={({ pressed }) => pressed && styles.pressed}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${s.name}`}
                      >
                        <Text style={[styles.mutedLink, confirmDeleteId === s.id && { color: C.danger }]}>
                          {confirmDeleteId === s.id ? 'Confirm?' : 'Remove'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))}

              {bills.map((b, idx) => {
                const due = nextBillDue(b, now);
                const showDiv = idx > 0 || subscriptions.length > 0;
                return (
                  <View
                    key={b.id}
                    style={[
                      styles.itemRow,
                      showDiv && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {b.name}
                      </Text>
                      <Text style={[styles.itemSub, TABULAR]} numberOfLines={1}>
                        {peso(b.amount)} · {dueLabel(due.toISOString(), now)}
                      </Text>
                    </View>
                    <View style={styles.itemActionsCol}>
                      <Pressable
                        onPress={() => {
                          const ok = payBill(b.id);
                          if (!ok) {
                            triggerFeedback({ title: 'Add a wallet first', subtitle: 'Payments need an account.', kind: 'warning' });
                            return;
                          }
                          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                          triggerFeedback({ title: 'Bill marked paid', subtitle: `${b.name} · ${peso(b.amount)}`, kind: 'success' });
                        }}
                        hitSlop={6}
                        style={({ pressed }) => pressed && styles.pressed}
                        accessibilityRole="button"
                        accessibilityLabel={`Mark ${b.name} as paid`}
                      >
                        <Text style={[styles.actionLink, { color: C.accentDeep }]}>Pay</Text>
                      </Pressable>
                      <View style={styles.inlineActions}>
                        <Pressable
                          onPress={() => openRecurringSheet('bill', undefined, b.id)}
                          hitSlop={6}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${b.name}`}
                        >
                          <Text style={styles.mutedLink}>Edit</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => confirmDelete(b.id, () => deleteBill(b.id), 'Bill removed', b.name)}
                          hitSlop={6}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${b.name}`}
                        >
                          <Text style={[styles.mutedLink, confirmDeleteId === b.id && { color: C.danger }]}>
                            {confirmDeleteId === b.id ? 'Confirm?' : 'Remove'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ADD LOAN SHEET */}
      <Sheet
        visible={loanOpen}
        onClose={() => {
          setLoanOpen(false);
          setEditingLoanId(null);
        }}
        title={editingLoanId ? 'Edit loan or IOU' : 'Add loan or IOU'}
        subtitle="Track money lent, borrowed, or installments"
      >
        <View style={styles.segRow}>
          {([
            ['owed', 'Owed to me'],
            ['owe', 'I owe'],
            ['installment', 'Installment'],
          ] as const).map(([k, lbl]) => {
            const on = loanDir === k;
            return (
              <Pressable
                key={k}
                onPress={() => setLoanDir(k)}
                style={[styles.segBtn, on && { backgroundColor: invertedPillBg }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.segTxt, on && { color: invertedPillInk }]}>{lbl}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.fieldKicker, { marginTop: 14 }]}>Person or lender</Text>
        <TextInput
          value={loanPerson}
          onChangeText={setLoanPerson}
          placeholder="e.g. Alex, SPayLater, BillEase"
          placeholderTextColor={C.ink3}
          style={[styles.input, webNoOutline]}
        />

        <View style={styles.rowTwo}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldKicker, { marginTop: 14 }]}>Total amount (₱)</Text>
            <TextInput
              value={loanAmt}
              onChangeText={setLoanAmt}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={C.ink3}
              style={[styles.input, TABULAR, webNoOutline]}
            />
          </View>
          {loanDir === 'installment' && (
            <View style={{ width: 96 }}>
              <Text style={[styles.fieldKicker, { marginTop: 14 }]}>Months</Text>
              <TextInput
                value={loanMonths}
                onChangeText={setLoanMonths}
                keyboardType="number-pad"
                placeholder="3"
                placeholderTextColor={C.ink3}
                style={[styles.input, TABULAR, webNoOutline]}
              />
            </View>
          )}
        </View>

        <Pressable
          onPress={handleCreateLoan}
          style={({ pressed }) => [
            styles.primarySheetBtn,
            { backgroundColor: primaryBtnBg },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
        >
          <Text style={styles.primarySheetBtnTxt}>{editingLoanId ? 'Update loan' : 'Save loan'}</Text>
        </Pressable>
      </Sheet>

      {/* ADD BILL OR SUBSCRIPTION SHEET */}
      <Sheet
        visible={!!recurringOpen}
        onClose={() => {
          setRecurringOpen(null);
          setEditingRecurringId(null);
        }}
        title={
          editingRecurringId
            ? recurringOpen === 'sub'
              ? 'Edit subscription'
              : 'Edit monthly bill'
            : recurringOpen === 'sub'
              ? 'Add subscription'
              : 'Add monthly bill'
        }
        subtitle="Stay ahead of upcoming due dates"
      >
        <Text style={styles.fieldKicker}>Name</Text>
        <TextInput
          value={recName}
          onChangeText={setRecName}
          placeholder={recurringOpen === 'sub' ? 'e.g. Spotify, Netflix, iCloud+' : 'e.g. Meralco, WiFi, Rent'}
          placeholderTextColor={C.ink3}
          style={[styles.input, webNoOutline]}
        />

        <View style={styles.rowTwo}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldKicker, { marginTop: 14 }]}>Amount (₱)</Text>
            <TextInput
              value={recAmt}
              onChangeText={setRecAmt}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={C.ink3}
              style={[styles.input, TABULAR, webNoOutline]}
            />
          </View>
          <View style={{ width: 96 }}>
            <Text style={[styles.fieldKicker, { marginTop: 14 }]}>Due day</Text>
            <TextInput
              value={recDay}
              onChangeText={setRecDay}
              keyboardType="number-pad"
              placeholder="15"
              placeholderTextColor={C.ink3}
              style={[styles.input, TABULAR, webNoOutline]}
            />
          </View>
        </View>

        <Pressable
          onPress={handleCreateRecurring}
          style={({ pressed }) => [
            styles.primarySheetBtn,
            { backgroundColor: primaryBtnBg },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
        >
          <Text style={styles.primarySheetBtnTxt}>
            {editingRecurringId
              ? 'Update'
              : recurringOpen === 'sub'
                ? 'Save subscription'
                : 'Save bill'}
          </Text>
        </Pressable>
      </Sheet>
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
    paddingBottom: 8,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  topActionBtn: { paddingVertical: 6, paddingHorizontal: 2 },
  topActionBtnPressed: { opacity: 0.6 },
  topActionTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  scroll: { paddingHorizontal: 20, paddingBottom: 112 },

  summaryBlock: { paddingTop: 6, paddingBottom: 14 },
  summaryEyebrow: { fontFamily: F.medium, fontSize: 13, color: C.ink2 },
  summaryAmount: { fontFamily: F.bold, fontSize: 34, lineHeight: 40, color: C.ink, letterSpacing: -1.0, marginTop: 2 },
  summaryMeta: { fontFamily: F.regular, fontSize: 12.5, color: C.ink3, marginTop: 2 },

  addPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.accent,
    paddingVertical: 14,
    borderRadius: 15,
    marginBottom: 18,
  },
  addPrimaryBtnPressed: { backgroundColor: C.accentDeep },
  addSecondaryBtn: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  addSecondaryBtnPressed: { backgroundColor: C.mist },
  addPrimaryTxt: { fontFamily: F.bold, fontSize: 14.5, color: '#FFFFFF' },
  addSecondaryTxt: { color: C.ink },

  filterTabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    gap: 20,
    marginBottom: 14,
  },
  filterTab: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  filterTabOn: { borderBottomColor: C.accent },
  filterTabTxt: { fontFamily: F.medium, fontSize: 13.5, color: C.ink3 },
  filterTabTxtOn: { fontFamily: F.bold, color: C.ink },

  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 14,
  },
  walletName: { fontFamily: F.semi, fontSize: 15, lineHeight: 20, color: C.ink, flexShrink: 1 },
  walletType: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 1 },
  walletCardPressed: { opacity: 0.68 },
  walletRight: { alignItems: 'flex-end' },
  walletBal: { fontFamily: F.bold, fontSize: 16, lineHeight: 21, color: C.ink },
  pressed: { opacity: 0.55 },

  emptyCard: {
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 16,
    padding: 18,
  },
  emptyTitle: { fontFamily: F.semi, fontSize: 15.5, color: C.ink },
  emptySub: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 19.5, color: C.ink2, marginTop: 4 },
  emptyResetBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.mist,
  },
  emptyResetTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },

  section: { marginTop: 26 },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  secTitle: { fontFamily: F.bold, fontSize: 18, lineHeight: 23, color: C.ink, letterSpacing: -0.25 },
  secSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink3, marginTop: 1 },
  secAddBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: C.accentTint,
  },
  secAddTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.accentDeep },

  compactEmpty: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    paddingHorizontal: 2,
  },
  compactEmptyTxt: { fontFamily: F.regular, fontSize: 13.5, color: C.ink3 },

  groupCard: {
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 15,
  },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  itemTitle: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  itemSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  itemAmt: { fontFamily: F.bold, fontSize: 15.5, color: C.ink },
  inlineActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemActionsCol: { alignItems: 'flex-end', gap: 6 },
  actionLink: { fontFamily: F.bold, fontSize: 13, color: C.accentDeep },
  mutedLink: { fontFamily: F.medium, fontSize: 12.5, color: C.ink3 },

  /* Sheet Form Controls */
  fieldKicker: {
    fontFamily: F.semi,
    fontSize: 11.5,
    color: C.ink2,
    letterSpacing: 0.2,
    marginBottom: 8,
  },
  segRow: {
    flexDirection: 'row',
    backgroundColor: C.mist,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segBtnOn: {
    backgroundColor: C.obsidian,
  },
  segTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2 },
  segTxtOn: { color: '#FFFFFF' },

  input: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontFamily: F.medium,
    fontSize: 15,
    color: C.ink,
  },
  rowTwo: { flexDirection: 'row', gap: 10 },
  primarySheetBtn: {
    marginTop: 20,
    backgroundColor: C.accent,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySheetBtnPressed: { backgroundColor: C.accentDeep },
  primarySheetBtnTxt: { fontFamily: F.bold, fontSize: 15, color: '#FFFFFF' },
});
