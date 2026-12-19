import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';
import Svg, { Circle, G, Line } from 'react-native-svg';
import type { WrappedData } from '../analytics/insights';
import { usePipStore } from '../store/usePipStore';
import { F, TABULAR } from '../theme';
import { compactPeso, peso } from '../utils/format';
import { playSound, setWrappedMusicMuted, startWrappedMusic, stopWrappedMusic } from '../utils/sound';
import { ArepIcon } from './ArepIcons';
import { EggyAvatar } from './EggyPet';

interface Props {
  visible: boolean;
  data: WrappedData;
  onClose: () => void;
  onToast: (m: string) => void;
}

const TOTAL_SLIDES = 10;
const SLIDE_MS = 7000;
const USE_NATIVE = Platform.OS !== 'web';

interface SlideTheme {
  bg: [string, string, string];
  accent: string;
  secondary: string;
  glow: string;
}

const SLIDE_THEMES: SlideTheme[] = [
  { bg: ['#0D5A3D', '#062017', '#030807'], accent: '#47FFB0', secondary: '#FFD166', glow: 'rgba(71,255,176,0.28)' },
  { bg: ['#7C2D12', '#2B1008', '#0A0403'], accent: '#FFA07A', secondary: '#FFE08A', glow: 'rgba(255,160,122,0.26)' },
  { bg: ['#153A78', '#0A1A36', '#050A14'], accent: '#8AD8FF', secondary: '#C9B8FF', glow: 'rgba(138,216,255,0.24)' },
  { bg: ['#4C1D95', '#1B0B3A', '#070414'], accent: '#D9B8FF', secondary: '#FFB3E6', glow: 'rgba(217,184,255,0.26)' },
  { bg: ['#7A1745', '#2B0A1B', '#0C0307'], accent: '#FFB3C0', secondary: '#FFE08A', glow: 'rgba(255,179,192,0.24)' },
  { bg: ['#0F4C56', '#062126', '#02090B'], accent: '#6FF2DF', secondary: '#FFE08A', glow: 'rgba(111,242,223,0.24)' },
  { bg: ['#5A3708', '#211303', '#090501'], accent: '#FFDD75', secondary: '#FFB270', glow: 'rgba(255,221,117,0.24)' },
  { bg: ['#23205A', '#0E0D28', '#04040C'], accent: '#B4C0FF', secondary: '#7EF0C0', glow: 'rgba(180,192,255,0.24)' },
  { bg: ['#1E3F0B', '#0B1704', '#030701'], accent: '#C8FA75', secondary: '#7CEBFF', glow: 'rgba(200,250,117,0.24)' },
  { bg: ['#0D6040', '#07110D', '#020605'], accent: '#47FFB0', secondary: '#FFD166', glow: 'rgba(71,255,176,0.3)' },
];

const CONFETTI = [
  { glyph: '✦', x: -128, y: -150, size: 16, color: '#FFD166', delay: 0 },
  { glyph: '♥', x: 126, y: -118, size: 15, color: '#FF9AB8', delay: 80 },
  { glyph: '✧', x: -88, y: -72, size: 18, color: '#47FFB0', delay: 160 },
  { glyph: '♪', x: 104, y: -38, size: 19, color: '#8AD8FF', delay: 220 },
  { glyph: '✦', x: -136, y: 28, size: 14, color: '#47FFB0', delay: 120 },
  { glyph: '✧', x: 134, y: 74, size: 15, color: '#FFD166', delay: 280 },
  { glyph: '♥', x: -70, y: 126, size: 13, color: '#FF9AB8', delay: 200 },
  { glyph: '✦', x: 78, y: 146, size: 16, color: '#C9B8FF', delay: 320 },
];

function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(target) || target <= 0) {
      setValue(0);
      return;
    }
    let raf: ReturnType<typeof requestAnimationFrame> | null = null;
    const start = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [target, duration]);
  return value;
}

const Reveal: React.FC<{ delay?: number; children: React.ReactNode; style?: any }> = ({
  delay = 0,
  children,
  style,
}) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 520,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [delay, v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

const FloatingEggy: React.FC<{ pet: any; size?: number }> = ({ pet, size = 122 }) => {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(bob, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);
  return (
    <Animated.View
      style={{
        transform: [
          { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
          { rotate: bob.interpolate({ inputRange: [0, 1], outputRange: ['-2.5deg', '2.5deg'] }) },
        ],
      }}
    >
      <View style={styles.heroHalo}>
        <EggyAvatar pet={pet} bgId="emerald" size={size} />
      </View>
    </Animated.View>
  );
};

const ShareRing: React.FC<{ pct: number; accent: string }> = ({ pct, accent }) => {
  const shown = useCountUp(pct, 1000);
  const size = 176;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const safePct = Math.max(0, Math.min(100, shown));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.14)" strokeWidth={stroke} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - safePct / 100)}
            fill="none"
          />
        </G>
      </Svg>
      <Text style={[styles.ringPct, TABULAR, { color: '#FFFFFF' }]}>{Math.round(safePct)}%</Text>
      <Text style={styles.ringLbl}>of spending</Text>
    </View>
  );
};

const ClockDial: React.FC<{ hour: number; label: string; accent: string }> = ({ hour, label, accent }) => {
  const size = 154;
  const r = 64;
  const cx = size / 2;
  const cy = size / 2;
  const angle = ((hour % 12) / 12) * 360 - 90;
  const rad = (angle * Math.PI) / 180;
  const hx = cx + Math.cos(rad) * 42;
  const hy = cy + Math.sin(rad) * 42;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={cx} cy={cy} r={r} fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.22)" strokeWidth={2} />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = ((i / 12) * 360 - 90) * (Math.PI / 180);
          const inner = i % 3 === 0 ? 51 : 55;
          return (
            <Line
              key={i}
              x1={cx + Math.cos(a) * inner}
              y1={cy + Math.sin(a) * inner}
              x2={cx + Math.cos(a) * 60}
              y2={cy + Math.sin(a) * 60}
              stroke="rgba(255,255,255,0.55)"
              strokeWidth={i % 3 === 0 ? 2.4 : 1.2}
              strokeLinecap="round"
            />
          );
        })}
        <Line x1={cx} y1={cy} x2={hx} y2={hy} stroke={accent} strokeWidth={6} strokeLinecap="round" />
        <Circle cx={cx} cy={cy} r={7} fill={accent} />
      </Svg>
      <Text style={[styles.clockLbl, TABULAR]}>{label}</Text>
    </View>
  );
};

const AnimatedBar: React.FC<{ height: number; delay: number; color: string; label: string; active: boolean }> = ({
  height,
  delay,
  color,
  label,
  active,
}) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 620,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [delay, v]);
  return (
    <View style={styles.barCol}>
      <Animated.View
        style={[
          styles.bar,
          {
            height: v.interpolate({ inputRange: [0, 1], outputRange: [5, height] }),
            backgroundColor: color,
            opacity: active ? 1 : 0.85,
          },
        ]}
      />
      <Text style={[styles.barLbl, active && { color: '#FFFFFF', fontFamily: F.bold }]}>{label}</Text>
    </View>
  );
};


const TotalSpentSlide: React.FC<{ data: WrappedData; theme: SlideTheme }> = ({ data, theme }) => {
  const shown = useCountUp(data.totalSpent, 1000);
  return (
    <View style={styles.center}>
      <Reveal>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>TOTAL SPENT</Text>
        <Text style={styles.kickerTitle}>The damage, nicely totaled.</Text>
      </Reveal>
      <Reveal delay={100}>
        <Text style={[styles.megaNumber, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
          {peso(Math.round(shown))}
        </Text>
        <Text style={styles.sub}>
          across {data.txCount.toLocaleString()} {data.txCount === 1 ? 'entry' : 'entries'} this year
        </Text>
      </Reveal>
      <Reveal delay={220} style={styles.dualRow}>
        <View style={styles.statCard}>
          <Text style={[styles.statLbl, { color: theme.accent }]}>INCOME</Text>
          <Text style={[styles.statVal, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
            {peso(data.totalIncome)}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statLbl, { color: theme.secondary }]}>NET SAVED</Text>
          <Text style={[styles.statVal, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
            {peso(data.totalSaved)}
          </Text>
        </View>
      </Reveal>
    </View>
  );
};

/**
 * Eggy Wrapped — an animated, colorful story in 10 chapters.
 * Auto-advances with story progress bars, tap zones, music and a shareable finale.
 */
export const WrappedModal: React.FC<Props> = ({ visible, data, onClose, onToast }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const profile = usePipStore((s) => s.profile);
  const musicEnabled = usePipStore((s) => s.musicEnabled);
  const setMusicEnabled = usePipStore((s) => s.setMusicEnabled);
  const [idx, setIdx] = useState(0);
  const shotRef = useRef<React.ComponentRef<typeof ViewShot>>(null);

  const slideAnim = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const blob = useRef(new Animated.Value(0)).current;

  const theme = SLIDE_THEMES[Math.min(idx, SLIDE_THEMES.length - 1)];
  const maxMonth = Math.max(1, ...data.monthlyTotals.map((m) => m.total));

  useEffect(() => {
    if (!visible) return;
    setIdx(0);
    startWrappedMusic();
    return () => {
      stopWrappedMusic();
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blob, { toValue: 1, duration: 5200, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(blob, { toValue: 0, duration: 5200, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blob, visible]);

  const goTo = useCallback(
    (target: number, dir?: 'next' | 'prev') => {
      setIdx((current) => {
        const next = Math.max(0, Math.min(TOTAL_SLIDES - 1, target));
        if (next === current) return current;
        playSound(next === TOTAL_SLIDES - 1 ? 'sparkle' : 'whoosh');
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (!visible) return;
    slideAnim.setValue(0);
    progress.setValue(0);
    const enter = Animated.spring(slideAnim, {
      toValue: 1,
      damping: 20,
      stiffness: 180,
      mass: 0.85,
      useNativeDriver: USE_NATIVE,
    });
    enter.start();
    if (idx >= TOTAL_SLIDES - 1) {
      return () => enter.stop();
    }
    const timer = setTimeout(() => {
      goTo(idx + 1, 'next');
    }, SLIDE_MS + 120);
    const bar = Animated.timing(progress, {
      toValue: 1,
      duration: SLIDE_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    bar.start();
    return () => {
      clearTimeout(timer);
      enter.stop();
      bar.stop();
    };
  }, [goTo, idx, progress, slideAnim, visible]);

  const handleClose = () => {
    stopWrappedMusic();
    setIdx(0);
    onClose();
  };

  const handleShare = async () => {
    try {
      if (Platform.OS === 'web') {
        onToast('Open on Android to share the PNG card directly');
        return;
      }
      const uri = await shotRef.current?.capture?.();
      if (uri && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Eggy ${data.year} Wrapped` });
      } else {
        onToast('Saved Wrapped card');
      }
    } catch {
      onToast('Could not export image on this device');
    }
  };

  const toggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    setWrappedMusicMuted(!next);
    playSound('tap');
  };

  const renderSlide = () => {
    switch (idx) {
      case 0:
        return (
          <View style={styles.center}>
            <Reveal delay={40}>
              <FloatingEggy pet={profile.pet} size={122} />
            </Reveal>
            <Reveal delay={140}>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>EGGY WRAPPED · {data.year}</Text>
              <Text style={styles.megaTitle}>Your year,{'\n'}in pesos.</Text>
            </Reveal>
            <Reveal delay={240}>
              <Text style={styles.sub}>
                {data.txCount > 0
                  ? `${data.txCount.toLocaleString()} entries, one very Eggy story. Tap through your money moments.`
                  : 'Your story is just getting started. Log a few entries and come back for the full reveal.'}
              </Text>
              <View style={styles.introPill}>
                <ArepIcon name="spark" size={14} color={theme.accent} />
                <Text style={styles.introPillTxt}>Tap right or let it play</Text>
              </View>
            </Reveal>
          </View>
        );

      case 1:
        return <TotalSpentSlide data={data} theme={theme} />;

      case 2:
        return (
          <View style={styles.slidePad}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>TOP 5 SPOTS</Text>
              <Text style={styles.slideTitle}>Where your money{'\n'}had the most fun.</Text>
            </Reveal>
            <View style={styles.rankList}>
              {data.topMerchants.length === 0 ? (
                <Reveal delay={120}>
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTxt}>No spending spots recorded yet this year.</Text>
                  </View>
                </Reveal>
              ) : (
                data.topMerchants.map((m, i) => {
                  const share = data.topMerchants[0].total > 0 ? m.total / data.topMerchants[0].total : 0;
                  return (
                    <Reveal key={m.name} delay={90 + i * 80}>
                      <View style={styles.rankRow}>
                        <Text style={[styles.rankNum, TABULAR, { color: i === 0 ? theme.accent : 'rgba(255,255,255,0.5)' }]}>
                          0{i + 1}
                        </Text>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={styles.rankTop}>
                            <Text style={styles.rankName} numberOfLines={1}>{m.name}</Text>
                            <Text style={[styles.rankVal, TABULAR]}>{peso(m.total)}</Text>
                          </View>
                          <View style={styles.rankTrack}>
                            <View
                              style={[
                                styles.rankFill,
                                {
                                  width: `${Math.max(8, Math.round(share * 100))}%`,
                                  backgroundColor: i === 0 ? theme.accent : theme.secondary,
                                  opacity: i === 0 ? 1 : 0.55,
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.rankSub}>{m.count} {m.count === 1 ? 'entry' : 'entries'}</Text>
                        </View>
                      </View>
                    </Reveal>
                  );
                })
              )}
            </View>
          </View>
        );

      case 3:
        return (
          <View style={styles.center}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>TOP CATEGORY</Text>
            </Reveal>
            <Reveal delay={80}>
              <ShareRing pct={data.topCategory.share} accent={theme.accent} />
            </Reveal>
            <Reveal delay={160}>
              <Text style={styles.heroTitle}>{data.topCategory.name}</Text>
              <Text style={[styles.mediumNumber, TABULAR]}>{peso(data.topCategory.total)}</Text>
            </Reveal>
            <Reveal delay={240} style={styles.glassCard}>
              <Text style={styles.glassTxt}>{data.topCategory.conversion.sentence}</Text>
            </Reveal>
          </View>
        );

      case 4:
        return (
          <View style={styles.center}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>BIGGEST SPEND DAY</Text>
            </Reveal>
            <Reveal delay={90}>
              <View style={[styles.calendarCard, { borderColor: theme.glow }]}>
                <View style={[styles.calendarTop, { backgroundColor: theme.accent }]}>
                  <Text style={styles.calendarTopTxt}>{data.year} · HALL OF SPEND</Text>
                </View>
                <Text style={styles.calendarDay}>{data.biggestDay.label}</Text>
                <Text style={[styles.megaNumber, styles.calendarAmount, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
                  {peso(data.biggestDay.total)}
                </Text>
              </View>
            </Reveal>
            {data.biggestDay.highlights.length > 0 ? (
              <Reveal delay={200} style={styles.chipRow}>
                {data.biggestDay.highlights.map((h) => (
                  <View key={h} style={[styles.chip, { borderColor: theme.glow }]}>
                    <Text style={styles.chipTxt}>{h}</Text>
                  </View>
                ))}
              </Reveal>
            ) : null}
            <Reveal delay={260}>
              <Text style={styles.sub}>One day carried a lot of memories.</Text>
            </Reveal>
          </View>
        );

      case 5:
        return (
          <View style={styles.center}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>PEAK SPENDING HOUR</Text>
            </Reveal>
            <Reveal delay={100}>
              <ClockDial hour={data.peakHour.hour} label={data.peakHour.label} accent={theme.accent} />
            </Reveal>
            <Reveal delay={180}>
              <Text style={[styles.mediumNumber, TABULAR]}>{data.peakHour.count} transactions</Text>
              <Text style={styles.sub}>logged around this golden hour</Text>
            </Reveal>
            <Reveal delay={260} style={styles.glassCard}>
              <Text style={styles.glassTxt}>{data.peakHour.quip}</Text>
            </Reveal>
          </View>
        );

      case 6:
        return (
          <View style={styles.center}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>RECURRING PLANS</Text>
              <Text style={styles.heroTitle}>Tiny charges,{'\n'}big habit.</Text>
            </Reveal>
            <Reveal delay={120}>
              <View style={styles.planBubbles}>
                {Array.from({ length: Math.min(5, Math.max(1, data.subsCount)) }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.planBubble,
                      {
                        marginLeft: i === 0 ? 0 : -12,
                        backgroundColor: i % 2 === 0 ? theme.accent : theme.secondary,
                        zIndex: 10 - i,
                      },
                    ]}
                  >
                    <ArepIcon name="repeat" size={18} color="#0B1712" />
                  </View>
                ))}
              </View>
              <Text style={[styles.mediumNumber, TABULAR]}>{peso(data.subsYearly)}<Text style={styles.perYr}>/yr</Text></Text>
              <Text style={styles.sub}>
                {data.subsCount === 0
                  ? 'No active subscriptions on the books.'
                  : `${data.subsCount} active ${data.subsCount === 1 ? 'plan' : 'plans'} quietly adding up.`}
              </Text>
            </Reveal>
            <Reveal delay={240} style={styles.glassCard}>
              <Text style={styles.glassTxt}>
                {data.unusedSubs.length > 0
                  ? `Low activity: ${data.unusedSubs.join(', ')}. Maybe give one a little break?`
                  : data.subsCount > 0
                    ? 'All active plans are still getting regular use. Nice.'
                    : 'Nothing to pause right now.'}
              </Text>
            </Reveal>
          </View>
        );

      case 7: {
        const totalLoans = Math.max(1, data.utangLent + data.utangBorrowed);
        const lentPct = Math.round((data.utangLent / totalLoans) * 100);
        return (
          <View style={styles.center}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>LOANS & IOUS</Text>
              <Text style={styles.heroTitle}>Given vs. borrowed</Text>
            </Reveal>
            <Reveal delay={120} style={styles.dualRow}>
              <View style={[styles.statCard, { borderColor: theme.glow }]}>
                <View style={[styles.statIcon, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                  <ArepIcon name="users" size={17} color={theme.accent} />
                </View>
                <Text style={[styles.statLbl, { color: theme.accent }]}>LENT OUT</Text>
                <Text style={[styles.statVal, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
                  {peso(data.utangLent)}
                </Text>
              </View>
              <View style={[styles.statCard, { borderColor: theme.glow }]}>
                <View style={[styles.statIcon, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                  <ArepIcon name="wallet" size={17} color={theme.secondary} />
                </View>
                <Text style={[styles.statLbl, { color: theme.secondary }]}>BORROWED</Text>
                <Text style={[styles.statVal, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
                  {peso(data.utangBorrowed)}
                </Text>
              </View>
            </Reveal>
            <Reveal delay={230} style={styles.balanceWrap}>
              <View style={styles.balanceTrack}>
                <View style={[styles.balanceFill, { width: `${lentPct}%`, backgroundColor: theme.accent }]} />
              </View>
              <View style={styles.balanceLegend}>
                <Text style={styles.balanceTxt}>{lentPct}% lent</Text>
                <Text style={styles.balanceTxt}>{100 - lentPct}% borrowed</Text>
              </View>
            </Reveal>
            <Reveal delay={300}>
              <Text style={styles.sub}>
                {data.utangLent === 0 && data.utangBorrowed === 0
                  ? 'Your ledger is beautifully even.'
                  : data.utangLent >= data.utangBorrowed
                    ? 'You are the lender-in-chief this year.'
                    : 'A few IOUs to settle when you can.'}
              </Text>
            </Reveal>
          </View>
        );
      }

      case 8:
        return (
          <View style={styles.slidePad}>
            <Reveal>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>MONTH BY MONTH</Text>
              <Text style={styles.slideTitle}>Your {data.year} rhythm</Text>
            </Reveal>
            <Reveal delay={120}>
              <View style={styles.chartWrap}>
                {data.monthlyTotals.map((m, i) => {
                  const h = Math.max(8, Math.round((m.total / maxMonth) * 150));
                  const isBest = m.month === data.bestMonth.month;
                  const isWorst = m.month === data.worstMonth.month;
                  return (
                    <AnimatedBar
                      key={m.month}
                      height={h}
                      delay={80 + i * 42}
                      color={isBest ? theme.accent : isWorst ? theme.secondary : 'rgba(255,255,255,0.32)'}
                      label={m.month.slice(0, 1)}
                      active={isBest || isWorst}
                    />
                  );
                })}
              </View>
            </Reveal>
            <Reveal delay={250} style={styles.chartFoot}>
              <View style={[styles.chartChip, { borderColor: theme.accent }]}>
                <Text style={[styles.chartChipLbl, { color: theme.accent }]}>LIGHTEST</Text>
                <Text style={styles.chartChipVal}>{data.bestMonth.month} · {compactPeso(data.bestMonth.total)}</Text>
              </View>
              <View style={[styles.chartChip, { borderColor: theme.secondary }]}>
                <Text style={[styles.chartChipLbl, { color: theme.secondary }]}>HEAVIEST</Text>
                <Text style={styles.chartChipVal}>{data.worstMonth.month} · {compactPeso(data.worstMonth.total)}</Text>
              </View>
            </Reveal>
          </View>
        );

      case 9:
      default: {
        const savingsRate = data.totalIncome > 0
          ? Math.max(0, Math.round(((data.totalIncome - data.totalSpent) / data.totalIncome) * 100))
          : 0;
        return (
          <View style={styles.finalWrap}>
            <Reveal delay={60} style={{ width: '100%', alignItems: 'center' }}>
              <ViewShot ref={shotRef} options={{ format: 'png', quality: 0.95 }} style={styles.shareCard}>
                <LinearGradient colors={theme.bg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={styles.shareCardInner}>
                  {/* Editorial top bar */}
                  <View style={styles.shareTopBar}>
                    <View style={styles.shareBrandRow}>
                      <View style={[styles.shareBrandDot, { backgroundColor: theme.accent }]} />
                      <Text style={styles.shareBrandTxt}>eggy.</Text>
                      <Text style={styles.shareBrandSub}>WRAPPED</Text>
                    </View>
                    <View style={styles.shareYearChip}>
                      <Text style={[styles.shareYearTxt, TABULAR]}>{data.year}</Text>
                    </View>
                  </View>

                  <View style={[styles.shareAccentRule, { backgroundColor: theme.accent }]} />

                  {/* Hero row: crisp pet badge + archetype tag */}
                  <View style={styles.shareHeroRow}>
                    <View style={styles.sharePetFrame}>
                      <FloatingEggy pet={profile.pet} size={62} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={[styles.shareTagPill, { backgroundColor: theme.accent }]}>
                        <Text style={styles.shareTagPillTxt}>{data.personality.tag}</Text>
                      </View>
                      <Text style={styles.shareTitle} numberOfLines={2}>{data.personality.title}</Text>
                    </View>
                  </View>

                  <Text style={styles.shareTagline}>{data.personality.tagline}</Text>

                  {/* Structured 2x2 editorial stat grid */}
                  <View style={styles.shareGrid}>
                    <View style={[styles.shareCell, styles.shareCellRight, styles.shareCellBottom]}>
                      <Text style={styles.shareSLbl}>TOTAL SPENT</Text>
                      <Text style={[styles.shareSVal, TABULAR]}>{compactPeso(data.totalSpent)}</Text>
                    </View>
                    <View style={[styles.shareCell, styles.shareCellBottom]}>
                      <Text style={styles.shareSLbl}>SAVINGS RATE</Text>
                      <Text style={[styles.shareSVal, TABULAR, { color: theme.accent }]}>{savingsRate}%</Text>
                    </View>
                    <View style={[styles.shareCell, styles.shareCellRight]}>
                      <Text style={styles.shareSLbl}>TOP SPOT</Text>
                      <Text style={styles.shareSVal} numberOfLines={1}>{data.topMerchants[0]?.name ?? '—'}</Text>
                    </View>
                    <View style={styles.shareCell}>
                      <Text style={styles.shareSLbl}>PEAK HOUR</Text>
                      <Text style={[styles.shareSVal, TABULAR]}>{data.peakHour.label}</Text>
                    </View>
                  </View>

                  {/* Top category share bar strip */}
                  <View style={styles.shareCatStrip}>
                    <View style={styles.shareCatTop}>
                      <Text style={styles.shareSLbl}>TOP CATEGORY · {data.topCategory.name.toUpperCase()}</Text>
                      <Text style={[styles.shareCatPct, TABULAR, { color: theme.accent }]}>{data.topCategory.share}%</Text>
                    </View>
                    <View style={styles.shareCatTrack}>
                      <View
                        style={[
                          styles.shareCatFill,
                          {
                            width: `${Math.max(6, Math.min(100, data.topCategory.share))}%`,
                            backgroundColor: theme.accent,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Clean poster footer */}
                  <View style={styles.shareFooterRow}>
                    <Text style={styles.shareFooter}>{data.year} MONEY RECAP</Text>
                    <Text style={styles.shareFooter}>eggy.app</Text>
                  </View>
                </View>
              </ViewShot>
            </Reveal>
            <Reveal delay={170}>
              <Pressable onPress={handleShare} style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}>
                <ArepIcon name="share" size={16} color="#07110D" />
                <Text style={styles.shareBtnTxt}>Share Summary Card</Text>
              </Pressable>
            </Reveal>
            <Reveal delay={230} style={styles.finalActions}>
              <Pressable
                onPress={() => {
                  playSound('tap');
                  goTo(0, 'prev');
                }}
                style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
              >
                <Text style={styles.ghostBtnTxt}>Replay</Text>
              </Pressable>
              <Pressable onPress={handleClose} style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
                <Text style={styles.ghostBtnTxt}>Return to Eggy</Text>
              </Pressable>
            </Reveal>
          </View>
        );
      }
    }
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View
        style={[
          styles.root,
          { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Animated.View pointerEvents="none" style={[styles.gradientLayer, { opacity: slideAnim }]}>
          <LinearGradient colors={theme.bg} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbA,
            {
              backgroundColor: theme.glow,
              transform: [
                { translateX: blob.interpolate({ inputRange: [0, 1], outputRange: [-26, 22] }) },
                { translateY: blob.interpolate({ inputRange: [0, 1], outputRange: [-18, 26] }) },
                { scale: blob.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.12] }) },
              ],
            },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbB,
            {
              backgroundColor: theme.glow,
              transform: [
                { translateX: blob.interpolate({ inputRange: [0, 1], outputRange: [16, -20] }) },
                { translateY: blob.interpolate({ inputRange: [0, 1], outputRange: [20, -14] }) },
              ],
            },
          ]}
        />

        <View style={[styles.frame, { maxWidth: Math.min(540, width) }]}>
          <View style={styles.topRow}>
            <View style={styles.brandRow}>
              <View style={[styles.brandDot, { backgroundColor: theme.accent }]} />
              <Text style={styles.brand}>Eggy Wrapped</Text>
              <View style={styles.yearPill}>
                <Text style={[styles.yearPillTxt, TABULAR]}>{data.year}</Text>
              </View>
            </View>
            <View style={styles.topRight}>
              <Pressable
                onPress={toggleMusic}
                style={styles.iconBtn}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={musicEnabled ? 'Mute music' : 'Play music'}
              >
                <ArepIcon name={musicEnabled ? 'activity' : 'close'} size={15} color="#FFFFFF" />
              </Pressable>
              <Pressable onPress={handleClose} style={styles.iconBtn} hitSlop={10} accessibilityLabel="Close Wrapped">
                <ArepIcon name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <View style={styles.progressRow}>
            {Array.from({ length: TOTAL_SLIDES }).map((_, i) => (
              <View key={i} style={styles.progressSeg}>
                <View
                  style={[
                    styles.progressFillBase,
                    i < idx && styles.progressFillDone,
                    i === idx && styles.progressFillHidden,
                  ]}
                />
                {i === idx && idx < TOTAL_SLIDES - 1 ? (
                  <Animated.View
                    style={[
                      styles.progressFillActive,
                      {
                        width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) as any,
                      },
                    ]}
                  />
                ) : null}
                {i === idx && idx >= TOTAL_SLIDES - 1 ? <View style={styles.progressFillDone} /> : null}
              </View>
            ))}
          </View>

          <View style={styles.stage}>
            {idx < TOTAL_SLIDES - 1 && (
              <>
                <Pressable
                  style={styles.leftZone}
                  onPress={() => goTo(idx - 1, 'prev')}
                  accessibilityLabel="Previous slide"
                />
                <Pressable
                  style={styles.rightZone}
                  onPress={() => goTo(idx + 1, 'next')}
                  accessibilityLabel="Next slide"
                />
              </>
            )}
            <Animated.View
              key={idx}
              pointerEvents={idx === TOTAL_SLIDES - 1 ? 'auto' : 'none'}
              style={[
                styles.content,
                {
                  opacity: slideAnim,
                  transform: [
                    { translateY: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
                    { scale: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
                  ],
                },
              ]}
            >
              {renderSlide()}
            </Animated.View>
          </View>

          {idx < TOTAL_SLIDES - 1 && (
            <View style={styles.navRow}>
              <Pressable
                onPress={() => goTo(idx - 1, 'prev')}
                disabled={idx === 0}
                style={({ pressed }) => [styles.navBtn, idx === 0 && { opacity: 0.35 }, pressed && styles.pressed]}
                hitSlop={8}
              >
                <ArepIcon name="back" size={15} color="#FFFFFF" />
                <Text style={styles.navHint}>Back</Text>
              </Pressable>
              <View style={styles.navDots}>
                {SLIDE_THEMES.map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.navDot,
                      { backgroundColor: i === idx ? theme.accent : 'rgba(255,255,255,0.26)' },
                      i === idx && styles.navDotActive,
                    ]}
                  />
                ))}
              </View>
              <Pressable
                onPress={() => goTo(idx + 1, 'next')}
                style={({ pressed }) => [styles.nextBtn, { backgroundColor: theme.accent }, pressed && styles.pressed]}
                hitSlop={8}
              >
                <Text style={styles.nextHint}>Next</Text>
                <ArepIcon name="forward" size={15} color="#07110D" />
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050807', overflow: 'hidden' },
  gradientLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  orbA: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    top: -90,
    right: -120,
    opacity: 0.9,
  },
  orbB: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    bottom: -80,
    left: -130,
    opacity: 0.75,
  },
  frame: { flex: 1, width: '100%', alignSelf: 'center', paddingHorizontal: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandDot: { width: 8, height: 8, borderRadius: 4 },
  brand: { fontFamily: F.bold, fontSize: 15, color: '#FFFFFF', letterSpacing: -0.2 },
  yearPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  yearPillTxt: { fontFamily: F.semi, fontSize: 10.5, color: '#FFFFFF', letterSpacing: 0.4 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: { flexDirection: 'row', gap: 4, marginBottom: 4 },
  progressSeg: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFillBase: { height: '100%', width: '0%', borderRadius: 2, backgroundColor: '#FFFFFF' },
  progressFillDone: { height: '100%', width: '100%', borderRadius: 2, backgroundColor: '#FFFFFF' },
  progressFillHidden: { opacity: 0 },
  progressFillActive: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, backgroundColor: '#FFFFFF' },
  stage: { flex: 1, justifyContent: 'center', paddingVertical: 8 },
  leftZone: { position: 'absolute', left: -20, top: 0, bottom: 0, width: '30%', zIndex: 20 },
  rightZone: { position: 'absolute', right: -20, top: 0, bottom: 0, width: '66%', zIndex: 20 },
  content: { zIndex: 10 },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  slidePad: { paddingHorizontal: 2, justifyContent: 'center' },
  finalWrap: { alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontFamily: F.bold, fontSize: 11.5, letterSpacing: 1.6, textAlign: 'center', marginTop: 10 },
  megaTitle: {
    fontFamily: F.bold,
    fontSize: 52,
    lineHeight: 54,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 10,
    letterSpacing: -2.2,
  },
  kickerTitle: {
    fontFamily: F.semi,
    fontSize: 16,
    color: 'rgba(255,255,255,0.82)',
    textAlign: 'center',
    marginTop: 8,
  },
  heroTitle: {
    fontFamily: F.bold,
    fontSize: 36,
    lineHeight: 41,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 10,
    letterSpacing: -1.2,
  },
  slideTitle: {
    fontFamily: F.bold,
    fontSize: 30,
    lineHeight: 35,
    color: '#FFFFFF',
    marginTop: 8,
    letterSpacing: -1,
  },
  megaNumber: {
    fontFamily: F.bold,
    fontSize: 56,
    lineHeight: 62,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 18,
    letterSpacing: -2.4,
    maxWidth: '100%',
  },
  mediumNumber: {
    fontFamily: F.bold,
    fontSize: 31,
    lineHeight: 37,
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 8,
    letterSpacing: -1,
  },
  sub: {
    fontFamily: F.medium,
    fontSize: 14.5,
    lineHeight: 21,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 380,
  },
  introPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'center',
    marginTop: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  introPillTxt: { fontFamily: F.semi, fontSize: 12.5, color: '#FFFFFF' },
  heroHalo: {
    padding: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  dualRow: { flexDirection: 'row', gap: 10, marginTop: 24, width: '100%', maxWidth: 410 },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 15,
    alignItems: 'center',
    minWidth: 0,
  },
  statIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statLbl: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.2, textAlign: 'center' },
  statVal: { fontFamily: F.bold, fontSize: 19, color: '#FFFFFF', marginTop: 5, textAlign: 'center', letterSpacing: -0.4, maxWidth: '100%' },
  glassCard: {
    marginTop: 22,
    width: '100%',
    maxWidth: 410,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  glassTxt: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 20, color: 'rgba(255,255,255,0.9)', textAlign: 'center' },
  rankList: { marginTop: 18, gap: 9 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  rankNum: { fontFamily: F.bold, fontSize: 19, width: 30, letterSpacing: -0.6 },
  rankTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rankName: { fontFamily: F.semi, fontSize: 15, color: '#FFFFFF', flex: 1 },
  rankVal: { fontFamily: F.bold, fontSize: 14.5, color: '#FFFFFF' },
  rankTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.13)', marginTop: 6, overflow: 'hidden' },
  rankFill: { height: '100%', borderRadius: 2 },
  rankSub: { fontFamily: F.regular, fontSize: 11.5, color: 'rgba(255,255,255,0.58)', marginTop: 4 },
  emptyCard: {
    paddingVertical: 26,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  emptyTxt: { fontFamily: F.medium, fontSize: 14, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  ringPct: { fontFamily: F.bold, fontSize: 40, letterSpacing: -1.6 },
  ringLbl: { fontFamily: F.medium, fontSize: 11.5, color: 'rgba(255,255,255,0.64)', marginTop: -2 },
  calendarCard: {
    width: '100%',
    maxWidth: 370,
    marginTop: 18,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingBottom: 18,
    overflow: 'hidden',
    alignItems: 'center',
  },
  calendarTop: { alignSelf: 'stretch', marginHorizontal: -20, paddingVertical: 8, alignItems: 'center' },
  calendarTopTxt: { fontFamily: F.bold, fontSize: 10.5, letterSpacing: 1.3, color: '#07110D' },
  calendarDay: { fontFamily: F.semi, fontSize: 17, color: 'rgba(255,255,255,0.8)', marginTop: 16 },
  calendarAmount: { marginTop: 4, fontSize: 44, lineHeight: 50 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7, marginTop: 16 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  chipTxt: { fontFamily: F.semi, fontSize: 12, color: '#FFFFFF' },
  clockLbl: { fontFamily: F.bold, fontSize: 18, color: '#FFFFFF', marginTop: 24, letterSpacing: -0.4 },
  planBubbles: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 22, marginBottom: 2 },
  planBubble: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(11,23,18,0.35)',
  },
  perYr: { fontSize: 17, color: 'rgba(255,255,255,0.65)', letterSpacing: 0 },
  balanceWrap: { width: '100%', maxWidth: 410, marginTop: 22 },
  balanceTrack: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  balanceFill: { height: '100%', borderRadius: 5 },
  balanceLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  balanceTxt: { fontFamily: F.medium, fontSize: 12, color: 'rgba(255,255,255,0.68)' },
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 190,
    marginTop: 24,
    paddingHorizontal: 2,
  },
  barCol: { alignItems: 'center', flex: 1, justifyContent: 'flex-end' },
  bar: { width: 14, borderRadius: 5, minHeight: 5 },
  barLbl: { fontFamily: F.medium, fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 8 },
  chartFoot: { flexDirection: 'row', gap: 10, marginTop: 20 },
  chartChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chartChipLbl: { fontFamily: F.bold, fontSize: 9.5, letterSpacing: 1.1 },
  chartChipVal: { fontFamily: F.semi, fontSize: 13, color: '#FFFFFF', marginTop: 4 },
  confettiLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1 },
  confettiDot: { position: 'absolute' },
  shareCard: {
    width: '100%',
    maxWidth: 364,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    marginTop: 4,
  },
  shareCardInner: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 18 },
  shareTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shareBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shareBrandDot: { width: 8, height: 8, borderRadius: 4 },
  shareBrandTxt: { fontFamily: F.bold, fontSize: 15, color: '#FFFFFF', letterSpacing: -0.3 },
  shareBrandSub: { fontFamily: F.bold, fontSize: 10, color: 'rgba(255,255,255,0.58)', letterSpacing: 1.6, marginTop: 1 },
  shareYearChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  shareYearTxt: { fontFamily: F.bold, fontSize: 11, color: '#FFFFFF', letterSpacing: 0.8 },
  shareAccentRule: { height: 2, width: 42, borderRadius: 2, marginTop: 18, marginBottom: 18 },
  shareHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sharePetFrame: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareTagPill: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 4 },
  shareTagPillTxt: { fontFamily: F.bold, fontSize: 9.5, letterSpacing: 1.1, color: '#07110D' },
  shareTitle: { fontFamily: F.bold, fontSize: 24, lineHeight: 28, color: '#FFFFFF', marginTop: 7, letterSpacing: -0.9 },
  shareTagline: { fontFamily: F.medium, fontSize: 13, lineHeight: 19, color: 'rgba(255,255,255,0.74)', marginTop: 14 },
  shareGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(0,0,0,0.18)',
    overflow: 'hidden',
  },
  shareCell: { width: '50%', paddingHorizontal: 14, paddingVertical: 13 },
  shareCellRight: { borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.12)' },
  shareCellBottom: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)' },
  shareSLbl: { fontFamily: F.bold, fontSize: 9, color: 'rgba(255,255,255,0.52)', letterSpacing: 1.2 },
  shareSVal: { fontFamily: F.bold, fontSize: 16, color: '#FFFFFF', marginTop: 4, letterSpacing: -0.3 },
  shareFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  shareCatStrip: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(0,0,0,0.16)',
  },
  shareCatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  shareCatPct: { fontFamily: F.bold, fontSize: 12, letterSpacing: 0.2 },
  shareCatTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  shareCatFill: { height: '100%', borderRadius: 999 },
  shareFooter: { fontFamily: F.semi, fontSize: 9.5, color: 'rgba(255,255,255,0.46)', letterSpacing: 1.1 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  shareBtnTxt: { fontFamily: F.bold, fontSize: 13.5, color: '#07110D' },
  finalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  ghostBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  ghostBtnTxt: { fontFamily: F.semi, fontSize: 12.5, color: '#FFFFFF' },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, paddingBottom: 2 },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingRight: 8 },
  navHint: { fontFamily: F.semi, fontSize: 13, color: '#FFFFFF' },
  navDots: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  navDot: { width: 5, height: 5, borderRadius: 3 },
  navDotActive: { width: 18 },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  nextHint: { fontFamily: F.bold, fontSize: 13, color: '#07110D' },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
