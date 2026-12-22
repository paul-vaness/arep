import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import type { WrappedData } from '../analytics/insights';
import { computePetCharms, computePetProgress } from '../analytics/petLevel';
import { usePipStore } from '../store/usePipStore';
import { F, TABULAR } from '../theme';
import type { Goal, Transaction } from '../types';
import { compactPeso, peso } from '../utils/format';
import { isSoundEnabled, playSound, setSoundEnabled } from '../utils/sounds';
import { EggyAvatar, EggyPet, resolvePetConfig } from './EggyPet';

const SLIDE_COUNT = 5;
const AUTO_ADVANCE_MS = 6500;
const TICK_MS = 50;

// Module-level stable constants so React 19 + Zustand v5 selectors never loop
const EMPTY_TRANSACTIONS: Transaction[] = [];
const EMPTY_GOALS: Goal[] = [];

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const WEEKDAY_FULL = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

interface SlidePalette {
  id: string;
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  hairline: string;
  glow: string;
  glowOpacity: number;
  barTrack: string;
  barFill: string;
  isLight: boolean;
}

const SLIDE_PALETTES: readonly SlidePalette[] = [
  // 1. Cover — Deep Obsidian
  {
    id: 'cover',
    bg: '#0B100E',
    ink: '#F5F8F6',
    muted: '#8DA399',
    accent: '#00D47E',
    hairline: 'rgba(245, 248, 246, 0.14)',
    glow: '#00D47E',
    glowOpacity: 0.14,
    barTrack: 'rgba(245, 248, 246, 0.18)',
    barFill: '#F5F8F6',
    isLight: false,
  },
  // 2. The Numbers — Deep Forest
  {
    id: 'numbers',
    bg: '#0F291E',
    ink: '#F4FBF7',
    muted: '#93B8A7',
    accent: '#34E39A',
    hairline: 'rgba(244, 251, 247, 0.16)',
    glow: '#34E39A',
    glowOpacity: 0.13,
    barTrack: 'rgba(244, 251, 247, 0.18)',
    barFill: '#F4FBF7',
    isLight: false,
  },
  // 3. Top Spots — Warm Editorial Ivory
  {
    id: 'spots',
    bg: '#F6F4EE',
    ink: '#171A19',
    muted: '#6D6A62',
    accent: '#0D7A4B',
    hairline: 'rgba(23, 26, 25, 0.12)',
    glow: '#D9C8A9',
    glowOpacity: 0.22,
    barTrack: 'rgba(23, 26, 25, 0.12)',
    barFill: '#171A19',
    isLight: true,
  },
  // 4. Your Rhythm — Midnight Slate
  {
    id: 'rhythm',
    bg: '#141926',
    ink: '#F2F5FC',
    muted: '#8F9BB5',
    accent: '#5CC2F2',
    hairline: 'rgba(242, 245, 252, 0.14)',
    glow: '#5CC2F2',
    glowOpacity: 0.13,
    barTrack: 'rgba(242, 245, 252, 0.16)',
    barFill: '#F2F5FC',
    isLight: false,
  },
  // 5. Eggy's Note & Share — Deep Obsidian
  {
    id: 'note',
    bg: '#0B100E',
    ink: '#F5F8F6',
    muted: '#8DA399',
    accent: '#00D47E',
    hairline: 'rgba(245, 248, 246, 0.14)',
    glow: '#00D47E',
    glowOpacity: 0.14,
    barTrack: 'rgba(245, 248, 246, 0.18)',
    barFill: '#F5F8F6',
    isLight: false,
  },
];

function safeNum(n: number | undefined | null): number {
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
}

function describePeakHour(hour: number, count: number): string {
  if (count <= 0) return 'Waiting on logs';
  if (hour >= 5 && hour < 10) return 'Early-bird routine';
  if (hour >= 10 && hour < 14) return 'Midday rush';
  if (hour >= 14 && hour < 18) return 'Afternoon pick-me-up';
  if (hour >= 18 && hour < 22) return 'Evening unwind';
  return 'Late-night owl';
}

function shortDateLabel(label: string): string {
  return label.replace(
    /^(January|February|March|April|May|June|July|August|September|October|November|December)\b/i,
    (m) => m.slice(0, 3),
  );
}

export interface WrappedModalProps {
  data: WrappedData;
  onClose: () => void;
  visible?: boolean;
}

export function WrappedModal({
  data,
  onClose,
  visible = true,
}: WrappedModalProps): React.JSX.Element {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const petRaw = usePipStore((s) => s.profile.pet);
  const avatarId = usePipStore((s) => s.profile.avatarId ?? 'shiba');
  const monthlyBudget = usePipStore((s) => s.profile.monthlyBudget ?? 0);
  const userName = usePipStore((s) => s.profile.name ?? '');
  const petXp = usePipStore((s) => s.xp ?? 0);
  const transactions = usePipStore((s) => s.transactions ?? EMPTY_TRANSACTIONS);
  const goals = usePipStore((s) => s.goals ?? EMPTY_GOALS);
  const billPaidCount = usePipStore((s) => s.billPaidCount ?? 0);

  const pet = useMemo(() => resolvePetConfig(petRaw), [petRaw]);
  const progress = useMemo(() => computePetProgress(petXp), [petXp]);
  const unlockedCharmIds = useMemo(
    () =>
      computePetCharms({
        transactions,
        goals,
        monthlyBudget,
        billPaidCount,
      })
        .filter((c) => c.unlocked)
        .map((c) => c.id),
    [transactions, goals, monthlyBudget, billPaidCount],
  );

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(!isSoundEnabled());
  const [shareNote, setShareNote] = useState('');

  // Directional spring slide transitions & staggered content animations
  const enterOpacity = useRef(new Animated.Value(0)).current;
  const enterX = useRef(new Animated.Value(0)).current;
  const subOpacity = useRef(new Animated.Value(0)).current;
  const subY = useRef(new Animated.Value(12)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const progressRef = useRef(0);
  const dayBarAnims = useRef(
    Array.from({ length: 7 }, () => new Animated.Value(0)),
  ).current;
  const slideDirRef = useRef<1 | -1>(1);

  const year = safeNum(data?.year) || new Date().getFullYear();
  const txCount = safeNum(data?.txCount);
  const hasTx = txCount > 0;
  const totalSpent = safeNum(data?.totalSpent);
  const totalIncome = safeNum(data?.totalIncome);
  const savingsRate =
    totalIncome > 0
      ? Math.max(-99, Math.min(100, Math.round(((totalIncome - totalSpent) / totalIncome) * 100)))
      : 0;

  const topCat = data?.topCategory;
  const topCatTotal = safeNum(topCat?.total);
  const rawShare = safeNum(topCat?.share);
  const topCatShare =
    totalSpent > 0 && topCatTotal > 0
      ? Math.max(1, Math.min(100, Math.round((topCatTotal / totalSpent) * 100)))
      : Math.max(
          0,
          Math.min(100, Math.round(rawShare > 0 && rawShare <= 1 ? rawShare * 100 : rawShare)),
        );

  const topSpots = useMemo(() => (data?.topMerchants ?? []).slice(0, 4), [data?.topMerchants]);
  const firstName = useMemo(() => {
    const clean = userName.trim();
    return clean ? clean.split(/\s+/)[0] : '';
  }, [userName]);

  // 7-day cadence computed from real transactions
  const { weekdayTotals, maxWeekdayTotal, heaviestDowIdx, hasWeekdayData } = useMemo(() => {
    const yearExps = transactions.filter((t) => {
      if (t.kind !== 'expense') return false;
      const d = new Date(t.date);
      return !Number.isNaN(d.getTime()) && d.getFullYear() === year;
    });
    const sourceExps =
      yearExps.length > 0
        ? yearExps
        : hasTx
          ? transactions.filter((t) => t.kind === 'expense')
          : [];

    const dowTotals = [0, 0, 0, 0, 0, 0, 0];
    for (const tx of sourceExps) {
      const amt = safeNum(tx.amount);
      if (amt <= 0) continue;
      const d = new Date(tx.date);
      if (!Number.isNaN(d.getTime())) {
        const monIdx = (d.getDay() + 6) % 7; // Mon=0 ... Sun=6
        dowTotals[monIdx] += amt;
      }
    }

    let maxVal = 0;
    let peakIdx = 0;
    for (let i = 0; i < 7; i++) {
      if (dowTotals[i] > maxVal) {
        maxVal = dowTotals[i];
        peakIdx = i;
      }
    }

    return {
      weekdayTotals: dowTotals.map((v) => Math.round(v)),
      maxWeekdayTotal: Math.round(maxVal),
      heaviestDowIdx: peakIdx,
      hasWeekdayData: maxVal > 0,
    };
  }, [transactions, year, hasTx]);

  const palette = SLIDE_PALETTES[index] ?? SLIDE_PALETTES[0];
  const frameWidth = Math.min(width, 460);
  const frameHeight = Math.min(height, 840);
  const isCompactModal = width > 500;

  // Opening sound + clean reset
  useEffect(() => {
    if (visible) {
      slideDirRef.current = 1;
      progressRef.current = 0;
      progressAnim.setValue(0);
      setIndex(0);
      setPaused(false);
      setShareNote('');
      playSound('wrappedOpen');
    }
  }, [visible, progressAnim]);

  // Directional spring slide entrance + staggered sub-block & rhythm bar animation
  useEffect(() => {
    if (!visible) return;

    enterOpacity.setValue(0);
    enterX.setValue(slideDirRef.current * 36);
    subOpacity.setValue(0);
    subY.setValue(12);
    dayBarAnims.forEach((v) => v.setValue(0));

    const anims: Animated.CompositeAnimation[] = [
      Animated.timing(enterOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(enterX, {
        toValue: 0,
        damping: 22,
        stiffness: 240,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(70),
        Animated.parallel([
          Animated.timing(subOpacity, {
            toValue: 1,
            duration: 260,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(subY, {
            toValue: 0,
            damping: 20,
            stiffness: 220,
            mass: 0.9,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ];

    if (index === 3) {
      anims.push(
        Animated.stagger(
          45,
          dayBarAnims.map((v) =>
            Animated.timing(v, {
              toValue: 1,
              duration: 480,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: false,
            }),
          ),
        ),
      );
    }

    const composite = Animated.parallel(anims);
    composite.start();
    return () => composite.stop();
  }, [index, visible, enterOpacity, enterX, subOpacity, subY, dayBarAnims]);

  // Reset progress bar cleanly when slide index changes
  useEffect(() => {
    if (!visible) return;
    progressRef.current = index >= SLIDE_COUNT - 1 ? 1 : 0;
    progressAnim.setValue(progressRef.current);
  }, [index, visible, progressAnim]);

  // Reliable cross-platform 50ms setInterval auto-advance ticker
  useEffect(() => {
    if (!visible) return;
    if (index >= SLIDE_COUNT - 1) {
      progressRef.current = 1;
      progressAnim.setValue(1);
      return;
    }
    if (paused) return;

    const step = TICK_MS / AUTO_ADVANCE_MS;
    const timer = setInterval(() => {
      progressRef.current += step;
      if (progressRef.current >= 1) {
        clearInterval(timer);
        progressRef.current = 1;
        progressAnim.setValue(1);
        slideDirRef.current = 1;
        setIndex((cur) => {
          const next = cur < SLIDE_COUNT - 1 ? cur + 1 : cur;
          if (next !== cur) {
            playSound(next === SLIDE_COUNT - 1 ? 'badge' : 'slide');
          }
          return next;
        });
      } else {
        progressAnim.setValue(progressRef.current);
      }
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [index, visible, paused, progressAnim]);

  const go = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(SLIDE_COUNT - 1, next));
      if (clamped === index) return;
      slideDirRef.current = clamped > index ? 1 : -1;
      setShareNote('');
      playSound(clamped === SLIDE_COUNT - 1 ? 'badge' : 'slide');
      setIndex(clamped);
    },
    [index],
  );

  const handleReplay = useCallback(() => {
    slideDirRef.current = -1;
    progressRef.current = 0;
    progressAnim.setValue(0);
    setPaused(false);
    setShareNote('');
    playSound('slide');
    setIndex(0);
  }, [progressAnim]);

  const togglePause = useCallback(() => {
    setPaused((p) => !p);
    playSound('toggle');
  }, []);

  const toggleSound = useCallback(() => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    setSoundEnabled(!nextMuted);
    if (!nextMuted) playSound('toggle');
  }, [muted]);

  const handleShare = useCallback(async () => {
    playSound('save');
    const summary = hasTx
      ? `My ${year} Eggy Unscrambled\n` +
        `Tracked: ${txCount} ${txCount === 1 ? 'entry' : 'entries'} (${peso(totalSpent)} spent)\n` +
        `Top category: ${topCat?.name || 'General'} (${topCatShare}%)\n` +
        `Verdict: ${data?.personality?.title || 'The Steady Planner'}\n` +
        `Eggy Lv ${progress.level} · ${progress.stage.name}`
      : `Starting my ${year} Eggy Unscrambled!`;

    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
        if (navigator.share) {
          await navigator.share({ title: `${year} Eggy Unscrambled`, text: summary });
          setShareNote('Shared');
          return;
        }
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(summary);
          setShareNote('Copied to clipboard');
          return;
        }
      }
      await Share.share({ message: summary });
      setShareNote('Ready to share');
    } catch {
      setShareNote('');
    }
  }, [
    data?.personality?.title,
    hasTx,
    progress.level,
    progress.stage.name,
    topCat?.name,
    topCatShare,
    totalSpent,
    txCount,
    year,
  ]);

  const renderSlide = () => {
    switch (index) {
      // ── SLIDE 1: COVER ──────────────────────────────────────────────────
      case 0:
        return (
          <View style={styles.slideBody} pointerEvents="none">
            <View style={styles.coverTop}>
              <Text style={[styles.coverYear, TABULAR, { color: palette.accent }]}>{year}</Text>
              <Text style={[styles.coverTitle, { color: palette.ink }]}>
                Eggy{'\n'}Unscrambled<Text style={{ color: palette.accent }}>.</Text>
              </Text>
            </View>

            <Animated.View
              style={[
                styles.coverAvatarWrap,
                { opacity: subOpacity, transform: [{ translateY: subY }] },
              ]}
            >
              <EggyAvatar pet={pet} bgId={avatarId} size={84} />
            </Animated.View>

            <Animated.View
              style={{ opacity: subOpacity, transform: [{ translateY: subY }] }}
            >
              <Text style={[styles.coverSentence, { color: palette.muted }]}>
                {hasTx
                  ? `${firstName ? `${firstName}, here` : 'Here'} is your ${year} in quiet numbers.`
                  : `${firstName ? `${firstName}, your` : 'Your'} ${year} edition starts with one entry.`}
              </Text>
            </Animated.View>
          </View>
        );

      // ── SLIDE 2: THE NUMBERS ────────────────────────────────────────────
      case 1:
        return (
          <View style={styles.slideBody} pointerEvents="none">
            <Text style={[styles.kicker, { color: palette.accent }]}>THE NUMBERS</Text>

            <View style={styles.numbersHero}>
              <Text
                style={[styles.numbersFigure, TABULAR, { color: palette.ink }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {peso(totalSpent)}
              </Text>
              <Text style={[styles.numbersCaption, { color: palette.muted }]}>
                Total tracked in {year}
              </Text>
            </View>

            <View style={[styles.hairline, { backgroundColor: palette.hairline }]} />

            <Animated.View
              style={[
                styles.numbersSummary,
                { opacity: subOpacity, transform: [{ translateY: subY }] },
              ]}
            >
              <Text style={[styles.summaryPrimary, TABULAR, { color: palette.ink }]}>
                {txCount} {txCount === 1 ? 'entry' : 'entries'}
                {totalIncome > 0 ? `  ·  ${savingsRate}% saved` : ''}
              </Text>
              <Text style={[styles.summarySecondary, { color: palette.muted }]}>
                {hasTx && topCat?.name
                  ? `${topCat.name} led the year at ${topCatShare}% of spending.`
                  : 'Log your daily spending to see where the year goes.'}
              </Text>
            </Animated.View>
          </View>
        );

      // ── SLIDE 3: TOP SPOTS ──────────────────────────────────────────────
      case 2:
        return (
          <View style={styles.slideBody} pointerEvents="none">
            <View style={styles.sectionHead}>
              <Text style={[styles.kicker, { color: palette.accent }]}>TOP SPOTS</Text>
              <Text style={[styles.sectionTitle, { color: palette.ink }]}>
                Where you returned most.
              </Text>
            </View>

            <Animated.View
              style={[
                styles.spotsList,
                { opacity: subOpacity, transform: [{ translateY: subY }] },
              ]}
            >
              {topSpots.length > 0 ? (
                topSpots.map((spot, idx) => (
                  <View
                    key={`${spot.name}-${idx}`}
                    style={[
                      styles.spotRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: palette.hairline,
                      },
                    ]}
                  >
                    <Text style={[styles.spotIndex, TABULAR, { color: palette.muted }]}>
                      {String(idx + 1).padStart(2, '0')}
                    </Text>
                    <View style={styles.spotNameCol}>
                      <Text style={[styles.spotName, { color: palette.ink }]} numberOfLines={1}>
                        {spot.name}
                      </Text>
                      <Text style={[styles.spotVisits, TABULAR, { color: palette.muted }]}>
                        {spot.count} {spot.count === 1 ? 'visit' : 'visits'}
                      </Text>
                    </View>
                    <Text style={[styles.spotAmount, TABULAR, { color: palette.ink }]}>
                      {peso(safeNum(spot.total))}
                    </Text>
                  </View>
                ))
              ) : (
                <View style={styles.spotRow}>
                  <Text style={[styles.spotIndex, TABULAR, { color: palette.muted }]}>01</Text>
                  <View style={styles.spotNameCol}>
                    <Text style={[styles.spotName, { color: palette.ink }]}>
                      {hasTx ? 'Everyday entries' : 'No spots yet'}
                    </Text>
                    <Text style={[styles.spotVisits, { color: palette.muted }]}>
                      {hasTx
                        ? 'Add merchant names to rank your favorite places'
                        : 'Log a coffee or meal to start your list'}
                    </Text>
                  </View>
                  <Text style={[styles.spotAmount, TABULAR, { color: palette.ink }]}>
                    {hasTx ? peso(totalSpent) : '₱0'}
                  </Text>
                </View>
              )}
            </Animated.View>
          </View>
        );

      // ── SLIDE 4: YOUR RHYTHM ────────────────────────────────────────────
      case 3: {
        const heaviestDayName = hasWeekdayData ? WEEKDAY_FULL[heaviestDowIdx] : '—';
        const peakHourLabel = hasTx && data?.peakHour?.label ? data.peakHour.label : '—';
        const peakHourDesc = describePeakHour(
          safeNum(data?.peakHour?.hour),
          safeNum(data?.peakHour?.count),
        );
        const BAR_MAX_H = 128;

        return (
          <View style={styles.slideBody} pointerEvents="none">
            <View style={styles.sectionHead}>
              <Text style={[styles.kicker, { color: palette.accent }]}>YOUR RHYTHM</Text>
              <Text style={[styles.sectionTitle, { color: palette.ink }]}>
                {hasWeekdayData ? `${heaviestDayName}s move fastest.` : 'Your weekly cadence.'}
              </Text>
            </View>

            {/* Borderless 7-day minimal bar chart */}
            <View style={styles.chartWrap}>
              {WEEKDAY_LETTERS.map((letter, i) => {
                const val = weekdayTotals[i] ?? 0;
                const ratio = hasWeekdayData && maxWeekdayTotal > 0 ? val / maxWeekdayTotal : 0;
                const targetH = hasWeekdayData
                  ? val > 0
                    ? Math.max(10, Math.round(ratio * BAR_MAX_H))
                    : 4
                  : 12 + (i % 3) * 6;
                const isPeak = hasWeekdayData && i === heaviestDowIdx;

                return (
                  <View key={`${letter}-${i}`} style={styles.barCol}>
                    <View style={styles.barTrackArea}>
                      {isPeak ? (
                        <Text
                          style={[styles.barPeakVal, TABULAR, { color: palette.accent }]}
                          numberOfLines={1}
                        >
                          {compactPeso(val)}
                        </Text>
                      ) : null}
                      <Animated.View
                        style={[
                          styles.barPill,
                          {
                            height: dayBarAnims[i].interpolate({
                              inputRange: [0, 1],
                              outputRange: [4, targetH],
                            }),
                            backgroundColor: isPeak
                              ? palette.accent
                              : val > 0
                                ? 'rgba(242, 245, 252, 0.28)'
                                : 'rgba(242, 245, 252, 0.10)',
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barLabel,
                        { color: isPeak ? palette.ink : palette.muted },
                      ]}
                    >
                      {letter}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={[styles.hairline, { backgroundColor: palette.hairline }]} />

            {/* Crisp Heaviest Day + Peak Hour below single hairline */}
            <Animated.View
              style={[
                styles.rhythmMetrics,
                { opacity: subOpacity, transform: [{ translateY: subY }] },
              ]}
            >
              <View style={styles.rhythmMetricCol}>
                <Text style={[styles.metricLabel, { color: palette.muted }]}>Heaviest day</Text>
                <Text style={[styles.metricValue, { color: palette.ink }]} numberOfLines={1}>
                  {heaviestDayName}
                </Text>
                <Text style={[styles.metricSub, TABULAR, { color: palette.muted }]} numberOfLines={1}>
                  {hasTx && data?.biggestDay?.label && safeNum(data?.biggestDay?.total) > 0
                    ? `${shortDateLabel(data.biggestDay.label)} · ${compactPeso(data.biggestDay.total)}`
                    : 'Across the week'}
                </Text>
              </View>

              <View style={styles.rhythmMetricCol}>
                <Text style={[styles.metricLabel, { color: palette.muted }]}>Peak hour</Text>
                <Text style={[styles.metricValue, TABULAR, { color: palette.ink }]} numberOfLines={1}>
                  {peakHourLabel}
                </Text>
                <Text style={[styles.metricSub, { color: palette.muted }]} numberOfLines={1}>
                  {peakHourDesc}
                </Text>
              </View>
            </Animated.View>
          </View>
        );
      }

      // ── SLIDE 5: EGGY'S NOTE & SHARE ────────────────────────────────────
      default:
        return (
          <View style={styles.noteSlideBody} pointerEvents="box-none">
            <View style={styles.noteCenter} pointerEvents="box-none">
              <EggyPet
                pet={pet}
                mood="celebrating"
                stage={progress.stage.id}
                charms={unlockedCharmIds}
                inkColor={palette.ink}
                size={96}
                interactive
              />

              <Animated.View
                pointerEvents="none"
                style={[
                  styles.noteCopy,
                  { opacity: subOpacity, transform: [{ translateY: subY }] },
                ]}
              >
                <Text style={[styles.kicker, { color: palette.accent, textAlign: 'center' }]}>
                  EGGY&apos;S NOTE · LV {progress.level}
                </Text>
                <Text style={[styles.noteTitle, { color: palette.ink }]} numberOfLines={2}>
                  {data?.personality?.title || 'The Steady Planner'}
                </Text>
                <Text style={[styles.noteVerdict, { color: palette.muted }]} numberOfLines={2}>
                  {data?.personality?.tagline ||
                    'You keep an eye on the numbers and move at your own steady pace.'}
                </Text>
              </Animated.View>
            </View>

            <View style={styles.noteActions}>
              <Pressable
                onPress={handleShare}
                style={({ pressed }) => [
                  styles.sharePrimaryBtn,
                  { backgroundColor: palette.accent, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text style={styles.sharePrimaryText}>Share</Text>
              </Pressable>

              <View style={styles.secondaryActionsRow}>
                <Pressable
                  onPress={handleReplay}
                  hitSlop={10}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.textAction, { color: palette.muted }]}>Replay</Text>
                </Pressable>
                <Text style={[styles.actionDot, { color: palette.hairline }]}>·</Text>
                <Pressable
                  onPress={onClose}
                  hitSlop={10}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.textAction, { color: palette.ink }]}>Done</Text>
                </Pressable>
              </View>

              {shareNote ? (
                <Text style={[styles.shareConfirm, { color: palette.accent }]}>{shareNote}</Text>
              ) : null}
            </View>
          </View>
        );
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.frame,
            {
              width: frameWidth,
              height: frameHeight,
              borderRadius: isCompactModal ? 28 : 0,
              backgroundColor: palette.bg,
              paddingTop: Math.max(insets.top, 16),
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
        >
          {/* Single whisper-soft ambient radial glow */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="0 0 400 720" preserveAspectRatio="xMidYMid slice">
              <Defs>
                <RadialGradient id="editorialGlow" cx="50%" cy="28%" rx="55%" ry="42%">
                  <Stop offset="0%" stopColor={palette.glow} stopOpacity={palette.glowOpacity} />
                  <Stop offset="100%" stopColor={palette.glow} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={200} cy={200} r={240} fill="url(#editorialGlow)" />
            </Svg>
          </View>

          {/* 5-segment story progress bar */}
          <View style={styles.progressRow}>
            {SLIDE_PALETTES.map((p, i) => (
              <View key={p.id} style={[styles.progressTrack, { backgroundColor: palette.barTrack }]}>
                {i < index ? (
                  <View style={[styles.progressFill, { backgroundColor: palette.barFill }]} />
                ) : i === index ? (
                  <Animated.View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: palette.barFill,
                        width: progressAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0%', '100%'],
                        }),
                      },
                    ]}
                  />
                ) : null}
              </View>
            ))}
          </View>

          {/* Minimal borderless header controls */}
          <View style={styles.header}>
            <Text style={[styles.brandMark, { color: palette.ink }]}>eggy.</Text>
            <View style={styles.headerControls}>
              {index < SLIDE_COUNT - 1 ? (
                <Pressable
                  onPress={togglePause}
                  hitSlop={10}
                  accessibilityLabel={paused ? 'Play slideshow' : 'Pause slideshow'}
                  style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}
                >
                  <Text style={[styles.controlText, { color: palette.muted }]}>
                    {paused ? 'Play' : 'Pause'}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={toggleSound}
                hitSlop={10}
                accessibilityLabel={muted ? 'Unmute sound' : 'Mute sound'}
                style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}
              >
                <Text style={[styles.controlText, { color: palette.muted }]}>
                  {muted ? 'Muted' : 'Sound'}
                </Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityLabel="Close Eggy Unscrambled"
                style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}
              >
                <Text style={[styles.closeText, { color: palette.ink }]}>×</Text>
              </Pressable>
            </View>
          </View>

          {/* Left / right tap zones for story stepping */}
          {index < SLIDE_COUNT - 1 ? (
            <View style={styles.tapZones} pointerEvents="box-none">
              <Pressable
                style={styles.tapLeft}
                onPress={() => go(index - 1)}
                accessibilityLabel="Previous slide"
              />
              <Pressable
                style={styles.tapRight}
                onPress={() => go(index + 1)}
                accessibilityLabel="Next slide"
              />
            </View>
          ) : null}

          {/* Animated slide canvas */}
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.stage,
              {
                opacity: enterOpacity,
                transform: [{ translateX: enterX }],
              },
            ]}
          >
            {renderSlide()}
          </Animated.View>

          {/* Quiet editorial footer */}
          {index < SLIDE_COUNT - 1 ? (
            <View style={styles.footer} pointerEvents="none">
              <Text style={[styles.footerIndex, TABULAR, { color: palette.muted }]}>
                {String(index + 1).padStart(2, '0')} / {String(SLIDE_COUNT).padStart(2, '0')}
              </Text>
              <Text style={[styles.footerHint, { color: palette.muted }]}>Tap to continue</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 9, 8, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    overflow: 'hidden',
    position: 'relative',
  },

  // Progress bar
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 28,
    marginBottom: 16,
    zIndex: 10,
  },
  progressTrack: {
    flex: 1,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    width: '100%',
    borderRadius: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    marginBottom: 8,
    zIndex: 10,
  },
  brandMark: {
    fontFamily: F.bold,
    fontSize: 16,
    letterSpacing: -0.4,
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  controlText: {
    fontFamily: F.medium,
    fontSize: 13,
    letterSpacing: 0.1,
  },
  closeText: {
    fontFamily: F.medium,
    fontSize: 22,
    lineHeight: 22,
    marginTop: -2,
  },

  // Tap zones
  tapZones: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 88,
    bottom: 24,
    flexDirection: 'row',
    zIndex: 5,
  },
  tapLeft: {
    flex: 1,
  },
  tapRight: {
    flex: 2,
  },

  // Stage & shared editorial layout
  stage: {
    flex: 1,
    paddingHorizontal: 28,
    zIndex: 6,
  },
  slideBody: {
    flex: 1,
    justifyContent: 'center',
    gap: 32,
  },
  kicker: {
    fontFamily: F.semi,
    fontSize: 11,
    letterSpacing: 1.8,
  },
  sectionHead: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: F.bold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },

  // Slide 1: Cover
  coverTop: {
    gap: 12,
  },
  coverYear: {
    fontFamily: F.semi,
    fontSize: 18,
    letterSpacing: 2.2,
  },
  coverTitle: {
    fontFamily: F.bold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.4,
  },
  coverAvatarWrap: {
    alignSelf: 'flex-start',
  },
  coverSentence: {
    fontFamily: F.regular,
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 280,
  },

  // Slide 2: The Numbers
  numbersHero: {
    gap: 8,
  },
  numbersFigure: {
    fontFamily: F.bold,
    fontSize: 48,
    lineHeight: 54,
    letterSpacing: -1.6,
  },
  numbersCaption: {
    fontFamily: F.regular,
    fontSize: 15,
  },
  numbersSummary: {
    gap: 8,
  },
  summaryPrimary: {
    fontFamily: F.semi,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  summarySecondary: {
    fontFamily: F.regular,
    fontSize: 15,
    lineHeight: 22,
  },

  // Slide 3: Top Spots
  spotsList: {
    width: '100%',
  },
  spotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    gap: 16,
  },
  spotIndex: {
    fontFamily: F.medium,
    fontSize: 13,
    width: 22,
  },
  spotNameCol: {
    flex: 1,
    gap: 3,
  },
  spotName: {
    fontFamily: F.semi,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  spotVisits: {
    fontFamily: F.regular,
    fontSize: 13,
  },
  spotAmount: {
    fontFamily: F.bold,
    fontSize: 17,
    letterSpacing: -0.3,
  },

  // Slide 4: Your Rhythm
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 172,
    paddingTop: 20,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  barTrackArea: {
    height: 142,
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 6,
  },
  barPeakVal: {
    fontFamily: F.semi,
    fontSize: 11,
    letterSpacing: -0.2,
  },
  barPill: {
    width: 14,
    borderRadius: 7,
  },
  barLabel: {
    fontFamily: F.medium,
    fontSize: 12,
  },
  rhythmMetrics: {
    flexDirection: 'row',
    gap: 24,
  },
  rhythmMetricCol: {
    flex: 1,
    gap: 4,
  },
  metricLabel: {
    fontFamily: F.regular,
    fontSize: 12,
  },
  metricValue: {
    fontFamily: F.bold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  metricSub: {
    fontFamily: F.regular,
    fontSize: 13,
  },

  // Slide 5: Eggy's Note & Share
  noteSlideBody: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 24,
    paddingBottom: 12,
  },
  noteCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  noteCopy: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  noteTitle: {
    fontFamily: F.bold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  noteVerdict: {
    fontFamily: F.regular,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    maxWidth: 300,
  },
  noteActions: {
    alignItems: 'center',
    gap: 18,
  },
  sharePrimaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharePrimaryText: {
    fontFamily: F.semi,
    fontSize: 15,
    color: '#06150E',
    letterSpacing: -0.1,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  textAction: {
    fontFamily: F.medium,
    fontSize: 14,
  },
  actionDot: {
    fontSize: 14,
  },
  shareConfirm: {
    fontFamily: F.medium,
    fontSize: 12,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 12,
    zIndex: 10,
  },
  footerIndex: {
    fontFamily: F.medium,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  footerHint: {
    fontFamily: F.regular,
    fontSize: 12,
  },
});
