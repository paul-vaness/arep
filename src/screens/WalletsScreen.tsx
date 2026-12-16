import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { nextBillDue } from '../ai/fuzzy/moneyHealth';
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

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <ArepLogo size={26} />
        <Pressable onPress={onOpenBudgets} style={styles.topPill}>
          <Feather name="sliders" size={14} color={C.ink} />
          <Text style={styles.topPillTxt}>Budgets</Text>
        </Pressable>
      </View>

      {/* Clean segmented switcher */}
      <View style={styles.segRow}>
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
                setSub(id);
                resetForm();
              }}
              style={[styles.segBtn, on && styles.segBtnOn]}
            >
              <Text style={[styles.segTxt, on && styles.segTxtOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* 1. ACCOUNTS */}
        {sub === 'accounts' && (
          <>
            <View style={styles.heroBanner}>
              <View>
                <Text style={styles.heroLbl}>Combined liquid balance</Text>
                <Text style={[styles.heroVal, TABULAR]}>{peso(totalLiquid)}</Text>
              </View>
              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => setFormOpen(formOpen === 'transfer' ? null : 'transfer')}
                  style={[styles.pillBtn, formOpen === 'transfer' && styles.pillBtnOn]}
                >
                  <Text style={[styles.pillBtnTxt, formOpen === 'transfer' && { color: '#FFF' }]}>Move</Text>
                </Pressable>
                <Pressable
                  onPress={() => setFormOpen(formOpen === 'addWallet' ? null : 'addWallet')}
                  style={[styles.pillBtn, formOpen === 'addWallet' && styles.pillBtnOn]}
                >
                  <Text style={[styles.pillBtnTxt, formOpen === 'addWallet' && { color: '#FFF' }]}>+ Add</Text>
                </Pressable>
              </View>
            </View>

            {formOpen === 'transfer' && (
              <View style={styles.formBox}>
                <Text style={styles.formLbl}>From</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {wallets.map((w) => (
                    <Pressable key={w.id} onPress={() => setFromId(w.id)} style={[styles.chip, (fromId || wallets[0]?.id) === w.id && styles.chipOn]}>
                      <Text style={[styles.chipTxt, (fromId || wallets[0]?.id) === w.id && { color: '#FFF' }]}>{w.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <Text style={[styles.formLbl, { marginTop: 10 }]}>To</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {wallets.map((w) => (
                    <Pressable key={w.id} onPress={() => setToId(w.id)} style={[styles.chip, toId === w.id && styles.chipOn]}>
                      <Text style={[styles.chipTxt, toId === w.id && { color: '#FFF' }]}>{w.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <View style={styles.formRow}>
                  <TextInput value={inputA} onChangeText={setInputA} keyboardType="decimal-pad" placeholder="Amount (₱)" placeholderTextColor={C.ink3} style={[styles.input, { flex: 1 }]} />
                  <Pressable
                    onPress={() => {
                      const amt = parseFloat(inputA.replace(/,/g, ''));
                      const f = fromId || wallets[0]?.id;
                      const t = toId || wallets.find((w) => w.id !== f)?.id;
                      if (!amt || !f || !t || f === t) return onToast('Pick two wallets and a valid amount');
                      addTransaction({ kind: 'transfer', amount: amt, category: 'Transfer', merchant: 'Transfer', walletId: f, toWalletId: t, date: new Date().toISOString(), source: 'manual' });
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
                      <Text style={[styles.chipTxt, presetIdx === i && { color: '#FFF' }]}>{p.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <View style={styles.formRow}>
                  <TextInput value={inputA} onChangeText={setInputA} keyboardType="decimal-pad" placeholder="Balance (₱)" placeholderTextColor={C.ink3} style={[styles.input, { flex: 1 }]} />
                  <Pressable
                    onPress={() => {
                      const p = WALLET_PRESETS[presetIdx];
                      addWallet({ key: p.key, name: p.name, type: p.type, balance: parseFloat(inputA.replace(/,/g, '')) || 0, color: p.color });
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

            <View style={styles.listGap}>
              {wallets.map((w) => (
                <View key={w.id} style={styles.itemCard}>
                  <View style={styles.iconCircle}>
                    <Feather name={w.type === 'bank' ? 'briefcase' : w.type === 'cash' ? 'dollar-sign' : 'smartphone'} size={17} color={C.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{w.name}</Text>
                    <Text style={styles.itemSub}>{w.type === 'ewallet' ? 'E-wallet' : w.type.charAt(0).toUpperCase() + w.type.slice(1)}</Text>
                  </View>
                  {editingId === w.id ? (
                    <View style={styles.btnRow}>
                      <TextInput value={editVal} onChangeText={setEditVal} keyboardType="decimal-pad" style={styles.miniInput} autoFocus />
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
                      <View style={{ flexDirection: 'row', gap: 12, marginTop: 2 }}>
                        <Pressable onPress={() => { setEditingId(w.id); setEditVal(String(w.balance)); }}>
                          <Text style={styles.link}>Edit</Text>
                        </Pressable>
                        {wallets.length > 1 && (
                          <Pressable onPress={() => deleteWallet(w.id)}>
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
            <View style={[styles.btnRow, { marginBottom: 12 }]}>
              <Pressable onPress={() => setFormOpen(formOpen === 'sub' ? null : 'sub')} style={[styles.pillBtn, formOpen === 'sub' && styles.pillBtnOn]}>
                <Text style={[styles.pillBtnTxt, formOpen === 'sub' && { color: '#FFF' }]}>+ Subscription</Text>
              </Pressable>
              <Pressable onPress={() => setFormOpen(formOpen === 'bill' ? null : 'bill')} style={[styles.pillBtn, formOpen === 'bill' && styles.pillBtnOn]}>
                <Text style={[styles.pillBtnTxt, formOpen === 'bill' && { color: '#FFF' }]}>+ Monthly Bill</Text>
              </Pressable>
            </View>

            {(formOpen === 'sub' || formOpen === 'bill') && (
              <View style={styles.formBox}>
                <TextInput value={inputA} onChangeText={setInputA} placeholder={formOpen === 'sub' ? 'Netflix, Spotify...' : 'Meralco, WiFi...'} placeholderTextColor={C.ink3} style={styles.input} />
                <View style={styles.formRow}>
                  <TextInput value={inputB} onChangeText={setInputB} keyboardType="decimal-pad" placeholder="Amount (₱)" placeholderTextColor={C.ink3} style={[styles.input, { flex: 1 }]} />
                  <TextInput value={inputC} onChangeText={setInputC} keyboardType="number-pad" placeholder="Day" placeholderTextColor={C.ink3} style={[styles.input, { width: 64 }]} />
                  <Pressable
                    onPress={() => {
                      const amt = parseFloat(inputB.replace(/,/g, ''));
                      const dNum = Math.min(28, Math.max(1, parseInt(inputC, 10) || 15));
                      if (!inputA.trim() || !amt) return;
                      if (formOpen === 'sub') {
                        const due = new Date(now.getFullYear(), now.getMonth(), dNum, 9);
                        if (due < now) due.setMonth(due.getMonth() + 1);
                        addSubscription({ name: inputA.trim(), amount: amt, cycle: 'monthly', nextDue: due.toISOString(), walletId: wallets[0]?.id ?? 'w_gcash', active: true, lastUsed: now.toISOString() });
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

            <Text style={styles.secLbl}>Subscriptions</Text>
            <View style={styles.listGap}>
              {subscriptions.map((s) => (
                <View key={s.id} style={[styles.itemCard, !s.active && { opacity: 0.45 }]}>
                  <View style={styles.iconCircle}>
                    <Feather name="repeat" size={16} color={C.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{s.name}</Text>
                    <Text style={styles.itemSub}>
                      {peso(s.amount)}/{s.cycle} · {s.active ? dueLabel(s.nextDue, now) : 'Paused'}
                    </Text>
                  </View>
                  <View style={styles.btnRow}>
                    {s.active && (
                      <Pressable
                        onPress={() => {
                          paySubscription(s.id);
                          onActionSuccess('happy');
                          onToast(`Paid ${s.name}`);
                        }}
                        style={styles.emeraldPill}
                      >
                        <Text style={styles.emeraldPillTxt}>Pay</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => toggleSubscription(s.id)} style={styles.softPill}>
                      <Text style={styles.softPillTxt}>{s.active ? 'Pause' : 'On'}</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>

            <Text style={[styles.secLbl, { marginTop: 18 }]}>Monthly Bills</Text>
            <View style={styles.listGap}>
              {bills.map((b) => {
                const due = nextBillDue(b, now);
                return (
                  <View key={b.id} style={styles.itemCard}>
                    <View style={styles.iconCircle}>
                      <Feather name="zap" size={16} color={C.ink} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{b.name}</Text>
                      <Text style={styles.itemSub}>
                        {peso(b.amount)} · {dueLabel(due.toISOString(), now)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        payBill(b.id);
                        onActionSuccess('happy');
                        onToast(`Marked ${b.name} paid`);
                      }}
                      style={styles.emeraldPill}
                    >
                      <Text style={styles.emeraldPillTxt}>Pay</Text>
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
            <Pressable onPress={() => setFormOpen(formOpen === 'loan' ? null : 'loan')} style={[styles.pillBtn, { alignSelf: 'flex-start', marginBottom: 12 }, formOpen === 'loan' && styles.pillBtnOn]}>
              <Text style={[styles.pillBtnTxt, formOpen === 'loan' && { color: '#FFF' }]}>{formOpen === 'loan' ? 'Close' : '+ Add Loan'}</Text>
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
                      <Text style={[styles.chipTxt, loanDir === k && { color: '#FFF' }]}>{l}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput value={inputA} onChangeText={setInputA} placeholder="Name or lender (e.g. Mark, SPayLater)" placeholderTextColor={C.ink3} style={[styles.input, { marginTop: 8 }]} />
                <View style={styles.formRow}>
                  <TextInput value={inputB} onChangeText={setInputB} keyboardType="decimal-pad" placeholder="Total (₱)" placeholderTextColor={C.ink3} style={[styles.input, { flex: 1 }]} />
                  {loanDir === 'installment' && (
                    <TextInput value={inputC} onChangeText={setInputC} keyboardType="number-pad" placeholder="Mos" placeholderTextColor={C.ink3} style={[styles.input, { width: 62 }]} />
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
                        installment: loanDir === 'installment' ? { count: cnt, paidCount: 0, amountEach: Math.round(amt / cnt) } : undefined,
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

            <View style={styles.listGap}>
              {loans
                .filter((l) => !l.settled)
                .map((l) => {
                  const rem = Math.max(0, l.principal - l.paid);
                  const step = l.installment ? l.installment.amountEach : rem;
                  return (
                    <View key={l.id} style={styles.itemCard}>
                      <View style={styles.iconCircle}>
                        <Feather name={l.direction === 'owed' ? 'arrow-down-left' : 'arrow-up-right'} size={17} color={l.direction === 'owed' ? C.accent : C.ink} />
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
                      <View style={{ alignItems: 'flex-end', gap: 5 }}>
                        <Text style={[styles.itemAmt, TABULAR, { color: l.direction === 'owed' ? C.accent : C.ink }]}>{peso(rem)}</Text>
                        <Pressable
                          onPress={() => {
                            payLoan(l.id, step);
                            onActionSuccess('happy');
                            onToast(`Updated ${l.person}`);
                          }}
                          style={styles.emeraldPill}
                        >
                          <Text style={styles.emeraldPillTxt}>{l.installment ? `Pay ${compactPeso(step)}` : 'Settle'}</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
            </View>
          </>
        )}

        {/* 4. GOALS */}
        {sub === 'goals' && (
          <>
            <Pressable onPress={() => setFormOpen(formOpen === 'goal' ? null : 'goal')} style={[styles.pillBtn, { alignSelf: 'flex-start', marginBottom: 12 }, formOpen === 'goal' && styles.pillBtnOn]}>
              <Text style={[styles.pillBtnTxt, formOpen === 'goal' && { color: '#FFF' }]}>{formOpen === 'goal' ? 'Close' : '+ New Goal'}</Text>
            </Pressable>

            {formOpen === 'goal' && (
              <View style={styles.formBox}>
                <TextInput value={inputA} onChangeText={setInputA} placeholder="Goal name (e.g. New phone)" placeholderTextColor={C.ink3} style={styles.input} />
                <View style={styles.formRow}>
                  <TextInput value={inputB} onChangeText={setInputB} keyboardType="decimal-pad" placeholder="Target (₱)" placeholderTextColor={C.ink3} style={[styles.input, { flex: 1 }]} />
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

            <View style={styles.listGap}>
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
                return (
                  <View key={g.id} style={styles.goalCard}>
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
                    <View style={[styles.btnRow, { marginTop: 10 }]}>
                      {[100, 250, 500].map((amt) => (
                        <Pressable
                          key={amt}
                          onPress={() => {
                            contributeGoal(g.id, amt, wallets[0]?.id);
                            Haptics.selectionAsync().catch(() => {});
                            onActionSuccess('celebrating');
                            onToast(`Added ${peso(amt)} to ${g.name}`);
                          }}
                          style={styles.softPill}
                        >
                          <Text style={styles.softPillTxt}>+₱{amt}</Text>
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
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 10 },
  topPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.mist, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18 },
  topPillTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  segRow: { flexDirection: 'row', marginHorizontal: 22, backgroundColor: C.mist, padding: 4, borderRadius: 16, marginBottom: 14 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center' },
  segBtnOn: { backgroundColor: '#FFFFFF' },
  segTxt: { fontFamily: F.medium, fontSize: 13, color: C.ink2 },
  segTxtOn: { fontFamily: F.semi, color: C.ink },
  scroll: { paddingHorizontal: 22, paddingBottom: 112 },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.mist,
    padding: 16,
    borderRadius: 20,
    marginBottom: 14,
  },
  heroLbl: { fontFamily: F.medium, fontSize: 12, color: C.ink2 },
  heroVal: { fontFamily: F.bold, fontSize: 22, color: C.ink, marginTop: 2 },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillBtn: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.border },
  pillBtnOn: { backgroundColor: C.obsidian, borderColor: C.obsidian },
  pillBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  formBox: { backgroundColor: C.mist, borderRadius: 18, padding: 14, marginBottom: 14 },
  formLbl: { fontFamily: F.semi, fontSize: 11, color: C.ink2, textTransform: 'uppercase', marginBottom: 6 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12, backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: C.obsidian },
  chipTxt: { fontFamily: F.medium, fontSize: 12.5, color: C.ink },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  input: { backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.medium, fontSize: 14, color: C.ink },
  ctaBtn: { backgroundColor: C.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  ctaTxt: { fontFamily: F.semi, fontSize: 13.5, color: '#FFFFFF' },
  secLbl: { fontFamily: F.semi, fontSize: 13, color: C.ink2, marginBottom: 10 },
  listGap: { gap: 10 },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.mist, padding: 14, borderRadius: 18 },
  iconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  itemSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 1 },
  itemAmt: { fontFamily: F.bold, fontSize: 15.5, color: C.ink },
  link: { fontFamily: F.semi, fontSize: 12, color: C.ink2 },
  miniInput: { width: 82, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, fontFamily: F.semi, color: C.ink },
  miniCta: { backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  miniCtaTxt: { fontFamily: F.semi, fontSize: 12, color: '#FFFFFF' },
  emeraldPill: { backgroundColor: C.accentTint, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  emeraldPillTxt: { fontFamily: F.semi, fontSize: 12, color: C.accentDeep },
  softPill: { backgroundColor: '#FFFFFF', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12 },
  softPillTxt: { fontFamily: F.semi, fontSize: 12, color: C.ink },
  goalCard: { backgroundColor: C.mist, padding: 16, borderRadius: 20 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalPct: { fontFamily: F.bold, fontSize: 15, color: C.accent },
  track: { height: 7, borderRadius: 4, backgroundColor: '#E1E7E4', overflow: 'hidden', marginTop: 10 },
  fill: { height: 7, borderRadius: 4, backgroundColor: C.accent },
});
