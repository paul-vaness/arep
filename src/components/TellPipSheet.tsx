import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useShallow } from 'zustand/react/shallow';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { brain, type QAAnswer, type Understanding } from '../ai/nlp';
import { WALLET_TYPE_LABELS } from '../data/seed';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Cycle, type Wallet, type WalletType } from '../types';
import { addCycle, peso, timeLabel, titleCase, uid } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { BankLogo, getBankBrandColor } from './BankLogo';
import { EggyAvatar } from './EggyPet';

export type SlashTarget = 'home' | 'wallets' | 'activity' | 'profile' | 'wrapped';
export type TellPipInitialMode = 'chat' | 'sms' | 'log' | 'transfer' | 'ask';

export interface TellPipSheetProps {
  visible: boolean;
  onClose: () => void;
  initialMode?: TellPipInitialMode;
  initialText?: string;
  onNavigate?: (target: SlashTarget) => void;
  onToast?: (msg: string) => void;
  onActionSuccess?: (pose?: 'happy' | 'celebrating') => void;
}

type DraftIntent =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'lend'
  | 'borrow'
  | 'repay_debt'
  | 'collect_debt'
  | 'subscription'
  | 'bill'
  | 'add_wallet';

interface DraftReceipt {
  intent: DraftIntent;
  amount: number;
  merchant: string;
  person?: string;
  category: Category;
  originalCategory?: Category;
  walletId: string;
  toWalletId?: string;
  date: string;
  cycle?: Cycle;
  dueDay?: number;
  walletType?: WalletType;
  walletColor?: string;
  source: 'nlp' | 'sms';
  smsProvider?: string;
  refNo?: string;
  rawText: string;
  normalized: string;
  status: 'pending' | 'saved' | 'duplicate';
  savedMeta?: string;
  editingField: 'none' | 'wallet' | 'toWallet' | 'category' | 'cycle' | 'walletType';
}

type ChatMessage =
  | {
      id: string;
      role: 'user';
      text: string;
      at: string;
      isSms?: boolean;
    }
  | {
      id: string;
      role: 'arep';
      text: string;
      at: string;
      qa?: QAAnswer;
      draft?: DraftReceipt;
      understanding?: Understanding;
      showInspector?: boolean;
    };

const DRAFT_LABELS: Record<DraftIntent, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  lend: 'Loan given',
  borrow: 'Loan received',
  repay_debt: 'Loan payment',
  collect_debt: 'Loan collected',
  subscription: 'Subscription',
  bill: 'Bill',
  add_wallet: 'New account',
};

const CYCLES: Cycle[] = ['weekly', 'monthly', 'yearly'];
const WALLET_TYPES: WalletType[] = ['ewallet', 'bank', 'cash', 'savings', 'credit'];

const CANONICAL_BRANDS: Record<string, { name: string; type: WalletType }> = {
  gcash: { name: 'GCash', type: 'ewallet' },
  maya: { name: 'Maya', type: 'ewallet' },
  paymaya: { name: 'Maya', type: 'ewallet' },
  bpi: { name: 'BPI', type: 'bank' },
  bdo: { name: 'BDO', type: 'bank' },
  unionbank: { name: 'UnionBank', type: 'bank' },
  seabank: { name: 'SeaBank', type: 'bank' },
  gotyme: { name: 'GoTyme', type: 'bank' },
  metrobank: { name: 'Metrobank', type: 'bank' },
  rcbc: { name: 'RCBC', type: 'bank' },
  landbank: { name: 'LandBank', type: 'bank' },
  securitybank: { name: 'Security Bank', type: 'bank' },
  cimb: { name: 'CIMB', type: 'bank' },
  paypal: { name: 'PayPal', type: 'ewallet' },
  wise: { name: 'Wise', type: 'bank' },
  grabpay: { name: 'GrabPay', type: 'ewallet' },
  shopeepay: { name: 'ShopeePay', type: 'ewallet' },
  eastwest: { name: 'EastWest', type: 'bank' },
  pnb: { name: 'PNB', type: 'bank' },
  chinabank: { name: 'ChinaBank', type: 'bank' },
  cash: { name: 'Cash', type: 'cash' },
};

function ordinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  const mod10 = day % 10;
  if (mod10 === 1) return `${day}st`;
  if (mod10 === 2) return `${day}nd`;
  if (mod10 === 3) return `${day}rd`;
  return `${day}th`;
}

function extractInlineAmount(text: string): { amount: number; matchedToken?: string } {
  const m = text.match(/(?:₱|php|p)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(k)?\b/i);
  if (!m) return { amount: 0 };
  const base = parseFloat(`${m[1].replace(/,/g, '')}${m[2] ? `.${m[2]}` : ''}`);
  if (!Number.isFinite(base) || base < 0) return { amount: 0 };
  const mult = m[3] ? 1000 : 1;
  return { amount: Math.round(base * mult * 100) / 100, matchedToken: m[0] };
}

function formatWalletDisplayName(raw: string): { name: string; inferredType?: WalletType } {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  const compact = cleaned.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (CANONICAL_BRANDS[compact]) {
    return { name: CANONICAL_BRANDS[compact].name, inferredType: CANONICAL_BRANDS[compact].type };
  }
  const words = cleaned.split(' ').map((w) => {
    const wc = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (CANONICAL_BRANDS[wc]) return CANONICAL_BRANDS[wc].name;
    return w === w.toLowerCase() ? titleCase(w) : w;
  });
  const firstBrand = cleaned
    .split(' ')
    .map((w) => CANONICAL_BRANDS[w.toLowerCase().replace(/[^a-z0-9]/g, '')])
    .find(Boolean);
  return { name: words.join(' ').trim(), inferredType: firstBrand?.type };
}

function tryParseAddWallet(rawText: string): { name: string; type: WalletType; balance: number; color: string } | null {
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();
  if (!/^(add|create|new|open|make|dagdag)\b/.test(lower)) return null;
  if (!/\b(wallet|bank|account|e-?wallet|savings|pitaka)\b/.test(lower)) return null;
  if (/\b(bill|subscription|sub|loan|utang)\b/.test(lower)) return null;

  const { amount, matchedToken } = extractInlineAmount(trimmed);
  let rest = matchedToken ? trimmed.replace(matchedToken, ' ') : trimmed;

  const inferredFromKeywords: WalletType | undefined = /\b(e-?wallet)\b/i.test(trimmed)
    ? 'ewallet'
    : /\b(savings)\b/i.test(trimmed)
      ? 'savings'
      : /\b(credit)\b/i.test(trimmed)
        ? 'credit'
        : /\b(cash|pitaka)\b/i.test(trimmed)
          ? 'cash'
          : /\b(bank)\b/i.test(trimmed)
            ? 'bank'
            : undefined;

  rest = rest
    .replace(/^(add|create|new|open|make|dagdag)\b/i, ' ')
    .replace(/\b(a|an|my|new|custom|wallet|bank|account|e-?wallet|savings|credit|card|with|balance|of|starting|opening|initial|php|pesos?|at)\b/gi, ' ')
    .replace(/[₱,.:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!rest) return null;

  const formatted = formatWalletDisplayName(rest);
  if (!formatted.name) return null;

  const type: WalletType = formatted.inferredType ?? inferredFromKeywords ?? 'bank';
  const color = getBankBrandColor(formatted.name, '#00B86B');

  return {
    name: formatted.name,
    type,
    balance: amount,
    color,
  };
}

function tryParseBill(
  rawText: string,
  wallets: Wallet[],
): { name: string; amount: number; dueDay: number; walletId: string } | null {
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();
  if (!/\bbill\b/.test(lower)) return null;
  if (/^(paid|pay|bayad|binayad|spent|gastos|nagbayad)\b/.test(lower)) return null;
  const isBillSetup =
    /\b(due|every|monthly|remind|add|track|create|new|set)\b/.test(lower) ||
    /\bon\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?\b/.test(lower);
  if (!isBillSetup) return null;

  let working = trimmed;
  let dueDay = 15;
  const dueMatch = working.match(/\b(?:due(?:\s+on)?|every)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (dueMatch) {
    const parsedDay = parseInt(dueMatch[1], 10);
    if (parsedDay >= 1 && parsedDay <= 31) {
      dueDay = Math.min(28, parsedDay);
    }
    working = working.replace(dueMatch[0], ' ');
  }

  const { amount, matchedToken } = extractInlineAmount(working);
  if (amount <= 0) return null;
  if (matchedToken) working = working.replace(matchedToken, ' ');

  const matchedWallet = resolveWallet(trimmed, undefined, wallets);
  if (matchedWallet) {
    const escaped = matchedWallet.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(new RegExp(`\\b(?:via|using|from|on|with)?\\s*${escaped}\\b`, 'i'), ' ');
  }

  const nameClean = working
    .replace(/\b(add|track|create|new|set|my|a|an|bill|monthly|recurring|reminder|php|pesos?|via|using|from|for|of|with)\b/gi, ' ')
    .replace(/[₱,.:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const name = nameClean ? titleCase(nameClean) : 'Utility Bill';
  return {
    name,
    amount,
    dueDay,
    walletId: matchedWallet?.id ?? wallets[0]?.id ?? '',
  };
}

function tryParseSubscription(
  rawText: string,
  wallets: Wallet[],
): { name: string; amount: number; cycle: Cycle; walletId: string } | null {
  const trimmed = rawText.trim();
  const lower = trimmed.toLowerCase();
  const hasSubWord = /\b(subscription|subs?|subscribe|recurring)\b/.test(lower);
  const hasCycleWord = /\b(weekly|monthly|yearly|annual|annually)\b/.test(lower);
  if (!hasSubWord && !(hasCycleWord && /^(add|track|create|new)\b/.test(lower))) return null;

  const { amount, matchedToken } = extractInlineAmount(trimmed);
  if (amount <= 0) return null;

  const cycle: Cycle = /\bweekly\b/.test(lower)
    ? 'weekly'
    : /\b(yearly|annual|annually)\b/.test(lower)
      ? 'yearly'
      : 'monthly';

  let working = matchedToken ? trimmed.replace(matchedToken, ' ') : trimmed;
  const matchedWallet = resolveWallet(trimmed, undefined, wallets);
  if (matchedWallet) {
    const escaped = matchedWallet.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(new RegExp(`\\b(?:via|using|from|on|with)?\\s*${escaped}\\b`, 'i'), ' ');
  }

  const nameClean = working
    .replace(
      /\b(add|track|create|new|my|a|an|subscription|subs?|subscribe|recurring|weekly|monthly|yearly|annual|annually|per|month|week|year|php|pesos?|via|using|from|for|of|with)\b/gi,
      ' ',
    )
    .replace(/[₱,.:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const name = nameClean ? titleCase(nameClean) : 'Subscription';
  return {
    name,
    amount,
    cycle,
    walletId: matchedWallet?.id ?? wallets[0]?.id ?? '',
  };
}

const USE_NATIVE = Platform.OS !== 'web';

const UpArrowIcon: React.FC<{ color: string; size?: number }> = ({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 19V5M6.5 10.5L12 5L17.5 10.5"
      fill="none"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const AnimatedBubbleEnter: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
      Animated.timing(translateY, { toValue: 0, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
    ]).start();
  }, [opacity, translateY]);

  return <Animated.View style={{ opacity, transform: [{ translateY }] }}>{children}</Animated.View>;
};

/**
 * Highlights peso amounts (e.g. ₱1,500 or ₱180.50) in bold tabular figures inside Eggy prose.
 */
function renderScannableProse(text: string) {
  const parts = text.split(/(₱[\d,]+(?:\.\d+)?)/g);
  return parts.map((part, idx) => {
    if (/^₱[\d,]+(?:\.\d+)?$/.test(part)) {
      return (
        <Text key={idx} style={[styles.arepProseStrong, TABULAR]}>
          {part}
        </Text>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves a wallet from NLP walletKey OR directly matches any custom wallet name in the user's message.
 */
function resolveWallet(
  rawText: string,
  walletKey: string | undefined,
  wallets: Wallet[],
  excludeId?: string,
): Wallet | undefined {
  const pool = excludeId ? wallets.filter((w) => w.id !== excludeId) : wallets;
  if (pool.length === 0) return undefined;

  if (walletKey) {
    const target = normKey(walletKey);
    const byKey = pool.find((w) => {
      const legacyKey = (w as Wallet & { key?: string }).key;
      return normKey(w.name) === target || (legacyKey ? normKey(legacyKey) === target : false);
    });
    if (byKey) return byKey;
  }

  const lower = rawText.toLowerCase();
  const compact = normKey(rawText);
  // Longest wallet name match first so "BDO Payroll" beats "BDO"
  const sorted = [...pool].sort((a, b) => b.name.length - a.name.length);
  for (const w of sorted) {
    const wLower = w.name.toLowerCase().trim();
    if (wLower.length >= 2 && lower.includes(wLower)) return w;
    const wNorm = normKey(w.name);
    if (wNorm.length >= 3 && compact.includes(wNorm)) return w;
  }

  return undefined;
}

function resolveTransferWallets(
  rawText: string,
  ent: Understanding['entities'],
  wallets: Wallet[],
): { from?: Wallet; to?: Wallet } {
  if (wallets.length === 0) return {};
  const fromDirect = resolveWallet(rawText, ent.walletKey, wallets);
  const toDirect = ent.toWalletKey ? resolveWallet(rawText, ent.toWalletKey, wallets, fromDirect?.id) : undefined;
  if (fromDirect && toDirect) return { from: fromDirect, to: toDirect };

  // Scan positions of custom wallet names inside rawText
  const lower = rawText.toLowerCase();
  const hits: { wallet: Wallet; pos: number }[] = [];
  for (const w of wallets) {
    const pos = lower.indexOf(w.name.toLowerCase());
    if (pos >= 0) hits.push({ wallet: w, pos });
  }
  hits.sort((a, b) => a.pos - b.pos);
  if (hits.length >= 2) {
    const first = hits[0];
    const second = hits[1];
    const beforeSecond = lower.slice(Math.max(0, second.pos - 8), second.pos);
    const beforeFirst = lower.slice(Math.max(0, first.pos - 8), first.pos);
    if (/\bfrom\b/.test(beforeSecond) || /\b(to|into)\b/.test(beforeFirst)) {
      return { from: second.wallet, to: first.wallet };
    }
    return { from: first.wallet, to: second.wallet };
  }

  const from = fromDirect ?? wallets[0];
  const to = toDirect ?? wallets.find((w) => w.id !== from.id);
  return { from, to };
}

function buildOpeningMessage(firstName: string, mode?: TellPipInitialMode): ChatMessage {
  const greet = firstName ? `Hey ${firstName}!` : 'Hey!';
  let body = `${greet} Log an expense, ask what I've learned about your habits, or recall anything you've bought.`;
  if (mode === 'transfer') {
    body = `${greet} Tell me how much you're moving and between which accounts — e.g. "Transfer 1,000 from BPI to GCash".`;
  } else if (mode === 'sms') {
    body = `${greet} Paste a bank or e-wallet SMS above and I'll read the amount, merchant, and wallet for you.`;
  } else if (mode === 'ask') {
    body = `${greet} Ask what I've learned about you, recall purchases by date or item, or check if something fits your budget.`;
  }
  return {
    id: uid('msg'),
    role: 'arep',
    text: body,
    at: new Date().toISOString(),
  };
}

export const TellPipSheet: React.FC<TellPipSheetProps> = ({
  visible,
  onClose,
  initialMode = 'chat',
  initialText = '',
  onNavigate,
  onToast,
  onActionSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const {
    wallets,
    transactions,
    loans,
    subscriptions,
    bills,
    budgets,
    goals,
    corrections,
    profile,
    inspectMode,
    addTransaction,
    transferBetweenWallets,
    addLoan,
    payLoan,
    addSubscription,
    addBill,
    addWallet,
    recordSmsParsed,
    triggerFeedback,
  } = usePipStore(
    useShallow((s) => ({
      wallets: s.wallets,
      transactions: s.transactions,
      loans: s.loans,
      subscriptions: s.subscriptions,
      bills: s.bills,
      budgets: s.budgets,
      goals: s.goals,
      corrections: s.corrections,
      profile: s.profile,
      inspectMode: s.inspectMode,
      addTransaction: s.addTransaction,
      transferBetweenWallets: s.transferBetweenWallets,
      addLoan: s.addLoan,
      payLoan: s.payLoan,
      addSubscription: s.addSubscription,
      addBill: s.addBill,
      addWallet: s.addWallet,
      recordSmsParsed: s.recordSmsParsed,
      triggerFeedback: s.triggerFeedback,
    })),
  );

  const firstName = useMemo(() => (profile?.name || '').trim().split(/\s+/)[0] || '', [profile]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [buildOpeningMessage(firstName, initialMode)]);
  const [composer, setComposer] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsDraft, setSmsDraft] = useState('');
  const [smsHint, setSmsHint] = useState<string | null>(null);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const replyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const sheetAnim = useRef(new Animated.Value(60)).current;

  const scrollToBottom = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated });
    });
  }, []);

  useEffect(() => {
    if (visible) {
      setMessages([buildOpeningMessage(firstName, initialMode)]);
      setComposer(initialText || '');
      setIsTyping(false);
      setSmsOpen(initialMode === 'sms');
      setSmsDraft('');
      setSmsHint(null);

      backdropAnim.setValue(0);
      sheetAnim.setValue(60);
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
        Animated.spring(sheetAnim, { toValue: 0, damping: 24, stiffness: 250, mass: 0.9, useNativeDriver: USE_NATIVE }),
      ]).start();
    }
    return () => {
      if (replyTimer.current) clearTimeout(replyTimer.current);
    };
  }, [visible, initialMode, initialText, firstName, backdropAnim, sheetAnim]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof window === 'undefined') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  useEffect(() => {
    if (visible) scrollToBottom(true);
  }, [messages.length, isTyping, visible, scrollToBottom]);

  const firstWalletName = wallets[0]?.name || 'GCash';
  const starterPrompts = useMemo(
    () => [
      'What have you learned about me?',
      'What did I buy today?',
      'Can I afford 1,500?',
      `Spent 180 on coffee via ${firstWalletName}`,
    ],
    [firstWalletName],
  );

  const handleSlash = useCallback(
    (cmd: string): string => {
      const c = cmd.toLowerCase().replace('/', '').trim();
      if (c === 'wrapped' || c === 'year') {
        onClose();
        onNavigate?.('wrapped');
        return 'Opening your Year in Review.';
      }
      if (c === 'wallets' || c === 'bills' || c === 'loans' || c === 'goals') {
        onClose();
        onNavigate?.('wallets');
        return 'Heading over to Wallets.';
      }
      if (c === 'activity') {
        onClose();
        onNavigate?.('activity');
        return 'Opening Activity.';
      }
      if (c === 'profile') {
        onClose();
        onNavigate?.('profile');
        return 'Opening Profile.';
      }
      return 'You can jump to /wallets, /activity, /profile, or just type naturally like "Spent 180 on coffee".';
    },
    [onClose, onNavigate],
  );

  const buildEggyReply = useCallback(
    (input: string, fromSms: boolean): ChatMessage => {
      const now = new Date();
      const trimmed = input.trim();

      if (trimmed.startsWith('/')) {
        return {
          id: uid('msg'),
          role: 'arep',
          text: handleSlash(trimmed),
          at: now.toISOString(),
        };
      }

      // 1. Add Custom Wallet / Bank directly in chat
      if (!fromSms) {
        const walletParsed = tryParseAddWallet(trimmed);
        if (walletParsed) {
          const draft: DraftReceipt = {
            intent: 'add_wallet',
            amount: walletParsed.balance,
            merchant: walletParsed.name,
            category: 'Others',
            walletId: '',
            walletType: walletParsed.type,
            walletColor: walletParsed.color,
            date: now.toISOString(),
            source: 'nlp',
            rawText: trimmed,
            normalized: trimmed.toLowerCase(),
            status: 'pending',
            editingField: 'none',
          };
          return {
            id: uid('msg'),
            role: 'arep',
            text:
              walletParsed.balance > 0
                ? `Ready to add ${walletParsed.name} with ${peso(walletParsed.balance)} opening balance.`
                : `Ready to add ${walletParsed.name} to your accounts.`,
            at: now.toISOString(),
            draft,
          };
        }

        // 2. Add Bill directly in chat
        const billParsed = tryParseBill(trimmed, wallets);
        if (billParsed) {
          const draft: DraftReceipt = {
            intent: 'bill',
            amount: billParsed.amount,
            merchant: billParsed.name,
            category: 'Bills',
            walletId: billParsed.walletId,
            dueDay: billParsed.dueDay,
            date: now.toISOString(),
            source: 'nlp',
            rawText: trimmed,
            normalized: trimmed.toLowerCase(),
            status: 'pending',
            editingField: 'none',
          };
          return {
            id: uid('msg'),
            role: 'arep',
            text: `Tracking your ${billParsed.name} bill of ${peso(billParsed.amount)}, due every ${ordinalDay(billParsed.dueDay)}.`,
            at: now.toISOString(),
            draft,
          };
        }

        // 3. Add Subscription directly in chat
        const subParsed = tryParseSubscription(trimmed, wallets);
        if (subParsed) {
          const draft: DraftReceipt = {
            intent: 'subscription',
            amount: subParsed.amount,
            merchant: subParsed.name,
            category: 'Subscriptions',
            walletId: subParsed.walletId,
            cycle: subParsed.cycle,
            date: now.toISOString(),
            source: 'nlp',
            rawText: trimmed,
            normalized: trimmed.toLowerCase(),
            status: 'pending',
            editingField: 'none',
          };
          return {
            id: uid('msg'),
            role: 'arep',
            text: `Tracking ${subParsed.name} at ${peso(subParsed.amount)} (${subParsed.cycle}). Confirm below to add it.`,
            at: now.toISOString(),
            draft,
          };
        }
      }

      const understanding = brain.understand(trimmed, now, wallets);
      const intent = understanding.intent.label;
      const ent = understanding.entities;

      if (intent === 'question') {
        const qa = brain.answer(trimmed, {
          transactions,
          wallets,
          loans,
          subscriptions,
          budgets,
          bills,
          goals,
          corrections,
          profile,
          now,
        });
        return {
          id: uid('msg'),
          role: 'arep',
          text: qa.answer,
          at: now.toISOString(),
          qa,
          understanding,
        };
      }

      if (intent === 'greeting') {
        const hi = firstName ? `Hey ${firstName}!` : 'Hey there!';
        return {
          id: uid('msg'),
          role: 'arep',
          text: `${hi} Ready whenever you are — log an expense, ask what I've learned about you, or recall anything you bought.`,
          at: now.toISOString(),
        };
      }

      if (intent === 'unknown' || !ent.amount || ent.amount <= 0) {
        if (fromSms) {
          return {
            id: uid('msg'),
            role: 'arep',
            text: "I couldn't spot a peso amount in that SMS. Try pasting the full bank alert message or typing it like \"Spent 320 at Jollibee via GCash\".",
            at: now.toISOString(),
          };
        }
        return {
          id: uid('msg'),
          role: 'arep',
          text: `Include an amount to log it — like "Spent 180 on coffee via ${firstWalletName}" — or ask "What have you learned about me?" or "What did I buy today?".`,
          at: now.toISOString(),
        };
      }

      let draftIntent = intent as DraftIntent;
      // Catch Taglish/English transfer phrasing if two distinct wallets are named with transfer cues
      if (
        !fromSms &&
        (draftIntent === 'expense' || draftIntent === 'income') &&
        /\b(transfer|transferred|lipat|move|moved|cash.?in|from\s+.+\s+to)\b/i.test(trimmed)
      ) {
        const pairCheck = resolveTransferWallets(trimmed, ent, wallets);
        if (pairCheck.from && pairCheck.to && pairCheck.from.id !== pairCheck.to.id) {
          draftIntent = 'transfer';
        }
      }

      let walletId = wallets[0]?.id ?? '';
      let toWalletId: string | undefined;

      if (draftIntent === 'transfer') {
        const pair = resolveTransferWallets(trimmed, ent, wallets);
        walletId =
          (ent.walletId && wallets.some((w) => w.id === ent.walletId) ? ent.walletId : undefined) ??
          pair.from?.id ??
          wallets[0]?.id ??
          '';
        toWalletId =
          (ent.toWalletId && ent.toWalletId !== walletId && wallets.some((w) => w.id === ent.toWalletId)
            ? ent.toWalletId
            : undefined) ??
          (pair.to?.id && pair.to.id !== walletId ? pair.to.id : undefined) ??
          wallets.find((w) => w.id !== walletId)?.id;
      } else {
        const matchedById = ent.walletId ? wallets.find((w) => w.id === ent.walletId) : undefined;
        const matched = matchedById ?? resolveWallet(trimmed, ent.walletKey, wallets);
        walletId = matched?.id ?? wallets[0]?.id ?? '';
      }

      const defaultCategory: Category =
        draftIntent === 'income'
          ? (understanding.category?.label ?? 'Other Income')
          : draftIntent === 'transfer'
            ? 'Transfer'
            : draftIntent === 'subscription'
              ? 'Subscriptions'
              : draftIntent === 'lend' || draftIntent === 'borrow' || draftIntent === 'repay_debt' || draftIntent === 'collect_debt'
                ? 'Utang'
                : (understanding.category?.label ?? 'Others');

      const merchant =
        ['lend', 'borrow', 'repay_debt', 'collect_debt'].includes(draftIntent)
          ? ent.person || ent.merchant || 'Contact'
          : draftIntent === 'transfer'
            ? 'Wallet transfer'
            : ent.merchant || understanding.sms?.counterparty || 'Entry';

      const walletName = wallets.find((w) => w.id === walletId)?.name;
      const toWalletName = toWalletId ? wallets.find((w) => w.id === toWalletId)?.name : undefined;

      let leadText = `Here's your ${DRAFT_LABELS[draftIntent].toLowerCase()}. Check the details below and confirm to save.`;
      if (understanding.source === 'sms' && understanding.sms?.provider) {
        leadText = `Read your ${understanding.sms.provider} alert. Confirm below to save it.`;
      } else if (draftIntent === 'transfer' && walletName && toWalletName) {
        leadText = `Moving ${peso(ent.amount)} from ${walletName} to ${toWalletName}. Confirm when you're ready.`;
      } else if (draftIntent === 'lend' && ent.person) {
        leadText = `Noted — ${ent.person} owes you ${peso(ent.amount)}. Confirm below to track this loan.`;
      } else if (draftIntent === 'borrow' && ent.person) {
        leadText = `Noted — you borrowed ${peso(ent.amount)} from ${ent.person}. Confirm below to track it.`;
      }

      const draft: DraftReceipt = {
        intent: draftIntent,
        amount: ent.amount,
        merchant,
        person: ent.person,
        category: defaultCategory,
        originalCategory: understanding.category?.label,
        walletId,
        toWalletId,
        date: ent.date ?? now.toISOString(),
        cycle: ent.cycle,
        source: understanding.source === 'sms' ? 'sms' : 'nlp',
        smsProvider: understanding.sms?.provider,
        refNo: understanding.sms?.refNo,
        rawText: trimmed,
        normalized: understanding.normalized,
        status: 'pending',
        editingField: 'none',
      };

      return {
        id: uid('msg'),
        role: 'arep',
        text: leadText,
        at: now.toISOString(),
        draft,
        understanding,
      };
    },
    [wallets, transactions, loans, subscriptions, bills, budgets, goals, corrections, profile, firstName, firstWalletName, handleSlash],
  );

  const sendMessage = useCallback(
    (raw: string, opts?: { isSms?: boolean }) => {
      const cleaned = raw.trim();
      if (!cleaned || isTyping) return;

      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }

      const userMsg: ChatMessage = {
        id: uid('msg'),
        role: 'user',
        text: cleaned,
        at: new Date().toISOString(),
        isSms: opts?.isSms,
      };

      const reply = buildEggyReply(cleaned, Boolean(opts?.isSms));

      setMessages((prev) => [...prev, userMsg]);
      setComposer('');
      setIsTyping(true);

      if (replyTimer.current) clearTimeout(replyTimer.current);
      replyTimer.current = setTimeout(() => {
        if (reply.role === 'arep' && reply.draft?.source === 'sms') {
          recordSmsParsed?.();
        }
        setIsTyping(false);
        setMessages((prev) => [...prev, reply]);
      }, 90);
    },
    [isTyping, buildEggyReply, recordSmsParsed],
  );

  const handlePasteClipboard = async () => {
    try {
      const clip = await Clipboard.getStringAsync();
      if (clip && clip.trim()) {
        setSmsDraft(clip.trim());
        setSmsHint(null);
      } else {
        setSmsHint('Clipboard is empty — copy a bank SMS first, then tap Paste.');
      }
    } catch {
      setSmsHint('Could not access clipboard. Paste directly into the box below.');
    }
  };

  const handleReadSms = () => {
    const cleaned = smsDraft.trim();
    if (!cleaned) return;
    setSmsOpen(false);
    setSmsDraft('');
    setSmsHint(null);
    sendMessage(cleaned, { isSms: true });
  };

  const patchDraft = (msgId: string, updater: (d: DraftReceipt) => DraftReceipt) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.role === 'arep' && m.draft ? { ...m, draft: updater(m.draft) } : m)),
    );
  };

  const toggleInspector = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.role === 'arep' ? { ...m, showInspector: !m.showInspector } : m)),
    );
  };

  const triggerPositiveFeedback = (title: string, subtitle?: string) => {
    triggerFeedback({ title, subtitle, kind: 'success' });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  };

  const handleConfirmDraft = (msgId: string, draft: DraftReceipt) => {
    if (draft.status !== 'pending') return;

    if (draft.intent === 'add_wallet') {
      const created = addWallet({
        name: draft.merchant || 'Account',
        type: draft.walletType ?? 'bank',
        balance: draft.amount,
        color: draft.walletColor || getBankBrandColor(draft.merchant || 'Account', C.accent),
        isCustom: true,
      });
      const subtitle = `${WALLET_TYPE_LABELS[created.type]} · ${peso(created.balance)}`;
      triggerPositiveFeedback('Account added', `${created.name} · ${peso(created.balance)}`);
      onActionSuccess?.('celebrating');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
      return;
    }

    const walletId = draft.walletId || wallets[0]?.id;
    if (!walletId) {
      triggerFeedback({ title: 'Add a wallet first', subtitle: 'Open Wallets to add an account', kind: 'warning' });
      onToast?.('Add a wallet first in the Wallets tab.');
      return;
    }

    if (draft.intent === 'bill') {
      const dueDay = draft.dueDay ?? 15;
      addBill({
        name: draft.merchant || 'Bill',
        amount: draft.amount,
        dueDay,
        walletId,
      });
      const subtitle = `Due every ${ordinalDay(dueDay)}`;
      triggerPositiveFeedback('Bill added', `${draft.merchant} · ${peso(draft.amount)}`);
      onActionSuccess?.('happy');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
      return;
    }

    const walletObj = wallets.find((w) => w.id === walletId);
    const walletName = walletObj?.name ?? 'Wallet';

    // Online Naive Bayes learning if the user corrected the category
    let learnedNote = '';
    if (
      draft.originalCategory &&
      draft.category !== draft.originalCategory &&
      (draft.intent === 'expense' || draft.intent === 'income')
    ) {
      const phrase = draft.merchant || draft.normalized;
      brain.learnCategory(phrase, draft.category);
      usePipStore.setState((s) => ({
        corrections: [...s.corrections, { text: phrase, category: draft.category, at: new Date().toISOString() }],
      }));
      learnedNote = ` · Learned ${draft.category}`;
    }

    if (draft.intent === 'expense' || draft.intent === 'income') {
      const res = addTransaction({
        kind: draft.intent,
        amount: draft.amount,
        category: draft.category,
        merchant: draft.merchant,
        walletId,
        person: draft.person,
        date: draft.date,
        source: draft.source,
        refNo: draft.refNo,
        rawText: draft.rawText,
      });

      if (res?.duplicate) {
        patchDraft(msgId, (d) => ({ ...d, status: 'duplicate', editingField: 'none' }));
        onToast?.('Already logged from this SMS');
        return;
      }

      const subtitle = `${draft.category} · ${walletName}${learnedNote}`;
      triggerPositiveFeedback(`Logged ${peso(draft.amount)}`, subtitle);
      onActionSuccess?.(draft.intent === 'income' ? 'celebrating' : 'happy');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
      return;
    }

    if (draft.intent === 'transfer') {
      const toId = draft.toWalletId ?? wallets.find((w) => w.id !== walletId)?.id;
      if (!toId || toId === walletId) {
        onToast?.('Pick two different wallets to transfer between.');
        return;
      }
      const toName = wallets.find((w) => w.id === toId)?.name ?? 'Wallet';
      const moved = transferBetweenWallets({
        fromWalletId: walletId,
        toWalletId: toId,
        amount: draft.amount,
        note: draft.merchant,
        date: draft.date,
        source: draft.source,
      });
      if (!moved) {
        triggerFeedback({
          title: 'Not enough balance',
          subtitle: `${walletName} has ${peso(walletObj?.balance ?? 0)}`,
          kind: 'warning',
        });
        onToast?.(`Not enough balance in ${walletName}.`);
        return;
      }
      const subtitle = `${walletName} → ${toName}`;
      triggerPositiveFeedback(`Moved ${peso(draft.amount)}`, subtitle);
      onActionSuccess?.('happy');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
      return;
    }

    if (draft.intent === 'lend' || draft.intent === 'borrow') {
      const person = draft.person || draft.merchant || 'Contact';
      addLoan(
        {
          direction: draft.intent === 'lend' ? 'owed' : 'owe',
          kind: 'personal',
          person,
          principal: draft.amount,
          paid: 0,
          note: draft.rawText,
        },
        walletId,
        'nlp',
      );
      const subtitle = draft.intent === 'lend' ? `${person} owes you` : `You owe ${person}`;
      triggerPositiveFeedback(`Logged ${peso(draft.amount)}`, subtitle);
      onActionSuccess?.('happy');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
      return;
    }

    if (draft.intent === 'repay_debt' || draft.intent === 'collect_debt') {
      const dir = draft.intent === 'repay_debt' ? 'owe' : 'owed';
      const match =
        loans.find((l) => !l.settled && l.direction === dir && draft.person && l.person.toLowerCase().includes(draft.person.toLowerCase())) ??
        loans.find((l) => !l.settled && l.direction === dir);
      if (!match) {
        onToast?.('No matching active loan found.');
        return;
      }
      const paid = payLoan(match.id, draft.amount, walletId);
      if (!paid) {
        triggerFeedback({
          title: 'Payment could not be recorded',
          subtitle: 'Check the amount and wallet balance.',
          kind: 'warning',
        });
        onToast?.('Payment could not be recorded.');
        return;
      }
      const subtitle = `Updated ${match.person}`;
      triggerPositiveFeedback(`Logged ${peso(draft.amount)}`, subtitle);
      onActionSuccess?.('happy');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
      return;
    }

    if (draft.intent === 'subscription') {
      const cycle = draft.cycle ?? 'monthly';
      const name = draft.merchant || 'Subscription';
      addSubscription({
        name,
        amount: draft.amount,
        cycle,
        nextDue: addCycle(new Date().toISOString(), cycle),
        walletId,
        active: true,
        lastUsed: new Date().toISOString(),
      });
      const subtitle = `${name} · ${cycle}`;
      triggerPositiveFeedback(`Tracking ${peso(draft.amount)}`, subtitle);
      onActionSuccess?.('happy');
      patchDraft(msgId, (d) => ({ ...d, status: 'saved', editingField: 'none', savedMeta: subtitle }));
    }
  };

  if (!visible) return null;

  const canSend = composer.trim().length > 0 && !isTyping;
  const showStarters = messages.length === 1 && !isTyping && !smsOpen;

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
        <Animated.View style={[styles.backdrop, { opacity: backdropAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View style={[styles.sheet, { transform: [{ translateY: sheetAnim }] }]}>
          {/* Subtle drag handle */}
          <Pressable onPress={onClose} style={styles.handleWrap} hitSlop={10}>
            <View style={styles.handle} />
          </Pressable>

          {/* Clean Chat Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <EggyAvatar pet={profile.pet} bgId={profile.avatarId} size={38} />
              <View>
                <Text style={styles.headerTitle}>Eggy</Text>
                <View style={styles.statusRow}>
                  <Text style={styles.statusTxt}>Your spending companion</Text>
                </View>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => {
                  setSmsOpen((v) => !v);
                  setSmsHint(null);
                }}
                style={[styles.headerBtn, smsOpen && styles.headerBtnActive]}
                accessibilityLabel="Paste bank SMS"
                hitSlop={6}
              >
                <ArepIcon name="sms" size={18} color={smsOpen ? C.accentDeep : C.ink2} active={smsOpen} />
              </Pressable>
              <Pressable onPress={onClose} style={styles.headerBtn} accessibilityLabel="Close chat" hitSlop={6}>
                <ArepIcon name="close" size={16} color={C.ink2} />
              </Pressable>
            </View>
          </View>

          {/* Sleek Inline Paste Bank SMS Drawer */}
          {smsOpen && (
            <View style={styles.smsPanel}>
              <View style={styles.smsTopRow}>
                <Text style={styles.smsTitle}>Paste bank or e-wallet SMS</Text>
                <Pressable onPress={handlePasteClipboard} style={styles.clipboardBtn} hitSlop={6}>
                  <ArepIcon name="doc" size={13} color={C.accentDeep} />
                  <Text style={styles.clipboardTxt}>Paste from clipboard</Text>
                </Pressable>
              </View>
              <TextInput
                value={smsDraft}
                onChangeText={(v) => {
                  setSmsDraft(v);
                  if (smsHint) setSmsHint(null);
                }}
                placeholder="Paste a bank or e-wallet SMS from GCash, Maya, BPI, BDO, SeaBank, GoTyme..."
                placeholderTextColor={C.ink3}
                multiline
                style={[styles.smsInput, Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null]}
              />
              {smsHint ? <Text style={styles.smsHintTxt}>{smsHint}</Text> : null}
              <View style={styles.smsFooter}>
                <Pressable onPress={() => setSmsOpen(false)} style={styles.smsCancelBtn} hitSlop={6}>
                  <Text style={styles.smsCancelTxt}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleReadSms}
                  disabled={!smsDraft.trim()}
                  style={[styles.smsReadBtn, !smsDraft.trim() && styles.smsReadBtnDisabled]}
                >
                  <Text style={styles.smsReadTxt}>Read SMS</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Scrollable Conversational Message Thread */}
          <ScrollView
            ref={scrollRef}
            style={styles.thread}
            contentContainerStyle={styles.threadContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <AnimatedBubbleEnter key={msg.id}>
                    <View style={styles.userRow}>
                      <View style={styles.userBubble}>
                        {msg.isSms && <Text style={styles.smsTag}>Bank SMS</Text>}
                        <Text style={styles.userTxt}>{msg.text}</Text>
                      </View>
                      <Text style={styles.userTime}>{timeLabel(msg.at)}</Text>
                    </View>
                  </AnimatedBubbleEnter>
                );
              }

              const draft = msg.draft;
              const walletObj = draft ? wallets.find((w) => w.id === draft.walletId) : undefined;
              const toWalletObj = draft?.toWalletId ? wallets.find((w) => w.id === draft.toWalletId) : undefined;
              const catOptions: readonly Category[] =
                draft?.intent === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

              return (
                <AnimatedBubbleEnter key={msg.id}>
                  <View style={styles.arepRow}>
                    <View style={styles.msgAvatarWrap}>
                      <EggyAvatar pet={profile.pet} bgId={profile.avatarId} size={28} />
                    </View>
                    <View style={styles.arepCol}>
                      <View style={styles.arepBubble}>
                        <Text style={styles.arepTxt}>{renderScannableProse(msg.text)}</Text>

                        {/* Inline Learning Summary & Purchase Recall Cards */}
                        {msg.qa?.recallCard && msg.qa.recallCard.kind === 'learned' && (
                          <View style={styles.recallCard}>
                            <View style={styles.recallHeader}>
                              <View style={styles.recallHeaderLeft}>
                                <Text style={styles.recallTitle}>{msg.qa.recallCard.title}</Text>
                                <Text style={styles.recallSub}>{msg.qa.recallCard.subtitle}</Text>
                              </View>
                            </View>
                            {msg.qa.recallCard.facts && msg.qa.recallCard.facts.length > 0 && (
                              <View style={styles.recallBody}>
                                {msg.qa.recallCard.facts.map((fact, idx) => (
                                  <View
                                    key={`${fact.label}-${idx}`}
                                    style={[styles.learnedRow, idx > 0 && styles.hairlineTop]}
                                  >
                                    <Text style={styles.learnedLbl}>{fact.label}</Text>
                                    <Text style={[styles.learnedVal, TABULAR]}>{fact.value}</Text>
                                  </View>
                                ))}
                              </View>
                            )}
                          </View>
                        )}

                        {msg.qa?.recallCard && msg.qa.recallCard.kind === 'purchases' && (
                          <View style={styles.recallCard}>
                            <View style={styles.recallHeader}>
                              <View style={styles.recallHeaderLeft}>
                                <Text style={styles.recallTitle} numberOfLines={1}>
                                  {msg.qa.recallCard.title}
                                </Text>
                                <Text style={styles.recallSub} numberOfLines={1}>
                                  {msg.qa.recallCard.subtitle}
                                </Text>
                              </View>
                              {msg.qa.recallCard.totalAmount !== undefined && (
                                <Text style={[styles.recallTotal, TABULAR]}>
                                  {peso(msg.qa.recallCard.totalAmount)}
                                </Text>
                              )}
                            </View>
                            {msg.qa.recallCard.items && msg.qa.recallCard.items.length > 0 && (
                              <View style={styles.recallBody}>
                                {msg.qa.recallCard.items.slice(0, 8).map((item, idx) => {
                                  const matchedW = wallets.find(
                                    (w) => w.name.toLowerCase() === item.wallet.toLowerCase(),
                                  );
                                  const logoColor = matchedW?.color ?? getBankBrandColor(item.wallet, C.accent);
                                  return (
                                    <View
                                      key={`${item.id}-${idx}`}
                                      style={[styles.purchaseRow, idx > 0 && styles.hairlineTop]}
                                    >
                                      <BankLogo name={item.wallet} color={logoColor} size={20} rounded={6} />
                                      <View style={styles.purchaseMid}>
                                        <Text style={styles.purchaseTitle} numberOfLines={1}>
                                          {item.title}
                                        </Text>
                                        <Text style={styles.purchaseMeta} numberOfLines={1}>
                                          {item.dateLabel} · {item.wallet}
                                        </Text>
                                      </View>
                                      <Text style={[styles.purchaseAmt, TABULAR]}>{peso(item.amount)}</Text>
                                    </View>
                                  );
                                })}
                                {msg.qa.recallCard.items.length > 8 && (
                                  <Pressable
                                    onPress={() => {
                                      if (onNavigate) {
                                        onClose();
                                        onNavigate('activity');
                                      }
                                    }}
                                    style={[styles.recallMoreBtn, styles.hairlineTop]}
                                  >
                                    <Text style={styles.recallMoreTxt}>
                                      +{msg.qa.recallCard.items.length - 8} more in Activity
                                    </Text>
                                  </Pressable>
                                )}
                              </View>
                            )}
                          </View>
                        )}

                        {/* Clean Q&A Breakdown Card */}
                        {!msg.qa?.recallCard && msg.qa?.breakdown && msg.qa.breakdown.length > 0 && (
                          <View style={styles.breakdownCard}>
                            {msg.qa.breakdown.map((row, idx) => (
                              <View key={`${row.label}-${idx}`} style={[styles.breakdownRow, idx > 0 && styles.hairlineTop]}>
                                <Text style={styles.breakdownLbl} numberOfLines={1}>
                                  {row.label}
                                </Text>
                                <Text style={[styles.breakdownVal, TABULAR]}>{peso(row.value)}</Text>
                              </View>
                            ))}
                          </View>
                        )}

                        {/* Inline Structured Confirmation / Receipt Card */}
                        {draft && draft.status === 'pending' && (
                          <View style={styles.receiptCard}>
                            <View style={styles.receiptHeader}>
                              <View style={styles.receiptTypeRow}>
                                <Text style={styles.receiptLabel}>
                                  {draft.smsProvider ? `${draft.smsProvider} SMS` : DRAFT_LABELS[draft.intent]}
                                </Text>
                                {inspectMode && msg.understanding && (
                                  <Pressable onPress={() => toggleInspector(msg.id)} hitSlop={6}>
                                    <Text style={styles.inspectLink}>
                                      {msg.showInspector ? 'Hide' : 'Inspect'}
                                    </Text>
                                  </Pressable>
                                )}
                              </View>
                              <Text
                                style={[
                                  styles.receiptAmt,
                                  TABULAR,
                                  { color: draft.intent === 'income' ? C.accentDeep : C.ink },
                                ]}
                              >
                                {draft.intent === 'income' ? '+' : ''}
                                {peso(draft.amount)}
                              </Text>
                            </View>

                            {draft.intent === 'add_wallet' ? (
                              <View style={styles.newWalletPreview}>
                                <BankLogo
                                  name={draft.merchant}
                                  color={draft.walletColor || getBankBrandColor(draft.merchant, C.accent)}
                                  size={36}
                                />
                                <View style={{ flex: 1, minWidth: 0 }}>
                                  <Text style={styles.receiptMerchant} numberOfLines={1}>
                                    {draft.merchant}
                                  </Text>
                                  <Text style={styles.newWalletSub}>
                                    {WALLET_TYPE_LABELS[draft.walletType ?? 'bank']} · Opening balance
                                  </Text>
                                </View>
                              </View>
                            ) : (
                              <Text style={styles.receiptMerchant} numberOfLines={1}>
                                {draft.merchant}
                              </Text>
                            )}

                            {/* Tappable Wallet, Category, Cycle, & Type Chips */}
                            <View style={styles.metaChipsRow}>
                              {draft.intent === 'add_wallet' && (
                                <Pressable
                                  onPress={() =>
                                    patchDraft(msg.id, (d) => ({
                                      ...d,
                                      editingField: d.editingField === 'walletType' ? 'none' : 'walletType',
                                    }))
                                  }
                                  style={[
                                    styles.metaChip,
                                    draft.editingField === 'walletType' && styles.metaChipActive,
                                  ]}
                                >
                                  <Text style={styles.metaChipTxt}>
                                    {WALLET_TYPE_LABELS[draft.walletType ?? 'bank']}
                                  </Text>
                                  <ArepIcon name="chevronDown" size={12} color={C.ink3} />
                                </Pressable>
                              )}

                              {draft.intent === 'bill' && (
                                <View style={styles.metaChip}>
                                  <Text style={styles.metaChipTxt}>
                                    Due every {ordinalDay(draft.dueDay ?? 15)}
                                  </Text>
                                </View>
                              )}

                              {draft.intent === 'subscription' && (
                                <Pressable
                                  onPress={() =>
                                    patchDraft(msg.id, (d) => ({
                                      ...d,
                                      editingField: d.editingField === 'cycle' ? 'none' : 'cycle',
                                    }))
                                  }
                                  style={[
                                    styles.metaChip,
                                    draft.editingField === 'cycle' && styles.metaChipActive,
                                  ]}
                                >
                                  <Text style={styles.metaChipTxt}>
                                    {titleCase(draft.cycle ?? 'monthly')}
                                  </Text>
                                  <ArepIcon name="chevronDown" size={12} color={C.ink3} />
                                </Pressable>
                              )}

                              {draft.intent !== 'add_wallet' && wallets.length > 0 && (
                                <Pressable
                                  onPress={() =>
                                    patchDraft(msg.id, (d) => ({
                                      ...d,
                                      editingField: d.editingField === 'wallet' ? 'none' : 'wallet',
                                    }))
                                  }
                                  style={[
                                    styles.metaChip,
                                    draft.editingField === 'wallet' && styles.metaChipActive,
                                  ]}
                                >
                                  <BankLogo
                                    name={walletObj?.name ?? 'Wallet'}
                                    color={walletObj?.color ?? C.accent}
                                    size={18}
                                    rounded={5}
                                  />
                                  <Text style={styles.metaChipTxt}>
                                    {draft.intent === 'transfer' ? `From ${walletObj?.name ?? 'Wallet'}` : walletObj?.name ?? 'Wallet'}
                                  </Text>
                                  <ArepIcon name="chevronDown" size={12} color={C.ink3} />
                                </Pressable>
                              )}

                              {draft.intent === 'transfer' && wallets.length > 1 && (
                                <Pressable
                                  onPress={() =>
                                    patchDraft(msg.id, (d) => ({
                                      ...d,
                                      editingField: d.editingField === 'toWallet' ? 'none' : 'toWallet',
                                    }))
                                  }
                                  style={[
                                    styles.metaChip,
                                    draft.editingField === 'toWallet' && styles.metaChipActive,
                                  ]}
                                >
                                  <BankLogo
                                    name={toWalletObj?.name ?? 'Wallet'}
                                    color={toWalletObj?.color ?? C.ink2}
                                    size={18}
                                    rounded={5}
                                  />
                                  <Text style={styles.metaChipTxt}>To {toWalletObj?.name ?? 'Wallet'}</Text>
                                  <ArepIcon name="chevronDown" size={12} color={C.ink3} />
                                </Pressable>
                              )}

                              {(draft.intent === 'expense' || draft.intent === 'income') && (
                                <Pressable
                                  onPress={() =>
                                    patchDraft(msg.id, (d) => ({
                                      ...d,
                                      editingField: d.editingField === 'category' ? 'none' : 'category',
                                    }))
                                  }
                                  style={[
                                    styles.metaChip,
                                    draft.editingField === 'category' && styles.metaChipActive,
                                  ]}
                                >
                                  <Text style={styles.metaChipTxt}>{draft.category}</Text>
                                  <ArepIcon name="chevronDown" size={12} color={C.ink3} />
                                </Pressable>
                              )}
                            </View>

                            {/* Inline Wallet Type Picker (for add_wallet) */}
                            {draft.editingField === 'walletType' && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.pickerStrip}
                              >
                                {WALLET_TYPES.map((t) => {
                                  const on = (draft.walletType ?? 'bank') === t;
                                  return (
                                    <Pressable
                                      key={t}
                                      onPress={() =>
                                        patchDraft(msg.id, (d) => ({
                                          ...d,
                                          walletType: t,
                                          editingField: 'none',
                                        }))
                                      }
                                      style={[styles.pickPill, on && styles.pickPillOn]}
                                    >
                                      <Text style={[styles.pickPillTxt, on && styles.pickPillTxtOn]}>
                                        {WALLET_TYPE_LABELS[t]}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            )}

                            {/* Inline Cycle Picker (for subscription) */}
                            {draft.editingField === 'cycle' && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.pickerStrip}
                              >
                                {CYCLES.map((c) => {
                                  const on = (draft.cycle ?? 'monthly') === c;
                                  return (
                                    <Pressable
                                      key={c}
                                      onPress={() =>
                                        patchDraft(msg.id, (d) => ({
                                          ...d,
                                          cycle: c,
                                          editingField: 'none',
                                        }))
                                      }
                                      style={[styles.pickPill, on && styles.pickPillOn]}
                                    >
                                      <Text style={[styles.pickPillTxt, on && styles.pickPillTxtOn]}>
                                        {titleCase(c)}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            )}

                            {/* Inline Wallet Picker */}
                            {draft.editingField === 'wallet' && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.pickerStrip}
                              >
                                {wallets.map((w) => {
                                  const on = w.id === draft.walletId;
                                  return (
                                    <Pressable
                                      key={w.id}
                                      onPress={() =>
                                        patchDraft(msg.id, (d) => ({
                                          ...d,
                                          walletId: w.id,
                                          toWalletId:
                                            d.toWalletId === w.id
                                              ? wallets.find((x) => x.id !== w.id)?.id
                                              : d.toWalletId,
                                          editingField: 'none',
                                        }))
                                      }
                                      style={[styles.pickPill, on && styles.pickPillOn]}
                                    >
                                      <BankLogo name={w.name} color={w.color} size={18} rounded={5} />
                                      <Text style={[styles.pickPillTxt, on && styles.pickPillTxtOn]}>{w.name}</Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            )}

                            {/* Inline Destination Wallet Picker */}
                            {draft.editingField === 'toWallet' && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.pickerStrip}
                              >
                                {wallets
                                  .filter((w) => w.id !== draft.walletId)
                                  .map((w) => {
                                    const on = w.id === draft.toWalletId;
                                    return (
                                      <Pressable
                                        key={w.id}
                                        onPress={() =>
                                          patchDraft(msg.id, (d) => ({
                                            ...d,
                                            toWalletId: w.id,
                                            editingField: 'none',
                                          }))
                                        }
                                        style={[styles.pickPill, on && styles.pickPillOn]}
                                      >
                                        <BankLogo name={w.name} color={w.color} size={18} rounded={5} />
                                        <Text style={[styles.pickPillTxt, on && styles.pickPillTxtOn]}>{w.name}</Text>
                                      </Pressable>
                                    );
                                  })}
                              </ScrollView>
                            )}

                            {/* Inline Category Picker (Naive Bayes learns on confirm) */}
                            {draft.editingField === 'category' && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.pickerStrip}
                              >
                                {catOptions.map((cat) => {
                                  const on = cat === draft.category;
                                  return (
                                    <Pressable
                                      key={cat}
                                      onPress={() =>
                                        patchDraft(msg.id, (d) => ({
                                          ...d,
                                          category: cat,
                                          editingField: 'none',
                                        }))
                                      }
                                      style={[styles.pickPill, on && styles.pickPillOn]}
                                    >
                                      <Text style={[styles.pickPillTxt, on && styles.pickPillTxtOn]}>{cat}</Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            )}

                            {/* Optional Inspector (only when inspectMode is enabled in Settings) */}
                            {inspectMode && msg.showInspector && msg.understanding && (
                              <View style={styles.inspectorBox}>
                                <Text style={styles.inspectorTitle}>
                                  Intent: {msg.understanding.intent.label} ({Math.round(msg.understanding.intent.confidence * 100)}%)
                                </Text>
                                <Text style={styles.inspectorText}>
                                  Tokens: {msg.understanding.tokens.join(', ')}
                                </Text>
                              </View>
                            )}

                            <Pressable
                              onPress={() => handleConfirmDraft(msg.id, draft)}
                              style={({ pressed }) => [styles.confirmBtn, pressed && styles.confirmBtnPressed]}
                            >
                              <ArepIcon name="check" size={15} color="#FFFFFF" />
                              <Text style={styles.confirmBtnTxt}>
                                {draft.intent === 'add_wallet' ? 'Confirm & Add' : 'Confirm & Save'}
                              </Text>
                            </Pressable>
                          </View>
                        )}

                        {/* Saved Receipt Confirmation State */}
                        {draft && draft.status === 'saved' && (
                          <View style={styles.savedCard}>
                            <View style={styles.savedTop}>
                              <View style={styles.savedBadge}>
                                <ArepIcon name="check" size={12} color="#FFFFFF" />
                              </View>
                              <Text style={styles.savedTitle}>
                                {draft.intent === 'add_wallet' || draft.intent === 'bill' || draft.intent === 'subscription'
                                  ? 'Added'
                                  : 'Saved'}
                              </Text>
                              <Text style={[styles.savedAmt, TABULAR]}>
                                {draft.intent === 'income' ? '+' : ''}
                                {peso(draft.amount)}
                              </Text>
                            </View>
                            <Text style={styles.savedMeta} numberOfLines={1}>
                              {draft.merchant}
                              {draft.savedMeta ? ` · ${draft.savedMeta}` : ''}
                            </Text>
                          </View>
                        )}

                        {/* Duplicate SMS State */}
                        {draft && draft.status === 'duplicate' && (
                          <View style={styles.dupCard}>
                            <Text style={styles.dupTxt}>Already logged from this SMS alert.</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.arepTime}>{timeLabel(msg.at)}</Text>
                    </View>
                  </View>
                </AnimatedBubbleEnter>
              );
            })}

            {/* Inline progress while the reply is prepared */}
            {isTyping && (
              <AnimatedBubbleEnter>
                <View style={styles.arepRow}>
                  <View style={styles.msgAvatarWrap}>
                    <EggyAvatar pet={profile.pet} bgId={profile.avatarId} size={28} />
                  </View>
                  <View style={styles.typingBubble}>
                    <Text style={styles.typingTxt}>Checking your logs…</Text>
                  </View>
                </View>
              </AnimatedBubbleEnter>
            )}
          </ScrollView>

          {/* Clean Quick-Starter Prompt Pills (before user's first message) */}
          {showStarters && (
            <View style={styles.startersWrap}>
              <Text style={styles.startersLabel}>Quick start</Text>
              <View style={styles.startersList}>
                {starterPrompts.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => sendMessage(prompt)}
                    style={({ pressed }) => [styles.starterPill, pressed && styles.starterPillPressed]}
                  >
                    <Text style={styles.starterTxt}>{prompt}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Fixed Bottom Composer Bar */}
          <View style={[styles.composerBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.composerPill}>
              <TextInput
                value={composer}
                onChangeText={setComposer}
                placeholder="Message Eggy..."
                placeholderTextColor={C.ink3}
                multiline
                maxLength={600}
                onKeyPress={(e) => {
                  if (Platform.OS === 'web') {
                    const native = e.nativeEvent as unknown as { key?: string; shiftKey?: boolean };
                    if (native.key === 'Enter' && !native.shiftKey) {
                      e.preventDefault?.();
                      sendMessage(composer);
                    }
                  }
                }}
                style={[
                  styles.composerInput,
                  Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null,
                ]}
              />
              <Pressable
                onPress={() => sendMessage(composer)}
                disabled={!canSend}
                accessibilityLabel="Send message"
                style={({ pressed }) => [
                  styles.sendBtn,
                  !canSend && styles.sendBtnDisabled,
                  pressed && canSend && styles.sendBtnPressed,
                ]}
              >
                <UpArrowIcon color="#FFFFFF" size={18} />
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = themedStyles({
  overlayRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 800,
    elevation: 20,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 17, 17, 0.44)',
  },
  sheet: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    height: '92%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DCE3E0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EBF0ED',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headerAvatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    backgroundColor: C.accentTint,
    borderWidth: 1,
    borderColor: '#D6F2E4',
  },
  headerAvatar: {
    width: 38,
    height: 38,
  },
  headerTitle: {
    fontFamily: F.bold,
    fontSize: 16,
    lineHeight: 20,
    color: C.ink,
    letterSpacing: -0.2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  statusTxt: {
    fontFamily: F.medium,
    fontSize: 12,
    lineHeight: 16,
    color: '#64706B',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnActive: {
    backgroundColor: C.accentTint,
  },
  smsPanel: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
  },
  smsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  smsTitle: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink,
  },
  clipboardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  clipboardTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.accentDeep,
  },
  smsInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 72,
    maxHeight: 120,
    fontFamily: F.regular,
    fontSize: 14,
    lineHeight: 20,
    color: C.ink,
    textAlignVertical: 'top',
  },
  smsHintTxt: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 6,
  },
  smsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 10,
  },
  smsCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smsCancelTxt: {
    fontFamily: F.medium,
    fontSize: 13,
    color: C.ink2,
  },
  smsReadBtn: {
    backgroundColor: C.accent,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  smsReadBtnDisabled: {
    backgroundColor: '#C9D5CF',
  },
  smsReadTxt: {
    fontFamily: F.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  thread: {
    flex: 1,
  },
  threadContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 14,
  },
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: C.obsidian,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  smsTag: {
    fontFamily: F.semi,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.72)',
    marginBottom: 3,
    letterSpacing: 0.2,
  },
  userTxt: {
    fontFamily: F.regular,
    fontSize: 15,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  userTime: {
    fontFamily: F.regular,
    fontSize: 11,
    color: '#9BA4A0',
    marginTop: 4,
    marginRight: 4,
  },
  arepRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  msgAvatarWrap: {
    marginBottom: 18,
  },
  arepCol: {
    flex: 1,
    alignItems: 'flex-start',
  },
  arepBubble: {
    maxWidth: '92%',
    backgroundColor: '#F3F6F4',
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  arepTxt: {
    fontFamily: F.regular,
    fontSize: 15,
    lineHeight: 22,
    color: C.ink,
  },
  arepProseStrong: {
    fontFamily: F.bold,
    color: C.ink,
  },
  arepTime: {
    fontFamily: F.regular,
    fontSize: 11,
    color: '#9BA4A0',
    marginTop: 4,
    marginLeft: 4,
  },
  typingBubble: {
    backgroundColor: '#F3F6F4',
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 11,
    marginBottom: 18,
  },
  typingTxt: {
    fontFamily: F.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: C.ink2,
  },
  breakdownCard: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 10,
  },
  hairlineTop: {
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  breakdownLbl: {
    flex: 1,
    fontFamily: F.medium,
    fontSize: 13,
    color: C.ink2,
  },
  breakdownVal: {
    fontFamily: F.bold,
    fontSize: 13.5,
    color: C.ink,
  },
  recallCard: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
    minWidth: 252,
  },
  recallHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F0',
  },
  recallHeaderLeft: {
    flex: 1,
    minWidth: 0,
  },
  recallTitle: {
    fontFamily: F.bold,
    fontSize: 14,
    lineHeight: 19,
    color: C.ink,
    letterSpacing: -0.2,
  },
  recallSub: {
    fontFamily: F.regular,
    fontSize: 12,
    lineHeight: 16,
    color: C.ink3,
    marginTop: 1,
  },
  recallTotal: {
    fontFamily: F.bold,
    fontSize: 15.5,
    lineHeight: 20,
    color: C.ink,
    letterSpacing: -0.3,
  },
  recallBody: {
    paddingTop: 2,
  },
  learnedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 12,
  },
  learnedLbl: {
    fontFamily: F.medium,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.ink2,
    minWidth: 88,
  },
  learnedVal: {
    flex: 1,
    fontFamily: F.semi,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.ink,
    textAlign: 'right',
  },
  purchaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 10,
  },
  purchaseMid: {
    flex: 1,
    minWidth: 0,
  },
  purchaseTitle: {
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.ink,
  },
  purchaseMeta: {
    fontFamily: F.regular,
    fontSize: 11.5,
    lineHeight: 15,
    color: C.ink3,
    marginTop: 1,
  },
  purchaseAmt: {
    fontFamily: F.bold,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.ink,
  },
  recallMoreBtn: {
    paddingVertical: 9,
    alignItems: 'center',
  },
  recallMoreTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.accentDeep,
  },
  receiptCard: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    padding: 14,
    minWidth: 244,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  receiptTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  receiptLabel: {
    fontFamily: F.bold,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: C.accentDeep,
  },
  inspectLink: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink3,
    textDecorationLine: 'underline',
  },
  receiptAmt: {
    fontFamily: F.bold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  receiptMerchant: {
    fontFamily: F.semi,
    fontSize: 15,
    lineHeight: 20,
    color: C.ink,
    marginTop: 4,
  },
  newWalletPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  newWalletSub: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 1,
  },
  metaChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  metaChipActive: {
    backgroundColor: C.accentTint,
    borderColor: C.accent,
  },
  walletDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  metaChipTxt: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.ink,
  },
  pickerStrip: {
    gap: 6,
    paddingTop: 10,
    paddingBottom: 2,
  },
  pickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pickPillOn: {
    backgroundColor: C.obsidian,
    borderColor: C.obsidian,
  },
  pickPillTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink,
  },
  pickPillTxtOn: {
    color: '#FFFFFF',
  },
  inspectorBox: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  inspectorTitle: {
    fontFamily: F.semi,
    fontSize: 11.5,
    color: C.ink2,
  },
  inspectorText: {
    fontFamily: F.regular,
    fontSize: 11,
    color: C.ink3,
    marginTop: 2,
  },
  confirmBtn: {
    marginTop: 12,
    backgroundColor: C.accent,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmBtnPressed: {
    backgroundColor: C.accentDeep,
  },
  confirmBtnTxt: {
    fontFamily: F.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  savedCard: {
    marginTop: 10,
    backgroundColor: '#E6F8F0',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BEEBD5',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 230,
  },
  savedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  savedBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedTitle: {
    flex: 1,
    fontFamily: F.bold,
    fontSize: 13,
    color: C.accentDeep,
  },
  savedAmt: {
    fontFamily: F.bold,
    fontSize: 15,
    color: C.ink,
  },
  savedMeta: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.ink2,
    marginTop: 4,
    paddingLeft: 27,
  },
  dupCard: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dupTxt: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.ink2,
  },
  startersWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
  },
  startersLabel: {
    fontFamily: F.semi,
    fontSize: 12,
    letterSpacing: 0.1,
    color: C.ink2,
    marginBottom: 8,
  },
  startersList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  starterPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  starterPillPressed: {
    backgroundColor: C.accentTint,
    borderColor: C.accent,
  },
  starterTxt: {
    fontFamily: F.medium,
    fontSize: 13,
    lineHeight: 18,
    color: C.ink,
  },
  composerBar: {
    borderTopWidth: 1,
    borderTopColor: '#EBF0ED',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  composerPill: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: C.mist,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E8ECEA',
    minHeight: 46,
    paddingLeft: 16,
    paddingRight: 5,
    paddingVertical: 4,
    gap: 8,
  },
  composerInput: {
    flex: 1,
    fontFamily: F.regular,
    fontSize: 15,
    lineHeight: 20,
    color: C.ink,
    paddingTop: Platform.OS === 'ios' ? 7 : 6,
    paddingBottom: Platform.OS === 'ios' ? 7 : 6,
    maxHeight: 110,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#D0DAD5',
  },
  sendBtnPressed: {
    backgroundColor: C.accentDeep,
  },
});
