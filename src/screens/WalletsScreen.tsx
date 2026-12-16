import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { nextBillDue } from '../ai/fuzzy/moneyHealth';
import { ArepIcon } from '../components/ArepIcons';
import { ArepLogo } from '../components/BrandMark';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, WALLET_PRESETS } from '../theme';
import { compactPeso, dueLabel, peso } from '../utils/format';

type SubTab = 'accounts' | 'bills' | 'loans' | 'goals';

interface Props {
  onToast: (m: string) => void;
  onActionSuccess: (pose?: 'happy' | 'celebrating') => void;
  onOpenBudgets: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

export const WalletsScreen: React.FC<Props> = ({ onToast, onActionSuccess, onOpenBudgets }) => {
  const {
    wallets,
    subscriptions,
    bills,
    loans,
    goals,
    addWallet,
    updateWalletBalance,
    deleteWallet,
    addTransaction,
    addSubscription,
    paySubscription,
    toggleSubscription,
    addBill,
    payBill,
    addLoan,
    payLoan,
    addGoal,
    contributeGoal,
  } = usePipStore();

  const [sub, setSub] = useState<SubTab>('accounts');
  const [formOpen, setFormOpen] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);
  const [inputA, setInputA] = useState('');
  const [inputB, setInputB] = useState('');
  const [inputC, setInputC] = useState('15');
  const [fromId, setFromId] = useState(wallets[0]?.id ?? '');
  const [toId, setToId] = useState(wallets[1]?.id ?? '');
  const [loanDir, setLoanDir] = useState<'owed' | 'owe' | 'installment'>('owed');

  const now = new Date();
  const totalLiquid = wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0);

  const resetForm = () => {
    setFormOpen(null);
    setInputA('');
    setInputB('');
    setInputC('15');
  };

  const activeLoans = loans.filter((l) => !l.settled);

  return (
    <View style={styles.root}>
      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <Pressable onPress={onOpenBudgets} style={styles.topAction} hitSlop={8}>
          <ArepIcon name="sliders" size={16} color={C.ink} />
          <Text style={styles.topActionTxt}>Budgets</Text>
        </Pressable>
      </View>

      {/* Crisp Typographic Tabs with Emerald Underline (ZERO pill-on-pill) */}
      <View style={styles.tabRow}>
        {([
          ['accounts', 'Accounts'],
          ['bills', 'Bills'],
          ['loans', 'Loans'],
          ['goals', 'Goals'],
        ] as const).map(([id, label]) => {
          const on = sub === id;
          return (
            <Pressable
              key={id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSub(id);
                resetForm();
              }}
              style={[styles.tabBtn, on && styles.tabBtnOn]}
            >
              <Text style={[styles.tabTxt, on && styles.tabTxtOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* 1. ACCOUNTS */}
        {sub === 'accounts' && (
          <>
            <View style={styles.summaryStrip}>
              <View>
                <Text style={styles.summaryLbl}>Combined liquid balance</Text>
                <Text style={[styles.summaryVal, TABULAR]}>{peso(totalLiquid)}</Text>
              </View>
              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => setFormOpen(formOpen === 'transfer' ? null : 'transfer')}
                  style={[styles.hairlineBtn, formOpen === 'transfer' && styles.hairlineBtnOn]}
                >
                  <Text style={[styles.hairlineBtnTxt, formOpen === 'transfer' && styles.hairlineBtnTxtOn]}>Move</Text>
                </Pressable>
                <Pressable
                  onPress={() => setFormOpen(formOpen === 'addWallet' ? null : 'addWallet')}
                  style={[styles.hairlineBtn, formOpen === 'addWallet' && styles.hairlineBtnOn]}
                >
                  <Text style={[styles.hairlineBtnTxt, formOpen === 'addWallet' && styles.hairlineBtnTxtOn]}>+ Add</Text>
                </Pressable>
              </View>
            </View>

            {formOpen === 'transfer' && (
              <View style={styles.formBox}>
                <Text style={styles.formLbl}>From</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {wallets.map((w) => {
                    const on = (fromId || wallets[0]?.id) === w.id;
                    return (
                      <Pressable key={w.id} onPress={() => setFromId(w.id)} style={[styles.chip, on && styles.chipOn]}>
                        <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{w.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Text style={[styles.formLbl, { marginTop: 10 }]}>To</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {wallets.map((w) => {
                    const on = toId === w.id;
                    return (
                      <Pressable key={w.id} onPress={() => setToId(w.id)} style={[styles.chip, on && styles.chipOn]}>
                        <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{w.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View style={styles.formRow}>
                  <TextInput
                    value={inputA}
                    onChangeText={setInputA}
                    keyboardType="decimal-pad"
                    placeholder="Amount (₱)"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, { flex: 1 }, webNoOutline]}
                  />
                  <Pressable
                    onPress={() => {
                      const amt = parseFloat(inputA.replace(/,/g, ''));
                      const f = fromId || wallets[0]?.id;
                      const t = toId || wallets.find((w) => w.id !== f)?.id;
                      if (!amt || !f || !t || f === t) return onToast('Pick two wallets and a valid amount');
                      addTransaction({
                        kind: 'transfer',
                        amount: amt,
                        category: 'Transfer',
                        merchant: 'Transfer',
                        walletId: f,
                        toWalletId: t,
                        date: new Date().toISOString(),
                        source: 'manual',
                      });
                      resetForm();
                      onActionSuccess('happy');
                      onToast(`Moved ${peso(amt)}`);
                    }}
                    style={styles.ctaBtn}
                  >
                    <Text style={styles.ctaTxt}>Transfer</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {formOpen === 'addWallet' && (
              <View style={styles.formBox}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {WALLET_PRESETS.map((p, i) => (
                    <Pressable key={p.key} onPress={() => setPresetIdx(i)} style={[styles.chip, presetIdx === i && styles.chipOn]}>
                      <Text style={[styles.chipTxt, presetIdx === i && styles.chipTxtOn]}>{p.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <View style={styles.formRow}>
                  <TextInput
                    value={inputA}
                    onChangeText={setInputA}
                    keyboardType="decimal-pad"
                    placeholder="Balance (₱)"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, { flex: 1 }, webNoOutline]}
                  />
                  <Pressable
                    onPress={() => {
                      const p = WALLET_PRESETS[presetIdx];
                      addWallet({
                        key: p.key,
                        name: p.name,
                        type: p.type,
                        balance: parseFloat(inputA.replace(/,/g, '')) || 0,
                        color: p.color,
                      });
                      resetForm();
                      onToast(`Added ${p.name}`);
                    }}
                    style={styles.ctaBtn}
                  >
                    <Text style={styles.ctaTxt}>Add</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View>
              {wallets.map((w, idx) => (
                <View key={w.id} style={[styles.listRow, idx > 0 && styles.rowDiv]}>
                  <View style={styles.iconCircle}>
                    <ArepIcon
                      name={w.type === 'bank' ? 'bank' : w.type === 'cash' ? 'cash' : 'phone'}
                      size={18}
                      color={C.ink}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{w.name}</Text>
                    <Text style={styles.itemSub}>
                      {w.type === 'ewallet' ? 'E-wallet' : w.type.charAt(0).toUpperCase() + w.type.slice(1)}
                    </Text>
                  </View>
                  {editingId === w.id ? (
                    <View style={styles.btnRow}>
                      <TextInput
                        value={editVal}
                        onChangeText={setEditVal}
                        keyboardType="decimal-pad"
                        style={[styles.miniInput, webNoOutline]}
                        autoFocus
                      />
                      <Pressable
                        onPress={() => {
                          const n = parseFloat(editVal.replace(/,/g, ''));
                          if (Number.isFinite(n)) {
                            updateWalletBalance(w.id, n);
                            onToast('Balance updated');
                          }
                          setEditingId(null);
                        }}
                        style={styles.miniCta}
                      >
                        <Text style={styles.miniCtaTxt}>Save</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.itemAmt, TABULAR]}>{peso(w.balance)}</Text>
                      <View style={{ flexDirection: 'row', gap: 12, marginTop: 3 }}>
                        <Pressable
                          onPress={() => {
                            setEditingId(w.id);
                            setEditVal(String(w.balance));
                          }}
                          hitSlop={6}
                        >
                          <Text style={styles.link}>Edit</Text>
                        </Pressable>
                        {wallets.length > 1 && (
                          <Pressable onPress={() => deleteWallet(w.id)} hitSlop={6}>
                            <Text style={[styles.link, { color: C.danger }]}>Remove</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              ))}
            </View>
          </>
        )}

        {/* 2. BILLS & SUBSCRIPTIONS */}
        {sub === 'bills' && (
          <>
            <View style={[styles.btnRow, { marginBottom: 16 }]}>
              <Pressable
                onPress={() => setFormOpen(formOpen === 'sub' ? null : 'sub')}
                style={[styles.hairlineBtn, formOpen === 'sub' && styles.hairlineBtnOn]}
              >
                <Text style={[styles.hairlineBtnTxt, formOpen === 'sub' && styles.hairlineBtnTxtOn]}>+ Subscription</Text>
              </Pressable>
              <Pressable
                onPress={() => setFormOpen(formOpen === 'bill' ? null : 'bill')}
                style={[styles.hairlineBtn, formOpen === 'bill' && styles.hairlineBtnOn]}
              >
                <Text style={[styles.hairlineBtnTxt, formOpen === 'bill' && styles.hairlineBtnTxtOn]}>+ Monthly Bill</Text>
              </Pressable>
            </View>

            {(formOpen === 'sub' || formOpen === 'bill') && (
              <View style={styles.formBox}>
                <TextInput
                  value={inputA}
                  onChangeText={setInputA}
                  placeholder={formOpen === 'sub' ? 'Netflix, Spotify...' : 'Meralco, WiFi...'}
                  placeholderTextColor={C.ink3}
                  style={[styles.input, webNoOutline]}
                />
                <View style={styles.formRow}>
                  <TextInput
                    value={inputB}
                    onChangeText={setInputB}
                    keyboardType="decimal-pad"
                    placeholder="Amount (₱)"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, { flex: 1 }, webNoOutline]}
                  />
                  <TextInput
                    value={inputC}
                    onChangeText={setInputC}
                    keyboardType="number-pad"
                    placeholder="Day"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, { width: 64 }, webNoOutline]}
                  />
                  <Pressable
                    onPress={() => {
                      const amt = parseFloat(inputB.replace(/,/g, ''));
                      const dNum = Math.min(28, Math.max(1, parseInt(inputC, 10) || 15));
                      if (!inputA.trim() || !amt) return;
                      if (formOpen === 'sub') {
                        const due = new Date(now.getFullYear(), now.getMonth(), dNum, 9);
                        if (due < now) due.setMonth(due.getMonth() + 1);
                        addSubscription({
                          name: inputA.trim(),
                          amount: amt,
                          cycle: 'monthly',
                          nextDue: due.toISOString(),
                          walletId: wallets[0]?.id ?? 'w_gcash',
                          active: true,
                          lastUsed: now.toISOString(),
                        });
                      } else {
                        addBill({ name: inputA.trim(), amount: amt, dueDay: dNum, walletId: wallets[0]?.id });
                      }
                      resetForm();
                      onToast(`Added ${inputA.trim()}`);
                    }}
                    style={styles.ctaBtn}
                  >
                    <Text style={styles.ctaTxt}>Save</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <Text style={styles.secLbl}>SUBSCRIPTIONS</Text>
            <View style={styles.sectionBlock}>
              {subscriptions.map((s, idx) => (
                <View key={s.id} style={[styles.listRow, idx > 0 && styles.rowDiv, !s.active && { opacity: 0.45 }]}>
                  <View style={styles.iconCircle}>
                    <ArepIcon name="repeat" size={17} color={C.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{s.name}</Text>
                    <Text style={[styles.itemSub, TABULAR]}>
                      {peso(s.amount)}/{s.cycle} · {s.active ? dueLabel(s.nextDue, now) : 'Paused'}
                    </Text>
                  </View>
                  <View style={styles.inlineActions}>
                    {s.active && (
                      <Pressable
                        onPress={() => {
                          paySubscription(s.id);
                          onActionSuccess('happy');
                          onToast(`Paid ${s.name}`);
                        }}
                        hitSlop={8}
                      >
                        <Text style={styles.emeraldAction}>Pay</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => toggleSubscription(s.id)} hitSlop={8}>
                      <Text style={styles.mutedAction}>{s.active ? 'Pause' : 'Resume'}</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>

            <Text style={[styles.secLbl, { marginTop: 22 }]}>MONTHLY BILLS</Text>
            <View style={styles.sectionBlock}>
              {bills.map((b, idx) => {
                const due = nextBillDue(b, now);
                return (
                  <View key={b.id} style={[styles.listRow, idx > 0 && styles.rowDiv]}>
                    <View style={styles.iconCircle}>
                      <ArepIcon name="bolt" size={17} color={C.ink} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{b.name}</Text>
                      <Text style={[styles.itemSub, TABULAR]}>
                        {peso(b.amount)} · {dueLabel(due.toISOString(), now)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        payBill(b.id);
                        onActionSuccess('happy');
                        onToast(`Marked ${b.name} paid`);
                      }}
                      hitSlop={8}
                    >
                      <Text style={styles.emeraldAction}>Pay</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* 3. LOANS */}
        {sub === 'loans' && (
          <>
            <Pressable
              onPress={() => setFormOpen(formOpen === 'loan' ? null : 'loan')}
              style={[styles.hairlineBtn, { alignSelf: 'flex-start', marginBottom: 14 }, formOpen === 'loan' && styles.hairlineBtnOn]}
            >
              <Text style={[styles.hairlineBtnTxt, formOpen === 'loan' && styles.hairlineBtnTxtOn]}>
                {formOpen === 'loan' ? 'Close' : '+ Add Loan'}
              </Text>
            </Pressable>

            {formOpen === 'loan' && (
              <View style={styles.formBox}>
                <View style={styles.chipRow}>
                  {([
                    ['owed', 'Owed to me'],
                    ['owe', 'I owe'],
                    ['installment', 'Installment'],
                  ] as const).map(([k, l]) => (
                    <Pressable key={k} onPress={() => setLoanDir(k)} style={[styles.chip, loanDir === k && styles.chipOn]}>
                      <Text style={[styles.chipTxt, loanDir === k && styles.chipTxtOn]}>{l}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={inputA}
                  onChangeText={setInputA}
                  placeholder="Name or lender (e.g. Mark, SPayLater)"
                  placeholderTextColor={C.ink3}
                  style={[styles.input, { marginTop: 10 }, webNoOutline]}
                />
                <View style={styles.formRow}>
                  <TextInput
                    value={inputB}
                    onChangeText={setInputB}
                    keyboardType="decimal-pad"
                    placeholder="Total (₱)"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, { flex: 1 }, webNoOutline]}
                  />
                  {loanDir === 'installment' && (
                    <TextInput
                      value={inputC}
                      onChangeText={setInputC}
                      keyboardType="number-pad"
                      placeholder="Mos"
                      placeholderTextColor={C.ink3}
                      style={[styles.input, { width: 62 }, webNoOutline]}
                    />
                  )}
                  <Pressable
                    onPress={() => {
                      const amt = parseFloat(inputB.replace(/,/g, ''));
                      if (!inputA.trim() || !amt) return;
                      const cnt = Math.max(2, parseInt(inputC, 10) || 3);
                      addLoan({
                        direction: loanDir === 'owed' ? 'owed' : 'owe',
                        kind: loanDir === 'installment' ? 'installment' : 'personal',
                        person: inputA.trim(),
                        principal: amt,
                        paid: 0,
                        dueDate: new Date(Date.now() + 14 * 86400000).toISOString(),
                        installment:
                          loanDir === 'installment'
                            ? { count: cnt, paidCount: 0, amountEach: Math.round(amt / cnt) }
                            : undefined,
                      });
                      resetForm();
                      onToast(`Saved loan with ${inputA.trim()}`);
                    }}
                    style={styles.ctaBtn}
                  >
                    <Text style={styles.ctaTxt}>Save</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {activeLoans.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTxt}>No active loans or installments.</Text>
              </View>
            ) : (
              <View style={styles.sectionBlock}>
                {activeLoans.map((l, idx) => {
                  const rem = Math.max(0, l.principal - l.paid);
                  const step = l.installment ? l.installment.amountEach : rem;
                  return (
                    <View key={l.id} style={[styles.listRow, idx > 0 && styles.rowDiv]}>
                      <View style={styles.iconCircle}>
                        <ArepIcon name="users" size={17} color={l.direction === 'owed' ? C.accent : C.ink} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{l.person}</Text>
                        <Text style={styles.itemSub}>
                          {l.installment
                            ? `${l.installment.paidCount}/${l.installment.count} paid${l.dueDate ? ` · ${dueLabel(l.dueDate)}` : ''}`
                            : l.direction === 'owed'
                              ? 'Owes you'
                              : `You owe${l.dueDate ? ` · ${dueLabel(l.dueDate)}` : ''}`}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 3 }}>
                        <Text style={[styles.itemAmt, TABULAR, { color: l.direction === 'owed' ? C.accent : C.ink }]}>
                          {peso(rem)}
                        </Text>
                        <Pressable
                          onPress={() => {
                            payLoan(l.id, step);
                            onActionSuccess('happy');
                            onToast(`Updated ${l.person}`);
                          }}
                          hitSlop={6}
                        >
                          <Text style={styles.emeraldAction}>
                            {l.installment ? `Pay ${compactPeso(step)}` : 'Settle'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}

        {/* 4. GOALS */}
        {sub === 'goals' && (
          <>
            <Pressable
              onPress={() => setFormOpen(formOpen === 'goal' ? null : 'goal')}
              style={[styles.hairlineBtn, { alignSelf: 'flex-start', marginBottom: 14 }, formOpen === 'goal' && styles.hairlineBtnOn]}
            >
              <Text style={[styles.hairlineBtnTxt, formOpen === 'goal' && styles.hairlineBtnTxtOn]}>
                {formOpen === 'goal' ? 'Close' : '+ New Goal'}
              </Text>
            </Pressable>

            {formOpen === 'goal' && (
              <View style={styles.formBox}>
                <TextInput
                  value={inputA}
                  onChangeText={setInputA}
                  placeholder="Goal name (e.g. New phone)"
                  placeholderTextColor={C.ink3}
                  style={[styles.input, webNoOutline]}
                />
                <View style={styles.formRow}>
                  <TextInput
                    value={inputB}
                    onChangeText={setInputB}
                    keyboardType="decimal-pad"
                    placeholder="Target (₱)"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, { flex: 1 }, webNoOutline]}
                  />
                  <Pressable
                    onPress={() => {
                      const t = parseFloat(inputB.replace(/,/g, ''));
                      if (!inputA.trim() || !t) return;
                      addGoal({ name: inputA.trim(), emoji: 'target', target: t, saved: 0 });
                      resetForm();
                      onToast(`Goal added: ${inputA.trim()}`);
                    }}
                    style={styles.ctaBtn}
                  >
                    <Text style={styles.ctaTxt}>Create</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.sectionBlock}>
              {goals.map((g, idx) => {
                const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
                return (
                  <View key={g.id} style={[styles.goalRow, idx > 0 && styles.rowDiv]}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>{g.name}</Text>
                      <Text style={[styles.goalPct, TABULAR]}>{pct}%</Text>
                    </View>
                    <Text style={[styles.itemSub, TABULAR, { marginTop: 2 }]}>
                      {peso(g.saved)} of {peso(g.target)}
                    </Text>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${pct}%` }]} />
                    </View>
                    <View style={[styles.btnRow, { marginTop: 12 }]}>
                      {[100, 250, 500].map((amt) => (
                        <Pressable
                          key={amt}
                          onPress={() => {
                            contributeGoal(g.id, amt, wallets[0]?.id);
                            Haptics.selectionAsync().catch(() => {});
                            onActionSuccess('celebrating');
                            onToast(`Added ${peso(amt)} to ${g.name}`);
                          }}
                          style={styles.hairlineBtn}
                        >
                          <Text style={[styles.hairlineBtnTxt, TABULAR]}>+₱{amt}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 10,
  },
  topAction: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  topActionTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 22,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 16,
    gap: 24,
  },
  tabBtn: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabBtnOn: {
    borderBottomColor: C.accent,
  },
  tabTxt: { fontFamily: F.medium, fontSize: 14, color: C.ink3 },
  tabTxtOn: { fontFamily: F.bold, color: C.ink },
  scroll: { paddingHorizontal: 22, paddingBottom: 108 },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  summaryLbl: { fontFamily: F.medium, fontSize: 12.5, color: C.ink2 },
  summaryVal: { fontFamily: F.bold, fontSize: 24, color: C.ink, letterSpacing: -0.6, marginTop: 2 },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hairlineBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
  },
  hairlineBtnOn: { backgroundColor: C.obsidian, borderColor: C.obsidian },
  hairlineBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  hairlineBtnTxtOn: { color: '#FFFFFF' },
  formBox: {
    backgroundColor: C.mist,
    borderRadius: 14,
    padding: 14,
    marginVertical: 12,
  },
  formLbl: { fontFamily: F.semi, fontSize: 11, color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipOn: { backgroundColor: C.obsidian, borderColor: C.obsidian },
  chipTxt: { fontFamily: F.medium, fontSize: 12.5, color: C.ink },
  chipTxtOn: { color: '#FFFFFF' },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  input: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 14,
    color: C.ink,
  },
  ctaBtn: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  ctaTxt: { fontFamily: F.semi, fontSize: 13.5, color: '#FFFFFF' },
  secLbl: { fontFamily: F.bold, fontSize: 11, color: C.ink3, letterSpacing: 0.9, marginBottom: 4 },
  sectionBlock: { borderTopWidth: 1, borderTopColor: C.border },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  itemSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  itemAmt: { fontFamily: F.bold, fontSize: 15.5, color: C.ink },
  link: { fontFamily: F.semi, fontSize: 12, color: C.ink2 },
  miniInput: {
    width: 84,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontFamily: F.semi,
    color: C.ink,
  },
  miniCta: { backgroundColor: C.accent, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8 },
  miniCtaTxt: { fontFamily: F.semi, fontSize: 12, color: '#FFFFFF' },
  inlineActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emeraldAction: { fontFamily: F.bold, fontSize: 13, color: C.accent },
  mutedAction: { fontFamily: F.medium, fontSize: 12.5, color: C.ink3 },
  goalRow: { paddingVertical: 15 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalPct: { fontFamily: F.bold, fontSize: 14.5, color: C.accent },
  track: { height: 5, borderRadius: 3, backgroundColor: C.recessed, overflow: 'hidden', marginTop: 10 },
  fill: { height: 5, borderRadius: 3, backgroundColor: C.accent },
  emptyState: { paddingVertical: 32, alignItems: 'center' },
  emptyTxt: { fontFamily: F.medium, fontSize: 14, color: C.ink3 },
});
