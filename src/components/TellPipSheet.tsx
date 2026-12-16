import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { brain, SMS_SAMPLES, type QAAnswer, type Understanding } from '../ai/nlp';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, catIcon } from '../theme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category } from '../types';
import { addCycle, peso } from '../utils/format';
import { Sheet } from './Sheet';

export type SlashTarget = 'home' | 'wallets' | 'activity' | 'profile' | 'wrapped';

interface Props {
  visible: boolean;
  initialText?: string;
  onClose: () => void;
  onNavigate: (target: SlashTarget) => void;
  onToast: (msg: string) => void;
  onActionSuccess?: (pose?: 'happy' | 'celebrating') => void;
}

const EXAMPLES = [
  '150 jollibee gcash',
  'kaya pa ba 1500?',
  'what is my weak spot?',
  'lent 500 kay Mark',
  'cash in 1000 gcash from bpi',
];

const INTENT_LABELS: Record<string, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  lend: 'Loan given',
  borrow: 'Loan received',
  repay_debt: 'Loan payment',
  collect_debt: 'Loan collected',
  subscription: 'Subscription',
  question: 'Answer',
  greeting: 'Hello',
  unknown: 'Unclear',
};

export const TellPipSheet: React.FC<Props> = ({
  visible,
  initialText = '',
  onClose,
  onNavigate,
  onToast,
  onActionSuccess,
}) => {
  const { wallets, transactions, loans, subscriptions, budgets, inspectMode, addTransaction, addLoan, payLoan, addSubscription } =
    usePipStore();

  const [text, setText] = useState(initialText);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [selectedToWalletId, setSelectedToWalletId] = useState<string | null>(null);
  const [showTech, setShowTech] = useState(false);
  const [qaResult, setQaResult] = useState<QAAnswer | null>(null);
  const [smsIdx, setSmsIdx] = useState(0);

  useEffect(() => {
    if (visible) {
      setText(initialText);
      setSelectedCategory(null);
      setSelectedWalletId(null);
      setSelectedToWalletId(null);
      setShowTech(false);
      setQaResult(null);
    }
  }, [visible, initialText]);

  const trimmed = text.trim();
  const isSlash = trimmed.startsWith('/');

  const understanding: Understanding | null = useMemo(() => {
    if (!trimmed || isSlash) return null;
    return brain.understand(trimmed, new Date());
  }, [trimmed, isSlash]);

  useEffect(() => {
    if (!understanding) return;
    setSelectedCategory(understanding.category?.label ?? null);
    const matched = wallets.find((w) => w.key === understanding.entities.walletKey);
    setSelectedWalletId(matched?.id ?? wallets[0]?.id ?? null);
    const matchedTo = wallets.find((w) => w.key === understanding.entities.toWalletKey);
    setSelectedToWalletId(matchedTo?.id ?? wallets.find((w) => w.id !== matched?.id)?.id ?? null);
    if (understanding.intent.label === 'question') {
      setQaResult(brain.answer(trimmed, { transactions, wallets, loans, subscriptions, budgets, now: new Date() }));
    } else {
      setQaResult(null);
    }
  }, [understanding?.normalized, understanding?.source]);

  const handlePaste = async () => {
    try {
      const clip = await Clipboard.getStringAsync();
      if (clip) setText(clip);
      else onToast('Clipboard is empty — try Sample SMS');
    } catch {
      onToast('Could not read clipboard');
    }
  };

  const handleSampleSms = () => {
    const sample = SMS_SAMPLES[smsIdx % SMS_SAMPLES.length];
    setSmsIdx((i) => i + 1);
    setText(sample.text);
  };

  const handleSlash = (cmd: string) => {
    const c = cmd.toLowerCase().replace('/', '').trim();
    if (c === 'wrapped' || c === 'year') {
      onClose();
      onNavigate('wrapped');
    } else if (c === 'wallets' || c === 'bills' || c === 'loans' || c === 'goals') {
      onClose();
      onNavigate('wallets');
    } else if (c === 'activity') {
      onClose();
      onNavigate('activity');
    } else if (c === 'profile') {
      onClose();
      onNavigate('profile');
    } else {
      onToast('Try /wallets, /activity, /profile, or /wrapped');
    }
  };

  const handleConfirm = () => {
    if (!trimmed) return;
    if (isSlash) return handleSlash(trimmed);
    if (!understanding) return;

    const intent = understanding.intent.label;
    const ent = understanding.entities;
    const walletId = selectedWalletId ?? wallets[0]?.id;

    if (intent === 'question') {
      setQaResult(brain.answer(trimmed, { transactions, wallets, loans, subscriptions, budgets, now: new Date() }));
      return;
    }
    if (intent === 'greeting') {
      onToast('Ready whenever you are.');
      return;
    }
    if (!ent.amount || ent.amount <= 0) {
      onToast('Add an amount, e.g. "150 jollibee gcash"');
      return;
    }

    let learned = '';
    if (
      selectedCategory &&
      understanding.category &&
      selectedCategory !== understanding.category.label &&
      (intent === 'expense' || intent === 'income')
    ) {
      const phrase = ent.merchant || understanding.normalized;
      brain.learnCategory(phrase, selectedCategory);
      usePipStore.setState((s) => ({
        corrections: [...s.corrections, { text: phrase, category: selectedCategory, at: new Date().toISOString() }],
      }));
      learned = ` · Remembered ${phrase}`;
    }

    if (intent === 'expense' || intent === 'income') {
      const { duplicate } = addTransaction({
        kind: intent,
        amount: ent.amount,
        category: selectedCategory ?? (intent === 'income' ? 'Other Income' : 'Others'),
        merchant: ent.merchant || understanding.sms?.counterparty || 'Entry',
        walletId,
        person: ent.person,
        date: ent.date ?? new Date().toISOString(),
        source: understanding.source === 'sms' ? 'sms' : 'nlp',
        refNo: understanding.sms?.refNo,
        rawText: trimmed,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (!duplicate) onActionSuccess?.(intent === 'income' ? 'celebrating' : 'happy');
      onToast(duplicate ? 'Already logged from this SMS' : `Saved ${intent === 'expense' ? '-' : '+'}${peso(ent.amount)}${learned}`);
      onClose();
      return;
    }

    if (intent === 'transfer') {
      const toId = selectedToWalletId ?? wallets.find((w) => w.id !== walletId)?.id;
      if (!toId || toId === walletId) return onToast('Pick two different wallets');
      addTransaction({
        kind: 'transfer',
        amount: ent.amount,
        category: 'Transfer',
        merchant: 'Transfer',
        walletId,
        toWalletId: toId,
        date: ent.date ?? new Date().toISOString(),
        source: understanding.source === 'sms' ? 'sms' : 'nlp',
        refNo: understanding.sms?.refNo,
        rawText: trimmed,
      });
      onActionSuccess?.('happy');
      onToast(`Moved ${peso(ent.amount)}`);
      onClose();
      return;
    }

    if (intent === 'lend' || intent === 'borrow') {
      const person = ent.person || ent.merchant || 'Contact';
      addLoan(
        { direction: intent === 'lend' ? 'owed' : 'owe', kind: 'personal', person, principal: ent.amount, paid: 0, note: trimmed },
        walletId,
      );
      onActionSuccess?.('happy');
      onToast(intent === 'lend' ? `${person} owes you ${peso(ent.amount)}` : `You owe ${person} ${peso(ent.amount)}`);
      onClose();
      return;
    }

    if (intent === 'repay_debt' || intent === 'collect_debt') {
      const dir = intent === 'repay_debt' ? 'owe' : 'owed';
      const match =
        loans.find((l) => !l.settled && l.direction === dir && ent.person && l.person.toLowerCase().includes(ent.person.toLowerCase())) ??
        loans.find((l) => !l.settled && l.direction === dir);
      if (match) {
        payLoan(match.id, ent.amount, walletId);
        onActionSuccess?.('happy');
        onToast(`Updated ${match.person}`);
        onClose();
      } else {
        onToast('No matching active loan found');
      }
      return;
    }

    if (intent === 'subscription') {
      const cycle = ent.cycle ?? 'monthly';
      const name = ent.merchant || 'Subscription';
      addSubscription({
        name,
        amount: ent.amount,
        cycle,
        nextDue: addCycle(new Date().toISOString(), cycle),
        walletId,
        active: true,
        lastUsed: new Date().toISOString(),
      });
      onActionSuccess?.('happy');
      onToast(`Tracking ${name}`);
      onClose();
    }
  };

  const catOptions: readonly Category[] = understanding?.intent.label === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Sheet visible={visible} onClose={onClose} title="Tell Arep" subtitle="Type naturally, paste an SMS, or ask a question" full>
      <View style={styles.inputWrap}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder='e.g. "150 jollibee gcash"'
          placeholderTextColor={C.ink3}
          style={[styles.input, Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null]}
          multiline
          autoFocus
        />
        <View style={styles.toolRow}>
          <Pressable onPress={handlePaste} style={styles.toolPill}>
            <Feather name="clipboard" size={13} color={C.ink} />
            <Text style={styles.toolTxt}>Paste SMS</Text>
          </Pressable>
          <Pressable onPress={handleSampleSms} style={styles.toolPill}>
            <Feather name="message-square" size={13} color={C.ink} />
            <Text style={styles.toolTxt}>Sample SMS</Text>
          </Pressable>
          {text.length > 0 && (
            <Pressable onPress={() => setText('')} style={styles.toolPill}>
              <Feather name="x" size={13} color={C.ink2} />
              <Text style={styles.toolTxt}>Clear</Text>
            </Pressable>
          )}
        </View>
      </View>

      {!trimmed && (
        <View style={{ marginTop: 16 }}>
          <Text style={styles.kicker}>Try saying</Text>
          <View style={styles.chipWrap}>
            {EXAMPLES.map((ex) => (
              <Pressable key={ex} onPress={() => setText(ex)} style={styles.exChip}>
                <Text style={styles.exTxt}>{ex}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {understanding && (
        <View style={styles.resultBox}>
          <View style={styles.rowBetween}>
            <View style={styles.typePill}>
              <Text style={styles.typePillTxt}>
                {understanding.source === 'sms'
                  ? `${understanding.sms?.provider} SMS`
                  : INTENT_LABELS[understanding.intent.label] ?? understanding.intent.label}
              </Text>
            </View>
            {inspectMode && (
              <Pressable onPress={() => setShowTech((v) => !v)}>
                <Text style={styles.demoLink}>{showTech ? 'Hide reasoning' : 'How Arep guessed'}</Text>
              </Pressable>
            )}
          </View>

          {qaResult ? (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.qaAns}>{qaResult.answer}</Text>
              {qaResult.breakdown && qaResult.breakdown.length > 0 && (
                <View style={{ marginTop: 12, gap: 6 }}>
                  {qaResult.breakdown.map((b) => (
                    <View key={b.label} style={styles.rowBetween}>
                      <Text style={styles.qaLbl}>{b.label}</Text>
                      <Text style={[styles.qaVal, TABULAR]}>{peso(b.value)}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : understanding.intent.label === 'greeting' || understanding.intent.label === 'unknown' ? (
            <Text style={[styles.qaAns, { marginTop: 10 }]}>
              Type an amount and item like "150 jollibee gcash" or ask "how much on food this month?".
            </Text>
          ) : (
            <View style={{ marginTop: 14, gap: 14 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kicker}>Item</Text>
                  <Text style={styles.bigName}>
                    {understanding.entities.person &&
                    ['lend', 'borrow', 'repay_debt', 'collect_debt'].includes(understanding.intent.label)
                      ? understanding.entities.person
                      : understanding.entities.merchant || understanding.sms?.counterparty || '—'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.kicker}>Amount</Text>
                  <Text style={[styles.bigAmt, TABULAR, { color: understanding.intent.label === 'income' ? C.accent : C.ink }]}>
                    {understanding.entities.amount ? peso(understanding.entities.amount) : '—'}
                  </Text>
                </View>
              </View>

              <View>
                <Text style={styles.kicker}>{understanding.intent.label === 'transfer' ? 'From' : 'Wallet'}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                  {wallets.map((w) => {
                    const on = w.id === selectedWalletId;
                    return (
                      <Pressable key={w.id} onPress={() => setSelectedWalletId(w.id)} style={[styles.selChip, on && styles.selChipOn]}>
                        <Text style={[styles.selTxt, on && { color: '#FFF' }]}>{w.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {understanding.intent.label === 'transfer' && (
                <View>
                  <Text style={styles.kicker}>To</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                    {wallets
                      .filter((w) => w.id !== selectedWalletId)
                      .map((w) => {
                        const on = w.id === selectedToWalletId;
                        return (
                          <Pressable key={w.id} onPress={() => setSelectedToWalletId(w.id)} style={[styles.selChip, on && styles.selChipOn]}>
                            <Text style={[styles.selTxt, on && { color: '#FFF' }]}>{w.name}</Text>
                          </Pressable>
                        );
                      })}
                  </ScrollView>
                </View>
              )}

              {(understanding.intent.label === 'expense' || understanding.intent.label === 'income') && (
                <View>
                  <Text style={styles.kicker}>Category</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                    {catOptions.map((cat) => {
                      const on = cat === selectedCategory;
                      const ci = catIcon(cat);
                      return (
                        <Pressable key={cat} onPress={() => setSelectedCategory(cat)} style={[styles.selChip, on && styles.selChipOn]}>
                          <Feather name={ci.icon} size={13} color={on ? '#FFF' : C.ink2} />
                          <Text style={[styles.selTxt, on && { color: '#FFF' }]}>{cat}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <Pressable onPress={handleConfirm} style={styles.confirmBtn}>
                <Text style={styles.confirmTxt}>Confirm & Save</Text>
              </Pressable>
            </View>
          )}

          {/* Hidden unless enabled inside Settings -> Show reasoning in Ask Arep */}
          {inspectMode && showTech && (
            <View style={styles.techBox}>
              <Text style={styles.techHdr}>Naive Bayes Inspector ({Math.round(understanding.intent.confidence * 100)}%)</Text>
              <Text style={styles.techMono}>Normalized: "{understanding.normalized}"</Text>
              <Text style={styles.techMono}>Tokens: [{understanding.tokens.join(', ')}]</Text>
              {understanding.intent.explanation.map((e) => (
                <View key={e.token} style={styles.barRow}>
                  <Text style={styles.barTok}>{e.token}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.min(100, Math.abs(e.weight) * 28)}%`, backgroundColor: e.weight >= 0 ? C.accent : C.danger },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barNum, TABULAR]}>{e.weight >= 0 ? `+${e.weight.toFixed(2)}` : e.weight.toFixed(2)}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  inputWrap: { backgroundColor: C.mist, borderRadius: 20, padding: 14 },
  input: { fontFamily: F.medium, fontSize: 16, color: C.ink, minHeight: 54, textAlignVertical: 'top' },
  toolRow: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  toolPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFFFFF', paddingHorizontal: 12, height: 34, borderRadius: 12 },
  toolTxt: { fontFamily: F.semi, fontSize: 12, lineHeight: 15, color: C.ink },
  kicker: { fontFamily: F.semi, fontSize: 11.5, color: C.ink3, marginBottom: 4 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  exChip: { backgroundColor: C.mist, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14 },
  exTxt: { fontFamily: F.medium, fontSize: 13, color: C.ink },
  resultBox: { marginTop: 14, backgroundColor: C.mist, borderRadius: 22, padding: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  typePill: { backgroundColor: C.accentTint, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12 },
  typePillTxt: { fontFamily: F.semi, fontSize: 12, color: C.accentDeep },
  demoLink: { fontFamily: F.semi, fontSize: 12, color: C.ink2, textDecorationLine: 'underline' },
  qaAns: { fontFamily: F.semi, fontSize: 15, color: C.ink, lineHeight: 22 },
  qaLbl: { fontFamily: F.medium, fontSize: 13.5, color: C.ink2 },
  qaVal: { fontFamily: F.bold, fontSize: 13.5, color: C.ink },
  bigName: { fontFamily: F.bold, fontSize: 19, color: C.ink },
  bigAmt: { fontFamily: F.bold, fontSize: 22 },
  hRow: { gap: 7, paddingTop: 4 },
  selChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFFFFF', paddingHorizontal: 12, height: 36, borderRadius: 12 },
  selChipOn: { backgroundColor: C.obsidian },
  selTxt: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 16, color: C.ink },
  confirmBtn: { backgroundColor: C.accent, paddingVertical: 14, borderRadius: 16, alignItems: 'center' },
  confirmTxt: { fontFamily: F.bold, fontSize: 15, color: '#FFFFFF' },
  techBox: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  techHdr: { fontFamily: F.semi, fontSize: 12.5, color: C.ink, marginBottom: 4 },
  techMono: { fontFamily: F.regular, fontSize: 11.5, color: C.ink2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  barTok: { width: 84, fontFamily: F.medium, fontSize: 11, color: C.ink },
  barTrack: { flex: 1, height: 6, backgroundColor: '#DCE2DF', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  barNum: { width: 40, textAlign: 'right', fontFamily: F.semi, fontSize: 11, color: C.ink2 },
});
