import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MoneyHealth } from '../ai/fuzzy/moneyHealth';
import {
  getEggySpeechLines,
  type Reminder,
  type SmartObservation,
} from '../analytics/insights';
import {
  computePetCharms,
  computePetProgress,
  EVOLUTION_STAGES,
  type PetCharmId,
} from '../analytics/petLevel';
import { ArepIcon } from '../components/ArepIcons';
import { BankLogo } from '../components/BankLogo';
import { ArepLogo } from '../components/BrandMark';
import { EggyPet, PET_TRAITS, type EggyMood } from '../components/EggyPet';
import { Sheet } from '../components/Sheet';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { Transaction } from '../types';
import { effectiveMonthlyBudget as getEffectiveMonthlyBudget } from '../utils/budget';
import { dayLabel, monthBounds, peso } from '../utils/format';
import { playSound } from '../utils/sounds';
import { useNow } from '../utils/useNow';

const USE_NATIVE = Platform.OS !== 'web';

const CHARM_MARK: Record<PetCharmId, string> = {
  zenLeaf: '❦',
  goldCoin: '◎',
  budgetCrown: '★',
  billGlasses: '∞',
};

interface Props {
  totalLiquid: number;
  health: MoneyHealth;
  reminders: Reminder[];
  observations: SmartObservation[];
  onActionAsk: () => void;
  onActionLog: () => void;
  onActionTransfer: () => void;
  onOpenHealth: () => void;
  onOpenReminders: () => void;
  onOpenSettings: () => void;
  onOpenActivity: () => void;
  onSelectTx: (tx: Transaction) => void;
}

function healthToEggyMood(mood: MoneyHealth['mood'], hasData: boolean): EggyMood {
  if (!hasData) return 'happy';
  if (mood === 'party') return 'celebrating';
  if (mood === 'happy' || mood === 'okay') return 'calm';
  return 'alert';
}

export const HomeScreen: React.FC<Props> = ({
  totalLiquid,
  health,
  reminders,
  observations,
  onActionAsk,
  onActionLog,
  onActionTransfer,
  onOpenHealth,
  onOpenReminders,
  onOpenSettings,
  onOpenActivity,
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
  const xp = usePipStore((s) => s.xp);
  const billPaidCount = usePipStore((s) => s.billPaidCount);
  const petReactionLine = usePipStore((s) => s.petReactionLine);
  const petReactionSeq = usePipStore((s) => s.petReactionSeq);
  const clearPetReaction = usePipStore((s) => s.clearPetReaction);
  const darkMode = usePipStore((s) => s.darkMode);

  const [heroMode, setHeroMode] = useState<'balance' | 'safe'>('balance');
  const [bubbleIdx, setBubbleIdx] = useState(-1);
  const [activeBubble, setActiveBubble] = useState<string | null>(null);
  const [evoOpen, setEvoOpen] = useState(false);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bubbleAnim = useRef(new Animated.Value(0)).current;
  const heroScale = useRef(new Animated.Value(1)).current;
  const lastReactionSeqRef = useRef(0);

  const dismissBubble = useCallback(() => {
    if (bubbleTimer.current) {
      clearTimeout(bubbleTimer.current);
      bubbleTimer.current = null;
    }
    Animated.timing(bubbleAnim, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start(({ finished }) => {
      if (finished) {
        setActiveBubble(null);
        clearPetReaction();
      }
    });
  }, [bubbleAnim, clearPetReaction]);

  const showBubble = useCallback(
    (line: string, durationMs: number) => {
      if (bubbleTimer.current) {
        clearTimeout(bubbleTimer.current);
        bubbleTimer.current = null;
      }
      setActiveBubble(line);
      bubbleAnim.setValue(0);
      Animated.spring(bubbleAnim, {
        toValue: 1,
        damping: 17,
        stiffness: 240,
        mass: 0.85,
        useNativeDriver: USE_NATIVE,
      }).start();
      bubbleTimer.current = setTimeout(() => dismissBubble(), durationMs);
    },
    [bubbleAnim, dismissBubble],
  );

  useEffect(() => {
    if (petReactionLine && petReactionSeq > 0 && petReactionSeq !== lastReactionSeqRef.current) {
      lastReactionSeqRef.current = petReactionSeq;
      showBubble(petReactionLine, 5500);
    }
  }, [petReactionLine, petReactionSeq, showBubble]);

  useEffect(() => {
    return () => {
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    };
  }, []);

  const insets = useSafeAreaInsets();
  const now = useNow();

  const petProgress = useMemo(() => computePetProgress(xp), [xp]);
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

  const effectiveMonthlyBudget = useMemo(
    () => getEffectiveMonthlyBudget(profile.monthlyBudget, budgets),
    [profile.monthlyBudget, budgets],
  );

  const petCharms = useMemo(
    () =>
      computePetCharms(
        { transactions, goals, monthlyBudget: effectiveMonthlyBudget, billPaidCount },
        now,
      ),
    [transactions, goals, effectiveMonthlyBudget, billPaidCount, now],
  );

  const unlockedCharmIds = useMemo(
    () => petCharms.filter((c) => c.unlocked).map((c) => c.id),
    [petCharms],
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

  const remaining = effectiveMonthlyBudget - monthlySpent;
  const budgetBarColor = remaining < 0 ? C.danger : budgetPct >= 80 ? C.warn : C.accent;
  const daysLeft = Math.max(
    1,
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1,
  );
  const safeToday = effectiveMonthlyBudget > 0 ? Math.max(0, Math.floor(remaining / daysLeft)) : 0;

  const mascotMood = healthToEggyMood(health.mood, transactions.length > 0);
  const primaryBtnBg = darkMode ? '#168053' : C.accent;

  const handleToggleHero = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    playSound('tap');
    setHeroMode((m) => (m === 'balance' ? 'safe' : 'balance'));
    heroScale.setValue(0.97);
    Animated.spring(heroScale, {
      toValue: 1,
      damping: 16,
      stiffness: 320,
      mass: 0.7,
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [heroScale]);

  const handlePetInteract = useCallback(() => {
    recordPetTap();
    if (speechLines.length === 0) return;
    const next = (bubbleIdx + 1) % speechLines.length;
    setBubbleIdx(next);
    const greeting = PET_TRAITS[profile.pet?.presetId ?? 'pup']?.line;
    const line = next === 0 && greeting ? greeting : speechLines[next];
    showBubble(line, 6500);
  }, [bubbleIdx, profile.pet, recordPetTap, showBubble, speechLines]);

  const handleBubblePress = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    dismissBubble();
    onActionAsk();
  }, [dismissBubble, onActionAsk]);

  const balanceSubtitle =
    wallets.length === 0
      ? 'Add a wallet or bank to begin'
      : wallets.length === 1
        ? wallets[0].name
        : `Across ${wallets.length} wallets`;

  const safeSubtitle =
    effectiveMonthlyBudget > 0
      ? remaining < 0
        ? `${peso(-remaining)} over · ${daysLeft}d in month`
        : `${peso(remaining)} left · ${daysLeft}d in month`
      : 'Set a monthly budget in Profile';

  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <View style={styles.topRight}>
          <Pressable
            onPress={onOpenReminders}
            style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: C.mist }]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Upcoming reminders"
          >
            <ArepIcon name="bell" size={20} color={C.ink} />
            {reminders.length > 0 && (
              <View style={[styles.bellDot, { backgroundColor: C.accent, borderColor: C.bg }]} />
            )}
          </Pressable>
          <Pressable
            onPress={onOpenSettings}
            style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: C.mist }]}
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
        {/* Editorial Hero: Tap-to-Toggle Balance / Safe Today + Eggy Companion */}
        <View style={styles.heroStage}>
          <Pressable
            onPress={handleToggleHero}
            style={styles.heroLeft}
            accessibilityRole="button"
            accessibilityLabel={
              heroMode === 'balance'
                ? `Total balance ${peso(totalLiquid)}. Tap to switch to safe to spend today.`
                : `Safe to spend today ${effectiveMonthlyBudget > 0 ? peso(safeToday) : 'not set'}. Tap to switch to total balance.`
            }
          >
            <Animated.View style={{ transform: [{ scale: heroScale }] }}>
              <View style={styles.balEyebrowRow}>
                <Text style={[styles.balEyebrow, { color: C.ink2 }]}>
                  {heroMode === 'balance' ? 'Total balance' : 'Safe today'}
                </Text>
                <Text style={[styles.balFlipHint, { color: C.ink3 }]}>⇄</Text>
              </View>
              {heroMode === 'balance' ? (
                <Text
                  style={[styles.balValue, TABULAR, { color: C.ink }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {peso(totalLiquid)}
                </Text>
              ) : effectiveMonthlyBudget > 0 ? (
                <Text
                  style={[
                    styles.balValue,
                    TABULAR,
                    { color: remaining < 0 ? C.danger : C.ink },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {peso(safeToday)}
                </Text>
              ) : (
                <Text style={[styles.balValueMuted, { color: C.ink3 }]} numberOfLines={1}>
                  Not set
                </Text>
              )}
              <Text
                style={[
                  styles.balMeta,
                  TABULAR,
                  { color: heroMode === 'safe' && effectiveMonthlyBudget > 0 && remaining < 0 ? C.danger : C.ink3 },
                ]}
                numberOfLines={1}
              >
                {heroMode === 'balance' ? balanceSubtitle : safeSubtitle}
              </Text>
            </Animated.View>
          </Pressable>

          <View style={styles.eggyCol}>
            <EggyPet
              mood={mascotMood}
              pet={profile.pet}
              stage={petProgress.stage.id}
              charms={unlockedCharmIds}
              size={90}
              interactive
              reactionTrigger={mascotPulse}
              onInteract={handlePetInteract}
            />
            <Pressable
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                playSound('tap');
                setEvoOpen(true);
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.companionTag, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={`Eggy level ${petProgress.level}, ${petProgress.stage.name}. Tap to view evolution and habit charms.`}
            >
              <Text style={[styles.companionTagTxt, TABULAR, { color: C.ink3 }]} numberOfLines={1}>
                Lv {petProgress.level} · {petProgress.stage.name}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Theme-Adaptive Smooth Speech Bubble (Light & Dark) */}
        {activeBubble && (
          <Animated.View
            style={[
              styles.bubbleWrap,
              {
                opacity: bubbleAnim,
                transform: [
                  {
                    translateY: bubbleAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-8, 0],
                    }),
                  },
                  {
                    scale: bubbleAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.95, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View
              style={[
                styles.bubbleTail,
                { backgroundColor: C.accentTint, borderColor: C.border },
              ]}
            />
            <Pressable
              onPress={handleBubblePress}
              accessibilityRole="button"
              accessibilityLabel={`Eggy says: ${activeBubble}. Tap to ask Eggy.`}
              style={({ pressed }) => [
                styles.tip,
                { backgroundColor: C.accentTint, borderColor: C.border },
                pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
              ]}
            >
              <Text style={[styles.bubbleTxt, { color: C.ink }]}>{activeBubble}</Text>
            </Pressable>
          </Animated.View>
        )}

        {/* Single Clean Monthly Budget Pace Strip */}
        {effectiveMonthlyBudget > 0 && (
          <View style={styles.budgetStrip}>
            <View style={styles.budgetTopRow}>
              <Text
                style={[
                  styles.budgetHeadline,
                  TABULAR,
                  { color: remaining < 0 ? C.danger : C.ink },
                ]}
                numberOfLines={1}
              >
                {remaining < 0
                  ? `${peso(-remaining)} over budget`
                  : `${peso(remaining)} left this month`}
              </Text>
              <Text style={[styles.budgetPctTxt, TABULAR, { color: C.ink3 }]}>{budgetPct}%</Text>
            </View>
            <View style={[styles.budgetTrack, { backgroundColor: C.recessed }]}>
              <View style={[styles.budgetFill, { width: budgetBarWidth, backgroundColor: budgetBarColor }]} />
            </View>
            <Text style={[styles.budgetFoot, TABULAR, { color: C.ink2 }]}>
              {peso(monthlySpent)} of {peso(effectiveMonthlyBudget)} spent
              {remaining > 0 ? ` · ${peso(Math.floor(remaining / daysLeft))}/day` : ''}
            </Text>
          </View>
        )}

        {/* Unified Thumb-Reach Command Row: Ask Eggy + Quick Log + Transfer */}
        <View style={styles.commandRow}>
          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              playSound('tap');
              onActionAsk();
            }}
            style={({ pressed }) => [
              styles.askPill,
              { backgroundColor: C.surface, borderColor: C.border },
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Tell Eggy what you spent"
          >
            <ArepIcon name="ask" size={16} color={C.accent} />
            <Text style={[styles.askPlaceholder, { color: C.ink2 }]} numberOfLines={1}>
              Tell Eggy what you spent...
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              playSound('tap');
              onActionLog();
            }}
            style={({ pressed }) => [
              styles.logBtn,
              { backgroundColor: primaryBtnBg },
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Log transaction"
          >
            <ArepIcon name="plus" size={15} color="#FFFFFF" />
            <Text style={styles.logBtnTxt}>Log</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              playSound('tap');
              onActionTransfer();
            }}
            style={({ pressed }) => [
              styles.transferIconBtn,
              { backgroundColor: C.mist, borderColor: C.border },
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Transfer between accounts"
          >
            <ArepIcon name="transfer" size={17} color={C.ink} />
          </Pressable>
        </View>

        {/* Box-Free Recent Activity */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: C.ink }]}>Recent activity</Text>
            <Pressable
              onPress={onOpenActivity}
              hitSlop={8}
              style={({ pressed }) => pressed && styles.linkPressed}
              accessibilityRole="button"
              accessibilityLabel="See all activity"
            >
              <Text style={[styles.seeAllLink, { color: C.accentDeep }]}>See all</Text>
            </Pressable>
          </View>

          {recentTxs.length === 0 ? (
            <Text style={[styles.emptyActivity, { color: C.ink2 }]}>
              No transactions yet. Tell Eggy or tap + Log above.
            </Text>
          ) : (
            <View>
              {recentTxs.map((tx, idx) => {
                const w = walletMap.get(tx.walletId);
                return (
                  <Pressable
                    key={tx.id}
                    onPress={() => onSelectTx(tx)}
                    style={({ pressed }) => [
                      styles.txRow,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                      pressed && styles.rowPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${tx.merchant || tx.note?.trim() || tx.category}, ${peso(tx.amount)}`}
                  >
                    <BankLogo name={w?.name ?? tx.category} color={w?.color} size={36} rounded={11} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.txMerchant, { color: C.ink }]} numberOfLines={1}>
                        {tx.merchant || tx.note?.trim() || tx.category}
                      </Text>
                      <Text style={[styles.txMeta, { color: C.ink2 }]} numberOfLines={1}>
                        {(tx.merchant || tx.note?.trim()) && `${tx.category} · `}
                        {w?.name ?? 'Account'} · {dayLabel(tx.date, now)}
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

        {/* Single Restrained Hairline Insight Strip */}
        <View style={[styles.insightStrip, { borderTopColor: C.border }]}>
          <Text style={[styles.insightKicker, { color: C.ink3 }]}>WHAT EGGY NOTICED</Text>
          {observations.length > 0 && transactions.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenHealth}
              style={({ pressed }) => pressed && styles.btnPressed}
            >
              <Text style={[styles.insightHeadline, { color: C.ink }]}>{observations[0].title}</Text>
              <Text style={[styles.insightBody, { color: C.ink2 }]}>{observations[0].detail}</Text>
              <Text style={[styles.insightLinkTxt, { color: C.accentDeep }]}>View money health →</Text>
            </Pressable>
          ) : (
            <Text style={[styles.insightBody, { color: C.ink2 }]}>
              Try “₱45 pamasahe” or paste a bank SMS into Ask Eggy.
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Evolution & Habit Charms Sheet */}
      <Sheet
        visible={evoOpen}
        onClose={() => setEvoOpen(false)}
        title={`Eggy · Lv ${petProgress.level}`}
        subtitle={`${petProgress.stage.name} · ${petProgress.xp} total XP`}
      >
        <View style={[styles.evoHeader, { borderBottomColor: C.border }]}>
          <EggyPet
            mood={mascotMood}
            pet={profile.pet}
            stage={petProgress.stage.id}
            charms={unlockedCharmIds}
            size={76}
            interactive={false}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.evoStageTitle, { color: C.ink }]}>{petProgress.stage.name}</Text>
            <Text style={[styles.evoStageSub, { color: C.ink2 }]}>{petProgress.stage.tagline}</Text>
            <View style={[styles.evoBarTrack, { backgroundColor: C.recessed }]}>
              <View
                style={[
                  styles.evoBarFill,
                  {
                    width: `${Math.min(100, Math.max(4, petProgress.progressPct))}%`,
                    backgroundColor: petProgress.stage.accent,
                  },
                ]}
              />
            </View>
            <Text style={[styles.evoBarFoot, TABULAR, { color: C.ink2 }]}>
              {petProgress.currentLevelXp} / {petProgress.nextLevelXp} XP to Lv {petProgress.level + 1}
              {petProgress.nextStage
                ? ` · Next: ${petProgress.nextStage.name} (Lv ${petProgress.nextStage.minLevel})`
                : ' · Max stage reached'}
            </Text>
          </View>
        </View>

        <View style={styles.evoSectionHead}>
          <Text style={[styles.evoKicker, { color: C.ink3, marginBottom: 0 }]}>HABIT CHARMS</Text>
          <Text style={[styles.evoCountMeta, TABULAR, { color: C.ink3 }]}>
            {unlockedCharmIds.length} / {petCharms.length} unlocked
          </Text>
        </View>
        <View style={styles.charmGrid}>
          {petCharms.map((charm) => (
            <View
              key={charm.id}
              style={[
                styles.charmCard,
                {
                  backgroundColor: charm.unlocked ? C.accentTint : C.mist,
                  borderColor: charm.unlocked ? (darkMode ? '#1F4B38' : '#C6DFCE') : C.border,
                  opacity: charm.unlocked ? 1 : 0.72,
                },
              ]}
            >
              <View style={styles.charmTopRow}>
                <View
                  style={[
                    styles.charmDot,
                    { backgroundColor: charm.unlocked ? charm.accent : C.recessed },
                  ]}
                >
                  <Text style={[styles.charmDotTxt, { color: charm.unlocked ? '#FFFFFF' : C.ink3 }]}>
                    {CHARM_MARK[charm.id]}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.charmState,
                    { color: charm.unlocked ? C.accentDeep : C.ink3 },
                  ]}
                >
                  {charm.unlocked ? 'Active' : 'Locked'}
                </Text>
              </View>
              <Text style={[styles.charmName, { color: C.ink }]} numberOfLines={1}>
                {charm.name}
              </Text>
              <Text style={[styles.charmReason, { color: C.ink2 }]} numberOfLines={2}>
                {charm.reason}
              </Text>
            </View>
          ))}
        </View>

        <Text style={[styles.evoKicker, { color: C.ink3, marginTop: 18 }]}>EVOLUTION STAGES</Text>
        <View style={[styles.evoList, { borderColor: C.border }]}>
          {EVOLUTION_STAGES.map((st, idx) => {
            const reached = petProgress.level >= st.minLevel;
            const current = petProgress.stage.id === st.id;
            return (
              <View
                key={st.id}
                style={[
                  styles.evoRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
                  !reached && { opacity: 0.52 },
                ]}
              >
                <View style={[styles.evoDot, { backgroundColor: reached ? st.accent : C.recessed }]}>
                  <Text style={[styles.evoDotTxt, !reached && { color: C.ink3 }]}>{st.badge}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.evoRowTitle, { color: C.ink }]}>
                    {st.name}
                    {current ? ' · Current' : ''}
                  </Text>
                  <Text style={[styles.evoRowSub, { color: C.ink2 }]}>
                    Lv {st.minLevel}+ · {st.tagline}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={[styles.evoKicker, { color: C.ink3, marginTop: 18 }]}>HOW TO EARN XP</Text>
        <View style={styles.evoRewards}>
          {[
            ['Log expense or income', '+15 XP'],
            ['Transfer between wallets', '+10 XP'],
            ['Pay a bill', '+25 XP'],
            ['Contribute to a goal', '+25 XP'],
            ['Settle a loan', '+30 XP'],
            ['Teach Eggy a category / SMS', '+20 XP'],
          ].map(([label, reward]) => (
            <View key={label} style={styles.evoRewardRow}>
              <Text style={[styles.evoRewardLabel, { color: C.ink2 }]}>{label}</Text>
              <Text style={[styles.evoRewardVal, TABULAR, { color: C.accentDeep }]}>{reward}</Text>
            </View>
          ))}
        </View>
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
    paddingBottom: 6,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 112 },

  /* Editorial Hero Stage */
  heroStage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    paddingBottom: 4,
  },
  heroLeft: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 4,
  },
  balEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  balEyebrow: {
    fontFamily: F.medium,
    fontSize: 13.5,
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  balFlipHint: {
    fontFamily: F.medium,
    fontSize: 11.5,
    lineHeight: 16,
  },
  balValue: {
    fontFamily: F.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.2,
    marginTop: 2,
  },
  balValueMuted: {
    fontFamily: F.bold,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.7,
    marginTop: 4,
  },
  balMeta: {
    fontFamily: F.regular,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 3,
  },
  eggyCol: {
    alignItems: 'center',
    flexShrink: 0,
  },
  companionTag: {
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  companionTagTxt: {
    fontFamily: F.semi,
    fontSize: 11,
    lineHeight: 14,
  },

  /* Theme-Adaptive Speech Bubble */
  bubbleWrap: {
    marginTop: 8,
    alignItems: 'flex-end',
  },
  bubbleTail: {
    width: 11,
    height: 11,
    marginRight: 38,
    marginBottom: -6,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    transform: [{ rotate: '45deg' }],
    zIndex: 1,
  },
  tip: {
    alignSelf: 'stretch',
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 16,
    borderTopRightRadius: 8,
  },
  bubbleTxt: {
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 19,
  },

  /* Single Monthly Budget Pace Strip */
  budgetStrip: {
    marginTop: 18,
  },
  budgetTopRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  budgetHeadline: {
    flex: 1,
    fontFamily: F.semi,
    fontSize: 14.5,
    lineHeight: 20,
    letterSpacing: -0.15,
  },
  budgetPctTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    lineHeight: 16,
  },
  budgetTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 7,
  },
  budgetFill: {
    height: '100%',
    borderRadius: 3,
  },
  budgetFoot: {
    fontFamily: F.medium,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 5,
  },

  /* Unified Thumb-Reach Command Row */
  commandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
  },
  askPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  askPlaceholder: {
    flex: 1,
    fontFamily: F.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  logBtnTxt: {
    fontFamily: F.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  transferIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Recent Activity */
  section: {
    marginTop: 26,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontFamily: F.bold,
    fontSize: 18.5,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  seeAllLink: {
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 18,
  },
  emptyActivity: {
    fontFamily: F.regular,
    fontSize: 13.5,
    lineHeight: 20,
    paddingVertical: 10,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  rowPressed: { opacity: 0.65 },
  txMerchant: {
    fontFamily: F.semi,
    fontSize: 14.5,
    lineHeight: 19,
  },
  txMeta: {
    fontFamily: F.regular,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  txAmt: {
    fontFamily: F.bold,
    fontSize: 15,
    lineHeight: 20,
  },

  /* Single Hairline Insight Strip */
  insightStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    paddingBottom: 8,
    marginTop: 16,
  },
  insightKicker: {
    fontFamily: F.semi,
    fontSize: 10.5,
    letterSpacing: 0.85,
    marginBottom: 6,
  },
  insightHeadline: {
    fontFamily: F.semi,
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.15,
  },
  insightBody: {
    fontFamily: F.regular,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 8,
  },
  insightLinkTxt: {
    fontFamily: F.semi,
    fontSize: 13,
    lineHeight: 17,
  },
  linkPressed: { opacity: 0.6 },
  btnPressed: { opacity: 0.8 },

  /* Evolution & Habit Charms Sheet */
  evoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  evoStageTitle: {
    fontFamily: F.bold,
    fontSize: 18,
    lineHeight: 22,
  },
  evoStageSub: {
    fontFamily: F.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  evoBarTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 10,
  },
  evoBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  evoBarFoot: {
    fontFamily: F.medium,
    fontSize: 11.5,
    lineHeight: 15,
    marginTop: 5,
  },
  evoSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  evoKicker: {
    fontFamily: F.semi,
    fontSize: 10.5,
    letterSpacing: 0.9,
    marginBottom: 8,
  },
  evoCountMeta: {
    fontFamily: F.medium,
    fontSize: 11.5,
  },
  charmGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  charmCard: {
    width: '48.5%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  charmTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  charmDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  charmDotTxt: {
    fontFamily: F.bold,
    fontSize: 12,
  },
  charmState: {
    fontFamily: F.semi,
    fontSize: 10.5,
  },
  charmName: {
    fontFamily: F.bold,
    fontSize: 13,
    lineHeight: 17,
  },
  charmReason: {
    fontFamily: F.regular,
    fontSize: 11.5,
    lineHeight: 15.5,
    marginTop: 2,
  },
  evoList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  evoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  evoDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evoDotTxt: {
    fontFamily: F.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  evoRowTitle: {
    fontFamily: F.semi,
    fontSize: 14,
    lineHeight: 18,
  },
  evoRowSub: {
    fontFamily: F.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  evoRewards: {
    gap: 6,
    paddingBottom: 6,
  },
  evoRewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  evoRewardLabel: {
    fontFamily: F.regular,
    fontSize: 13,
  },
  evoRewardVal: {
    fontFamily: F.semi,
    fontSize: 12.5,
  },
});
