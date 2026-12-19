import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MoneyHealth } from '../ai/fuzzy/moneyHealth';
import {
  getEggySpeechLines,
  isWrappedSeason,
  type Reminder,
  type SmartObservation,
} from '../analytics/insights';
import { ArepIcon, type ArepIconName } from '../components/ArepIcons';
import { BankLogo } from '../components/BankLogo';
import { ArepLogo } from '../components/BrandMark';
import { EggyPet, type EggyMood } from '../components/EggyPet';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { Transaction } from '../types';
import { effectiveMonthlyBudget as getEffectiveMonthlyBudget } from '../utils/budget';
import { dayLabel, monthBounds, peso } from '../utils/format';
import { useNow } from '../utils/useNow';

interface Props {
  totalLiquid: number;
  health: MoneyHealth;
  reminders: Reminder[];
  observations: SmartObservation[];
  onActionAsk: () => void;
  onActionLog: () => void;
  onActionIncome: () => void;
  onActionTransfer: () => void;
  onCustomizePet: () => void;
  onOpenReminders: () => void;
  onOpenSettings: () => void;
  onOpenActivity: () => void;
  onOpenWrapped: () => void;
  onSelectTx: (tx: Transaction) => void;
}

function healthToEggyMood(mood: MoneyHealth['mood'], hasData: boolean): EggyMood {
  if (!hasData) return 'happy';
  if (mood === 'party') return 'celebrating';
  if (mood === 'happy' || mood === 'okay') return 'calm';
  return 'alert';
}

const USE_NATIVE = Platform.OS !== 'web';

function insightAccentColor(tag: string): string {
  const upper = tag.toUpperCase();
  if (upper === 'UNUSUAL' || upper === 'ALERT') return C.warn;
  if (upper === 'FORECAST' || upper === 'PACE') return C.info;
  return C.accent;
}

const QuickActionBtn: React.FC<{
  label: string;
  icon: ArepIconName;
  primary?: boolean;
  dark?: boolean;
  onPress: () => void;
}> = ({ label, icon, primary, dark, onPress }) => {
  const scale = useRef(new Animated.Value(1)).current;

  const onIn = () => {
    Animated.spring(scale, { toValue: 0.93, friction: 7, tension: 240, useNativeDriver: USE_NATIVE }).start();
  };
  const onOut = () => {
    Animated.spring(scale, { toValue: 1, friction: 6, tension: 220, useNativeDriver: USE_NATIVE }).start();
  };

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      onPressIn={onIn}
      onPressOut={onOut}
      style={styles.quickItem}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.quickCircle,
          primary && styles.quickCirclePrimary,
          dark && styles.quickCircleDark,
          { transform: [{ scale }] },
        ]}
      >
        <ArepIcon
          name={icon}
          size={21}
          color={primary || dark ? '#FFFFFF' : C.ink}
          active={primary}
        />
      </Animated.View>
      <Text style={styles.quickLbl} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
};

export const HomeScreen: React.FC<Props> = ({
  totalLiquid,
  health,
  reminders,
  observations,
  onActionAsk,
  onActionLog,
  onActionIncome,
  onActionTransfer,
  onCustomizePet: _onCustomizePet,
  onOpenReminders,
  onOpenSettings,
  onOpenActivity,
  onOpenWrapped,
  onSelectTx,
}) => {
  const wallets = usePipStore((s) => s.wallets);
  const transactions = usePipStore((s) => s.transactions);
  const loans = usePipStore((s) => s.loans);
  const subscriptions = usePipStore((s) => s.subscriptions);
  const bills = usePipStore((s) => s.bills);
  const goals = usePipStore((s) => s.goals);
  const profile = usePipStore((s) => s.profile);
  const budgets = usePipStore((s) => s.budgets);
  const mascotPulse = usePipStore((s) => s.mascotPulse);
  const recordPetTap = usePipStore((s) => s.recordPetTap);

  const [bubbleIdx, setBubbleIdx] = useState(0);
  const [activeBubble, setActiveBubble] = useState<string | null>(null);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const insets = useSafeAreaInsets();
  const now = useNow();
  const showWrapped = isWrappedSeason(now);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const recentTxs = useMemo(() => transactions.slice(0, 4), [transactions]);

  const speechLines = useMemo(
    () =>
      getEggySpeechLines(
        { wallets, transactions, loans, subscriptions, bills, goals, profile, budgets },
        now,
      ),
    [wallets, transactions, loans, subscriptions, bills, goals, profile, budgets, now],
  );

  // Keep Eggy's bubble fresh as data changes, preserving a still-valid line the user is reading
  useEffect(() => {
    if (speechLines.length === 0) {
      setActiveBubble(null);
      return;
    }
    const safeIdx = bubbleIdx % speechLines.length;
    if (safeIdx !== bubbleIdx) setBubbleIdx(safeIdx);
    setActiveBubble((current) =>
      current && speechLines.includes(current) ? current : speechLines[safeIdx],
    );
  }, [speechLines, bubbleIdx]);

  useEffect(() => {
    return () => {
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    };
  }, []);

  const effectiveMonthlyBudget = useMemo(
    () => getEffectiveMonthlyBudget(profile.monthlyBudget, budgets),
    [profile, budgets],
  );

  const monthlySpent = useMemo(() => {
    const { start, end } = monthBounds(now);
    const nowMs = now.getTime();
    return transactions
      .filter((t) => {
        const ts = new Date(t.date).getTime();
        return t.kind === 'expense' && ts >= start && ts < end && ts <= nowMs;
      })
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions, now]);

  const budgetPct = effectiveMonthlyBudget > 0 ? Math.round((monthlySpent / effectiveMonthlyBudget) * 100) : 0;
  const budgetBarWidth = `${Math.min(100, Math.max(0, budgetPct))}%` as const;
  const budgetBarColor = budgetPct >= 100 ? C.danger : budgetPct >= 80 ? C.warn : C.accent;

  const mascotMood = healthToEggyMood(health.mood, transactions.length > 0);

  const handlePetInteract = useCallback(() => {
    recordPetTap();
    if (speechLines.length === 0) return;
    const next = (bubbleIdx + 1) % speechLines.length;
    setBubbleIdx(next);
    setActiveBubble(speechLines[next]);
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => {
      // Keep Eggy's conversational bubble readable, then settle softly back to lead tip
      setActiveBubble(speechLines[next]);
    }, 6500);
  }, [bubbleIdx, recordPetTap, speechLines]);

  const handleBubblePress = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    onActionAsk();
  }, [onActionAsk]);

  return (
    <View style={styles.root}>
      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <View style={styles.topRight}>
          <Pressable
            onPress={onOpenReminders}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Upcoming reminders"
          >
            <ArepIcon name="bell" size={20} color={C.ink} />
            {reminders.length > 0 && <View style={styles.bellDot} />}
          </Pressable>
          <Pressable
            onPress={onOpenSettings}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Settings"
          >
            <ArepIcon name="settings" size={20} color={C.ink} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 78 + insets.bottom }]}
      >
        {/* Hero Stage: Crisp Balance + Interactive Roaming Eggy Playground */}
        <View style={styles.heroStage}>
          <Text style={styles.balEyebrow}>Total balance</Text>
          <Text style={[styles.balValue, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
            {peso(totalLiquid)}
          </Text>
          <Text style={styles.balMeta}>
            {wallets.length === 0
              ? 'Add a wallet or bank to begin'
              : `${wallets.length} ${wallets.length === 1 ? 'account' : 'accounts'} connected`}
          </Text>

          <View style={styles.petStage}>
            <EggyPet
              mood={mascotMood}
              pet={profile.pet}
              size={160}
              interactive
              roam
              reactionTrigger={mascotPulse}
              bubbleText={activeBubble}
              onInteract={handlePetInteract}
              onBubblePress={handleBubblePress}
            />
          </View>
        </View>

        {/* 4 Crisp Balanced Quick Actions */}
        <View style={styles.quickRow}>
          <QuickActionBtn label="Ask Eggy" icon="ask" primary onPress={onActionAsk} />
          <QuickActionBtn label="Log" icon="plus" dark onPress={onActionLog} />
          <QuickActionBtn label="Transfer" icon="transfer" onPress={onActionTransfer} />
          <QuickActionBtn label="Income" icon="wallet" onPress={onActionIncome} />
        </View>

        {/* Optional Slim Monthly Budget Progress Strip (only when budget > 0) */}
        {effectiveMonthlyBudget > 0 && (
          <View style={styles.budgetStrip}>
            <View style={styles.budgetTopRow}>
              <Text style={styles.budgetLabel}>Monthly budget</Text>
              <Text style={[styles.budgetNumbers, TABULAR]}>
                {peso(monthlySpent)}{' '}
                <Text style={styles.budgetMuted}>/ {peso(effectiveMonthlyBudget)}</Text>
              </Text>
            </View>
            <View style={styles.budgetTrack}>
              <View style={[styles.budgetFill, { width: budgetBarWidth, backgroundColor: budgetBarColor }]} />
            </View>
            <Text style={[styles.budgetFoot, TABULAR, budgetPct >= 100 && { color: C.danger }]}>
              {budgetPct >= 100
                ? `${peso(monthlySpent - effectiveMonthlyBudget)} over monthly budget`
                : `${peso(effectiveMonthlyBudget - monthlySpent)} left · ${budgetPct}% used`}
            </Text>
          </View>
        )}

        {/* Dec 31 / Jan 1 ONLY: Year in Review Strip */}
        {showWrapped && (
          <Pressable onPress={onOpenWrapped} style={styles.wrappedBanner}>
            <View style={styles.wrappedLeft}>
              <View style={styles.wrappedIconTile}>
                <ArepIcon name="award" size={18} color={C.emeraldBright} active />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.wrappedTitle}>{new Date().getFullYear()} Year in Review</Text>
                <Text style={styles.wrappedSub}>Your spending rhythm, top spots & highlights</Text>
              </View>
            </View>
            <ArepIcon name="forward" size={16} color="#FFFFFF" />
          </Pressable>
        )}

        {/* "What Eggy noticed" — Clean Editorial Typography (zero AI sparkle, zero filler icon boxes) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>What Eggy noticed</Text>
            <Text style={styles.sectionSub}>
              {observations.length > 0
                ? `${observations.length} ${observations.length === 1 ? 'insight' : 'insights'}`
                : 'Ready to learn'}
            </Text>
          </View>

          {transactions.length === 0 || observations.length === 0 ? (
            <View style={styles.insightEmptyCard}>
              <View style={styles.insightAccentBar} />
              <View style={styles.insightBodyCol}>
                <Text style={styles.insightHeadline}>Your money patterns start here</Text>
                <Text style={styles.insightBody}>
                  Log your first expense or paste a bank SMS. As you track, Eggy spots spending habits, unusual spikes, and monthly pace automatically.
                </Text>
                <Pressable
                  onPress={onActionLog}
                  style={({ pressed }) => [styles.insightLinkBtn, pressed && styles.linkPressed]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Log an expense"
                >
                  <ArepIcon name="plus" size={14} color={C.accentDeep} />
                  <Text style={styles.insightLinkTxt}>Log an expense</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.insightStack}>
              {observations.slice(0, 3).map((obs) => {
                const barColor = insightAccentColor(obs.tag);
                return (
                  <View key={obs.id} style={styles.insightCard}>
                    <View style={[styles.insightAccentBar, { backgroundColor: barColor }]} />
                    <View style={styles.insightBodyCol}>
                      <Text style={[styles.insightEyebrow, { color: barColor }]}>{obs.tag.toUpperCase()}</Text>
                      <Text style={styles.insightHeadline}>{obs.title}</Text>
                      <Text style={styles.insightBody}>{obs.detail}</Text>
                      <Pressable
                        onPress={onActionAsk}
                        style={({ pressed }) => [styles.insightLinkBtn, pressed && styles.linkPressed]}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel="Ask Eggy about this"
                      >
                        <Text style={styles.insightLinkTxt}>Ask Eggy</Text>
                        <ArepIcon name="forward" size={13} color={C.accentDeep} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Recent Activity Preview */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <View style={styles.recentActions}>
              <Pressable
                onPress={onActionIncome}
                hitSlop={6}
                style={({ pressed }) => [styles.incomePill, pressed && styles.linkPressed]}
                accessibilityRole="button"
                accessibilityLabel="Log income"
              >
                <ArepIcon name="plus" size={12} color={C.accentDeep} />
                <Text style={styles.incomePillTxt}>Income</Text>
              </Pressable>
              <Pressable
                onPress={onOpenActivity}
                hitSlop={8}
                style={({ pressed }) => pressed && styles.linkPressed}
                accessibilityRole="button"
                accessibilityLabel="See all activity"
              >
                <Text style={styles.seeAllLink}>See all</Text>
              </Pressable>
            </View>
          </View>

          {recentTxs.length === 0 ? (
            <View style={styles.emptyActivityCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.emptyActivityTitle}>No activity yet</Text>
                <Text style={styles.emptyActivitySub}>Log a coffee, meal, or salary to start tracking.</Text>
              </View>
              <View style={styles.emptyActions}>
                <Pressable
                  onPress={onActionLog}
                  style={({ pressed }) => [styles.emptyLogBtn, pressed && styles.btnPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Log an expense"
                >
                  <Text style={styles.emptyLogBtnTxt}>Log</Text>
                </Pressable>
                <Pressable
                  onPress={onActionIncome}
                  style={({ pressed }) => [styles.emptyIncomeBtn, pressed && styles.btnPressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Log income"
                >
                  <Text style={styles.emptyIncomeBtnTxt}>+ Income</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.activityCard}>
              {recentTxs.map((tx, idx) => {
                const w = walletMap.get(tx.walletId);
                return (
                  <Pressable
                    key={tx.id}
                    onPress={() => onSelectTx(tx)}
                    style={({ pressed }) => [styles.txRow, idx > 0 && styles.txRowDiv, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`${tx.merchant || tx.category}, ${peso(tx.amount)}`}
                  >
                    <BankLogo name={w?.name ?? tx.category} color={w?.color} size={36} rounded={11} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txMerchant} numberOfLines={1}>
                        {tx.merchant || tx.category}
                      </Text>
                      <Text style={styles.txMeta} numberOfLines={1}>
                        {tx.category} · {w?.name ?? 'Account'} · {dayLabel(tx.date, now)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmt,
                        TABULAR,
                        { color: tx.kind === 'income' ? C.accentDeep : C.ink },
                      ]}
                    >
                      {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                      {peso(tx.amount)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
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
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: { backgroundColor: C.mist },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.accent,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 112 },

  /* Hero Stage */
  heroStage: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 4,
  },
  balEyebrow: {
    fontFamily: F.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.ink2,
    letterSpacing: 0.1,
  },
  balValue: {
    fontFamily: F.bold,
    fontSize: 40,
    lineHeight: 46,
    color: C.ink,
    letterSpacing: -1.2,
    marginTop: 2,
  },
  balMeta: {
    fontFamily: F.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.ink3,
    marginTop: 3,
  },
  petStage: {
    width: '100%',
    minHeight: 178,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 10,
    paddingTop: 10,
    paddingBottom: 6,
    position: 'relative',
  },

  /* Quick Actions */
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  quickCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCirclePrimary: {
    backgroundColor: C.accent,
  },
  quickCircleDark: {
    backgroundColor: C.obsidian,
  },
  quickLbl: {
    fontFamily: F.semi,
    fontSize: 12.5,
    lineHeight: 16,
    color: C.ink,
  },

  /* Slim Monthly Budget Strip */
  budgetStrip: {
    marginTop: 14,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  budgetTopRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  budgetLabel: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink,
  },
  budgetNumbers: {
    fontFamily: F.bold,
    fontSize: 13.5,
    color: C.ink,
  },
  budgetMuted: {
    fontFamily: F.medium,
    color: C.ink3,
  },
  budgetTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: C.recessed,
    overflow: 'hidden',
    marginTop: 8,
  },
  budgetFill: {
    height: '100%',
    borderRadius: 3,
  },
  budgetFoot: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
    marginTop: 6,
  },

  /* Year in Review (Dec 31 / Jan 1 only) */
  wrappedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.obsidian,
    borderRadius: 20,
    padding: 16,
    marginTop: 16,
    gap: 12,
  },
  wrappedLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  wrappedIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.obsidianCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrappedTitle: { fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: '#FFFFFF' },
  wrappedSub: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: '#9BA8A2', marginTop: 1 },

  /* Editorial Sections */
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontFamily: F.bold,
    fontSize: 19,
    lineHeight: 24,
    color: C.ink,
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontFamily: F.medium,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.ink3,
  },
  seeAllLink: {
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.accentDeep,
  },
  recentActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  incomePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.accentTint,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  incomePillTxt: { fontFamily: F.semi, fontSize: 12, color: C.accentDeep },

  /* What Eggy Noticed — Typography-First Editorial Cards */
  insightStack: {
    gap: 10,
  },
  insightEmptyCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 18,
  },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 18,
  },
  insightAccentBar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: C.accent,
  },
  insightBodyCol: {
    flex: 1,
  },
  insightEyebrow: {
    fontFamily: F.bold,
    fontSize: 10.5,
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  insightHeadline: {
    fontFamily: F.semi,
    fontSize: 15.5,
    lineHeight: 21,
    color: C.ink,
    letterSpacing: -0.15,
  },
  insightBody: {
    fontFamily: F.regular,
    fontSize: 13.5,
    lineHeight: 19.5,
    color: C.ink2,
    marginTop: 4,
  },
  insightLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 11,
    alignSelf: 'flex-start',
  },
  insightLinkTxt: {
    fontFamily: F.semi,
    fontSize: 13,
    lineHeight: 17,
    color: C.accentDeep,
  },
  linkPressed: { opacity: 0.6 },
  btnPressed: { opacity: 0.82 },

  /* Recent Activity */
  activityCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 16,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  txRowDiv: {
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  rowPressed: { opacity: 0.65 },
  txMerchant: {
    fontFamily: F.semi,
    fontSize: 14.5,
    lineHeight: 19,
    color: C.ink,
  },
  txMeta: {
    fontFamily: F.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.ink2,
    marginTop: 2,
  },
  txAmt: {
    fontFamily: F.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  emptyActivityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 18,
  },
  emptyActivityTitle: {
    fontFamily: F.semi,
    fontSize: 15,
    lineHeight: 20,
    color: C.ink,
  },
  emptyActivitySub: {
    fontFamily: F.regular,
    fontSize: 13,
    lineHeight: 18,
    color: C.ink2,
    marginTop: 3,
  },
  emptyActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emptyLogBtn: {
    backgroundColor: C.obsidian,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyLogBtnTxt: {
    fontFamily: F.semi,
    fontSize: 13,
    color: '#FFFFFF',
  },
  emptyIncomeBtn: {
    backgroundColor: C.accentTint,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyIncomeBtnTxt: { fontFamily: F.semi, fontSize: 13, color: C.accentDeep },
});
