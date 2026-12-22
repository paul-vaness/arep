import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useShallow } from 'zustand/react/shallow';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  ACHIEVEMENT_CATEGORIES,
  computeAchievements,
  type AchievementCategory,
} from '../analytics/achievements';
import { computePetCharms, computePetProgress } from '../analytics/petLevel';
import { ArepIcon } from '../components/ArepIcons';
import { BankLogo } from '../components/BankLogo';
import { ArepLogo, BadgeMedal } from '../components/BrandMark';
import { AVATAR_BG_COLORS, DEFAULT_PET, EggyAvatar } from '../components/EggyPet';
import { Sheet } from '../components/Sheet';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { AvatarId, EggyPetConfig, Goal, ProfileCardTheme } from '../types';
import { effectiveMonthlyBudget as getEffectiveMonthlyBudget } from '../utils/budget';
import { compactPeso, dayLabel, monthBounds, peso, sanitizeHandle } from '../utils/format';
import { playSound } from '../utils/sounds';
import { useNow } from '../utils/useNow';

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;
const USE_NATIVE_FLIP = Platform.OS !== 'web';
const AVATAR_IDS: AvatarId[] = ['shiba', 'emerald', 'night', 'gold'];

type CardLens = 'balance' | 'month' | 'budget';
type AchStatusFilter = 'all' | 'unlocked' | 'locked';

interface VirtualCardThemeSpec {
  label: string;
  isLight: boolean;
  bg: string;
  body: readonly [string, string, string];
  surface: string;
  surfaceStrong: string;
  border: string;
  line: string;
  accent: string;
  ink: string;
  inkSub: string;
  muted: string;
  lensActiveBg: string;
  lensActiveInk: string;
  stripeBg: string;
  stripeInk: string;
  sigBg: string;
  sigInk: string;
  gloss: string;
  sweep: string;
  pattern: string;
  edgeLight: string;
  edgeDark: string;
  shadow: string;
  chipLight: string;
  chipMid: string;
  chipDark: string;
  chipEdge: string;
  foil: readonly [string, string, string, string];
  embossInk: string;
  embossShadow: string;
}

const CARD_THEMES: Record<ProfileCardTheme, VirtualCardThemeSpec> = {
  obsidian: {
    label: 'Obsidian',
    isLight: false,
    bg: '#111514',
    body: ['#2B3532', '#151B19', '#0A0E0D'],
    surface: '#1A211F',
    surfaceStrong: '#242E2B',
    border: '#2B3532',
    line: 'rgba(255, 255, 255, 0.11)',
    accent: '#00D67E',
    ink: '#FFFFFF',
    inkSub: '#C9D5CF',
    muted: '#93A69D',
    lensActiveBg: 'rgba(255, 255, 255, 0.94)',
    lensActiveInk: '#0E1111',
    stripeBg: '#060807',
    stripeInk: '#8C9C94',
    sigBg: '#EDF2EF',
    sigInk: '#16201C',
    gloss: 'rgba(255, 255, 255, 0.11)',
    sweep: 'rgba(255, 255, 255, 0.22)',
    pattern: 'rgba(160, 255, 210, 0.15)',
    edgeLight: 'rgba(255, 255, 255, 0.28)',
    edgeDark: 'rgba(0, 0, 0, 0.55)',
    shadow: 'rgba(8, 12, 10, 0.42)',
    chipLight: '#F7E6BC',
    chipMid: '#D8B26A',
    chipDark: '#9A742F',
    chipEdge: '#F8EAC2',
    foil: ['#9BE7C9', '#B9DEFF', '#FFD3EC', '#FFF2C2'],
    embossInk: '#F4F8F6',
    embossShadow: 'rgba(0, 0, 0, 0.5)',
  },
  forest: {
    label: 'Emerald',
    isLight: false,
    bg: '#0B3B2A',
    body: ['#227653', '#0D432F', '#05271A'],
    surface: '#114A36',
    surfaceStrong: '#175B43',
    border: '#1B5E46',
    line: 'rgba(216, 255, 238, 0.16)',
    accent: '#00E082',
    ink: '#FFFFFF',
    inkSub: '#CDEEE0',
    muted: '#8CC6AE',
    lensActiveBg: '#FFFFFF',
    lensActiveInk: '#0B3B2A',
    stripeBg: '#042116',
    stripeInk: '#93CEB5',
    sigBg: '#EDF9F3',
    sigInk: '#0B2E22',
    gloss: 'rgba(255, 255, 255, 0.13)',
    sweep: 'rgba(255, 255, 255, 0.24)',
    pattern: 'rgba(190, 255, 225, 0.17)',
    edgeLight: 'rgba(216, 255, 238, 0.35)',
    edgeDark: 'rgba(0, 26, 15, 0.55)',
    shadow: 'rgba(4, 24, 15, 0.45)',
    chipLight: '#F7E6BC',
    chipMid: '#D8B26A',
    chipDark: '#9A742F',
    chipEdge: '#F8EAC2',
    foil: ['#A8FFD8', '#BFE8FF', '#FFD2EC', '#FFEFB8'],
    embossInk: '#F1FFF8',
    embossShadow: 'rgba(0, 30, 18, 0.5)',
  },
  slate: {
    label: 'Cloud',
    isLight: true,
    bg: '#F7FAF8',
    body: ['#FFFFFF', '#F0F5F2', '#D9E6DF'],
    surface: '#ECF3EF',
    surfaceStrong: '#E2ECE7',
    border: '#DDE8E2',
    line: '#DCE7E1',
    accent: '#00A65F',
    ink: '#0E1111',
    inkSub: '#475650',
    muted: '#6C7D76',
    lensActiveBg: '#0E1111',
    lensActiveInk: '#FFFFFF',
    stripeBg: '#101614',
    stripeInk: '#C4D1CB',
    sigBg: '#FFFFFF',
    sigInk: '#0E1111',
    gloss: 'rgba(255, 255, 255, 0.8)',
    sweep: 'rgba(255, 255, 255, 0.95)',
    pattern: 'rgba(0, 150, 87, 0.11)',
    edgeLight: 'rgba(255, 255, 255, 0.95)',
    edgeDark: 'rgba(14, 17, 17, 0.10)',
    shadow: 'rgba(14, 17, 17, 0.16)',
    chipLight: '#F7E6BC',
    chipMid: '#D8B26A',
    chipDark: '#9A742F',
    chipEdge: '#F8EAC2',
    foil: ['#A9E8CF', '#C4E4FF', '#FFD9EE', '#FFF1C4'],
    embossInk: '#52625B',
    embossShadow: 'rgba(255, 255, 255, 0.9)',
  },
};

const GOAL_SUGGESTIONS = ['Emergency Fund', 'New Laptop', 'Travel', 'Tuition'];
const CONTRIBUTE_PRESETS = [100, 500, 1000, 2500];

const CATEGORY_LABEL_MAP: Record<AchievementCategory, string> = {
  start: 'Getting Started',
  habits: 'Habits',
  saving: 'Saving',
  accounts: 'Accounts',
  eggy: 'Eggy',
};

function formatKaomojiSignature(pet?: Partial<EggyPetConfig> | null): string {
  const cfg = { ...DEFAULT_PET, ...(pet ?? {}) };
  if (cfg.customText?.trim()) return cfg.customText.trim();
  const trimmedEyes = (cfg.eyes || '• •').trim();
  const parts = trimmedEyes.split(/\s+/).filter(Boolean);
  const [eL, eR] =
    parts.length >= 2
      ? [parts[0], parts[1]]
      : trimmedEyes.length === 2
        ? [trimmedEyes[0], trimmedEyes[1]]
        : [parts[0] || '•', parts[0] || '•'];
  const c = cfg.cheeks || '';
  return `${cfg.earsLeft} ${c}${eL} ${cfg.mouth} ${eR}${c} ${cfg.earsRight}`.replace(/\s+/g, ' ').trim();
}

const CardChipMark: React.FC<{ theme: VirtualCardThemeSpec }> = ({ theme }) => (
  <View style={styles.chipRow}>
    <Svg width={30} height={21} viewBox="0 0 38 27">
      <Defs>
        <SvgLinearGradient id="eggyChipGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={theme.chipLight} />
          <Stop offset="0.42" stopColor={theme.chipMid} />
          <Stop offset="0.7" stopColor={theme.chipDark} />
          <Stop offset="1" stopColor={theme.chipMid} />
        </SvgLinearGradient>
      </Defs>
      <Rect
        x={1}
        y={1}
        width={36}
        height={25}
        rx={5}
        fill="url(#eggyChipGrad)"
        stroke={theme.chipEdge}
        strokeWidth={1}
      />
      <Line x1={13} y1={1.6} x2={13} y2={25.4} stroke={theme.chipDark} strokeWidth={0.9} strokeOpacity={0.6} />
      <Line x1={25} y1={1.6} x2={25} y2={25.4} stroke={theme.chipDark} strokeWidth={0.9} strokeOpacity={0.6} />
      <Line x1={1.6} y1={9.5} x2={13} y2={9.5} stroke={theme.chipDark} strokeWidth={0.9} strokeOpacity={0.6} />
      <Line x1={1.6} y1={17.5} x2={13} y2={17.5} stroke={theme.chipDark} strokeWidth={0.9} strokeOpacity={0.6} />
      <Line x1={25} y1={9.5} x2={36.4} y2={9.5} stroke={theme.chipDark} strokeWidth={0.9} strokeOpacity={0.6} />
      <Line x1={25} y1={17.5} x2={36.4} y2={17.5} stroke={theme.chipDark} strokeWidth={0.9} strokeOpacity={0.6} />
      <Rect x={2.4} y={2.4} width={33.2} height={7} rx={3} fill="rgba(255, 255, 255, 0.22)" />
    </Svg>
  </View>
);

const CardGuilloche: React.FC<{ color: string; accent: string }> = ({ color, accent }) => (
  <Svg
    pointerEvents="none"
    style={StyleSheet.absoluteFill}
    width="100%"
    height="100%"
    viewBox="0 0 360 250"
    preserveAspectRatio="none"
  >
    <G fill="none" stroke={color}>
      <Circle cx={326} cy={26} r={132} strokeWidth={1} opacity={0.55} />
      <Circle cx={326} cy={26} r={96} strokeWidth={0.9} opacity={0.38} />
      <Circle cx={326} cy={26} r={60} strokeWidth={0.8} opacity={0.24} />
    </G>
    <Path
      d="M -20 232 C 92 190 194 262 380 184"
      fill="none"
      stroke={accent}
      strokeWidth={1}
      opacity={0.12}
    />
  </Svg>
);

interface Props {
  openEditSignal?: number;
  onCustomizePet: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onOpenTerms: () => void;
  onOpenWrapped?: () => void;
}

export const ProfileScreen: React.FC<Props> = ({
  openEditSignal,
  onCustomizePet,
  onOpenSettings,
  onOpenCredits,
  onOpenTerms,
  onOpenWrapped,
}) => {
  const {
    profile,
    wallets,
    transactions,
    goals,
    loans,
    subscriptions,
    bills,
    budgets,
    corrections,
    petCount,
    customizedPet,
    xp,
    smsCount,
    billPaidCount,
    loanSettledCount,
    darkMode,
    updateProfile,
    togglePinnedBadge,
    addHighlight,
    removeHighlight,
    addGoal,
    contributeGoal,
    withdrawGoal,
    goalContributions,
    deleteGoal,
    triggerFeedback,
  } = usePipStore(
    useShallow((s) => ({
      profile: s.profile,
      wallets: s.wallets,
      transactions: s.transactions,
      goals: s.goals,
      loans: s.loans,
      subscriptions: s.subscriptions,
      bills: s.bills,
      budgets: s.budgets,
      corrections: s.corrections,
      petCount: s.petCount,
      customizedPet: s.customizedPet,
      xp: s.xp,
      smsCount: s.smsCount,
      billPaidCount: s.billPaidCount,
      loanSettledCount: s.loanSettledCount,
      darkMode: s.darkMode,
      updateProfile: s.updateProfile,
      togglePinnedBadge: s.togglePinnedBadge,
      addHighlight: s.addHighlight,
      removeHighlight: s.removeHighlight,
      addGoal: s.addGoal,
      contributeGoal: s.contributeGoal,
      withdrawGoal: s.withdrawGoal,
      goalContributions: s.goalContributions,
      deleteGoal: s.deleteGoal,
      triggerFeedback: s.triggerFeedback,
    })),
  );

  // Interactive 3D Virtual Card flip & lens
  const [cardLens, setCardLens] = useState<CardLens>('balance');
  const [isFlipped, setIsFlipped] = useState(false);
  const flipAnim = useRef(new Animated.Value(0)).current;
  const sheenAnim = useRef(new Animated.Value(0)).current;
  const ignoreCardFlipRef = useRef(false);
  const webFileInputRef = useRef<any>(null);

  // Edit Profile Sheet state
  const [editOpen, setEditOpen] = useState(false);
  const [nameVal, setNameVal] = useState(profile.name);
  const [handleVal, setHandleVal] = useState(profile.handle);
  const [bioVal, setBioVal] = useState(profile.bio);
  const [avatarVal, setAvatarVal] = useState<AvatarId>(profile.avatarId || 'shiba');
  const [photoVal, setPhotoVal] = useState<string | undefined>(profile.photoUri);
  const [themeVal, setThemeVal] = useState<ProfileCardTheme>(profile.cardTheme || 'obsidian');
  const [budgetVal, setBudgetVal] = useState(profile.monthlyBudget ? String(profile.monthlyBudget) : '');
  const [goalVal, setGoalVal] = useState(profile.primaryGoal);

  // Personal Highlights composer
  const [highlightInput, setHighlightInput] = useState('');
  const [addingHighlight, setAddingHighlight] = useState(false);

  // Interactive Savings Goals sheets
  const [newGoalOpen, setNewGoalOpen] = useState(false);
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gInitial, setGInitial] = useState('');
  const [gWalletId, setGWalletId] = useState('');

  const [fundGoal, setFundGoal] = useState<Goal | null>(null);
  const [fundMode, setFundMode] = useState<'contribute' | 'withdraw'>('contribute');
  const [fundAmt, setFundAmt] = useState('');
  const [fundWalletId, setFundWalletId] = useState<string>('');
  const [confirmGoalId, setConfirmGoalId] = useState<string | null>(null);

  // Achievements filters & inspector
  const [achStatus, setAchStatus] = useState<AchStatusFilter>('all');
  const [achCategory, setAchCategory] = useState<'all' | AchievementCategory>('all');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);

  const insets = useSafeAreaInsets();
  const now = useNow();

  const netBalance = useMemo(
    () => wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0),
    [wallets],
  );

  const monthStats = useMemo(() => {
    const { start, end } = monthBounds(now);
    const nowMs = now.getTime();
    let spent = 0;
    let received = 0;
    let count = 0;
    for (const t of transactions) {
      const ts = new Date(t.date).getTime();
      if (ts >= start && ts < end && ts <= nowMs) {
        count += 1;
        if (t.kind === 'expense') spent += t.amount;
        else if (t.kind === 'income') received += t.amount;
      }
    }
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
    return { spent, received, count, daysLeft };
  }, [transactions, now]);

  const effectiveMonthlyBudget = useMemo(
    () => getEffectiveMonthlyBudget(profile.monthlyBudget, budgets),
    [profile, budgets],
  );

  const monthlyLeft = effectiveMonthlyBudget > 0 ? effectiveMonthlyBudget - monthStats.spent : null;
  const dailySafePace =
    monthlyLeft !== null && monthlyLeft >= 0
      ? Math.max(0, Math.round(monthlyLeft / monthStats.daysLeft))
      : null;
  const budgetPct = effectiveMonthlyBudget > 0 ? Math.round((monthStats.spent / effectiveMonthlyBudget) * 100) : 0;

  const ach = useMemo(
    () =>
      computeAchievements({
        transactions,
        goals,
        loans,
        subscriptions,
        wallets,
        bills,
        budgets,
        monthlyBudget: profile.monthlyBudget,
        correctionsCount: corrections.length,
        petCount,
        customizedPet,
        smsCount,
        transferCount: transactions.filter((t) => t.kind === 'transfer').length,
        billPaidCount,
        loanSettledCount,
      }),
    [
      transactions,
      goals,
      loans,
      subscriptions,
      wallets,
      bills,
      budgets,
      profile.monthlyBudget,
      corrections.length,
      petCount,
      customizedPet,
      smsCount,
      billPaidCount,
      loanSettledCount,
    ],
  );

  const filteredAchievements = useMemo(() => {
    return ach.list.filter((b) => {
      if (achStatus === 'unlocked' && !b.unlocked) return false;
      if (achStatus === 'locked' && b.unlocked) return false;
      if (achCategory !== 'all' && b.category !== achCategory) return false;
      return true;
    });
  }, [ach.list, achStatus, achCategory]);

  const selectedBadge = useMemo(
    () => ach.list.find((a) => a.id === selectedBadgeId) ?? null,
    [ach.list, selectedBadgeId],
  );

  const pinnedList = useMemo(() => {
    const map = new Map(ach.list.map((a) => [a.id, a]));
    return (profile.pinnedBadges ?? [])
      .map((id) => map.get(id))
      .filter((a): a is NonNullable<typeof a> => !!a && a.unlocked)
      .slice(0, 3);
  }, [ach.list, profile.pinnedBadges]);

  const kaomojiSignature = useMemo(() => formatKaomojiSignature(profile.pet), [profile.pet]);
  const petProgress = useMemo(() => computePetProgress(xp), [xp]);
  const petCharms = useMemo(
    () =>
      computePetCharms(
        { transactions, goals, monthlyBudget: effectiveMonthlyBudget, billPaidCount },
        now,
      ),
    [transactions, goals, effectiveMonthlyBudget, billPaidCount, now],
  );
  const earnedCharmsCount = useMemo(() => petCharms.filter((c) => c.unlocked).length, [petCharms]);
  const primaryBtnBg = darkMode ? '#168053' : C.accent;
  const invertedPillBg = darkMode ? C.ink : C.obsidian;
  const invertedPillInk = darkMode ? C.bg : '#FFFFFF';

  const markNestedPress = () => {
    ignoreCardFlipRef.current = true;
    setTimeout(() => {
      ignoreCardFlipRef.current = false;
    }, 60);
  };

  const toggleCardFlip = () => {
    if (ignoreCardFlipRef.current) return;
    const next = !isFlipped;
    setIsFlipped(next);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    playSound('flip');
    Animated.spring(flipAnim, {
      toValue: next ? 1 : 0,
      friction: 9,
      tension: 55,
      useNativeDriver: USE_NATIVE_FLIP,
    }).start();
  };

  const flipFront = () => {
    setIsFlipped(false);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    playSound('flip');
    Animated.spring(flipAnim, {
      toValue: 0,
      friction: 9,
      tension: 55,
      useNativeDriver: USE_NATIVE_FLIP,
    }).start();
  };

  const frontRotateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const backRotateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });
  const cardScale = flipAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.965, 1],
  });
  const frontOpacity = flipAnim.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [1, 1, 0, 0],
  });
  const backOpacity = flipAnim.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [0, 0, 1, 1],
  });

  // Slow, occasional specular glint that sweeps across the glossy card
  useEffect(() => {
    const glint = Animated.loop(
      Animated.sequence([
        Animated.delay(2600),
        Animated.timing(sheenAnim, {
          toValue: 1,
          duration: 1250,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: USE_NATIVE_FLIP,
        }),
        Animated.delay(6400),
        Animated.timing(sheenAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: USE_NATIVE_FLIP,
        }),
      ]),
    );
    glint.start();
    return () => glint.stop();
  }, [sheenAnim]);

  const sweepTranslate = sheenAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-260, 680],
  });
  const sweepOpacity = sheenAnim.interpolate({
    inputRange: [0, 0.12, 0.88, 1],
    outputRange: [0, 1, 1, 0],
  });

  const applyUploadedPhoto = (uri: string) => {
    setPhotoVal(uri);
    updateProfile({ photoUri: uri });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    triggerFeedback({
      title: 'Photo updated',
      subtitle: 'Your profile card is refreshed',
      kind: 'success',
    });
  };

  const handleClearPhoto = () => {
    setPhotoVal(undefined);
    updateProfile({ photoUri: undefined });
    Haptics.selectionAsync().catch(() => {});
    triggerFeedback({
      title: 'Using Eggy kaomoji',
      subtitle: 'Your companion is back on the card',
      kind: 'info',
    });
  };

  const handleWebFileChange = (event: any) => {
    const file = event?.target?.files?.[0];
    if (event?.target) event.target.value = '';
    if (!file || typeof FileReader === 'undefined') return;

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;

      if (typeof document === 'undefined' || typeof window === 'undefined') {
        applyUploadedPhoto(rawUrl);
        return;
      }

      const img = new window.Image();
      img.onload = () => {
        try {
          const naturalW = img.naturalWidth || img.width || 256;
          const naturalH = img.naturalHeight || img.height || 256;
          const side = Math.max(1, Math.min(naturalW, naturalH));
          const sx = Math.floor((naturalW - side) / 2);
          const sy = Math.floor((naturalH - side) / 2);

          const canvas = document.createElement('canvas');
          canvas.width = 256;
          canvas.height = 256;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            applyUploadedPhoto(rawUrl);
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 256, 256);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, 256, 256);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          applyUploadedPhoto(compressed);
        } catch {
          applyUploadedPhoto(rawUrl);
        }
      };
      img.onerror = () => {
        if (rawUrl.startsWith('data:image/')) {
          applyUploadedPhoto(rawUrl);
        } else {
          triggerFeedback({ title: 'Could not read image', subtitle: 'Please try a PNG or JPG photo', kind: 'warning' });
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const persistNativePhoto = async (uri: string) => {
    const dir = `${FileSystem.documentDirectory}profile/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const clean = uri.split('?')[0];
    const ext = clean.split('.').pop()?.toLowerCase() || 'jpg';
    const dest = `${dir}profile-${Date.now()}.${ext}`;
    await FileSystem.copyAsync({ from: uri, to: dest });
    return dest;
  };

  const handlePickPhoto = async () => {
    if (Platform.OS === 'web') {
      webFileInputRef.current?.click();
      return;
    }

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        triggerFeedback({
          title: 'Photo access needed',
          subtitle: 'Allow library access in settings to upload a photo',
          kind: 'warning',
        });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
      });
      if (!result.canceled && result.assets?.[0]) {
        const uri = await persistNativePhoto(result.assets[0].uri);
        if (uri) applyUploadedPhoto(uri);
      }
    } catch {
      triggerFeedback({
        title: 'Upload unavailable',
        subtitle: 'Could not open your photo library',
        kind: 'warning',
      });
    }
  };

  const openEditor = () => {
    setNameVal(profile.name);
    setHandleVal(profile.handle);
    setBioVal(profile.bio);
    setAvatarVal(profile.avatarId || 'shiba');
    setPhotoVal(profile.photoUri);
    setThemeVal(profile.cardTheme || 'obsidian');
    setBudgetVal(profile.monthlyBudget ? String(profile.monthlyBudget) : '');
    setGoalVal(profile.primaryGoal);
    setEditOpen(true);
  };

  useEffect(() => {
    if (openEditSignal && openEditSignal > 0) {
      openEditor();
    }
  }, [openEditSignal]);

  const saveProfile = () => {
    const cleanHandle = sanitizeHandle(handleVal);
    const parsedBudget = parseFloat(budgetVal.replace(/,/g, ''));
    updateProfile({
      name: nameVal.trim(),
      handle: cleanHandle,
      bio: bioVal.trim(),
      avatarId: avatarVal,
      photoUri: photoVal,
      cardTheme: themeVal,
      monthlyBudget: Number.isFinite(parsedBudget) && parsedBudget >= 0 ? Math.round(parsedBudget) : 0,
      primaryGoal: goalVal.trim(),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    triggerFeedback({ title: 'Profile saved', subtitle: nameVal.trim() || 'Virtual card updated', kind: 'success' });
    setEditOpen(false);
  };

  const handleAddHighlight = () => {
    const note = highlightInput.trim();
    if (!note) return;
    const current = profile.highlights ?? [];
    if (current.some((h) => h.toLowerCase() === note.toLowerCase())) {
      setHighlightInput('');
      setAddingHighlight(false);
      return;
    }
    if (current.length >= 6) {
      triggerFeedback({
        title: 'Highlight limit reached',
        subtitle: 'Remove one before pinning another.',
        kind: 'warning',
      });
      return;
    }
    addHighlight(note);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    triggerFeedback({ title: 'Highlight pinned', subtitle: note, kind: 'success' });
    setHighlightInput('');
    setAddingHighlight(false);
  };

  const handleRemoveHighlight = (note: string) => {
    removeHighlight(note);
    Haptics.selectionAsync().catch(() => {});
    triggerFeedback({ title: 'Highlight removed', subtitle: note, kind: 'info' });
  };

  const handleCreateGoal = () => {
    const cleanName = gName.trim();
    const targetAmt = parseFloat(gTarget.replace(/,/g, ''));
    const initialAmt = parseFloat(gInitial.replace(/,/g, '')) || 0;
    if (!cleanName || !Number.isFinite(targetAmt) || targetAmt <= 0) {
      triggerFeedback({ title: 'Enter a goal name and target', kind: 'warning' });
      return;
    }
    if (initialAmt > 0 && wallets.length === 0) {
      triggerFeedback({ title: 'Add a wallet first', subtitle: 'Starting savings need an account to come from.', kind: 'warning' });
      return;
    }
    const starting = Math.min(Math.max(0, initialAmt), targetAmt);
    addGoal(
      {
        name: cleanName,
        emoji: '',
        target: targetAmt,
        saved: starting,
      },
      starting > 0 && gWalletId ? gWalletId : undefined,
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setGName('');
    setGTarget('');
    setGInitial('');
    setGWalletId('');
    setNewGoalOpen(false);
  };

  const openNewGoal = () => {
    setGName('');
    setGTarget('');
    setGInitial('');
    setGWalletId(wallets[0]?.id ?? '');
    setNewGoalOpen(true);
  };

  const openGoalFund = (g: Goal, mode: 'contribute' | 'withdraw') => {
    Haptics.selectionAsync().catch(() => {});
    setConfirmGoalId(null);
    setFundGoal(g);
    const remaining = Math.max(0, g.target - g.saved);
    setFundMode(mode === 'contribute' && remaining <= 0 ? 'withdraw' : mode);
    setFundAmt('');
    setFundWalletId(wallets[0]?.id ?? '');
  };

  const handleContributeGoal = () => {
    if (!fundGoal) return;
    const amt = parseFloat(fundAmt.replace(/,/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      triggerFeedback({
        title: fundMode === 'withdraw' ? 'Enter an amount to withdraw' : 'Enter an amount to add',
        kind: 'warning',
      });
      return;
    }
    if (fundMode === 'withdraw') {
      if (amt > fundGoal.saved) {
        triggerFeedback({
          title: 'Not enough saved',
          subtitle: `${peso(fundGoal.saved)} available in ${fundGoal.name}`,
          kind: 'warning',
        });
        return;
      }
      withdrawGoal(fundGoal.id, amt, fundWalletId || undefined);
    } else {
      const remaining = Math.max(0, fundGoal.target - fundGoal.saved);
      if (remaining <= 0) {
        triggerFeedback({ title: 'Goal already fully funded', subtitle: fundGoal.name, kind: 'info' });
        return;
      }
      if (amt > remaining) {
        triggerFeedback({
          title: 'More than remaining target',
          subtitle: `${peso(remaining)} left to reach ${fundGoal.name}`,
          kind: 'warning',
        });
        return;
      }
      contributeGoal(fundGoal.id, amt, fundWalletId || undefined);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setFundAmt('');
    setFundGoal(null);
  };

  const fundHistory = useMemo(
    () => (fundGoal ? goalContributions.filter((c) => c.goalId === fundGoal.id).slice(0, 8) : []),
    [fundGoal, goalContributions],
  );

  const fundAmount = parseFloat(fundAmt.replace(/,/g, '')) || 0;
  const fundRemaining = fundGoal ? Math.max(0, fundGoal.target - fundGoal.saved) : 0;
  const fundOverSaved = fundMode === 'withdraw' && !!fundGoal && fundAmount > fundGoal.saved;
  const fundOverTarget = fundMode === 'contribute' && !!fundGoal && fundAmount > fundRemaining;
  const fundCanSubmit = fundAmount > 0 && !fundOverSaved && !fundOverTarget;
  const fundPresets = useMemo(() => {
    if (fundMode === 'withdraw' && fundGoal) {
      const max = fundGoal.saved;
      return Array.from(new Set([100, 500, 1000, max].filter((a) => a > 0 && a <= max))).sort(
        (a, b) => a - b,
      );
    }
    if (fundGoal) {
      const remaining = Math.max(0, fundGoal.target - fundGoal.saved);
      return Array.from(
        new Set([...CONTRIBUTE_PRESETS.filter((a) => a < remaining), remaining].filter((a) => a > 0)),
      ).sort((a, b) => a - b);
    }
    return CONTRIBUTE_PRESETS;
  }, [fundMode, fundGoal]);

  const activeTheme = CARD_THEMES[profile.cardTheme || 'obsidian'] ?? CARD_THEMES.obsidian;
  const displayName = profile.name?.trim() || 'Your Profile';
  const displayHandle = profile.handle?.trim() ? `@${profile.handle.replace(/^@+/, '')}` : '@member';
  const displayBio = profile.bio?.trim() || 'Add a bio in Edit profile';
  const displayGoal = profile.primaryGoal?.trim();
  const userHighlights = profile.highlights ?? [];

  const cardLast4 = useMemo(() => {
    const seed = profile.handle?.trim() || profile.name?.trim() || 'eggy';
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
    }
    return String(1000 + (hash % 9000));
  }, [profile.handle, profile.name]);

  // Dynamic lens hero display
  const lensContent = useMemo(() => {
    if (cardLens === 'month') {
      return {
        eyebrow: 'Spent this month',
        value: peso(monthStats.spent),
        caption: `In ${peso(monthStats.received)} · ${monthStats.count} ${monthStats.count === 1 ? 'entry' : 'entries'} this month`,
      };
    }
    if (cardLens === 'budget') {
      if (effectiveMonthlyBudget <= 0 || monthlyLeft === null) {
        return {
          eyebrow: 'Monthly budget',
          value: 'Not set',
          caption: 'Set a budget in Edit profile to track your pace',
        };
      }
      return {
        eyebrow: monthlyLeft < 0 ? 'Over budget' : 'Budget left',
        value: `${monthlyLeft < 0 ? '-' : ''}${peso(Math.abs(monthlyLeft))}`,
        caption:
          monthlyLeft < 0
            ? `Spent ${peso(monthStats.spent)} of ${peso(effectiveMonthlyBudget)} this month`
            : `${peso(dailySafePace ?? 0)}/day safe pace · ${monthStats.daysLeft}d left`,
      };
    }
    return {
      eyebrow: 'Total balance',
      value: peso(netBalance),
      caption: displayBio,
    };
  }, [cardLens, monthStats, effectiveMonthlyBudget, monthlyLeft, dailySafePace, netBalance, displayBio]);

  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.min(Math.max(windowWidth - 40, 260), 420);
  const cardFit = Math.min(1, Math.max(0.84, cardWidth / 350));
  const cardHeight = Math.max(236, Math.min(286, Math.round(cardWidth / 1.4)));
  const cardPadH = Math.max(14, Math.round(18 * cardFit));
  const cardPadV = Math.max(12, Math.round(14 * cardFit));
  const cardValueFont = Math.max(27, Math.round(34 * cardFit));
  const cardNameFont = Math.max(16, Math.round(19 * cardFit));
  const cardWordmarkFont = Math.max(14, Math.round(16 * cardFit));

  return (
    <View style={[styles.root, { backgroundColor: C.bg }]}>
      {/* Hidden Web File Input (always mounted for instant photo upload from card or editor) */}
      {Platform.OS === 'web'
        ? React.createElement('input', {
            ref: webFileInputRef,
            type: 'file',
            accept: 'image/*',
            onChange: handleWebFileChange,
            style: { display: 'none' },
            'aria-label': 'Upload profile photo',
          })
        : null}

      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <Pressable onPress={onOpenSettings} style={styles.gearBtn} hitSlop={8} accessibilityLabel="Settings">
          <ArepIcon name="settings" size={20} color={C.ink} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 82 + insets.bottom }]}
      >
        {/* Interactive 3D Flippable Virtual Member Card */}
        <View style={styles.cardStage}>
          {Platform.OS === 'web' ? (
            <View pointerEvents="none" style={[styles.cardGlow, { backgroundColor: activeTheme.shadow }]} />
          ) : null}

          {/* ── FRONT FACE ───────────────────────────────────────────────── */}
          <Animated.View
            pointerEvents={isFlipped ? 'none' : 'auto'}
            style={[
              styles.virtualCard,
              styles.cardFaceFront,
              {
                height: cardHeight,
                backgroundColor: activeTheme.bg,
                borderColor: activeTheme.border,
                zIndex: isFlipped ? 1 : 2,
                opacity: frontOpacity,
                transform: [{ perspective: 1100 }, { rotateY: frontRotateY }, { scale: cardScale }],
                ...(Platform.OS === 'web'
                  ? ({ boxShadow: `0 18px 40px ${activeTheme.shadow}` } as any)
                  : {
                      shadowColor: activeTheme.shadow,
                      shadowOffset: { width: 0, height: 12 },
                      shadowOpacity: 0.45,
                      shadowRadius: 22,
                      elevation: 9,
                    }),
              },
            ]}
          >
            <LinearGradient
              colors={activeTheme.body}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <CardGuilloche color={activeTheme.pattern} accent={activeTheme.accent} />
            <LinearGradient
              colors={[activeTheme.gloss, 'rgba(255, 255, 255, 0)'] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.cardSweep,
                { opacity: sweepOpacity, transform: [{ translateX: sweepTranslate }, { rotate: '18deg' }] },
              ]}
            >
              <LinearGradient
                colors={['rgba(255, 255, 255, 0)', activeTheme.sweep, 'rgba(255, 255, 255, 0)'] as const}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(0, 0, 0, 0)', activeTheme.edgeDark] as const}
              start={{ x: 0, y: 0.55 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={[styles.cardBevel, { borderColor: activeTheme.edgeLight }]} />

            <Pressable
              onPress={toggleCardFlip}
              style={[styles.cardInner, { paddingHorizontal: cardPadH, paddingVertical: cardPadV }]}
              accessibilityLabel="Flip virtual profile card"
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardIdLeft}>
                  <View
                    style={[
                      styles.avatarRing,
                      { borderColor: activeTheme.accent, backgroundColor: activeTheme.surface },
                    ]}
                  >
                    {profile.photoUri ? (
                      <Image
                        source={{ uri: profile.photoUri }}
                        style={styles.cardAvatarImg}
                        resizeMode="cover"
                        accessibilityLabel="Profile photo"
                      />
                    ) : (
                      <EggyAvatar pet={profile.pet} bgId={profile.avatarId || 'shiba'} size={42} />
                    )}
                  </View>

                  <View style={styles.cardNameCol}>
                    <Text
                      style={[
                        styles.cardDisplayName,
                        {
                          color: activeTheme.ink,
                          fontSize: cardNameFont,
                          lineHeight: Math.round(cardNameFont * 1.2),
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {displayName}
                    </Text>
                    <Text style={[styles.cardHandle, { color: activeTheme.muted }]} numberOfLines={1}>
                      {displayHandle}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardBrandRight}>
                  <Text
                    style={[
                      styles.cardWordmark,
                      {
                        color: activeTheme.ink,
                        fontSize: cardWordmarkFont,
                        lineHeight: Math.round(cardWordmarkFont * 1.18),
                      },
                    ]}
                  >
                    eggy<Text style={{ color: activeTheme.accent }}>.</Text>
                  </Text>
                  <CardChipMark theme={activeTheme} />
                </View>
              </View>

              <View
                style={[
                  styles.lensTrack,
                  { backgroundColor: activeTheme.surface, borderColor: activeTheme.line },
                ]}
              >
                {([
                  ['balance', 'Balance'],
                  ['month', 'Month'],
                  ['budget', 'Budget'],
                ] as const).map(([id, lbl]) => {
                  const on = cardLens === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        markNestedPress();
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setCardLens(id);
                      }}
                      style={[styles.lensBtn, on && { backgroundColor: activeTheme.lensActiveBg }]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                    >
                      <Text
                        style={[
                          styles.lensTxt,
                          { color: on ? activeTheme.lensActiveInk : activeTheme.muted },
                        ]}
                        numberOfLines={1}
                      >
                        {lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.heroMetricBlock}>
                <Text style={[styles.heroEyebrow, { color: activeTheme.muted }]} numberOfLines={1}>
                  {lensContent.eyebrow}
                </Text>
                <Text
                  style={[
                    styles.heroValue,
                    TABULAR,
                    {
                      color: activeTheme.ink,
                      fontSize: cardValueFont,
                      lineHeight: Math.round(cardValueFont * 1.12),
                    },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {lensContent.value}
                </Text>
                <Text style={[styles.heroCaption, { color: activeTheme.inkSub }]} numberOfLines={1}>
                  {lensContent.caption}
                </Text>
              </View>

              <View style={styles.cardBottomRow}>
                <Text style={[styles.cardMemberMeta, { color: activeTheme.muted }]} numberOfLines={1}>
                  Member · •••• {cardLast4}
                </Text>
                <View style={[styles.cardLevelPill, { backgroundColor: activeTheme.surface, borderColor: activeTheme.line }]}>
                  <Text style={[styles.cardLevelTxt, TABULAR, { color: activeTheme.accent }]}>
                    {petProgress.stage.badge} Lv {petProgress.level} · {petProgress.stage.name}
                  </Text>
                </View>
              </View>
            </Pressable>
          </Animated.View>

          {/* ── BACK FACE ────────────────────────────────────────────────── */}
          <Animated.View
            pointerEvents={isFlipped ? 'auto' : 'none'}
            style={[
              styles.virtualCard,
              styles.cardFaceBack,
              {
                height: cardHeight,
                backgroundColor: activeTheme.bg,
                borderColor: activeTheme.border,
                zIndex: isFlipped ? 2 : 1,
                opacity: backOpacity,
                transform: [{ perspective: 1100 }, { rotateY: backRotateY }, { scale: cardScale }],
                ...(Platform.OS === 'web'
                  ? ({ boxShadow: `0 18px 40px ${activeTheme.shadow}` } as any)
                  : {
                      shadowColor: activeTheme.shadow,
                      shadowOffset: { width: 0, height: 12 },
                      shadowOpacity: 0.45,
                      shadowRadius: 22,
                      elevation: 9,
                    }),
              },
            ]}
          >
            <LinearGradient
              colors={activeTheme.body}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <CardGuilloche color={activeTheme.pattern} accent={activeTheme.accent} />
            <LinearGradient
              colors={[activeTheme.gloss, 'rgba(255, 255, 255, 0)'] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.cardSweep,
                { opacity: sweepOpacity, transform: [{ translateX: sweepTranslate }, { rotate: '18deg' }] },
              ]}
            >
              <LinearGradient
                colors={['rgba(255, 255, 255, 0)', activeTheme.sweep, 'rgba(255, 255, 255, 0)'] as const}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(0, 0, 0, 0)', activeTheme.edgeDark] as const}
              start={{ x: 0, y: 0.55 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={[styles.cardBevel, { borderColor: activeTheme.edgeLight }]} />

            <Pressable
              onPress={flipFront}
              style={styles.cardBackPress}
              accessibilityRole="button"
              accessibilityLabel="Flip card back to front"
            >
            <View style={[styles.magStripe, { backgroundColor: activeTheme.stripeBg }]}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.14)', 'rgba(255, 255, 255, 0)', 'rgba(0, 0, 0, 0.35)'] as const}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <Text style={[styles.magStripeBrand, { color: activeTheme.stripeInk }]}>
                eggy<Text style={{ color: activeTheme.accent }}>.</Text>
              </Text>
            </View>

            <View
              style={[
                styles.cardBackBody,
                { paddingHorizontal: cardPadH, paddingBottom: cardPadV },
              ]}
            >
              <View style={styles.backBioBlock}>
                <View style={styles.backBioHead}>
                  <Text style={[styles.backKicker, TABULAR, { color: activeTheme.muted }]} numberOfLines={1}>
                    Lv {petProgress.level} · {petProgress.stage.name} · {earnedCharmsCount}/{petCharms.length} Charms
                  </Text>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handlePickPhoto();
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={profile.photoUri ? 'Change profile photo' : 'Upload profile photo'}
                  >
                    <Text style={[styles.backPhotoLink, { color: activeTheme.accent }]}>
                      {profile.photoUri ? 'Change photo' : 'Add photo'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={[styles.backBioText, { color: activeTheme.ink }]} numberOfLines={2}>
                  {displayBio}
                  {displayGoal && displayGoal.toLowerCase() !== displayBio.toLowerCase()
                    ? ` · Goal: ${displayGoal}`
                    : ''}
                </Text>
              </View>

              <View
                style={[
                  styles.backStatsBox,
                  { backgroundColor: activeTheme.surface, borderColor: activeTheme.line },
                ]}
              >
                <View style={styles.backStatCol}>
                  <Text style={[styles.backStatVal, TABULAR, { color: activeTheme.ink }]}>
                    {transactions.length}
                  </Text>
                  <Text style={[styles.backStatLbl, { color: activeTheme.muted }]}>Entries</Text>
                </View>

                <View style={[styles.backStatDiv, { backgroundColor: activeTheme.line }]} />

                <View style={styles.backStatCol}>
                  <Text
                    style={[
                      styles.backStatVal,
                      TABULAR,
                      {
                        color:
                          monthlyLeft !== null && monthlyLeft < 0
                            ? '#F87171'
                            : dailySafePace !== null
                              ? activeTheme.accent
                              : activeTheme.ink,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {dailySafePace !== null
                      ? `${compactPeso(dailySafePace)}/d`
                      : effectiveMonthlyBudget > 0
                        ? 'Over'
                        : 'No limit'}
                  </Text>
                  <Text style={[styles.backStatLbl, { color: activeTheme.muted }]}>
                    {effectiveMonthlyBudget > 0 ? 'Safe pace' : 'Budget'}
                  </Text>
                </View>

                <View style={[styles.backStatDiv, { backgroundColor: activeTheme.line }]} />

                <View style={styles.backStatCol}>
                  <Text style={[styles.backStatVal, TABULAR, { color: activeTheme.ink }]}>
                    {ach.earnedCount}/{ach.list.length}
                  </Text>
                  <Text style={[styles.backStatLbl, { color: activeTheme.muted }]}>Badges</Text>
                </View>
              </View>

              <View style={styles.backActionsRow}>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    openEditor();
                  }}
                  style={({ pressed }) => [
                    styles.backActionPrimary,
                    { backgroundColor: activeTheme.accent },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Edit profile"
                >
                  <Text
                    style={[
                      styles.backActionPrimaryTxt,
                      { color: activeTheme.isLight ? '#FFFFFF' : '#061A12' },
                    ]}
                  >
                    Edit profile
                  </Text>
                </Pressable>

                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    onCustomizePet();
                  }}
                  style={({ pressed }) => [
                    styles.backActionSecondary,
                    { backgroundColor: activeTheme.surface, borderColor: activeTheme.line },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Customize Eggy"
                >
                  <Text style={[styles.backActionSecondaryTxt, { color: activeTheme.ink }]} numberOfLines={1}>
                    Customize
                  </Text>
                </Pressable>

              </View>
            </View>
            </Pressable>
          </Animated.View>
        </View>

        {/* Eggy Almanac Launch Card (visible after Christmas, or anytime for owner) */}
        {onOpenWrapped && (() => {
          const now = new Date();
          const m = now.getMonth();
          const d = now.getDate();
          const isPostChristmas = (m === 11 && d >= 26) || (m === 0 && d <= 7);
          const normName = (profile.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const normHandle = (profile.handle || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const isOwner = normName === 'paulvanessramos' && normHandle === 'salieri';
          if (!isPostChristmas && !isOwner) return null;
          return (
            <Pressable
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                playSound('wrappedOpen');
                onOpenWrapped();
              }}
              style={({ pressed }) => [
                styles.unscrambledRow,
                { borderColor: C.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open Eggy Unscrambled"
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.unscrambledTitle, { color: C.ink }]}>Eggy Unscrambled</Text>
                <Text style={[styles.unscrambledSub, { color: C.ink2 }]}>{now.getFullYear()} in focus</Text>
              </View>
              <Text style={[styles.unscrambledLink, { color: C.accentDeep }]}>Open →</Text>
            </Pressable>
          );
        })()}

        {/* Interactive Savings Goals Section */}
        <View style={styles.section}>
          <View style={styles.secHeader}>
            <View style={styles.secTitleWrap}>
              <Text style={styles.secTitle} numberOfLines={1}>Savings Goals</Text>
              <Text style={styles.secSub}>Set targets and fund them from any account</Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                openNewGoal();
              }}
              style={({ pressed }) => [styles.addTagBtn, { backgroundColor: C.accentTint }, pressed && styles.pressed]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="New savings goal"
            >
              <Text style={[styles.addTagTxt, { color: C.accentDeep }]}>+ New goal</Text>
            </Pressable>
          </View>

          {goals.length === 0 ? (
            <Pressable
              onPress={() => openNewGoal()}
              style={({ pressed }) => [styles.emptyTextCard, pressed && styles.emptyTextCardPressed]}
              accessibilityRole="button"
            >
              <Text style={styles.emptyCardTitle}>Start a savings goal</Text>
              <Text style={styles.emptyCardSub}>
                Track an emergency fund, new laptop, or travel target with live progress bars.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.goalList}>
              {goals.map((g) => {
                const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
                const remaining = Math.max(0, g.target - g.saved);
                return (
                  <View key={g.id} style={styles.goalCard}>
                    <View style={styles.goalTopRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.goalName} numberOfLines={1}>
                          {g.name}
                        </Text>
                        <Text style={[styles.goalAmounts, TABULAR]}>
                          {peso(g.saved)} <Text style={styles.goalTargetMuted}>of {peso(g.target)}</Text>
                        </Text>
                      </View>
                      <Text style={[styles.goalPct, TABULAR, { color: C.accentDeep }]}>{pct}%</Text>
                    </View>

                    <View style={[styles.goalTrack, { backgroundColor: C.recessed }]}>
                      <View style={[styles.goalFill, { width: `${pct}%`, backgroundColor: C.accent }]} />
                    </View>

                    <View style={styles.goalFootRow}>
                      <Text style={[styles.goalRemTxt, TABULAR]}>
                        {remaining > 0 ? `${peso(remaining)} to go` : 'Goal reached'}
                      </Text>
                      <View style={styles.goalActions}>
                        <Pressable
                          onPress={() => openGoalFund(g, 'contribute')}
                          style={({ pressed }) => [
                            styles.goalAddBtn,
                            { backgroundColor: C.accentTint },
                            pressed && styles.pressed,
                          ]}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel={`Add money to ${g.name}`}
                        >
                          <Text style={[styles.goalAddTxt, { color: C.accentDeep }]}>+ Add ₱</Text>
                        </Pressable>
                        {g.saved > 0 && (
                          <Pressable
                            onPress={() => openGoalFund(g, 'withdraw')}
                            hitSlop={6}
                            style={({ pressed }) => pressed && styles.pressed}
                            accessibilityRole="button"
                            accessibilityLabel={`Withdraw from ${g.name}`}
                          >
                            <Text style={[styles.goalWithdrawTxt, { color: C.info }]}>Withdraw</Text>
                          </Pressable>
                        )}
                        <Pressable
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            if (confirmGoalId === g.id) {
                              deleteGoal(g.id);
                              setConfirmGoalId(null);
                            } else {
                              setConfirmGoalId(g.id);
                            }
                          }}
                          hitSlop={8}
                          style={({ pressed }) => pressed && styles.pressed}
                          accessibilityRole="button"
                          accessibilityLabel={confirmGoalId === g.id ? `Confirm remove ${g.name}` : `Remove ${g.name}`}
                        >
                          <Text
                            style={[
                              styles.goalRemoveTxt,
                              confirmGoalId === g.id && [styles.goalRemoveConfirm, { color: C.danger }],
                            ]}
                          >
                            {confirmGoalId === g.id ? 'Tap again' : 'Remove'}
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

        {/* Personal Highlights — Clean Typography-First */}
        <View style={styles.section}>
          <View style={styles.secHeader}>
            <View style={styles.secTitleWrap}>
              <Text style={styles.secTitle} numberOfLines={1}>Personal Highlights</Text>
              <Text style={styles.secSub}>Short reminders & priorities you care about</Text>
            </View>
            <Pressable
              onPress={() => setAddingHighlight((v) => !v)}
              style={({ pressed }) => [styles.addTagBtn, { backgroundColor: C.accentTint }, pressed && styles.pressed]}
              hitSlop={6}
              accessibilityRole="button"
            >
              <Text style={[styles.addTagTxt, { color: C.accentDeep }]}>{addingHighlight ? 'Cancel' : '+ Add'}</Text>
            </Pressable>
          </View>

          {addingHighlight && (
            <View style={styles.highlightComposer}>
              <TextInput
                value={highlightInput}
                onChangeText={setHighlightInput}
                placeholder='e.g. "Emergency fund first" or "Coffee budget"'
                placeholderTextColor={C.ink3}
                style={[styles.highlightInput, webNoOutline]}
                onSubmitEditing={handleAddHighlight}
                returnKeyType="done"
                autoFocus
              />
              <Pressable
                onPress={handleAddHighlight}
                style={({ pressed }) => [
                  styles.highlightSaveBtn,
                  { backgroundColor: primaryBtnBg },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.highlightSaveTxt}>Save</Text>
              </Pressable>
            </View>
          )}

          {userHighlights.length === 0 ? (
            <Pressable
              onPress={() => setAddingHighlight(true)}
              style={({ pressed }) => [styles.emptyTextCard, pressed && styles.emptyTextCardPressed]}
              accessibilityRole="button"
            >
              <Text style={styles.emptyCardTitle}>Pin a personal money focus</Text>
              <Text style={styles.emptyCardSub}>
                Add short reminders like "Emergency fund first" or "Cook dinner on weekdays".
              </Text>
            </Pressable>
          ) : (
            <View style={styles.highlightList}>
              {userHighlights.map((note) => (
                <View key={note} style={styles.highlightChip}>
                  <Text style={styles.highlightChipTxt}>{note}</Text>
                  <Pressable
                    onPress={() => handleRemoveHighlight(note)}
                    hitSlop={8}
                    style={({ pressed }) => pressed && styles.pressed}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${note}`}
                  >
                    <ArepIcon name="close" size={13} color={C.ink3} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Pinned Showcase (if user has unlocked achievements) */}
        {pinnedList.length > 0 && (
          <View style={styles.section}>
            <View style={styles.secHeader}>
              <Text style={styles.secTitle} numberOfLines={1}>Pinned Showcase</Text>
              <Text style={styles.secCount}>{pinnedList.length} / 3 pinned</Text>
            </View>
            <View style={styles.showcaseRow}>
              {pinnedList.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedBadgeId(b.id);
                  }}
                  style={({ pressed }) => [styles.showcaseTile, pressed && styles.showcaseTilePressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.title} badge`}
                >
                  <BadgeMedal tier={b.tier} shape={b.shape} earned={b.unlocked} size={42} />
                  <Text style={styles.badgeName} numberOfLines={1}>
                    {b.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* Upgraded 24 Achievements Collection */}
        <View style={styles.section}>
          <View style={styles.secHeader}>
            <View style={styles.secTitleWrap}>
              <Text style={styles.secTitle} numberOfLines={1}>Achievements</Text>
              <Text style={styles.secSub}>
                {ach.earnedCount} of {ach.list.length} unlocked · tap one to pin
              </Text>
            </View>
            <Text style={[styles.secCount, TABULAR]}>Level {ach.level}</Text>
          </View>

          {/* Clean Underline Status Filter Strip (All | Unlocked | Locked) */}
          <View style={styles.statusTabs}>
            {([
              ['all', `All (${ach.list.length})`],
              ['unlocked', `Unlocked (${ach.earnedCount})`],
              ['locked', `Locked (${ach.list.length - ach.earnedCount})`],
            ] as const).map(([id, lbl]) => {
              const on = achStatus === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setAchStatus(id);
                  }}
                  style={[styles.statusTab, on && { borderBottomColor: C.accent }]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.statusTabTxt, on && styles.statusTabTxtOn]}>{lbl}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Subtle Category Filter Links */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catFilterRow}
          >
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setAchCategory('all');
              }}
              style={styles.catFilterBtn}
              accessibilityRole="button"
              accessibilityState={{ selected: achCategory === 'all' }}
            >
              <Text
                style={[
                  styles.catFilterTxt,
                  achCategory === 'all' && [styles.catFilterTxtOn, { color: C.accentDeep }],
                ]}
              >
                All categories
              </Text>
            </Pressable>
            {ACHIEVEMENT_CATEGORIES.map((cat) => {
              const on = achCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setAchCategory(on ? 'all' : cat.id);
                  }}
                  style={styles.catFilterBtn}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.catFilterTxt, on && [styles.catFilterTxtOn, { color: C.accentDeep }]]}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedBadge && (
            <View style={styles.badgeDetailBanner}>
              <BadgeMedal tier={selectedBadge.tier} shape={selectedBadge.shape} earned={selectedBadge.unlocked} size={42} />
              <View style={{ flex: 1 }}>
                <View style={styles.badgeDetailTitleRow}>
                  <Text style={styles.badgeDetailTitle}>{selectedBadge.title}</Text>
                  <Text
                    style={[
                      styles.badgeDetailState,
                      TABULAR,
                      { color: selectedBadge.unlocked ? C.accentDeep : C.ink3 },
                    ]}
                  >
                    {selectedBadge.unlocked ? 'Unlocked' : selectedBadge.progressLabel}
                  </Text>
                </View>
                <Text style={styles.badgeDetailCat}>{CATEGORY_LABEL_MAP[selectedBadge.category]}</Text>
                <Text style={styles.badgeDetailDesc}>{selectedBadge.desc}</Text>
                {!selectedBadge.unlocked && (
                  <View style={[styles.detailProgressTrack, { backgroundColor: C.recessed }]}>
                    <View
                      style={[
                        styles.detailProgressFill,
                        {
                          width: `${Math.min(100, Math.round((selectedBadge.progress / Math.max(1, selectedBadge.target)) * 100))}%`,
                          backgroundColor: C.accent,
                        },
                      ]}
                    />
                  </View>
                )}
                {selectedBadge.unlocked && (
                  <Pressable
                    onPress={() => {
                      const wasPinned = (profile.pinnedBadges ?? []).includes(selectedBadge.id);
                      togglePinnedBadge(selectedBadge.id);
                      Haptics.selectionAsync().catch(() => {});
                      triggerFeedback({
                        title: wasPinned ? `Unpinned ${selectedBadge.title}` : `Pinned ${selectedBadge.title}`,
                        kind: wasPinned ? 'info' : 'success',
                      });
                    }}
                    style={({ pressed }) => [
                      styles.badgePinBtn,
                      { backgroundColor: invertedPillBg },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.badgePinBtnTxt, { color: invertedPillInk }]}>
                      {(profile.pinnedBadges ?? []).includes(selectedBadge.id)
                        ? 'Remove from showcase'
                        : 'Pin to showcase'}
                    </Text>
                  </Pressable>
                )}
              </View>
              <Pressable onPress={() => setSelectedBadgeId(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close badge details">
                <ArepIcon name="close" size={16} color={C.ink3} />
              </Pressable>
            </View>
          )}

          {filteredAchievements.length === 0 ? (
            <View style={styles.emptyAchBox}>
              <Text style={styles.emptyAchTxt}>
                {achStatus === 'unlocked'
                  ? 'No achievements unlocked in this view yet — keep logging and tapping Eggy!'
                  : 'All achievements in this category are unlocked.'}
              </Text>
            </View>
          ) : (
            <View style={styles.achGrid}>
              {filteredAchievements.map((b) => {
                const isPinned = (profile.pinnedBadges ?? []).includes(b.id);
                const isSelected = selectedBadgeId === b.id;
                const pct = Math.min(100, Math.round((b.progress / Math.max(1, b.target)) * 100));
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedBadgeId(isSelected ? null : b.id);
                    }}
                    style={({ pressed }) => [
                      styles.achCard,
                      b.unlocked
                        ? {
                            backgroundColor: darkMode ? C.accentTint : '#F3FBF7',
                            borderColor: darkMode ? '#1F4B38' : '#CBEFD9',
                          }
                        : {
                            backgroundColor: C.surface,
                            borderColor: C.border,
                          },
                      isSelected && { borderColor: C.accent },
                      pressed && styles.achCardPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${b.title}. ${b.unlocked ? 'Unlocked' : b.progressLabel}`}
                  >
                    <View style={styles.achCardTop}>
                      <BadgeMedal tier={b.tier} shape={b.shape} earned={b.unlocked} size={36} />
                      {isPinned && b.unlocked ? (
                        <View style={[styles.pinDot, { backgroundColor: C.accent }]} />
                      ) : !b.unlocked ? (
                        <ArepIcon name="lock" size={12} color={C.ink3} />
                      ) : null}
                    </View>

                    <Text style={[styles.achTitle, !b.unlocked && { color: C.ink2 }]} numberOfLines={1}>
                      {b.title}
                    </Text>
                    <Text style={styles.achDesc} numberOfLines={2}>
                      {b.desc}
                    </Text>

                    {b.unlocked ? (
                      <Text style={[styles.achUnlockedLbl, { color: C.accentDeep }]}>Unlocked</Text>
                    ) : (
                      <View style={styles.achProgWrap}>
                        <View style={[styles.achProgTrack, { backgroundColor: C.recessed }]}>
                          <View style={[styles.achProgFill, { width: `${pct}%`, backgroundColor: C.accent }]} />
                        </View>
                        <Text style={[styles.achProgLbl, TABULAR]}>{b.progressLabel}</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Footer links: Credits & Terms */}
        <View style={styles.footerLinks}>
          <Pressable
            onPress={onOpenCredits}
            style={({ pressed }) => [styles.footerBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.footerBtnTxt}>About & Credits</Text>
          </Pressable>
          <Pressable
            onPress={onOpenTerms}
            style={({ pressed }) => [styles.footerBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.footerBtnTxt}>Terms & Privacy</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Create New Goal Sheet */}
      <Sheet
        visible={newGoalOpen}
        onClose={() => setNewGoalOpen(false)}
        title="New savings goal"
        subtitle="Set a target and track your progress"
      >
        <Text style={styles.fKicker}>QUICK IDEAS</Text>
        <View style={styles.ideaRow}>
          {GOAL_SUGGESTIONS.map((idea) => {
            const on = gName.trim().toLowerCase() === idea.toLowerCase();
            return (
              <Pressable
                key={idea}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setGName(idea);
                }}
                style={[
                  styles.ideaChip,
                  on && { backgroundColor: C.accentTint, borderColor: C.accent },
                ]}
              >
                <Text style={[styles.ideaTxt, on && { color: C.accentDeep }]}>{idea}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.fKicker}>GOAL NAME</Text>
        <TextInput
          value={gName}
          onChangeText={setGName}
          placeholder="e.g. Emergency Fund"
          placeholderTextColor={C.ink3}
          style={[styles.input, webNoOutline]}
        />

        <View style={styles.rowTwo}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fKicker}>TARGET AMOUNT (₱)</Text>
            <TextInput
              value={gTarget}
              onChangeText={setGTarget}
              keyboardType="decimal-pad"
              placeholder="20000"
              placeholderTextColor={C.ink3}
              style={[styles.input, TABULAR, webNoOutline]}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fKicker}>STARTING SAVED (₱)</Text>
            <TextInput
              value={gInitial}
              onChangeText={setGInitial}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={C.ink3}
              style={[styles.input, TABULAR, webNoOutline]}
            />
          </View>
        </View>

        {wallets.length > 0 && (
          <>
            <Text style={styles.fKicker}>DEDUCT STARTING SAVED FROM</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletPickRow}>
              <Pressable
                onPress={() => setGWalletId('')}
                style={[
                  styles.walletPickBtn,
                  gWalletId === '' && { backgroundColor: C.accentTint, borderColor: C.accent },
                ]}
              >
                <Text style={[styles.walletPickTxt, gWalletId === '' && { fontFamily: F.bold, color: C.accentDeep }]}>
                  Don't deduct
                </Text>
              </Pressable>
              {wallets.map((w) => {
                const on = gWalletId === w.id;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setGWalletId(w.id)}
                    style={[
                      styles.walletPickBtn,
                      on && { backgroundColor: C.accentTint, borderColor: C.accent },
                    ]}
                  >
                    <BankLogo name={w.name} color={w.color} size={18} rounded={5} />
                    <Text style={[styles.walletPickTxt, on && { fontFamily: F.bold, color: C.accentDeep }]}>
                      {w.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}

        <Pressable onPress={handleCreateGoal} style={[styles.saveBtn, { backgroundColor: primaryBtnBg }]}>
          <Text style={styles.saveBtnTxt}>Create goal</Text>
        </Pressable>
      </Sheet>

      {/* Contribute to Goal Sheet */}
      <Sheet
        visible={!!fundGoal}
        onClose={() => setFundGoal(null)}
        title={
          fundGoal
            ? fundMode === 'withdraw'
              ? `Withdraw from ${fundGoal.name}`
              : `Add to ${fundGoal.name}`
            : 'Savings goal'
        }
        subtitle={
          fundGoal
            ? `${peso(fundGoal.saved)} saved of ${peso(fundGoal.target)}`
            : undefined
        }
        footer={
          <Pressable
            onPress={handleContributeGoal}
            disabled={!fundCanSubmit}
            accessibilityState={{ disabled: !fundCanSubmit }}
            style={[
              styles.saveBtn,
              { backgroundColor: fundCanSubmit ? primaryBtnBg : C.recessed },
            ]}
          >
            <Text style={[styles.saveBtnTxt, !fundCanSubmit && styles.saveBtnTxtDisabled]}>
              {fundMode === 'withdraw'
                ? fundOverSaved
                  ? 'Amount exceeds saved'
                  : fundAmount > 0
                    ? `Withdraw ${peso(fundAmount)}`
                    : 'Withdraw from goal'
                : fundOverTarget
                  ? 'Amount exceeds remaining target'
                  : fundAmount > 0
                    ? `Add ${peso(fundAmount)} to goal`
                    : 'Add contribution'}
            </Text>
          </Pressable>
        }
      >
        <View style={styles.goalModeRow}>
          {(['contribute', 'withdraw'] as const).map((mode) => {
            const on = fundMode === mode;
            const disabled =
              (mode === 'withdraw' && (fundGoal?.saved ?? 0) <= 0) ||
              (mode === 'contribute' && fundRemaining <= 0);
            return (
              <Pressable
                key={mode}
                onPress={() => {
                  if (disabled || mode === fundMode) return;
                  Haptics.selectionAsync().catch(() => {});
                  setFundAmt('');
                  setFundMode(mode);
                }}
                style={[
                  styles.goalModeBtn,
                  on && { backgroundColor: invertedPillBg },
                  disabled && { opacity: 0.4 },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on, disabled }}
              >
                <Text style={[styles.goalModeTxt, on && { color: invertedPillInk }]}>
                  {mode === 'contribute' ? 'Add money' : 'Withdraw'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.fKicker}>AMOUNT (₱)</Text>
        <TextInput
          value={fundAmt}
          onChangeText={setFundAmt}
          keyboardType="decimal-pad"
          placeholder={fundMode === 'withdraw' ? '200' : '500'}
          placeholderTextColor={C.ink3}
          style={[styles.input, TABULAR, webNoOutline]}
          autoFocus
        />

        <View style={styles.ideaRow}>
          {fundPresets.map((amt) => {
            const all = fundMode === 'withdraw' && amt === fundGoal?.saved;
            return (
              <Pressable
                key={amt}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  const cur = parseFloat(fundAmt.replace(/,/g, '')) || 0;
                  const cap =
                    fundMode === 'withdraw'
                      ? fundGoal?.saved ?? 0
                      : fundRemaining;
                  const next = Math.min(cap, cur + amt);
                  setFundAmt(next > 0 ? String(next) : '');
                }}
                style={styles.ideaChip}
              >
                <Text style={[styles.ideaTxt, TABULAR]}>
                  {all ? `All ${peso(amt)}` : fundMode === 'withdraw' ? peso(amt) : `+${peso(amt)}`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {wallets.length > 0 && (
          <>
            <Text style={styles.fKicker}>
              {fundMode === 'withdraw' ? 'DEPOSIT TO ACCOUNT (OPTIONAL)' : 'DEDUCT FROM ACCOUNT (OPTIONAL)'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletPickRow}>
              <Pressable
                onPress={() => setFundWalletId('')}
                style={[
                  styles.walletPickBtn,
                  fundWalletId === '' && { backgroundColor: C.accentTint, borderColor: C.accent },
                ]}
              >
                <Text
                  style={[
                    styles.walletPickTxt,
                    fundWalletId === '' && { fontFamily: F.bold, color: C.accentDeep },
                  ]}
                >
                  {fundMode === 'withdraw' ? "Don't deposit" : "Don't deduct"}
                </Text>
              </Pressable>
              {wallets.map((w) => {
                const on = fundWalletId === w.id;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setFundWalletId(w.id)}
                    style={[
                      styles.walletPickBtn,
                      on && { backgroundColor: C.accentTint, borderColor: C.accent },
                    ]}
                  >
                    <BankLogo name={w.name} color={w.color} size={18} rounded={5} />
                    <Text style={[styles.walletPickTxt, on && { fontFamily: F.bold, color: C.accentDeep }]}>
                      {w.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}

        {fundHistory.length > 0 && (
          <>
            <Text style={styles.fKicker}>RECENT ACTIVITY</Text>
            <View style={styles.goalHistory}>
              {fundHistory.map((c, idx) => {
                const w = wallets.find((x) => x.id === c.walletId);
                return (
                  <View key={c.id} style={[styles.goalHistoryRow, idx > 0 && styles.goalHistoryDiv]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.goalHistoryTitle}>
                        {c.kind === 'withdraw' ? 'Withdrawn' : 'Added'}
                        {w ? ` · ${w.name}` : ' · goal only'}
                      </Text>
                      <Text style={styles.goalHistoryDate}>{dayLabel(c.date)}</Text>
                    </View>
                    <Text
                      style={[
                        styles.goalHistoryAmt,
                        TABULAR,
                        { color: c.kind === 'withdraw' ? C.warn : C.accentDeep },
                      ]}
                    >
                      {c.kind === 'withdraw' ? '-' : '+'}
                      {peso(c.amount)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </Sheet>

      {/* Edit Profile, Photo Upload & Virtual Card Theme Sheet */}
      <Sheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Profile"
        subtitle="Stored privately on your device"
        full
      >
        {/* Profile Photo Upload Card */}
        <Text style={[styles.fKicker, { marginTop: 2 }]}>PROFILE PHOTO</Text>
        <View style={styles.photoUploadCard}>
          <View style={[styles.photoPreviewRing, { borderColor: C.accent, backgroundColor: C.bg }]}>
            {photoVal ? (
              <Image
                source={{ uri: photoVal }}
                style={styles.photoPreviewImg}
                resizeMode="cover"
                accessibilityLabel="Uploaded profile preview"
              />
            ) : (
              <EggyAvatar pet={profile.pet} bgId={avatarVal} size={64} />
            )}
          </View>
          <View style={styles.photoUploadBody}>
            <Text style={styles.photoUploadTitle}>
              {photoVal ? 'Custom photo active' : 'Using Eggy kaomoji'}
            </Text>
            <Text style={styles.photoUploadSub}>
              {photoVal
                ? 'Appears on the front of your virtual card.'
                : 'Upload a square photo or keep your live Eggy avatar.'}
            </Text>
            <View style={styles.photoBtnsRow}>
              <Pressable
                onPress={handlePickPhoto}
                style={[styles.uploadPhotoBtn, { backgroundColor: invertedPillBg }]}
              >
                <Text style={[styles.uploadPhotoBtnTxt, { color: invertedPillInk }]}>
                  {photoVal ? 'Change photo' : 'Upload photo'}
                </Text>
              </Pressable>
              {photoVal ? (
                <Pressable onPress={handleClearPhoto} style={styles.useKaomojiBtn}>
                  <Text style={styles.useKaomojiBtnTxt}>Use Eggy kaomoji</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.avatarHeaderRow}>
          <Text style={[styles.fKicker, { marginTop: 4, marginBottom: 0 }]}>EGGY AVATAR BACKDROP</Text>
          <Pressable
            onPress={() => {
              setEditOpen(false);
              onCustomizePet();
            }}
            hitSlop={6}
          >
            <Text style={[styles.editPetLink, { color: C.accentDeep }]}>Customize Eggy →</Text>
          </Pressable>
        </View>
        <View style={styles.avatarGrid}>
          {AVATAR_IDS.map((id) => {
            const on = avatarVal === id;
            const themeInfo = AVATAR_BG_COLORS[id];
            return (
              <Pressable
                key={id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setAvatarVal(id);
                }}
                style={[
                  styles.avatarChoice,
                  on && { borderColor: C.accent, backgroundColor: C.accentTint },
                ]}
              >
                <EggyAvatar pet={profile.pet} bgId={id} size={48} />
                <Text
                  style={[
                    styles.avatarChoiceLbl,
                    on && { fontFamily: F.bold, color: C.accentDeep },
                  ]}
                  numberOfLines={1}
                >
                  {themeInfo.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.fKicker}>VIRTUAL CARD THEME</Text>
        <View style={styles.themeRow}>
          {(['obsidian', 'forest', 'slate'] as const).map((t) => {
            const meta = CARD_THEMES[t];
            const on = themeVal === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setThemeVal(t);
                }}
                style={({ pressed }) => [
                  styles.themeChip,
                  on && { borderColor: C.accent, backgroundColor: C.accentTint },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <LinearGradient
                  colors={meta.body}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.themeSwatch, { borderColor: meta.isLight ? meta.border : meta.accent }]}
                />
                <Text style={[styles.themeLbl, on && { color: C.accentDeep }]}>{meta.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.formGap}>
          <Text style={styles.fKicker}>DISPLAY NAME</Text>
          <TextInput
            value={nameVal}
            onChangeText={setNameVal}
            placeholder="Your name"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
          />

          <Text style={styles.fKicker}>HANDLE</Text>
          <TextInput
            value={handleVal}
            onChangeText={setHandleVal}
            autoCapitalize="none"
            placeholder="@username"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
          />

          <Text style={styles.fKicker}>BIO OR MOTTO</Text>
          <TextInput
            value={bioVal}
            onChangeText={setBioVal}
            placeholder="Saving smart, one day at a time"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
          />

          <Text style={styles.fKicker}>MONTHLY BUDGET (₱)</Text>
          <TextInput
            value={budgetVal}
            onChangeText={setBudgetVal}
            keyboardType="decimal-pad"
            placeholder="e.g. 15000"
            placeholderTextColor={C.ink3}
            style={[styles.input, TABULAR, webNoOutline]}
          />

          <Text style={styles.fKicker}>PRIMARY GOAL</Text>
          <TextInput
            value={goalVal}
            onChangeText={setGoalVal}
            placeholder="e.g. Build emergency fund"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
          />

          <Pressable
            onPress={saveProfile}
            style={({ pressed }) => [styles.saveBtn, { backgroundColor: primaryBtnBg }, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.saveBtnTxt}>Save profile</Text>
          </Pressable>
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
    paddingBottom: 10,
  },
  gearBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 116 },

  /* Interactive 3D Flippable Virtual Member Card */
  cardStage: {
    position: 'relative',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    marginTop: 2,
  },
  cardGlow: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: -10,
    height: 48,
    borderRadius: 32,
    opacity: 0.32,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(24px)' } as any) : null),
  },
  virtualCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    backfaceVisibility: 'hidden',
  },
  cardFaceFront: {
    height: 250,
  },
  cardFaceBack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardSweep: {
    position: 'absolute',
    top: -90,
    bottom: -90,
    left: 0,
    width: 118,
  },
  cardBevel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 23,
    borderWidth: 1,
  },
  cardInner: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardIdLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  avatarRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardAvatarImg: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  cardNameCol: {
    flex: 1,
    minWidth: 0,
  },
  cardDisplayName: {
    fontFamily: F.bold,
    fontSize: 19,
    lineHeight: 23,
    letterSpacing: -0.4,
  },
  cardHandle: {
    fontFamily: F.medium,
    fontSize: 12,
    lineHeight: 15,
    marginTop: 1,
  },
  cardBrandRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  cardWordmark: {
    fontFamily: F.bold,
    fontSize: 16,
    lineHeight: 19,
    letterSpacing: -0.5,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  /* Compact Lens Switcher */
  lensTrack: {
    flexDirection: 'row',
    borderRadius: 11,
    borderWidth: 1,
    padding: 2.5,
    gap: 2,
  },
  lensBtn: {
    flex: 1,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lensTxt: {
    fontFamily: F.semi,
    fontSize: 11,
  },

  /* Hero Metric */
  heroMetricBlock: {},
  heroEyebrow: {
    fontFamily: F.semi,
    fontSize: 11,
    lineHeight: 14,
  },
  heroValue: {
    fontFamily: F.bold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1.1,
    marginTop: 1,
  },
  heroCaption: {
    fontFamily: F.regular,
    fontSize: 12,
    lineHeight: 15,
    marginTop: 2,
  },

  /* Bottom Front Row */
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardMemberMeta: {
    flex: 1,
    minWidth: 0,
    fontFamily: F.semi,
    fontSize: 10.5,
    lineHeight: 14,
  },

  /* Back of Virtual Card */
  magStripe: {
    marginTop: 12,
    height: 26,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  magStripeBrand: {
    fontFamily: F.bold,
    fontSize: 10.5,
    letterSpacing: 0.2,
    opacity: 0.7,
  },
  cardBackPress: {
    flex: 1,
  },
  cardBackBody: {
    flex: 1,
    paddingTop: 10,
    justifyContent: 'space-between',
    gap: 6,
  },
  backBioBlock: {
    gap: 3,
  },
  backBioHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backKicker: {
    fontFamily: F.semi,
    fontSize: 10,
  },
  backPhotoLink: {
    fontFamily: F.semi,
    fontSize: 10,
  },
  backBioText: {
    fontFamily: F.medium,
    fontSize: 12.5,
    lineHeight: 17,
  },
  backStatsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backStatCol: {
    flex: 1,
    alignItems: 'center',
  },
  backStatDiv: {
    width: 1,
    height: 22,
  },
  backStatVal: {
    fontFamily: F.bold,
    fontSize: 13.5,
    lineHeight: 17,
  },
  backStatLbl: {
    fontFamily: F.medium,
    fontSize: 9.5,
    marginTop: 1,
  },
  backActionsRow: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  backActionPrimary: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backActionPrimaryTxt: {
    fontFamily: F.bold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  backActionSecondary: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backActionSecondaryTxt: {
    fontFamily: F.semi,
    fontSize: 11.5,
  },

  /* Sections */
  section: { marginTop: 26 },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
    gap: 10,
  },
  secTitleWrap: { flex: 1, minWidth: 0 },
  secTitle: {
    fontFamily: F.bold,
    fontSize: 18,
    lineHeight: 23,
    color: C.ink,
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  secSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink3, marginTop: 1 },
  secCount: { fontFamily: F.semi, fontSize: 13, color: C.ink2 },

  pressed: { opacity: 0.6 },
  addTagBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: C.accentTint,
  },
  addTagTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.accentDeep },

  /* Clean Typography-Only Empty Card */
  emptyTextCard: {
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 16,
    padding: 16,
  },
  emptyCardTitle: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  emptyCardSub: { fontFamily: F.regular, fontSize: 13, lineHeight: 19, color: C.ink2, marginTop: 3 },
  emptyTextCardPressed: { opacity: 0.72 },

  /* Savings Goals */
  goalList: { gap: 10 },
  goalCard: {
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 16,
    padding: 16,
  },
  goalTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  goalName: { fontFamily: F.semi, fontSize: 15.5, color: C.ink },
  goalAmounts: { fontFamily: F.bold, fontSize: 13.5, color: C.ink, marginTop: 2 },
  goalTargetMuted: { fontFamily: F.regular, color: C.ink3 },
  goalPct: { fontFamily: F.bold, fontSize: 14, color: C.accentDeep },
  goalTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: C.recessed,
    overflow: 'hidden',
    marginTop: 11,
  },
  goalFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: C.accent,
  },
  goalFootRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 9,
    marginTop: 11,
  },
  goalRemTxt: { fontFamily: F.medium, fontSize: 12, color: C.ink2 },
  goalActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginLeft: 'auto' },
  goalAddBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: C.accentTint,
  },
  goalAddTxt: { fontFamily: F.bold, fontSize: 12.5, color: C.accentDeep },
  goalRemoveTxt: { fontFamily: F.medium, fontSize: 12, color: C.ink3 },
  goalRemoveConfirm: { fontFamily: F.semi, color: C.danger },
  goalWithdrawTxt: { fontFamily: F.semi, fontSize: 12, color: C.info },
  goalModeRow: {
    flexDirection: 'row',
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
  },
  goalModeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 9,
  },
  goalModeBtnOn: { backgroundColor: C.obsidian },
  goalModeTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink2 },
  goalModeTxtOn: { color: '#FFFFFF' },
  goalHistory: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  goalHistoryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, gap: 10 },
  goalHistoryDiv: { borderTopWidth: 1, borderTopColor: C.border },
  goalHistoryTitle: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  goalHistoryDate: { fontFamily: F.regular, fontSize: 11.5, color: C.ink3, marginTop: 1 },
  goalHistoryAmt: { fontFamily: F.bold, fontSize: 13.5 },

  /* Personal Highlights */
  highlightComposer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  highlightInput: {
    flex: 1,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 14,
    color: C.ink,
  },
  highlightSaveBtn: {
    backgroundColor: C.accent,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightSaveBtnPressed: { backgroundColor: C.accentDeep },
  highlightSaveTxt: { fontFamily: F.bold, fontSize: 13.5, color: '#FFFFFF' },
  highlightList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  highlightChipTxt: { fontFamily: F.medium, fontSize: 13.5, color: C.ink },

  /* Showcase & Upgraded 24 Achievements */
  showcaseRow: { flexDirection: 'row', gap: 10 },
  showcaseTile: {
    flex: 1,
    backgroundColor: C.mist,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  showcaseTilePressed: { opacity: 0.7 },
  achCardPressed: { opacity: 0.75 },
  badgeName: { fontFamily: F.semi, fontSize: 11.5, lineHeight: 15, color: C.ink, textAlign: 'center' },

  statusTabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 20,
    marginBottom: 10,
  },
  statusTab: {
    paddingVertical: 9,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  statusTabOn: { borderBottomColor: C.accent },
  statusTabTxt: { fontFamily: F.medium, fontSize: 13, color: C.ink3 },
  statusTabTxtOn: { fontFamily: F.bold, color: C.ink },

  catFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 12,
  },
  catFilterBtn: {
    paddingVertical: 4,
  },
  catFilterTxt: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.ink3,
  },
  catFilterTxtOn: {
    fontFamily: F.bold,
    color: C.accentDeep,
  },

  badgeDetailBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
  },
  badgeDetailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeDetailTitle: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  badgeDetailState: { fontFamily: F.semi, fontSize: 12 },
  badgeDetailCat: { fontFamily: F.semi, fontSize: 11, color: C.ink3, marginTop: 1 },
  badgeDetailDesc: { fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: C.ink2, marginTop: 4 },
  detailProgressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: C.recessed,
    overflow: 'hidden',
    marginTop: 8,
  },
  detailProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: C.accent,
  },
  badgePinBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: C.obsidian,
  },
  badgePinBtnTxt: { fontFamily: F.semi, fontSize: 12, color: '#FFFFFF' },

  emptyAchBox: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  emptyAchTxt: {
    fontFamily: F.regular,
    fontSize: 13,
    lineHeight: 19,
    color: C.ink2,
    textAlign: 'center',
  },

  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  achCard: {
    width: '48.5%',
    borderRadius: 16,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  achCardUnlocked: {
    backgroundColor: '#F3FBF7',
    borderColor: '#CBEFD9',
  },
  achCardLocked: {
    backgroundColor: C.bg,
    borderColor: C.border,
  },
  achSelected: {
    borderColor: C.accent,
  },
  achCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  achTitle: {
    fontFamily: F.bold,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.ink,
  },
  achDesc: {
    fontFamily: F.regular,
    fontSize: 11.5,
    lineHeight: 16,
    color: C.ink2,
    marginTop: 2,
    minHeight: 32,
  },
  achUnlockedLbl: {
    fontFamily: F.bold,
    fontSize: 11.5,
    color: C.accentDeep,
    marginTop: 10,
  },
  achProgWrap: {
    marginTop: 10,
    gap: 5,
  },
  achProgTrack: {
    height: 4.5,
    borderRadius: 3,
    backgroundColor: C.recessed,
    overflow: 'hidden',
  },
  achProgFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: C.accent,
  },
  achProgLbl: {
    fontFamily: F.semi,
    fontSize: 11,
    color: C.ink3,
  },
  pinDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.accent,
  },

  /* Footer */
  footerLinks: { flexDirection: 'row', gap: 10, marginTop: 26 },
  footerBtn: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    borderRadius: 14,
  },
  footerBtnTxt: { fontFamily: F.semi, fontSize: 13, lineHeight: 16, color: C.ink2 },

  /* Photo Upload Editor Card */
  photoUploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 14,
    marginBottom: 8,
  },
  photoPreviewRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
    borderColor: C.accent,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: C.bg,
  },
  photoPreviewImg: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  photoUploadBody: {
    flex: 1,
    minWidth: 0,
  },
  photoUploadTitle: {
    fontFamily: F.bold,
    fontSize: 14.5,
    color: C.ink,
  },
  photoUploadSub: {
    fontFamily: F.regular,
    fontSize: 12,
    lineHeight: 16.5,
    color: C.ink2,
    marginTop: 2,
  },
  photoBtnsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  uploadPhotoBtn: {
    backgroundColor: C.obsidian,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  uploadPhotoBtnTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: '#FFFFFF',
  },
  useKaomojiBtn: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  useKaomojiBtnTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink2,
  },

  /* Sheets */
  fKicker: {
    fontFamily: F.semi,
    fontSize: 11,
    color: C.ink3,
    letterSpacing: 0.8,
    marginTop: 12,
    marginBottom: 6,
  },
  ideaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6, marginBottom: 4 },
  ideaChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  ideaChipOn: { backgroundColor: C.accentTint, borderColor: C.accent },
  ideaTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  ideaTxtOn: { color: C.accentDeep },
  rowTwo: { flexDirection: 'row', gap: 10 },

  walletPickRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  walletPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  walletPickBtnOn: { backgroundColor: C.accentTint, borderColor: C.accent },
  walletPickTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  walletPickTxtOn: { fontFamily: F.bold, color: C.accentDeep },

  avatarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 8,
  },
  editPetLink: {
    fontFamily: F.semi,
    fontSize: 12.5,
    color: C.accentDeep,
  },
  avatarGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  avatarChoice: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    gap: 6,
  },
  avatarChoiceOn: {
    borderColor: C.accent,
    backgroundColor: C.accentTint,
  },
  avatarChoiceLbl: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
  },
  avatarChoiceLblOn: {
    fontFamily: F.bold,
    color: C.accentDeep,
  },

  themeRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  themeChipOn: {
    borderColor: C.accent,
    backgroundColor: C.accentTint,
  },
  themeSwatch: {
    width: 22,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
  },
  themeLbl: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2 },
  themeLblOn: { color: C.accentDeep },

  formGap: { gap: 4 },
  input: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: F.medium,
    fontSize: 15,
    color: C.ink,
  },
  saveBtn: {
    marginTop: 18,
    backgroundColor: C.accent,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnPressed: { backgroundColor: C.accentDeep },
  saveBtnDisabled: { backgroundColor: C.recessed },
  saveBtnTxt: { fontFamily: F.bold, fontSize: 15, color: '#FFFFFF' },
  saveBtnTxtDisabled: { color: C.ink3 },

  cardLevelPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  cardLevelTxt: {
    fontFamily: F.semi,
    fontSize: 11,
    lineHeight: 14,
  },
  unscrambledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 14,
    paddingVertical: 14,
    paddingHorizontal: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  unscrambledTitle: {
    fontFamily: F.bold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: C.ink,
  },
  unscrambledSub: {
    fontFamily: F.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.ink2,
    marginTop: 1,
  },
  unscrambledLink: {
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.accent,
  },
});
