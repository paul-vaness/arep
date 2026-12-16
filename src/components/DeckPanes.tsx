import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { nextBillDue } from '../ai/fuzzy/moneyHealth';
import type { Reminder } from '../analytics/insights';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, WALLET_PRESETS, catIcon } from '../theme';
import { EXPENSE_CATEGORIES, type ExpenseCategory, type Transaction, type Wallet } from '../types';
import { compactPeso, dayLabel, dueLabel, peso, timeLabel } from '../utils/format';
import { ArepIcon, type ArepIconName } from './ArepIcons';

export type DeckTab = 'overview' | 'wallets' | 'upcoming' | 'loans' | 'goals' | 'activity' | 'year';

interface CommonProps {
  onToast: (m: string) => void;
  onActionSuccess?: (pose?: 'happy' | 'celebrating', note?: string) => void;
}

function walletIcon(type: Wallet['type']): ArepIconName {
  if (type === 'ewallet') return 'phone';
  if (type === 'bank') return 'bank';
  if (type === 'credit') return 'wallet';
  return 'cash';
}

function walletTypeLabel(type: Wallet['type']): string {
  if (type === 'ewallet') return 'E-wallet';
  if (type === 'bank') return 'Bank';
  if (type === 'credit') return 'Credit';
  return 'Cash';
}

/* ============================================================================
   1. WALLETS PANE — Zero colored side borders, zero card boxes, crisp hairlines
   ============================================================================ */
export const WalletsPane: React.FC<CommonProps> = ({ onToast, onActionSuccess }) => {
  const { wallets, addWallet, updateWalletBalance, deleteWallet, addTransaction } = usePipStore();
  const [mode, setMode] = useState<'none' | 'add' | 'transfer'>('none');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);
  const [newBal, setNewBal] = useState('');
  const [fromId, setFromId] = useState(wallets[0]?.id ?? '');
  const [toId, setToId] = useState(wallets[1]?.id ?? '');
  const [txAmt, setTxAmt] = useState('');

  const handleSaveBal = (id: string) => {
    const n = parseFloat(editVal.replace(/,/g, ''));
    if (!Number.isFinite(n)) return;
    updateWalletBalance(id, n);
    setEditingId(null);
    onToast('Balance updated');
    onActionSuccess?.('happy', 'Account balance updated.');
  };

  const handleAdd = () => {
    const p = WALLET_PRESETS[presetIdx];
    const bal = parseFloat(newBal.replace(/,/g, '')) || 0;
    addWallet({ key: p.key, name: p.name, type: p.type, balance: bal, color: p.color });
    setNewBal('');
    setMode('none');
    onToast(`Added ${p.name}`);
    onActionSuccess?.('happy', `Added ${p.name} to your accounts.`);
  };

  const handleTransfer = () => {
    const amt = parseFloat(txAmt.replace(/,/g, ''));
    const f = fromId || wallets[0]?.id;
    const t = toId || wallets.find((w) => w.id !== f)?.id;
    if (!amt || amt <= 0 || !f || !t || f === t) {
      onToast('Choose two different accounts and a valid amount');
      return;
    }
    addTransaction({
      kind: 'transfer',
      amount: amt,
      category: 'Transfer',
      merchant: 'Account transfer',
      walletId: f,
      toWalletId: t,
      date: new Date().toISOString(),
      source: 'manual',
    });
    setTxAmt('');
    setMode('none');
    onToast(`Transferred ${peso(amt)}`);
    onActionSuccess?.('happy', `Moved ${peso(amt)} between accounts.`);
  };

  return (
    <View style={styles.paneWrap}>
      <View style={styles.actionStrip}>
        <Pressable
          onPress={() => setMode(mode === 'transfer' ? 'none' : 'transfer')}
          style={[styles.lineBtn, mode === 'transfer' && styles.lineBtnOn]}
        >
          <ArepIcon name="transfer" size={14} color={mode === 'transfer' ? C.bg : C.ink} active={mode === 'transfer'} />
          <Text style={[styles.lineBtnTxt, mode === 'transfer' && styles.lineBtnTxtOn]}>Transfer</Text>
        </Pressable>
        <Pressable
          onPress={() => setMode(mode === 'add' ? 'none' : 'add')}
          style={[styles.lineBtn, mode === 'add' && styles.lineBtnOn]}
        >
          <ArepIcon name="plus" size={14} color={mode === 'add' ? C.bg : C.ink} active={mode === 'add'} />
          <Text style={[styles.lineBtnTxt, mode === 'add' && styles.lineBtnTxtOn]}>Add account</Text>
        </Pressable>
      </View>

      {mode === 'transfer' && (
        <View style={styles.inlineForm}>
          <Text style={styles.formLbl}>From</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {wallets.map((w) => {
              const active = (fromId || wallets[0]?.id) === w.id;
              return (
                <Pressable key={w.id} onPress={() => setFromId(w.id)} style={[styles.segBtn, active && styles.segBtnOn]}>
                  <Text style={[styles.segTxt, active && styles.segTxtOn]}>{w.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={[styles.formLbl, { marginTop: 10 }]}>To</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {wallets.map((w) => {
              const active = toId === w.id;
              return (
                <Pressable key={w.id} onPress={() => setToId(w.id)} style={[styles.segBtn, active && styles.segBtnOn]}>
                  <Text style={[styles.segTxt, active && styles.segTxtOn]}>{w.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={[styles.inlineRow, { marginTop: 12 }]}>
            <TextInput
              value={txAmt}
              onChangeText={setTxAmt}
              keyboardType="decimal-pad"
              placeholder="Amount"
              placeholderTextColor={C.ink3}
              style={[styles.lineInput, { flex: 1 }]}
            />
            <Pressable onPress={handleTransfer} style={styles.solidBtn}>
              <Text style={styles.solidBtnTxt}>Move</Text>
            </Pressable>
          </View>
        </View>
      )}

      {mode === 'add' && (
        <View style={styles.inlineForm}>
          <Text style={styles.formLbl}>Account</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {WALLET_PRESETS.map((p, i) => (
              <Pressable key={p.key} onPress={() => setPresetIdx(i)} style={[styles.segBtn, presetIdx === i && styles.segBtnOn]}>
                <Text style={[styles.segTxt, presetIdx === i && styles.segTxtOn]}>{p.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={[styles.inlineRow, { marginTop: 12 }]}>
            <TextInput
              value={newBal}
              onChangeText={setNewBal}
              keyboardType="decimal-pad"
              placeholder="Starting balance"
              placeholderTextColor={C.ink3}
              style={[styles.lineInput, { flex: 1 }]}
            />
            <Pressable onPress={handleAdd} style={styles.solidBtn}>
              <Text style={styles.solidBtnTxt}>Add</Text>
            </Pressable>
          </View>
        </View>
      )}

      {wallets.map((w, idx) => (
        <View key={w.id} style={[styles.listRow, idx > 0 && styles.rowBorder]}>
          <ArepIcon name={walletIcon(w.type)} size={16} color={C.ink2} />
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>{w.name}</Text>
            <Text style={styles.itemMeta}>{walletTypeLabel(w.type)}</Text>
          </View>
          {editingId === w.id ? (
            <View style={styles.inlineRow}>
              <TextInput
                value={editVal}
                onChangeText={setEditVal}
                keyboardType="decimal-pad"
                style={styles.miniInput}
                autoFocus
              />
              <Pressable onPress={() => handleSaveBal(w.id)} style={styles.miniSolid}>
                <Text style={styles.miniSolidTxt}>Save</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.itemAmount, TABULAR]}>{peso(w.balance)}</Text>
              <View style={{ flexDirection: 'row', gap: 14, marginTop: 3 }}>
                <Pressable
                  onPress={() => {
                    setEditingId(w.id);
                    setEditVal(String(w.balance));
                  }}
                >
                  <Text style={styles.actionLink}>Edit</Text>
                </Pressable>
                {wallets.length > 1 && (
                  <Pressable onPress={() => deleteWallet(w.id)}>
                    <Text style={[styles.actionLink, { color: C.danger }]}>Remove</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </View>
      ))}
    </View>
  );
};

/* ============================================================================
   2. UPCOMING PANE (Reminders + Subscriptions + Recurring Bills)
   ============================================================================ */
export const UpcomingPane: React.FC<CommonProps & { reminders: Reminder[] }> = ({
  reminders,
  onToast,
  onActionSuccess,
}) => {
  const { subscriptions, bills, wallets, addSubscription, paySubscription, toggleSubscription, addBill, payBill } =
    usePipStore();
  const [mode, setMode] = useState<'none' | 'sub' | 'bill'>('none');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('15');
  const now = new Date();

  const handleSave = () => {
    const amt = parseFloat(amount.replace(/,/g, ''));
    const dNum = Math.min(28, Math.max(1, parseInt(day, 10) || 15));
    if (!name.trim() || !amt) return;
    if (mode === 'sub') {
      const due = new Date(now.getFullYear(), now.getMonth(), dNum, 9);
      if (due < now) due.setMonth(due.getMonth() + 1);
      addSubscription({
        name: name.trim(),
        amount: amt,
        cycle: 'monthly',
        nextDue: due.toISOString(),
        walletId: wallets[0]?.id ?? 'w_gcash',
        active: true,
        lastUsed: now.toISOString(),
      });
      onToast(`Added ${name.trim()} subscription`);
      onActionSuccess?.('happy', `Tracking ${name.trim()} monthly.`);
    } else {
      addBill({ name: name.trim(), amount: amt, dueDay: dNum, walletId: wallets[0]?.id });
      onToast(`Added ${name.trim()} bill`);
      onActionSuccess?.('happy', `Tracking ${name.trim()} bill.`);
    }
    setName('');
    setAmount('');
    setMode('none');
  };

  return (
    <View style={styles.paneWrap}>
      <View style={styles.actionStrip}>
        <Pressable
          onPress={() => setMode(mode === 'sub' ? 'none' : 'sub')}
          style={[styles.lineBtn, mode === 'sub' && styles.lineBtnOn]}
        >
          <ArepIcon name="plus" size={14} color={mode === 'sub' ? C.bg : C.ink} active={mode === 'sub'} />
          <Text style={[styles.lineBtnTxt, mode === 'sub' && styles.lineBtnTxtOn]}>Subscription</Text>
        </Pressable>
        <Pressable
          onPress={() => setMode(mode === 'bill' ? 'none' : 'bill')}
          style={[styles.lineBtn, mode === 'bill' && styles.lineBtnOn]}
        >
          <ArepIcon name="plus" size={14} color={mode === 'bill' ? C.bg : C.ink} active={mode === 'bill'} />
          <Text style={[styles.lineBtnTxt, mode === 'bill' && styles.lineBtnTxtOn]}>Monthly bill</Text>
        </Pressable>
      </View>

      {mode !== 'none' && (
        <View style={styles.inlineForm}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={mode === 'sub' ? 'Service name (e.g. Spotify)' : 'Bill name (e.g. Meralco)'}
            placeholderTextColor={C.ink3}
            style={styles.lineInput}
          />
          <View style={[styles.inlineRow, { marginTop: 10 }]}>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="Amount"
              placeholderTextColor={C.ink3}
              style={[styles.lineInput, { flex: 1 }]}
            />
            <TextInput
              value={day}
              onChangeText={setDay}
              keyboardType="number-pad"
              placeholder="Day"
              placeholderTextColor={C.ink3}
              style={[styles.lineInput, { width: 64 }]}
            />
            <Pressable onPress={handleSave} style={styles.solidBtn}>
              <Text style={styles.solidBtnTxt}>Save</Text>
            </Pressable>
          </View>
        </View>
      )}

      {reminders.length > 0 && (
        <View style={styles.alertRow}>
          <ArepIcon name="clock" size={15} color={C.warn} />
          <Text style={styles.alertRowTxt} numberOfLines={2}>
            {reminders[0].title}
          </Text>
        </View>
      )}

      <Text style={styles.groupHdr}>Subscriptions</Text>
      {subscriptions.length === 0 ? (
        <Text style={styles.emptyTxt}>No subscriptions tracked yet.</Text>
      ) : (
        subscriptions.map((s, idx) => (
          <View key={s.id} style={[styles.listRow, idx > 0 && styles.rowBorder, !s.active && { opacity: 0.45 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{s.name}</Text>
              <Text style={[styles.itemMeta, TABULAR]}>
                {peso(s.amount)}/{s.cycle} · {s.active ? dueLabel(s.nextDue, now) : 'paused'}
              </Text>
            </View>
            <View style={styles.inlineRow}>
              {s.active && (
                <Pressable
                  onPress={() => {
                    paySubscription(s.id);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                    onToast(`Paid ${s.name}`);
                    onActionSuccess?.('happy', `Logged ${s.name} renewal.`);
                  }}
                  style={styles.outlineAction}
                >
                  <Text style={styles.outlineActionTxt}>Pay</Text>
                </Pressable>
              )}
              <Pressable onPress={() => toggleSubscription(s.id)} style={styles.quietAction}>
                <Text style={styles.quietActionTxt}>{s.active ? 'Pause' : 'Resume'}</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <Text style={[styles.groupHdr, { marginTop: 18 }]}>Recurring Bills</Text>
      {bills.length === 0 ? (
        <Text style={styles.emptyTxt}>No recurring bills tracked yet.</Text>
      ) : (
        bills.map((b, idx) => {
          const due = nextBillDue(b, now);
          return (
            <View key={b.id} style={[styles.listRow, idx > 0 && styles.rowBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{b.name}</Text>
                <Text style={[styles.itemMeta, TABULAR]}>
                  {peso(b.amount)} · {dueLabel(due.toISOString(), now)}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  payBill(b.id);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                  onToast(`Marked ${b.name} paid`);
                  onActionSuccess?.('happy', `${b.name} bill settled.`);
                }}
                style={styles.outlineAction}
              >
                <Text style={styles.outlineActionTxt}>Mark paid</Text>
              </Pressable>
            </View>
          );
        })
      )}
    </View>
  );
};

/* ============================================================================
   3. LOANS PANE — Zero progress bars, clean tabular progress text & hairlines
   ============================================================================ */
export const LoansPane: React.FC<CommonProps> = ({ onToast, onActionSuccess }) => {
  const { loans, addLoan, payLoan } = usePipStore();
  const [showAdd, setShowAdd] = useState(false);
  const [kind, setKind] = useState<'personal' | 'installment'>('personal');
  const [dir, setDir] = useState<'owed' | 'owe'>('owed');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [months, setMonths] = useState('3');

  const active = loans.filter((l) => !l.settled);

  const handleAdd = () => {
    const amt = parseFloat(amount.replace(/,/g, ''));
    if (!person.trim() || !amt) return;
    const count = Math.max(2, parseInt(months, 10) || 3);
    addLoan({
      direction: kind === 'installment' ? 'owe' : dir,
      kind,
      person: person.trim(),
      principal: amt,
      paid: 0,
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      installment: kind === 'installment' ? { count, paidCount: 0, amountEach: Math.round(amt / count) } : undefined,
    });
    setPerson('');
    setAmount('');
    setShowAdd(false);
    onToast(`Added loan with ${person.trim()}`);
    onActionSuccess?.('happy', `Recorded loan with ${person.trim()}.`);
  };

  return (
    <View style={styles.paneWrap}>
      <View style={styles.actionStrip}>
        <Pressable onPress={() => setShowAdd((v) => !v)} style={[styles.lineBtn, showAdd && styles.lineBtnOn]}>
          <ArepIcon name={showAdd ? 'close' : 'plus'} size={14} color={showAdd ? C.bg : C.ink} active={showAdd} />
          <Text style={[styles.lineBtnTxt, showAdd && styles.lineBtnTxtOn]}>
            {showAdd ? 'Close' : 'Add loan / installment'}
          </Text>
        </Pressable>
      </View>

      {showAdd && (
        <View style={styles.inlineForm}>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => {
                setKind('personal');
                setDir('owed');
              }}
              style={[styles.segBtn, kind === 'personal' && dir === 'owed' && styles.segBtnOn]}
            >
              <Text style={[styles.segTxt, kind === 'personal' && dir === 'owed' && styles.segTxtOn]}>Owed to me</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setKind('personal');
                setDir('owe');
              }}
              style={[styles.segBtn, kind === 'personal' && dir === 'owe' && styles.segBtnOn]}
            >
              <Text style={[styles.segTxt, kind === 'personal' && dir === 'owe' && styles.segTxtOn]}>I owe</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setKind('installment');
                setDir('owe');
              }}
              style={[styles.segBtn, kind === 'installment' && styles.segBtnOn]}
            >
              <Text style={[styles.segTxt, kind === 'installment' && styles.segTxtOn]}>Installment</Text>
            </Pressable>
          </View>
          <TextInput
            value={person}
            onChangeText={setPerson}
            placeholder="Person or lender (e.g. Mark, SPayLater)"
            placeholderTextColor={C.ink3}
            style={[styles.lineInput, { marginTop: 10 }]}
          />
          <View style={[styles.inlineRow, { marginTop: 10 }]}>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="Total amount"
              placeholderTextColor={C.ink3}
              style={[styles.lineInput, { flex: 1 }]}
            />
            {kind === 'installment' && (
              <TextInput
                value={months}
                onChangeText={setMonths}
                keyboardType="number-pad"
                placeholder="Mos"
                placeholderTextColor={C.ink3}
                style={[styles.lineInput, { width: 62 }]}
              />
            )}
            <Pressable onPress={handleAdd} style={styles.solidBtn}>
              <Text style={styles.solidBtnTxt}>Save</Text>
            </Pressable>
          </View>
        </View>
      )}

      {active.length === 0 ? (
        <Text style={styles.emptyTxt}>No open loans or installments.</Text>
      ) : (
        active.map((l, idx) => {
          const remaining = Math.max(0, l.principal - l.paid);
          const pct = Math.min(100, Math.round((l.paid / Math.max(1, l.principal)) * 100));
          const step = l.installment ? l.installment.amountEach : remaining;
          return (
            <View key={l.id} style={[styles.listRow, idx > 0 && styles.rowBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{l.person}</Text>
                <Text style={[styles.itemMeta, TABULAR]}>
                  {l.kind === 'installment'
                    ? `${l.installment?.paidCount}/${l.installment?.count} paid · ${pct}%${l.dueDate ? ` · ${dueLabel(l.dueDate)}` : ''}`
                    : l.direction === 'owed'
                      ? `Owes you${l.paid > 0 ? ` · ${pct}% settled` : ''}${l.note ? ` · ${l.note}` : ''}`
                      : `You owe${l.paid > 0 ? ` · ${pct}% paid` : ''}${l.dueDate ? ` · ${dueLabel(l.dueDate)}` : ''}`}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 5 }}>
                <Text style={[styles.itemAmount, TABULAR, { color: l.direction === 'owed' ? C.accent : C.ink }]}>
                  {peso(remaining)}
                </Text>
                <Pressable
                  onPress={() => {
                    payLoan(l.id, step);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                    onToast(`Updated ${l.person}`);
                    onActionSuccess?.('happy', `Updated balance with ${l.person}.`);
                  }}
                  style={styles.outlineAction}
                >
                  <Text style={styles.outlineActionTxt}>
                    {l.kind === 'installment' ? `Pay ${compactPeso(step)}` : 'Settle'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
};

/* ============================================================================
   4. GOALS PANE — Zero progress bars, tabular saved/target figures + quick add
   ============================================================================ */
export const GoalsPane: React.FC<CommonProps> = ({ onToast, onActionSuccess }) => {
  const { goals, wallets, addGoal, contributeGoal } = usePipStore();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');

  const handleAdd = () => {
    const t = parseFloat(target.replace(/,/g, ''));
    if (!name.trim() || !t) return;
    addGoal({ name: name.trim(), emoji: 'target', target: t, saved: 0 });
    setName('');
    setTarget('');
    setShowAdd(false);
    onToast(`Goal added: ${name.trim()}`);
    onActionSuccess?.('celebrating', `New savings goal: ${name.trim()}.`);
  };

  return (
    <View style={styles.paneWrap}>
      <View style={styles.actionStrip}>
        <Pressable onPress={() => setShowAdd((v) => !v)} style={[styles.lineBtn, showAdd && styles.lineBtnOn]}>
          <ArepIcon name={showAdd ? 'close' : 'plus'} size={14} color={showAdd ? C.bg : C.ink} active={showAdd} />
          <Text style={[styles.lineBtnTxt, showAdd && styles.lineBtnTxtOn]}>{showAdd ? 'Close' : 'New goal'}</Text>
        </Pressable>
      </View>

      {showAdd && (
        <View style={styles.inlineForm}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Goal name (e.g. Emergency fund)"
            placeholderTextColor={C.ink3}
            style={styles.lineInput}
          />
          <View style={[styles.inlineRow, { marginTop: 10 }]}>
            <TextInput
              value={target}
              onChangeText={setTarget}
              keyboardType="decimal-pad"
              placeholder="Target amount"
              placeholderTextColor={C.ink3}
              style={[styles.lineInput, { flex: 1 }]}
            />
            <Pressable onPress={handleAdd} style={styles.solidBtn}>
              <Text style={styles.solidBtnTxt}>Create</Text>
            </Pressable>
          </View>
        </View>
      )}

      {goals.length === 0 ? (
        <Text style={styles.emptyTxt}>No savings goals yet.</Text>
      ) : (
        goals.map((g, idx) => {
          const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
          const done = g.saved >= g.target;
          return (
            <View key={g.id} style={[styles.blockRow, idx > 0 && styles.rowBorder]}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle}>{g.name}</Text>
                <Text style={[styles.itemAmount, TABULAR, done && { color: C.accent }]}>
                  {peso(g.saved)} <Text style={styles.itemMeta}>/ {compactPeso(g.target)} · {pct}%</Text>
                </Text>
              </View>
              <View style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={[styles.itemMeta, done && { color: C.accent }]}>
                  {done ? 'Target reached' : `${peso(Math.max(0, g.target - g.saved))} to go`}
                </Text>
                <View style={styles.inlineRow}>
                  {[100, 250, 500].map((amt) => (
                    <Pressable
                      key={amt}
                      onPress={() => {
                        contributeGoal(g.id, amt, wallets[0]?.id);
                        Haptics.selectionAsync().catch(() => {});
                        onToast(`Added ${peso(amt)} to ${g.name}`);
                        onActionSuccess?.('celebrating', `Saved ${peso(amt)} toward ${g.name}.`);
                      }}
                      style={styles.quietAction}
                    >
                      <Text style={[styles.quietActionTxt, TABULAR]}>+₱{amt}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
};

/* ============================================================================
   5. ACTIVITY PANE — Pure hairline rows, monochrome icons, zero boxes
   ============================================================================ */
export const ActivityPane: React.FC<{ onSelectTx: (tx: Transaction) => void }> = ({ onSelectTx }) => {
  const { transactions, wallets } = usePipStore();
  const [filter, setFilter] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(30);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const now = new Date();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filter !== 'all' && t.kind !== filter) return false;
      if (!s) return true;
      return (
        (t.merchant ?? '').toLowerCase().includes(s) ||
        t.category.toLowerCase().includes(s) ||
        (t.person ?? '').toLowerCase().includes(s)
      );
    });
  }, [transactions, filter, q]);

  return (
    <View style={styles.paneWrap}>
      <View style={styles.filterBar}>
        {(['all', 'expense', 'income', 'transfer'] as const).map((f) => {
          const active = filter === f;
          return (
            <Pressable
              key={f}
              onPress={() => {
                setFilter(f);
                setLimit(30);
              }}
              style={[styles.filterTab, active && styles.filterTabOn]}
            >
              <Text style={[styles.filterTxt, active && styles.filterTxtOn]}>
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.searchLine}>
        <ArepIcon name="search" size={15} color={C.ink3} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Filter merchant, category, person..."
          placeholderTextColor={C.ink3}
          style={styles.searchInput}
        />
        {q.length > 0 && (
          <Pressable onPress={() => setQ('')} hitSlop={8}>
            <ArepIcon name="close" size={14} color={C.ink3} />
          </Pressable>
        )}
      </View>

      {filtered.length === 0 ? (
        <Text style={styles.emptyTxt}>No matching entries.</Text>
      ) : (
        filtered.slice(0, limit).map((tx, idx) => {
          const ci = catIcon(tx.category);
          const w = walletMap.get(tx.walletId);
          return (
            <Pressable key={tx.id} onPress={() => onSelectTx(tx)} style={[styles.listRow, idx > 0 && styles.rowBorder]}>
              <ArepIcon name={ci.icon} size={16} color={C.ink2} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {tx.merchant || tx.category}
                </Text>
                <Text style={styles.itemMeta} numberOfLines={1}>
                  {tx.category} · {w?.name ?? 'Wallet'} · {dayLabel(tx.date, now)} {timeLabel(tx.date)}
                </Text>
              </View>
              <Text style={[styles.itemAmount, TABULAR, { color: tx.kind === 'income' ? C.accent : C.ink }]}>
                {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                {peso(tx.amount)}
              </Text>
            </Pressable>
          );
        })
      )}

      {filtered.length > limit && (
        <Pressable onPress={() => setLimit((n) => n + 35)} style={styles.moreBtn}>
          <Text style={styles.moreBtnTxt}>Load more ({filtered.length - limit} remaining)</Text>
        </Pressable>
      )}
    </View>
  );
};

/* ============================================================================
   6. BUDGET LIMITS LIST — Zero cards, zero progress bars, tabular ratios
   ============================================================================ */
export const BudgetLimitsList: React.FC<CommonProps> = ({ onToast, onActionSuccess }) => {
  const { transactions, budgets, setBudget } = usePipStore();
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [val, setVal] = useState('');
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of transactions) {
      if (t.kind === 'expense' && new Date(t.date).getTime() >= monthStart) {
        m.set(t.category, (m.get(t.category) ?? 0) + t.amount);
      }
    }
    return m;
  }, [transactions, monthStart]);

  return (
    <View style={styles.paneWrap}>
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
              setEditing(cat);
              setVal(String(limit || 1000));
            }}
            style={[styles.listRow, idx > 0 && styles.rowBorder]}
          >
            <ArepIcon name={ci.icon} size={15} color={C.ink2} />
            <Text style={[styles.itemTitle, { flex: 1 }]}>{cat}</Text>
            {editing === cat ? (
              <View style={styles.inlineRow}>
                <TextInput
                  value={val}
                  onChangeText={setVal}
                  keyboardType="decimal-pad"
                  style={styles.miniInput}
                  autoFocus
                />
                <Pressable
                  onPress={() => {
                    const n = parseFloat(val.replace(/,/g, ''));
                    if (Number.isFinite(n) && n > 0) {
                      setBudget(cat, Math.round(n));
                      onToast(`${cat} limit set to ${peso(n)}`);
                      onActionSuccess?.('happy', `Updated ${cat} monthly limit.`);
                    }
                    setEditing(null);
                  }}
                  style={styles.miniSolid}
                >
                  <Text style={styles.miniSolidTxt}>Set</Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.itemAmount, TABULAR]}>
                  {peso(Math.round(spent))}{' '}
                  <Text style={styles.itemMeta}>/ {limit ? peso(limit) : 'no cap'}</Text>
                </Text>
                {pct !== null && (
                  <Text style={[styles.pctInline, TABULAR, { color: statusColor }]}>{pct}% used</Text>
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  paneWrap: { paddingBottom: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.border },
  actionStrip: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  lineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.border,
  },
  lineBtnOn: { backgroundColor: C.ink, borderColor: C.ink },
  lineBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  lineBtnTxtOn: { color: C.bg },
  inlineForm: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 6,
  },
  formLbl: {
    fontFamily: F.semi,
    fontSize: 10.5,
    color: C.ink3,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.border,
  },
  segBtnOn: { backgroundColor: C.ink, borderColor: C.ink },
  segTxt: { fontFamily: F.medium, fontSize: 12, color: C.ink2 },
  segTxtOn: { color: C.bg, fontFamily: F.semi },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineInput: {
    paddingVertical: 8,
    paddingHorizontal: 2,
    fontFamily: F.medium,
    fontSize: 14,
    color: C.ink,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null),
  },
  solidBtn: { backgroundColor: C.ink, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 },
  solidBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.bg },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 12 },
  blockRow: { paddingVertical: 13 },
  itemTitle: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  itemMeta: { fontFamily: F.regular, fontSize: 12, color: C.ink2, marginTop: 2 },
  itemAmount: { fontFamily: F.bold, fontSize: 14.5, color: C.ink },
  pctInline: { fontFamily: F.semi, fontSize: 11, marginTop: 2 },
  actionLink: { fontFamily: F.semi, fontSize: 12, color: C.ink2 },
  miniInput: {
    width: 84,
    paddingHorizontal: 4,
    paddingVertical: 5,
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.ink,
    borderBottomWidth: 1,
    borderBottomColor: C.ink,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null),
  },
  miniSolid: { backgroundColor: C.ink, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6 },
  miniSolidTxt: { fontFamily: F.semi, fontSize: 12, color: C.bg },
  groupHdr: {
    fontFamily: F.semi,
    fontSize: 10.5,
    color: C.ink3,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 12,
    marginBottom: 2,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  alertRowTxt: { flex: 1, fontFamily: F.medium, fontSize: 13, color: C.warn },
  outlineAction: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.ink,
  },
  outlineActionTxt: { fontFamily: F.semi, fontSize: 11.5, color: C.ink },
  quietAction: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.border,
  },
  quietActionTxt: { fontFamily: F.medium, fontSize: 11.5, color: C.ink2 },
  filterBar: {
    flexDirection: 'row',
    gap: 18,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 8,
  },
  filterTab: { paddingVertical: 9, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  filterTabOn: { borderBottomColor: C.accent },
  filterTxt: { fontFamily: F.medium, fontSize: 13, color: C.ink3 },
  filterTxtOn: { fontFamily: F.semi, color: C.ink },
  searchLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  searchInput: {
    flex: 1,
    fontFamily: F.regular,
    fontSize: 13.5,
    color: C.ink,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null),
  },
  moreBtn: {
    marginTop: 10,
    paddingVertical: 11,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  moreBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2 },
  emptyTxt: { fontFamily: F.regular, fontSize: 13, color: C.ink3, paddingVertical: 14 },
});
