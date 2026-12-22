import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Platform,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Mood } from '../ai/fuzzy/moneyHealth';
import { getStageForLevel, type EvolutionStageId, type PetCharmId } from '../analytics/petLevel';
import { C, F, getThemeMode, themedStyles } from '../theme';
import type { AvatarId, EggyPetConfig } from '../types';
import { playPetSound, playSound, type SoundName } from '../utils/sounds';

export type { EggyPetConfig };

export type EggyMood = 'calm' | 'happy' | 'alert' | 'celebrating' | 'thinking';

export interface EggyPetPreset extends EggyPetConfig {
  label: string;
}

export const PET_TRAITS: Record<string, { line: string; move: IdleMicroBehavior; voice: SoundName }> = {
  pup: { line: 'I fetched your receipts!', move: 'wiggle', voice: 'petBoop' },
  kitty: { line: 'May sukli pa? I’ll guard it.', move: 'stretch', voice: 'petPurr' },
  bunny: { line: 'One small hop toward your goal.', move: 'hop', voice: 'petPip' },
  bear: { line: 'I’m saving up for merienda.', move: 'sleepy', voice: 'petPurr' },
  eggy: { line: 'Sunny side up tayo today.', move: 'dance', voice: 'petTrill' },
  frog: { line: 'Piso by piso. Ribbit!', move: 'hop', voice: 'petSqueak' },
  fox: { line: 'I smell a good deal.', move: 'head_tilt', voice: 'petYay' },
};
export const PET_PRESETS: readonly EggyPetPreset[] = [
  {
    presetId: 'pup',
    label: 'Pup',
    earsLeft: '૮',
    earsRight: 'ა',
    eyes: '• •',
    mouth: 'ᴥ',
    cheeks: '˶',
    accent: '#00B86B',
  },
  {
    presetId: 'kitty',
    label: 'Kitty',
    earsLeft: '(=',
    earsRight: '=)',
    eyes: '^ ^',
    mouth: 'ω',
    cheeks: '･',
    accent: '#00B86B',
  },
  {
    presetId: 'bunny',
    label: 'Bunny',
    earsLeft: '( ᐢ',
    earsRight: 'ᐢ )',
    eyes: '• •',
    mouth: 'ᴥ',
    cheeks: '',
    accent: '#00B86B',
  },
  {
    presetId: 'bear',
    label: 'Bear',
    earsLeft: 'ʕ',
    earsRight: 'ʔ',
    eyes: '• •',
    mouth: 'ᴥ',
    cheeks: '〃',
    accent: '#00B86B',
  },
  {
    presetId: 'eggy',
    label: 'Eggy',
    earsLeft: '(',
    earsRight: ')',
    eyes: '• •',
    mouth: 'ᴗ',
    cheeks: '˶',
    accent: '#00B86B',
  },
  {
    presetId: 'frog',
    label: 'Frog',
    earsLeft: 'ʕ',
    earsRight: 'ʔ',
    eyes: '◉ ◉',
    mouth: '‿',
    cheeks: '',
    accent: '#00B86B',
  },
  {presetId:'fox',label:'Fox',earsLeft:'/ᐠ',earsRight:'ᐟ\\',eyes:'^ ^',mouth:'ᴥ',cheeks:'˶',accent:'#E26731'},
] as const;

export const DEFAULT_PET: EggyPetConfig = {
  presetId: PET_PRESETS[0].presetId,
  earsLeft: PET_PRESETS[0].earsLeft,
  earsRight: PET_PRESETS[0].earsRight,
  eyes: PET_PRESETS[0].eyes,
  mouth: PET_PRESETS[0].mouth,
  cheeks: PET_PRESETS[0].cheeks,
  accent: PET_PRESETS[0].accent,
};

export interface AvatarBgTheme {
  bg: string;
  fg: string;
  accent: string;
  border: string;
  label: string;
}

export const AVATAR_BG_COLORS: Record<AvatarId, AvatarBgTheme> = {
  shiba: {
    bg: '#FAF6F0',
    fg: '#0E1111',
    accent: '#00B86B',
    border: '#ECE4D8',
    label: 'Cream',
  },
  emerald: {
    bg: '#00B86B',
    fg: '#FFFFFF',
    accent: '#D8FFEE',
    border: '#00A35E',
    label: 'Emerald',
  },
  night: {
    bg: '#111615',
    fg: '#FFFFFF',
    accent: '#00D67E',
    border: '#232B29',
    label: 'Obsidian',
  },
  gold: {
    bg: '#F3E7D2',
    fg: '#0E1111',
    accent: '#B97B1E',
    border: '#E5D3B3',
    label: 'Sand',
  },
};

const USE_NATIVE = Platform.OS !== 'web';

const KAOMOJI_FONT =
  Platform.OS === 'web'
    ? 'PlusJakartaSans_700Bold, "Noto Sans", "Noto Sans Symbols 2", "Noto Sans Georgian", "Noto Sans Gujarati", "Noto Sans Canadian Aboriginal", "Noto Sans CJK SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    : F.bold;

type IdleMicroBehavior = 'head_tilt' | 'wiggle' | 'stretch' | 'sleepy' | 'dance' | 'hop';

export function parseEyePair(eyes: string): [string, string] {
  const trimmed = (eyes || '• •').trim();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts[1]];
  if (trimmed.length === 2) return [trimmed[0], trimmed[1]];
  const single = parts[0] || '•';
  return [single, single];
}

export function resolvePetConfig(pet?: Partial<EggyPetConfig> | null): EggyPetConfig {
  if (!pet) return DEFAULT_PET;
  return {
    presetId: pet.presetId ?? DEFAULT_PET.presetId,
    earsLeft: pet.earsLeft ?? DEFAULT_PET.earsLeft,
    earsRight: pet.earsRight ?? DEFAULT_PET.earsRight,
    eyes: pet.eyes ?? DEFAULT_PET.eyes,
    mouth: pet.mouth ?? DEFAULT_PET.mouth,
    cheeks: pet.cheeks ?? '',
    accent: pet.accent || DEFAULT_PET.accent,
    customText: pet.customText?.trim() || undefined,
  };
}

export function formatKaomojiString(pet?: Partial<EggyPetConfig> | null): string {
  const cfg = resolvePetConfig(pet);
  if (cfg.customText) return cfg.customText;
  const [eL, eR] = parseEyePair(cfg.eyes);
  const c = cfg.cheeks || '';
  const leftFace = `${c}${eL}`;
  const rightFace = `${eR}${c}`;
  return `${cfg.earsLeft} ${leftFace} ${cfg.mouth} ${rightFace} ${cfg.earsRight}`.replace(/\s+/g, ' ').trim();
}

function normalizeMood(mood?: EggyMood | Mood): EggyMood {
  if (mood === 'celebrating' || mood === 'party') return 'celebrating';
  if (mood === 'happy') return 'happy';
  if (mood === 'thinking') return 'thinking';
  if (mood === 'alert' || mood === 'worried' || mood === 'panic') return 'alert';
  return 'calm';
}

const boldBoostStyle = (color: string) =>
  Platform.OS === 'web'
    ? ({
        fontWeight: '800' as const,
        textShadowColor: color,
        textShadowOffset: { width: 0.4, height: 0 },
        textShadowRadius: 0.3,
      } as const)
    : ({
        fontWeight: '800' as const,
      } as const);

const CHARM_PRIORITY: readonly PetCharmId[] = ['budgetCrown', 'billGlasses', 'goldCoin', 'zenLeaf'];

export interface EggyPetProps {
  mood?: EggyMood | Mood;
  pose?: EggyMood;
  pet?: Partial<EggyPetConfig> | null;
  stage?: EvolutionStageId;
  level?: number;
  charms?: PetCharmId[];
  inkColor?: string;
  size?: number;
  interactive?: boolean;
  animate?: boolean;
  roam?: boolean;
  reactionTrigger?: number;
  reactionKey?: number;
  bubbleText?: string | null;
  speech?: string | null;
  onInteract?: (kind: 'pet' | 'tap') => void;
  onPress?: () => void;
  onBubblePress?: () => void;
}

function EggyPetComponent({
  mood = 'calm',
  pose,
  pet,
  stage,
  level,
  charms,
  inkColor: inkColorProp,
  size = 156,
  interactive = true,
  animate: animateProp = true,
  roam = false,
  reactionTrigger,
  reactionKey,
  bubbleText,
  speech,
  onInteract,
  onPress,
  onBubblePress,
}: EggyPetProps): React.JSX.Element {
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setAppActive(next === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let alive = true;
    if (typeof AccessibilityInfo.isReduceMotionEnabled === 'function') {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (alive) setReduceMotion(enabled);
        })
        .catch(() => {});
    }
    const sub =
      typeof AccessibilityInfo.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
        : null;
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);

  const animate = animateProp && appActive && !reduceMotion;
  const cfg = useMemo(() => resolvePetConfig(pet), [pet]);
  const resolvedMood = normalizeMood(pose ?? mood);
  const resolvedStage: EvolutionStageId | undefined =
    stage ?? (level !== undefined ? getStageForLevel(level).stage.id : undefined);
  const resolvedTrigger = reactionTrigger ?? reactionKey ?? 0;
  const activeBubble = bubbleText ?? speech ?? null;

  const [isJumping, setIsJumping] = useState(false);
  const [isSleepy, setIsSleepy] = useState(false);
  const [isPurring, setIsPurring] = useState(false);
  const [stageWidth, setStageWidth] = useState(340);

  const topCharm = useMemo<PetCharmId | undefined>(() => {
    if (!charms || charms.length === 0) return undefined;
    const hasTopCrownOrHalo =
      resolvedStage === 'keeper' || resolvedStage === 'guardian' || resolvedStage === 'legend';
    return CHARM_PRIORITY.find(
      (id) => charms.includes(id) && !(hasTopCrownOrHalo && id === 'budgetCrown'),
    );
  }, [charms, resolvedStage]);

  // ── Body squash & stretch + jump + stretch lift + trick spin physics ──
  const [breath] = useState(() => new Animated.Value(0));
  const [jumpY] = useState(() => new Animated.Value(0));
  const [stretchOffsetY] = useState(() => new Animated.Value(0));
  const [squashX] = useState(() => new Animated.Value(1));
  const [squashY] = useState(() => new Animated.Value(1));
  const [bodyTilt] = useState(() => new Animated.Value(0));
  const [trickSpin] = useState(() => new Animated.Value(0));
  const [trickScale] = useState(() => new Animated.Value(1));

  // ── Decomposed Ears (independent rotation & perk) ─────────────────────
  const [earLRot] = useState(() => new Animated.Value(0));
  const [earRRot] = useState(() => new Animated.Value(0));
  const [earLY] = useState(() => new Animated.Value(0));
  const [earRY] = useState(() => new Animated.Value(0));

  // ── Decomposed Eyes (real glancing in place + crisp blink + alert scale) ─
  const [eyeX] = useState(() => new Animated.Value(0));
  const [eyeY] = useState(() => new Animated.Value(0));
  const [eyeScaleY] = useState(() => new Animated.Value(1));
  const [eyeAlertScale] = useState(() => new Animated.Value(1));

  // ── Decomposed Mouth (talk chatter & bounce) ──────────────────────────
  const [mouthScaleY] = useState(() => new Animated.Value(1));
  const [mouthY] = useState(() => new Animated.Value(0));

  // ── Decomposed Cheeks (gentle blush pulse) ────────────────────────────
  const [cheekPulse] = useState(() => new Animated.Value(0.35));

  // ── Cozy Sleepy typographic drifting 'z' particles (pure bold text) ───
  const [z1Progress] = useState(() => new Animated.Value(0));
  const [z2Progress] = useState(() => new Animated.Value(0));

  // ── Playful ambient sparkles & tap joy burst ──────────────────────────
  const [twinkleA] = useState(() => new Animated.Value(0));
  const [twinkleB] = useState(() => new Animated.Value(0));
  const [twinkleC] = useState(() => new Animated.Value(0));
  const [joyBurst] = useState(() => new Animated.Value(0));

  // ── Autonomous Horizontal Roaming ─────────────────────────────────────
  const [roamX] = useState(() => new Animated.Value(0));
  const roamXNumRef = useRef(0);
  const [stepHopY] = useState(() => new Animated.Value(0));

  // ── Speech Bubble Spring ──────────────────────────────────────────────
  const [bubbleAnim] = useState(() => new Animated.Value(activeBubble ? 1 : 0));

  // ── Lifecycle & coordination refs (prevents conflicting choreography) ─
  const prevTriggerRef = useRef(resolvedTrigger);
  const mountedRef = useRef(true);
  const isJumpingRef = useRef(false);
  const isSleepyRef = useRef(false);
  const isPurringRef = useRef(false);
  const isRoamingRef = useRef(false);
  const isChoreoActiveRef = useRef(false);
  const lastBehaviorRef = useRef<IdleMicroBehavior | null>(null);
  const lastTapRef = useRef(0);

  const jumpResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const purrResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sleepyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeChoreoAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const activeSleepyZAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const activeRoamAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const activeJumpAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const activePurrAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const cancelSleepy = useCallback(
    (restorePose = true) => {
      if (sleepyTimerRef.current) {
        clearTimeout(sleepyTimerRef.current);
        sleepyTimerRef.current = null;
      }
      if (activeSleepyZAnimRef.current) {
        activeSleepyZAnimRef.current.stop();
        activeSleepyZAnimRef.current = null;
      }
      z1Progress.setValue(0);
      z2Progress.setValue(0);
      if (isSleepyRef.current) {
        isSleepyRef.current = false;
        isChoreoActiveRef.current = false;
        if (mountedRef.current) setIsSleepy(false);
        if (restorePose) {
          Animated.parallel([
            Animated.spring(bodyTilt, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLY, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLRot, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
          ]).start();
        }
      }
    },
    [bodyTilt, earLRot, earLY, earRRot, earRY, z1Progress, z2Progress],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (jumpResetRef.current) clearTimeout(jumpResetRef.current);
      if (purrResetRef.current) clearTimeout(purrResetRef.current);
      if (sleepyTimerRef.current) clearTimeout(sleepyTimerRef.current);
      activeChoreoAnimRef.current?.stop();
      activeSleepyZAnimRef.current?.stop();
      activeRoamAnimRef.current?.stop();
      activeJumpAnimRef.current?.stop();
      activePurrAnimRef.current?.stop();
    };
  }, []);

  // Wake cleanly if mood changes away from calm or animate turns off
  useEffect(() => {
    if (!animate || resolvedMood !== 'calm') {
      cancelSleepy(true);
    }
  }, [animate, cancelSleepy, resolvedMood]);

  // 1. Calm idle breathing (subtle organic squash/expand anchored at feet)
  useEffect(() => {
    if (!animate) {
      breath.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 1550,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animate, breath]);

  // 1b. Soft ambient sparkles + twinkles around Eggy while awake
  useEffect(() => {
    const vals = [twinkleA, twinkleB, twinkleC];
    if (!animate) {
      vals.forEach((v) => v.setValue(0));
      return;
    }
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 620),
          Animated.timing(v, {
            toValue: 1,
            duration: 1350 + i * 160,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(v, {
            toValue: 0,
            duration: 1250 + i * 120,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [animate, twinkleA, twinkleB, twinkleC]);

  // 2. Mood-responsive eye widening + attentive ear perk
  useEffect(() => {
    const anim = Animated.parallel([
      Animated.spring(eyeAlertScale, {
        toValue: resolvedMood === 'alert' ? 1.15 : 1,
        friction: 7,
        tension: 140,
        useNativeDriver: USE_NATIVE,
      }),
      ...(resolvedMood === 'alert'
        ? [
            Animated.spring(earLY, { toValue: -4, friction: 6, tension: 150, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: -4, friction: 6, tension: 150, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLRot, { toValue: -10, friction: 6, tension: 150, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: 10, friction: 6, tension: 150, useNativeDriver: USE_NATIVE }),
          ]
        : [
            Animated.spring(earLY, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLRot, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
          ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [earLRot, earLY, earRRot, earRY, eyeAlertScale, resolvedMood]);

  // Cheek breathing pulse when happy/celebrating
  useEffect(() => {
    if (!animate) return;
    if (resolvedMood === 'happy' || resolvedMood === 'celebrating') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(cheekPulse, {
            toValue: 1,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(cheekPulse, {
            toValue: 0.25,
            duration: 950,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    const settle = Animated.timing(cheekPulse, {
      toValue: 0.35,
      duration: 300,
      useNativeDriver: USE_NATIVE,
    });
    settle.start();
    return () => settle.stop();
  }, [animate, cheekPulse, resolvedMood]);

  // 3. Organic independent ear twitches every ~2.8–4.6s
  useEffect(() => {
    if (!animate) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let activeAnim: Animated.CompositeAnimation | null = null;

    const scheduleEarTwitch = () => {
      const delay = 2800 + Math.round(Math.random() * 1800);
      timer = setTimeout(() => {
        if (!mountedRef.current) return;
        if (!isJumpingRef.current && !isSleepyRef.current && !isPurringRef.current && !isChoreoActiveRef.current && !isRoamingRef.current) {
          const restL = resolvedMood === 'alert' ? -10 : 0;
          const restR = resolvedMood === 'alert' ? 10 : 0;
          const restY = resolvedMood === 'alert' ? -4 : 0;
          const pick = Math.random();

          const twitchLeft = () =>
            Animated.sequence([
              Animated.parallel([
                Animated.timing(earLRot, { toValue: -14, duration: 105, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
                Animated.timing(earLY, { toValue: restY - 3.5, duration: 105, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
              ]),
              Animated.parallel([
                Animated.timing(earLRot, { toValue: restL + 4, duration: 115, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
                Animated.timing(earLY, { toValue: restY, duration: 115, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
              ]),
              Animated.spring(earLRot, { toValue: restL, friction: 6, tension: 130, useNativeDriver: USE_NATIVE }),
            ]);

          const twitchRight = () =>
            Animated.sequence([
              Animated.parallel([
                Animated.timing(earRRot, { toValue: 14, duration: 105, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
                Animated.timing(earRY, { toValue: restY - 3.5, duration: 105, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
              ]),
              Animated.parallel([
                Animated.timing(earRRot, { toValue: restR - 4, duration: 115, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
                Animated.timing(earRY, { toValue: restY, duration: 115, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
              ]),
              Animated.spring(earRRot, { toValue: restR, friction: 6, tension: 130, useNativeDriver: USE_NATIVE }),
            ]);

          activeAnim =
            pick < 0.38
              ? twitchLeft()
              : pick < 0.76
                ? twitchRight()
                : Animated.stagger(75, [twitchLeft(), twitchRight()]);
          activeAnim.start();
        }
        scheduleEarTwitch();
      }, delay);
    };

    scheduleEarTwitch();
    return () => {
      if (timer) clearTimeout(timer);
      activeAnim?.stop();
    };
  }, [animate, earLRot, earLY, earRRot, earRY, resolvedMood]);

  // 4. Natural eye glances in place (pauses during head tilt, roaming, and sleepy moments)
  useEffect(() => {
    if (!animate) {
      eyeX.setValue(0);
      eyeY.setValue(0);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let activeAnim: Animated.CompositeAnimation | null = null;

    const glanceTargets: readonly [number, number][] =
      resolvedMood === 'thinking'
        ? [
            [4.5, -2.8],
            [3.5, -2.2],
            [0, -1.5],
          ]
        : resolvedMood === 'alert'
          ? [
              [0, -2.5],
              [-3.5, -2.0],
              [3.5, -2.0],
              [0, -1.5],
            ]
          : [
              [0, 0],
              [-4.8, -0.5],
              [4.8, -0.5],
              [-3.5, -2.4],
              [3.5, -2.4],
              [0, 1.8],
              [0, 0],
            ];

    const scheduleGlance = () => {
      const delay = 1800 + Math.round(Math.random() * 2000);
      timer = setTimeout(() => {
        if (!mountedRef.current) return;
        if (!isSleepyRef.current && !isPurringRef.current && !isChoreoActiveRef.current && !isRoamingRef.current && !isJumpingRef.current) {
          const [tx, ty] = glanceTargets[Math.floor(Math.random() * glanceTargets.length)];
          activeAnim = Animated.parallel([
            Animated.timing(eyeX, {
              toValue: tx,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: USE_NATIVE,
            }),
            Animated.timing(eyeY, {
              toValue: ty,
              duration: 280,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: USE_NATIVE,
            }),
          ]);
          activeAnim.start();
        }
        scheduleGlance();
      }, delay);
    };

    scheduleGlance();
    return () => {
      if (timer) clearTimeout(timer);
      activeAnim?.stop();
    };
  }, [animate, eyeX, eyeY, resolvedMood]);

  // 5. Natural Single & Occasional Double-Blink (30% chance of cute quick double-blink!)
  useEffect(() => {
    if (!animate) {
      eyeScaleY.setValue(1);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let activeAnim: Animated.CompositeAnimation | null = null;

    const oneBlink = () =>
      Animated.sequence([
        Animated.timing(eyeScaleY, {
          toValue: 0.08,
          duration: 62,
          easing: Easing.in(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(eyeScaleY, {
          toValue: 1,
          duration: 78,
          easing: Easing.out(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
      ]);

    const scheduleBlink = () => {
      const delay = 2900 + Math.round(Math.random() * 1900);
      timer = setTimeout(() => {
        if (!mountedRef.current) return;
        if (!isSleepyRef.current && !isPurringRef.current && !isJumpingRef.current) {
          const doubleBlink = Math.random() < 0.3;
          activeAnim = doubleBlink
            ? Animated.sequence([oneBlink(), Animated.delay(100), oneBlink()])
            : oneBlink();
          activeAnim.start();
        }
        scheduleBlink();
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (timer) clearTimeout(timer);
      activeAnim?.stop();
    };
  }, [animate, eyeScaleY]);

  // 6. Rich Idle Micro-Behavior Choreography Loop (every 3.5–6.5s)
  // Cycles naturally across: Curious Head Tilt, Playful Wiggle/Shimmy, Cozy Stretch, and Cozy Sleepy Moment
  useEffect(() => {
    if (!animate) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const runHeadTilt = () => {
      const dir = Math.random() < 0.5 ? -1 : 1;
      isChoreoActiveRef.current = true;
      const anim = Animated.sequence([
        // Smooth curious tilt ±7deg + eyes glancing toward tilted side + natural ear lean
        Animated.parallel([
          Animated.timing(bodyTilt, {
            toValue: dir * 7,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(eyeX, {
            toValue: dir * 5.2,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(eyeY, {
            toValue: -1.4,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(earLRot, {
            toValue: dir > 0 ? 4 : -11,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(earRRot, {
            toValue: dir > 0 ? 11 : -4,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
        ]),
        // Hold curious tilt ~900ms
        Animated.delay(900),
        // Return smoothly with spring feel
        Animated.parallel([
          Animated.spring(bodyTilt, { toValue: 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          Animated.spring(eyeX, { toValue: 0, friction: 7, tension: 100, useNativeDriver: USE_NATIVE }),
          Animated.spring(eyeY, { toValue: 0, friction: 7, tension: 100, useNativeDriver: USE_NATIVE }),
          Animated.spring(earLRot, { toValue: resolvedMood === 'alert' ? -10 : 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          Animated.spring(earRRot, { toValue: resolvedMood === 'alert' ? 10 : 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
        ]),
      ]);
      activeChoreoAnimRef.current = anim;
      anim.start(() => {
        isChoreoActiveRef.current = false;
      });
    };

    const runPlayfulWiggle = () => {
      isChoreoActiveRef.current = true;
      const restL = resolvedMood === 'alert' ? -10 : 0;
      const restR = resolvedMood === 'alert' ? 10 : 0;
      const restY = resolvedMood === 'alert' ? -4 : 0;

      const anim = Animated.parallel([
        // Rhythmic micro-wiggle: -5 -> 5 -> -4 -> 3 -> 0
        Animated.sequence([
          Animated.timing(bodyTilt, { toValue: -5, duration: 95, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.timing(bodyTilt, { toValue: 5, duration: 115, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.timing(bodyTilt, { toValue: -4, duration: 110, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.timing(bodyTilt, { toValue: 3, duration: 105, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.spring(bodyTilt, { toValue: 0, friction: 6, tension: 130, useNativeDriver: USE_NATIVE }),
        ]),
        // Counter-phase bouncing ears!
        Animated.sequence([
          Animated.parallel([
            Animated.timing(earLRot, { toValue: restL + 11, duration: 95, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR + 11, duration: 95, useNativeDriver: USE_NATIVE }),
            Animated.timing(earLY, { toValue: restY - 3, duration: 95, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRY, { toValue: restY + 1, duration: 95, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(earLRot, { toValue: restL - 11, duration: 115, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR - 11, duration: 115, useNativeDriver: USE_NATIVE }),
            Animated.timing(earLY, { toValue: restY + 1, duration: 115, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRY, { toValue: restY - 3, duration: 115, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(earLRot, { toValue: restL + 8, duration: 110, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR + 8, duration: 110, useNativeDriver: USE_NATIVE }),
            Animated.timing(earLY, { toValue: restY - 2, duration: 110, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRY, { toValue: restY, duration: 110, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(earLRot, { toValue: restL - 6, duration: 105, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR - 6, duration: 105, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.spring(earLRot, { toValue: restL, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: restR, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLY, { toValue: restY, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: restY, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
        // Subtle happy cheek blush pulse
        Animated.sequence([
          Animated.timing(cheekPulse, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.delay(220),
          Animated.timing(cheekPulse, {
            toValue: resolvedMood === 'happy' || resolvedMood === 'celebrating' ? 0.6 : 0.35,
            duration: 280,
            useNativeDriver: USE_NATIVE,
          }),
        ]),
      ]);
      activeChoreoAnimRef.current = anim;
      anim.start(() => {
        isChoreoActiveRef.current = false;
      });
    };

    const runCozyStretch = () => {
      isChoreoActiveRef.current = true;
      const restL = resolvedMood === 'alert' ? -10 : 0;
      const restR = resolvedMood === 'alert' ? 10 : 0;
      const restY = resolvedMood === 'alert' ? -4 : 0;

      const anim = Animated.parallel([
        // Vertical stretch: 1.0 -> 1.11 -> 0.96 -> 1.0
        Animated.sequence([
          Animated.timing(squashY, { toValue: 1.11, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.delay(220),
          Animated.timing(squashY, { toValue: 0.96, duration: 220, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.spring(squashY, { toValue: 1, friction: 6.5, tension: 130, useNativeDriver: USE_NATIVE }),
        ]),
        // Horizontal inverse conservation: 1.0 -> 0.94 -> 1.03 -> 1.0
        Animated.sequence([
          Animated.timing(squashX, { toValue: 0.94, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.delay(220),
          Animated.timing(squashX, { toValue: 1.03, duration: 220, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.spring(squashX, { toValue: 1, friction: 6.5, tension: 130, useNativeDriver: USE_NATIVE }),
        ]),
        // Subtle upward lift anchored near feet
        Animated.sequence([
          Animated.timing(stretchOffsetY, { toValue: -4.5, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.delay(220),
          Animated.timing(stretchOffsetY, { toValue: 1, duration: 220, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.spring(stretchOffsetY, { toValue: 0, friction: 6.5, tension: 130, useNativeDriver: USE_NATIVE }),
        ]),
        // Cozy ear perk upward during stretch
        Animated.sequence([
          Animated.parallel([
            Animated.timing(earLY, { toValue: restY - 4.5, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
            Animated.timing(earRY, { toValue: restY - 4.5, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
            Animated.timing(earLRot, { toValue: restL - 9, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR + 9, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          ]),
          Animated.delay(220),
          Animated.parallel([
            Animated.spring(earLY, { toValue: restY, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: restY, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLRot, { toValue: restL, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: restR, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
      ]);
      activeChoreoAnimRef.current = anim;
      anim.start(() => {
        isChoreoActiveRef.current = false;
      });
    };

    const runHappyDance = () => {
      isChoreoActiveRef.current = true;
      const restL = resolvedMood === 'alert' ? -10 : 0;
      const restR = resolvedMood === 'alert' ? 10 : 0;
      const restY = resolvedMood === 'alert' ? -4 : 0;

      const ease = Easing.inOut(Easing.sin);
      const anim = Animated.parallel([
        // Smooth two-step side-to-side groove
        Animated.sequence([
          Animated.timing(bodyTilt, { toValue: -5.5, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.timing(bodyTilt, { toValue: 5.5, duration: 260, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.timing(bodyTilt, { toValue: -3, duration: 220, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.spring(bodyTilt, { toValue: 0, friction: 8, tension: 90, useNativeDriver: USE_NATIVE }),
        ]),
        // Gentle bouncy hops synced with the sway
        Animated.sequence([
          Animated.timing(jumpY, { toValue: -10, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.timing(jumpY, { toValue: 0, duration: 210, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.timing(jumpY, { toValue: -7, duration: 165, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.timing(jumpY, { toValue: 0, duration: 200, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
        ]),
        Animated.sequence([
          Animated.parallel([
            Animated.timing(squashY, { toValue: 1.06, duration: 190, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(squashX, { toValue: 0.96, duration: 190, easing: ease, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(squashY, { toValue: 0.95, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(squashX, { toValue: 1.04, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.spring(squashY, { toValue: 1, friction: 8, tension: 95, useNativeDriver: USE_NATIVE }),
            Animated.spring(squashX, { toValue: 1, friction: 8, tension: 95, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
        // Ears groove smoothly in counter-phase
        Animated.sequence([
          Animated.parallel([
            Animated.timing(earLRot, { toValue: restL + 10, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR - 10, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(earLY, { toValue: restY - 2.5, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRY, { toValue: restY, duration: 210, easing: ease, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(earLRot, { toValue: restL - 10, duration: 260, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRRot, { toValue: restR + 10, duration: 260, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(earLY, { toValue: restY, duration: 260, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(earRY, { toValue: restY - 2.5, duration: 260, easing: ease, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.spring(earLRot, { toValue: restL, friction: 8, tension: 90, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: restR, friction: 8, tension: 90, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLY, { toValue: restY, friction: 8, tension: 90, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: restY, friction: 8, tension: 90, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
        Animated.sequence([
          Animated.timing(cheekPulse, { toValue: 1, duration: 220, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.delay(300),
          Animated.timing(cheekPulse, { toValue: 0.35, duration: 420, easing: ease, useNativeDriver: USE_NATIVE }),
        ]),
      ]);
      activeChoreoAnimRef.current = anim;
      anim.start(() => {
        isChoreoActiveRef.current = false;
      });
    };

    const runLittleHop = () => {
      isChoreoActiveRef.current = true;
      const restL = resolvedMood === 'alert' ? -10 : 0;
      const restR = resolvedMood === 'alert' ? 10 : 0;
      const ease = Easing.inOut(Easing.sin);
      const anim = Animated.parallel([
        // Anticipation crouch -> smooth arc -> soft landing
        Animated.sequence([
          Animated.delay(90),
          Animated.timing(jumpY, { toValue: -14, duration: 210, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.timing(jumpY, { toValue: 0, duration: 230, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
        ]),
        // Single unified squashY & squashX timeline (no conflicting tracks)
        Animated.sequence([
          Animated.parallel([
            Animated.timing(squashY, { toValue: 0.92, duration: 90, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(squashX, { toValue: 1.07, duration: 90, easing: ease, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(squashY, { toValue: 1.08, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
            Animated.timing(squashX, { toValue: 0.94, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(squashY, { toValue: 0.95, duration: 170, easing: ease, useNativeDriver: USE_NATIVE }),
            Animated.timing(squashX, { toValue: 1.04, duration: 170, easing: ease, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.spring(squashY, { toValue: 1, friction: 8, tension: 95, useNativeDriver: USE_NATIVE }),
            Animated.spring(squashX, { toValue: 1, friction: 8, tension: 95, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
        Animated.sequence([
          Animated.timing(earLY, { toValue: -4.5, duration: 180, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.timing(earRY, { toValue: -5, duration: 130, useNativeDriver: USE_NATIVE }),
          Animated.parallel([
            Animated.spring(earLY, { toValue: 0, friction: 6, tension: 125, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRY, { toValue: 0, friction: 6, tension: 125, useNativeDriver: USE_NATIVE }),
            Animated.spring(earLRot, { toValue: restL, friction: 6, tension: 125, useNativeDriver: USE_NATIVE }),
            Animated.spring(earRRot, { toValue: restR, friction: 6, tension: 125, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
        Animated.sequence([
          Animated.timing(cheekPulse, { toValue: 0.95, duration: 150, useNativeDriver: USE_NATIVE }),
          Animated.timing(cheekPulse, { toValue: 0.35, duration: 380, useNativeDriver: USE_NATIVE }),
        ]),
      ]);
      activeChoreoAnimRef.current = anim;
      anim.start(() => {
        isChoreoActiveRef.current = false;
      });
    };

    const runSleepyMoment = () => {
      isChoreoActiveRef.current = true;
      isSleepyRef.current = true;
      setIsSleepy(true);

      z1Progress.setValue(0);
      z2Progress.setValue(0);

      // Gentle relaxed posture + drooping ears
      const relaxAnim = Animated.parallel([
        Animated.timing(bodyTilt, { toValue: -2.8, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
        Animated.timing(eyeX, { toValue: 0, duration: 240, useNativeDriver: USE_NATIVE }),
        Animated.timing(eyeY, { toValue: 0.8, duration: 240, useNativeDriver: USE_NATIVE }),
        Animated.timing(earLY, { toValue: 2.5, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.timing(earRY, { toValue: 2.5, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.timing(earLRot, { toValue: 7, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.timing(earRRot, { toValue: -7, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
      ]);
      activeChoreoAnimRef.current = relaxAnim;
      relaxAnim.start();

      // Subtle typographic 'z' drifting up-right & fading cleanly (two staggered drifts)
      const zDrift = Animated.parallel([
        Animated.timing(z1Progress, {
          toValue: 1,
          duration: 1350,
          easing: Easing.out(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.sequence([
          Animated.delay(380),
          Animated.timing(z2Progress, {
            toValue: 1,
            duration: 1180,
            easing: Easing.out(Easing.quad),
            useNativeDriver: USE_NATIVE,
          }),
        ]),
      ]);
      activeSleepyZAnimRef.current = zDrift;
      zDrift.start();

      // Wake up smoothly after ~1.6s
      sleepyTimerRef.current = setTimeout(() => {
        sleepyTimerRef.current = null;
        if (!mountedRef.current || !isSleepyRef.current) return;
        isSleepyRef.current = false;
        setIsSleepy(false);
        z1Progress.setValue(0);
        z2Progress.setValue(0);

        const wakeAnim = Animated.parallel([
          Animated.spring(bodyTilt, { toValue: 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          Animated.spring(eyeY, { toValue: 0, friction: 7, tension: 110, useNativeDriver: USE_NATIVE }),
          Animated.spring(earLY, { toValue: 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          Animated.spring(earRY, { toValue: 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          Animated.spring(earLRot, { toValue: 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
          Animated.spring(earRRot, { toValue: 0, friction: 6.5, tension: 115, useNativeDriver: USE_NATIVE }),
        ]);
        activeChoreoAnimRef.current = wakeAnim;
        wakeAnim.start(() => {
          isChoreoActiveRef.current = false;
        });
      }, 1620);
    };

    const scheduleChoreo = () => {
      const delay = 4200 + Math.round(Math.random() * 3600);
      timer = setTimeout(() => {
        if (!mountedRef.current) return;
        if (!isJumpingRef.current && !isSleepyRef.current && !isPurringRef.current && !isChoreoActiveRef.current && !isRoamingRef.current) {
          const pool: IdleMicroBehavior[] =
            resolvedMood === 'calm'
              ? ['head_tilt', 'wiggle', 'stretch', 'dance', 'hop', 'sleepy']
              : resolvedMood === 'happy' || resolvedMood === 'celebrating'
                ? ['head_tilt', 'wiggle', 'stretch', 'dance', 'hop']
                : ['head_tilt', 'wiggle', 'stretch'];
          const signature = PET_TRAITS[cfg.presetId]?.move;
          if (signature && pool.includes(signature)) pool.push(signature, signature, signature);
          const choices = pool.filter((b) => b !== lastBehaviorRef.current);
          const pick = choices[Math.floor(Math.random() * choices.length)] ?? 'head_tilt';
          lastBehaviorRef.current = pick;

          if (pick === 'head_tilt') runHeadTilt();
          else if (pick === 'wiggle') runPlayfulWiggle();
          else if (pick === 'stretch') runCozyStretch();
          else if (pick === 'dance') runHappyDance();
          else if (pick === 'hop') runLittleHop();
          else runSleepyMoment();
        }
        scheduleChoreo();
      }, delay);
    };

    scheduleChoreo();
    return () => {
      if (timer) clearTimeout(timer);
      activeChoreoAnimRef.current?.stop();
      isChoreoActiveRef.current = false;
    };
  }, [
    animate,
    bodyTilt,
    cheekPulse,
    earLRot,
    earLY,
    earRRot,
    earRY,
    eyeX,
    eyeY,
    jumpY,
    resolvedMood,
    squashX,
    squashY,
    stretchOffsetY,
    cfg.presetId,
    z1Progress,
    z2Progress,
  ]);

  // 7. Mouth micro-chatter + Speech bubble spring entrance whenever bubbleText changes
  useEffect(() => {
    let activeAnim: Animated.CompositeAnimation | null = null;
    if (activeBubble) {
      bubbleAnim.setValue(0);
      const bubbleSpring = Animated.spring(bubbleAnim, {
        toValue: 1,
        friction: 6.5,
        tension: 155,
        useNativeDriver: USE_NATIVE,
      });

      // Cute 3-beat talking chatter on the mouth!
      const chatterBeat = () =>
        Animated.sequence([
          Animated.parallel([
            Animated.timing(mouthScaleY, { toValue: 1.24, duration: 75, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
            Animated.timing(mouthY, { toValue: 1, duration: 75, useNativeDriver: USE_NATIVE }),
          ]),
          Animated.parallel([
            Animated.timing(mouthScaleY, { toValue: 0.88, duration: 75, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
            Animated.timing(mouthY, { toValue: -0.5, duration: 75, useNativeDriver: USE_NATIVE }),
          ]),
        ]);

      activeAnim = Animated.parallel([
        bubbleSpring,
        Animated.sequence([
          chatterBeat(),
          chatterBeat(),
          chatterBeat(),
          Animated.parallel([
            Animated.spring(mouthScaleY, { toValue: 1, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
            Animated.spring(mouthY, { toValue: 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
      ]);
      activeAnim.start();
    } else {
      activeAnim = Animated.timing(bubbleAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: USE_NATIVE,
      });
      activeAnim.start();
    }
    return () => {
      activeAnim?.stop();
    };
  }, [activeBubble, bubbleAnim, mouthScaleY, mouthY]);

  const triggerJoyBurst = useCallback(() => {
    joyBurst.stopAnimation();
    joyBurst.setValue(0);
    Animated.timing(joyBurst, {
      toValue: 1,
      duration: 760,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [joyBurst]);

  // 8. Cartoon Squash -> Elastic Jump -> Land Squash -> Settle + Ear Perk!
  const playJumpReaction = useCallback(
    (doubleHop = false) => {
      cancelSleepy(false);
      activeChoreoAnimRef.current?.stop();
      isChoreoActiveRef.current = false;

      if (jumpResetRef.current) clearTimeout(jumpResetRef.current);
      isJumpingRef.current = true;
      setIsJumping(true);
      triggerJoyBurst();

      const singleJump = () =>
        Animated.parallel([
          // Vertical arc with anticipation dip
          Animated.sequence([
            Animated.timing(jumpY, { toValue: 4, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
            Animated.timing(jumpY, { toValue: -28, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
            Animated.timing(jumpY, { toValue: 3, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE }),
            Animated.spring(jumpY, { toValue: 0, friction: 6, tension: 150, useNativeDriver: USE_NATIVE }),
          ]),
          // Squash & Stretch X/Y
          Animated.sequence([
            Animated.parallel([
              Animated.timing(squashY, { toValue: 0.8, duration: 70, useNativeDriver: USE_NATIVE }),
              Animated.timing(squashX, { toValue: 1.15, duration: 70, useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.timing(squashY, { toValue: 1.16, duration: 145, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
              Animated.timing(squashX, { toValue: 0.89, duration: 145, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.timing(squashY, { toValue: 0.9, duration: 165, useNativeDriver: USE_NATIVE }),
              Animated.timing(squashX, { toValue: 1.08, duration: 165, useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.spring(squashY, { toValue: 1, friction: 5.5, tension: 140, useNativeDriver: USE_NATIVE }),
              Animated.spring(squashX, { toValue: 1, friction: 5.5, tension: 140, useNativeDriver: USE_NATIVE }),
            ]),
          ]),
          // Cheerful tilt
          Animated.sequence([
            Animated.timing(bodyTilt, { toValue: -5.5, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
            Animated.timing(bodyTilt, { toValue: 4.5, duration: 175, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
            Animated.spring(bodyTilt, { toValue: 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
          ]),
          // Energetic ear perk + wiggle!
          Animated.sequence([
            Animated.parallel([
              Animated.timing(earLY, { toValue: -6, duration: 115, useNativeDriver: USE_NATIVE }),
              Animated.timing(earRY, { toValue: -6, duration: 115, useNativeDriver: USE_NATIVE }),
              Animated.timing(earLRot, { toValue: -16, duration: 115, useNativeDriver: USE_NATIVE }),
              Animated.timing(earRRot, { toValue: 16, duration: 115, useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.timing(earLRot, { toValue: 8, duration: 125, useNativeDriver: USE_NATIVE }),
              Animated.timing(earRRot, { toValue: -8, duration: 125, useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.spring(earLY, { toValue: 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
              Animated.spring(earRY, { toValue: 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
              Animated.spring(earLRot, { toValue: 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
              Animated.spring(earRRot, { toValue: 0, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
            ]),
          ]),
          // Cheek blush pop
          Animated.sequence([
            Animated.timing(cheekPulse, { toValue: 1, duration: 140, useNativeDriver: USE_NATIVE }),
            Animated.timing(cheekPulse, { toValue: 0.4, duration: 480, useNativeDriver: USE_NATIVE }),
          ]),
        ]);

      const anim = doubleHop
        ? Animated.sequence([singleJump(), Animated.delay(60), singleJump()])
        : singleJump();
      activeJumpAnimRef.current = anim;
      anim.start();

      jumpResetRef.current = setTimeout(() => {
        isJumpingRef.current = false;
        if (mountedRef.current) setIsJumping(false);
        jumpResetRef.current = null;
      }, doubleHop ? 1250 : 820);
    },
    [bodyTilt, cancelSleepy, cheekPulse, earLRot, earLY, earRRot, earRY, jumpY, squashX, squashY, triggerJoyBurst],
  );

  // React whenever reactionTrigger increments (e.g. transaction saved!)
  useEffect(() => {
    if (resolvedTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = resolvedTrigger;
      playJumpReaction(resolvedMood === 'celebrating');
    }
  }, [playJumpReaction, resolvedMood, resolvedTrigger]);

  // 9. Look-Before-Hop Autonomous Roaming (roam=true on Home / Onboarding)
  useEffect(() => {
    if (!roam || !animate) {
      roamXNumRef.current = 0;
      isRoamingRef.current = false;
      const settle = Animated.spring(roamX, { toValue: 0, friction: 8, tension: 80, useNativeDriver: USE_NATIVE });
      settle.start();
      return () => settle.stop();
    }

    const maxOffset = Math.min(76, Math.max(28, Math.floor(stageWidth * 0.2)));
    let timer: ReturnType<typeof setTimeout> | null = null;

    const scootTo = (targetX: number) => {
      if (isJumpingRef.current || isSleepyRef.current || isPurringRef.current) return;
      const clamped = Math.max(-maxOffset, Math.min(maxOffset, targetX));
      const delta = clamped - roamXNumRef.current;
      const dist = Math.abs(delta);
      if (dist < 6) return;

      const dir = delta > 0 ? 1 : -1;
      roamXNumRef.current = clamped;
      isRoamingRef.current = true;

      // 2 crisp elastic hops for shorter scoot, 3 for wider traversal
      const hopCount = dist >= 46 ? 3 : 2;
      const hopDuration = 235;
      const totalTravelMs = hopCount * hopDuration;

      const hopArcs: Animated.CompositeAnimation[] = [];
      const hopSquashes: Animated.CompositeAnimation[] = [];
      for (let i = 0; i < hopCount; i++) {
        const peak = -(9.5 - i * 1.4);
        hopArcs.push(
          Animated.sequence([
            Animated.timing(stepHopY, {
              toValue: peak,
              duration: Math.round(hopDuration * 0.48),
              easing: Easing.out(Easing.cubic),
              useNativeDriver: USE_NATIVE,
            }),
            Animated.timing(stepHopY, {
              toValue: 0,
              duration: Math.round(hopDuration * 0.52),
              easing: Easing.in(Easing.quad),
              useNativeDriver: USE_NATIVE,
            }),
          ]),
        );
        hopSquashes.push(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(squashY, { toValue: 1.07, duration: Math.round(hopDuration * 0.45), useNativeDriver: USE_NATIVE }),
              Animated.timing(squashX, { toValue: 0.95, duration: Math.round(hopDuration * 0.45), useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.timing(squashY, { toValue: 0.94, duration: Math.round(hopDuration * 0.35), useNativeDriver: USE_NATIVE }),
              Animated.timing(squashX, { toValue: 1.05, duration: Math.round(hopDuration * 0.35), useNativeDriver: USE_NATIVE }),
            ]),
            Animated.parallel([
              Animated.timing(squashY, { toValue: 1, duration: Math.round(hopDuration * 0.2), useNativeDriver: USE_NATIVE }),
              Animated.timing(squashX, { toValue: 1, duration: Math.round(hopDuration * 0.2), useNativeDriver: USE_NATIVE }),
            ]),
          ]),
        );
      }

      const restL = resolvedMood === 'alert' ? -10 : 0;
      const restR = resolvedMood === 'alert' ? 10 : 0;
      const restY = resolvedMood === 'alert' ? -4 : 0;

      const roamAnim = Animated.sequence([
        // Step 1: Look toward destination FIRST (~220ms anticipation!)
        Animated.parallel([
          Animated.timing(eyeX, { toValue: dir * 5.6, duration: 150, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.timing(eyeY, { toValue: -0.8, duration: 150, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
          Animated.timing(earLRot, { toValue: dir > 0 ? -7 : -13, duration: 150, useNativeDriver: USE_NATIVE }),
          Animated.timing(earRRot, { toValue: dir > 0 ? 13 : 7, duration: 150, useNativeDriver: USE_NATIVE }),
        ]),
        Animated.delay(70),
        // Step 2: Glide horizontally with 2–3 crisp small elastic step-hops
        Animated.parallel([
          Animated.timing(roamX, {
            toValue: clamped,
            duration: totalTravelMs,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.sequence(hopArcs),
          Animated.sequence(hopSquashes),
          Animated.sequence([
            Animated.timing(bodyTilt, { toValue: dir * 4, duration: Math.round(totalTravelMs * 0.38), useNativeDriver: USE_NATIVE }),
            Animated.timing(bodyTilt, { toValue: -dir * 2.5, duration: Math.round(totalTravelMs * 0.36), useNativeDriver: USE_NATIVE }),
            Animated.spring(bodyTilt, { toValue: 0, friction: 6.5, tension: 120, useNativeDriver: USE_NATIVE }),
          ]),
        ]),
        // Step 3: Settle with a happy ear flick & return eyes gently to center!
        Animated.parallel([
          Animated.spring(eyeX, { toValue: 0, friction: 7, tension: 95, useNativeDriver: USE_NATIVE }),
          Animated.spring(eyeY, { toValue: 0, friction: 7, tension: 95, useNativeDriver: USE_NATIVE }),
          Animated.spring(squashX, { toValue: 1, friction: 6, tension: 130, useNativeDriver: USE_NATIVE }),
          Animated.spring(squashY, { toValue: 1, friction: 6, tension: 130, useNativeDriver: USE_NATIVE }),
          Animated.stagger(65, [
            Animated.sequence([
              Animated.parallel([
                Animated.timing(earLRot, { toValue: restL - 14, duration: 85, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
                Animated.timing(earLY, { toValue: restY - 4, duration: 85, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
              ]),
              Animated.parallel([
                Animated.spring(earLRot, { toValue: restL, friction: 6, tension: 135, useNativeDriver: USE_NATIVE }),
                Animated.spring(earLY, { toValue: restY, friction: 6, tension: 135, useNativeDriver: USE_NATIVE }),
              ]),
            ]),
            Animated.sequence([
              Animated.parallel([
                Animated.timing(earRRot, { toValue: restR + 14, duration: 85, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
                Animated.timing(earRY, { toValue: restY - 4, duration: 85, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
              ]),
              Animated.parallel([
                Animated.spring(earRRot, { toValue: restR, friction: 6, tension: 135, useNativeDriver: USE_NATIVE }),
                Animated.spring(earRY, { toValue: restY, friction: 6, tension: 135, useNativeDriver: USE_NATIVE }),
              ]),
            ]),
          ]),
        ]),
      ]);

      activeRoamAnimRef.current = roamAnim;
      roamAnim.start(() => {
        isRoamingRef.current = false;
      });
    };

    let celebrationFrame: number | undefined;
    if (resolvedMood === 'alert') {
      scootTo(-Math.round(maxOffset * 0.45));
    } else if (resolvedMood === 'celebrating') {
      scootTo(0);
      celebrationFrame = requestAnimationFrame(() => playJumpReaction(true));
    }

    const spots = [-maxOffset, -Math.round(maxOffset * 0.48), 0, Math.round(maxOffset * 0.48), maxOffset];
    const scheduleRoam = () => {
      const delay = 5200 + Math.round(Math.random() * 2800);
      timer = setTimeout(() => {
        if (!mountedRef.current) return;
        if (!isChoreoActiveRef.current && !isSleepyRef.current && !isPurringRef.current && !isJumpingRef.current) {
          if (resolvedMood === 'alert') {
            const alertSpots = [-Math.round(maxOffset * 0.55), -Math.round(maxOffset * 0.25), 0];
            scootTo(alertSpots[Math.floor(Math.random() * alertSpots.length)]);
          } else if (resolvedMood === 'celebrating') {
            scootTo(0);
            playJumpReaction(false);
          } else {
            const candidates = spots.filter((x) => Math.abs(x - roamXNumRef.current) >= 24);
            const next = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
            scootTo(next);
          }
        }
        scheduleRoam();
      }, delay);
    };

    scheduleRoam();
    return () => {
      if (celebrationFrame !== undefined) cancelAnimationFrame(celebrationFrame);
      if (timer) clearTimeout(timer);
      activeRoamAnimRef.current?.stop();
      isRoamingRef.current = false;
    };
  }, [
    animate,
    bodyTilt,
    earLRot,
    earLY,
    earRRot,
    earRY,
    eyeX,
    eyeY,
    playJumpReaction,
    resolvedMood,
    roam,
    roamX,
    squashX,
    squashY,
    stageWidth,
    stepHopY,
  ]);

  // Celebratory 360° trick spin + high hop on double-tap!
  const playTrickSpinReaction = useCallback(() => {
    cancelSleepy(false);
    activeChoreoAnimRef.current?.stop();
    activePurrAnimRef.current?.stop();
    activeJumpAnimRef.current?.stop();
    isChoreoActiveRef.current = false;
    if (purrResetRef.current) {
      clearTimeout(purrResetRef.current);
      purrResetRef.current = null;
    }
    if (isPurringRef.current) {
      isPurringRef.current = false;
      setIsPurring(false);
    }

    if (jumpResetRef.current) clearTimeout(jumpResetRef.current);
    isJumpingRef.current = true;
    setIsJumping(true);
    triggerJoyBurst();

    trickSpin.setValue(0);
    trickScale.setValue(1);

    const restL = resolvedMood === 'alert' ? -10 : 0;
    const restR = resolvedMood === 'alert' ? 10 : 0;
    const restY = resolvedMood === 'alert' ? -4 : 0;

    const anim = Animated.parallel([
      // High elastic hop arc
      Animated.sequence([
        Animated.timing(jumpY, { toValue: 5, duration: 55, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.timing(jumpY, { toValue: -38, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
        Animated.timing(jumpY, { toValue: 3, duration: 205, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.spring(jumpY, { toValue: 0, friction: 5.5, tension: 150, useNativeDriver: USE_NATIVE }),
      ]),
      // Crisp celebratory 360° trick spin
      Animated.timing(trickSpin, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      // Elastic scale pop
      Animated.sequence([
        Animated.timing(trickScale, { toValue: 1.18, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
        Animated.timing(trickScale, { toValue: 0.93, duration: 170, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.spring(trickScale, { toValue: 1, friction: 6, tension: 145, useNativeDriver: USE_NATIVE }),
      ]),
      // Subtle squash/stretch reset
      Animated.parallel([
        Animated.spring(squashX, { toValue: 1, friction: 6, tension: 140, useNativeDriver: USE_NATIVE }),
        Animated.spring(squashY, { toValue: 1, friction: 6, tension: 140, useNativeDriver: USE_NATIVE }),
        Animated.spring(bodyTilt, { toValue: 0, friction: 6, tension: 130, useNativeDriver: USE_NATIVE }),
      ]),
      // Excited ear flair
      Animated.sequence([
        Animated.parallel([
          Animated.timing(earLY, { toValue: restY - 7, duration: 130, useNativeDriver: USE_NATIVE }),
          Animated.timing(earRY, { toValue: restY - 7, duration: 130, useNativeDriver: USE_NATIVE }),
          Animated.timing(earLRot, { toValue: restL - 18, duration: 130, useNativeDriver: USE_NATIVE }),
          Animated.timing(earRRot, { toValue: restR + 18, duration: 130, useNativeDriver: USE_NATIVE }),
        ]),
        Animated.delay(240),
        Animated.parallel([
          Animated.spring(earLY, { toValue: restY, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
          Animated.spring(earRY, { toValue: restY, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
          Animated.spring(earLRot, { toValue: restL, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
          Animated.spring(earRRot, { toValue: restR, friction: 6, tension: 120, useNativeDriver: USE_NATIVE }),
        ]),
      ]),
      Animated.sequence([
        Animated.timing(cheekPulse, { toValue: 1, duration: 150, useNativeDriver: USE_NATIVE }),
        Animated.timing(cheekPulse, { toValue: 0.4, duration: 540, useNativeDriver: USE_NATIVE }),
      ]),
    ]);

    activeJumpAnimRef.current = anim;
    anim.start(() => {
      trickSpin.setValue(0);
    });

    jumpResetRef.current = setTimeout(() => {
      isJumpingRef.current = false;
      if (mountedRef.current) setIsJumping(false);
      jumpResetRef.current = null;
    }, 880);
  }, [
    bodyTilt,
    cancelSleepy,
    cheekPulse,
    earLRot,
    earLY,
    earRRot,
    earRY,
    jumpY,
    resolvedMood,
    squashX,
    squashY,
    trickScale,
    trickSpin,
    triggerJoyBurst,
  ]);

  const handleTap = useCallback(() => {
    if (!interactive) return;
    const nowMs = Date.now();
    if (nowMs - lastTapRef.current <= 320) {
      lastTapRef.current = 0;
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      playSound('jump');
      playTrickSpinReaction();
      onInteract?.('pet');
      return;
    }

    lastTapRef.current = nowMs;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playPetSound(resolvedMood === 'celebrating');
    playJumpReaction(false);
    onInteract?.('pet');
    onPress?.();
  }, [interactive, onInteract, onPress, playJumpReaction, playTrickSpinReaction, resolvedMood]);

  // Cozy long-press (~380ms hold) petting purr — blissful ˘ ᴗ ˘ face, blush glow, rhythmic purr wiggle
  const handleLongPress = useCallback(() => {
    if (!interactive) return;
    lastTapRef.current = 0;
    cancelSleepy(false);
    activeChoreoAnimRef.current?.stop();
    activeJumpAnimRef.current?.stop();
    activePurrAnimRef.current?.stop();
    isChoreoActiveRef.current = false;

    if (jumpResetRef.current) {
      clearTimeout(jumpResetRef.current);
      jumpResetRef.current = null;
      isJumpingRef.current = false;
      setIsJumping(false);
    }
    if (purrResetRef.current) clearTimeout(purrResetRef.current);

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    }
    playSound('petPurr');
    isPurringRef.current = true;
    setIsPurring(true);
    triggerJoyBurst();

    const restL = resolvedMood === 'alert' ? -10 : 0;
    const restR = resolvedMood === 'alert' ? 10 : 0;

    const purrAnim = Animated.parallel([
      // Soft cozy petting squish pulse
      Animated.sequence([
        Animated.parallel([
          Animated.timing(squashY, { toValue: 0.9, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
          Animated.timing(squashX, { toValue: 1.09, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        ]),
        Animated.parallel([
          Animated.timing(squashY, { toValue: 0.94, duration: 180, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
          Animated.timing(squashX, { toValue: 1.05, duration: 180, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        ]),
        Animated.parallel([
          Animated.timing(squashY, { toValue: 0.9, duration: 180, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
          Animated.timing(squashX, { toValue: 1.08, duration: 180, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        ]),
        Animated.parallel([
          Animated.spring(squashY, { toValue: 1, friction: 7, tension: 90, useNativeDriver: USE_NATIVE }),
          Animated.spring(squashX, { toValue: 1, friction: 7, tension: 90, useNativeDriver: USE_NATIVE }),
        ]),
      ]),
      // Rhythmic gentle purr wiggle
      Animated.sequence([
        Animated.timing(bodyTilt, { toValue: -3.5, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(bodyTilt, { toValue: 3.5, duration: 190, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(bodyTilt, { toValue: -2.8, duration: 180, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(bodyTilt, { toValue: 2.2, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.spring(bodyTilt, { toValue: 0, friction: 7, tension: 100, useNativeDriver: USE_NATIVE }),
      ]),
      // Cozy relaxed ears during petting
      Animated.sequence([
        Animated.parallel([
          Animated.timing(earLRot, { toValue: restL + 6, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.timing(earRRot, { toValue: restR - 6, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        ]),
        Animated.delay(540),
        Animated.parallel([
          Animated.spring(earLRot, { toValue: restL, friction: 7, tension: 105, useNativeDriver: USE_NATIVE }),
          Animated.spring(earRRot, { toValue: restR, friction: 7, tension: 105, useNativeDriver: USE_NATIVE }),
        ]),
      ]),
      // Soft cheek blush glow
      Animated.sequence([
        Animated.timing(cheekPulse, { toValue: 1, duration: 200, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.delay(660),
        Animated.timing(cheekPulse, { toValue: 0.35, duration: 360, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    ]);

    activePurrAnimRef.current = purrAnim;
    purrAnim.start();

    purrResetRef.current = setTimeout(() => {
      isPurringRef.current = false;
      if (mountedRef.current) setIsPurring(false);
      purrResetRef.current = null;
    }, 1150);

    onInteract?.('pet');
  }, [bodyTilt, cancelSleepy, cheekPulse, earLRot, earRRot, interactive, onInteract, resolvedMood, squashX, squashY, triggerJoyBurst]);

  const handleStageLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 120) setStageWidth(w);
  }, []);

  // ── Derived display glyphs (blissful purr, joyful tap/celebration, or cozy sleepy) ─
  const [baseEyeL, baseEyeR] = useMemo(() => parseEyePair(cfg.eyes), [cfg.eyes]);
  const joyful = !isPurring && (isJumping || resolvedMood === 'celebrating');
  const displayEyeL = isPurring ? '˘' : joyful ? (baseEyeL === '^' ? 'ᵔ' : '^') : isSleepy ? '˘' : baseEyeL;
  const displayEyeR = isPurring ? '˘' : joyful ? (baseEyeR === '^' ? 'ᵔ' : '^') : isSleepy ? '˘' : baseEyeR;
  const displayMouth = isPurring ? 'ᴗ' : joyful ? (cfg.mouth === '▽' ? 'ω' : '▽') : cfg.mouth;

  // ── Interpolated transforms ───────────────────────────────────────────
  const breathScaleY = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.032] });
  const breathScaleX = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.984] });
  const breathOffsetY = breath.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] });

  const tiltDeg = bodyTilt.interpolate({ inputRange: [-15, 15], outputRange: ['-15deg', '15deg'] });
  const spinDeg = trickSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const earLDeg = earLRot.interpolate({ inputRange: [-25, 25], outputRange: ['-25deg', '25deg'] });
  const earRDeg = earRRot.interpolate({ inputRange: [-25, 25], outputRange: ['-25deg', '25deg'] });

  const combinedJumpY = Animated.add(jumpY, stepHopY);
  const shadowScaleX = combinedJumpY.interpolate({
    inputRange: [-30, -8, 0, 6],
    outputRange: [0.58, 0.86, 1, 1.08],
    extrapolate: 'clamp',
  });
  const shadowOpacity = combinedJumpY.interpolate({
    inputRange: [-30, -8, 0, 6],
    outputRange: [0.28, 0.72, 0.95, 1],
    extrapolate: 'clamp',
  });

  const cheekOpacity = cheekPulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] });
  const cheekScale = cheekPulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.15] });

  // Drifting typographic 'z' interpolations for cozy sleepy moments
  const z1Opacity = z1Progress.interpolate({
    inputRange: [0, 0.2, 0.72, 1],
    outputRange: [0, 0.78, 0.62, 0],
  });
  const z1TranslateX = z1Progress.interpolate({ inputRange: [0, 1], outputRange: [0, 15] });
  const z1TranslateY = z1Progress.interpolate({ inputRange: [0, 1], outputRange: [0, -22] });
  const z1Scale = z1Progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.72, 1.04, 1.1] });

  const z2Opacity = z2Progress.interpolate({
    inputRange: [0, 0.22, 0.72, 1],
    outputRange: [0, 0.56, 0.42, 0],
  });
  const z2TranslateX = z2Progress.interpolate({ inputRange: [0, 1], outputRange: [4, 21] });
  const z2TranslateY = z2Progress.interpolate({ inputRange: [0, 1], outputRange: [-4, -28] });
  const z2Scale = z2Progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.64, 0.9, 0.98] });

  const bubbleTranslateY = bubbleAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const bubbleScale = bubbleAnim.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] });
  const bubbleFollowX = roamX.interpolate({
    inputRange: [-80, 0, 80],
    outputRange: [-32, 0, 32],
    extrapolate: 'clamp',
  });
  const tailFollowX = roamX.interpolate({
    inputRange: [-80, 0, 80],
    outputRange: [-44, 0, 44],
    extrapolate: 'clamp',
  });

  // ── Ambient twinkle + celebration burst interpolation ────────────────
  const ambientOpacity = (v: Animated.Value) =>
    v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.15, 0.75, 0.15] });
  const ambientLift = (v: Animated.Value) =>
    v.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const ambientScale = (v: Animated.Value) =>
    v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.75, 1.05, 0.8] });

  const burstOpacity = joyBurst.interpolate({
    inputRange: [0, 0.12, 0.62, 1],
    outputRange: [0, 1, 0.72, 0],
  });
  const burstLift = joyBurst.interpolate({ inputRange: [0, 1], outputRange: [0, -40] });
  const burstScale = joyBurst.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.35, 1.15, 0.82],
  });

  // ── Optical typography sizing ─────────────────────────────────────────
  const glyphSize = Math.max(22, Math.round(size * 0.245));
  const earSize = Math.round(glyphSize * 1.03);
  const eyeSize = Math.round(glyphSize * 1.02);
  const mouthSize = Math.round(glyphSize * 0.96);
  const cheekSize = Math.round(glyphSize * 0.86);
  const sleepyZSize = Math.max(12, Math.round(glyphSize * 0.42));
  const customFontSize = cfg.customText
    ? Math.max(20, Math.round(glyphSize * (cfg.customText.length > 10 ? 0.78 : 0.94)))
    : glyphSize;

  const shadowWidth = Math.round(size * 0.78);
  const shadowHeight = Math.max(12, Math.round(size * 0.115));
  const bodyStageHeight = Math.max(76, Math.round(size * 0.62));

  const isDark = getThemeMode() === 'dark';
  const resolvedInk = inkColorProp ?? C.ink;
  const inkBoost = boldBoostStyle(resolvedInk);
  const accentBoost = boldBoostStyle(cfg.accent);
  const purrBlushColor = isDark ? 'rgba(244, 114, 182, 0.24)' : 'rgba(244, 114, 182, 0.2)';

  const characterBody = (
    <Animated.View
      style={[
        styles.characterAnchor,
        {
          height: bodyStageHeight,
          transform: [{ translateX: roamX }],
        },
      ]}
    >
      {/* Soft ambient sparkles orbiting Eggy */}
      {!isSleepy ? (
        <View pointerEvents="none" style={styles.ambientLayer}>
          <Animated.Text
            selectable={false}
            style={[
              styles.ambientGlyph,
              styles.ambientA,
              { color: cfg.accent, opacity: ambientOpacity(twinkleA), transform: [{ translateY: ambientLift(twinkleA) }, { scale: ambientScale(twinkleA) }] },
            ]}
          >
            ✦
          </Animated.Text>
          <Animated.Text
            selectable={false}
            style={[
              styles.ambientGlyph,
              styles.ambientB,
              { color: C.accent, opacity: ambientOpacity(twinkleB), transform: [{ translateY: ambientLift(twinkleB) }, { scale: ambientScale(twinkleB) }] },
            ]}
          >
            ✧
          </Animated.Text>
          <Animated.Text
            selectable={false}
            style={[
              styles.ambientGlyph,
              styles.ambientC,
              { color: C.ink3, opacity: ambientOpacity(twinkleC), transform: [{ translateY: ambientLift(twinkleC) }, { scale: ambientScale(twinkleC) }] },
            ]}
          >
            ✦
          </Animated.Text>
        </View>
      ) : null}

      {/* Joy burst — little hearts, notes & sparkles on every tap or celebration */}
      <Animated.View pointerEvents="none" style={styles.burstLayer}>
        {([
          ['✦', -44, -16, 16, cfg.accent, 0],
          ['♥', 42, -20, 14, '#F472B6', 0.05],
          ['♪', -28, -34, 15, C.accent, 0.08],
          ['✧', 26, -38, 17, C.amber, 0.03],
        ] as const).map(([glyph, dx, _dy, fs, color], i) => (
          <Animated.Text
            key={i}
            selectable={false}
            style={[
              styles.burstGlyph,
              {
                fontSize: fs,
                color,
                opacity: burstOpacity,
                transform: [
                  { translateX: dx },
                  { translateY: burstLift },
                  { scale: burstScale },
                ],
              },
            ]}
          >
            {glyph}
          </Animated.Text>
        ))}
      </Animated.View>

      {/* Dynamic soft ground shadow — tracks roaming & pulses softly on every hop! */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shadowWrap,
          {
            width: shadowWidth,
            height: shadowHeight,
            bottom: 4,
            opacity: shadowOpacity,
            transform: [{ scaleX: shadowScaleX }],
          },
        ]}
      >
        <Svg width={shadowWidth} height={shadowHeight} viewBox="0 0 120 22">
          <Defs>
            <RadialGradient id="eggyGroundShadow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0%" stopColor="#0E1111" stopOpacity={isDark ? 0.34 : 0.11} />
              <Stop offset="55%" stopColor="#0E1111" stopOpacity={isDark ? 0.14 : 0.05} />
              <Stop offset="100%" stopColor="#0E1111" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="60" cy="11" rx="58" ry="10" fill="url(#eggyGroundShadow)" />
        </Svg>
      </Animated.View>

      {/* Cozy sleepy drifting typographic 'z' (pure bold text, zero emojis) */}
      {isSleepy ? (
        <View pointerEvents="none" style={styles.sleepyZAnchor}>
          <Animated.Text
            selectable={false}
            style={[
              styles.sleepyZText,
              {
                fontSize: sleepyZSize,
                opacity: z1Opacity,
                transform: [
                  { translateX: z1TranslateX },
                  { translateY: z1TranslateY },
                  { scale: z1Scale },
                ],
              },
            ]}
          >
            z
          </Animated.Text>
          <Animated.Text
            selectable={false}
            style={[
              styles.sleepyZText,
              {
                fontSize: Math.max(10, Math.round(sleepyZSize * 0.8)),
                opacity: z2Opacity,
                transform: [
                  { translateX: z2TranslateX },
                  { translateY: z2TranslateY },
                  { scale: z2Scale },
                ],
              },
            ]}
          >
            z
          </Animated.Text>
        </View>
      ) : null}

      {/* Squash-and-stretch physics + breathing + jump + stretch lift + tilt + trick spin rig */}
      <Animated.View
        style={[
          styles.rigRow,
          {
            transform: [
              { translateY: combinedJumpY },
              { translateY: stretchOffsetY },
              { translateY: breathOffsetY },
              { scaleX: breathScaleX },
              { scaleY: breathScaleY },
              { scaleX: squashX },
              { scaleY: squashY },
              { scale: trickScale },
              { rotate: tiltDeg },
              { rotate: spinDeg },
            ],
          },
        ]}
      >
        {/* Subtle cozy blush glow during petting purr */}
        {isPurring ? (
          <View pointerEvents="none" style={styles.purrGlowRow}>
            <View style={[styles.purrGlowDot, { backgroundColor: purrBlushColor }]} />
            <View style={[styles.purrGlowDot, { backgroundColor: purrBlushColor }]} />
          </View>
        ) : null}

        {/* Highest-tier unlocked habit charm — minimalist side emblem, never cluttered */}
        {topCharm ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -Math.max(4, Math.round(size * 0.06)),
              right: -Math.max(8, Math.round(size * 0.085)),
              zIndex: 5,
            }}
          >
            {topCharm === 'budgetCrown' ? (
              <Svg width={15} height={11} viewBox="0 0 15 11">
                <Path
                  d="M1.5 9.5 L3 3.2 L6 6.2 L7.5 1.5 L9 6.2 L12 3.2 L13.5 9.5 Z"
                  fill="#D4A853"
                  stroke="#F5D78E"
                  strokeWidth={0.9}
                  strokeLinejoin="round"
                />
              </Svg>
            ) : topCharm === 'billGlasses' ? (
              <Svg width={17} height={9} viewBox="0 0 17 9">
                <Circle cx="4.5" cy="4.5" r="3.1" fill="none" stroke="#0284C7" strokeWidth={1.4} />
                <Circle cx="12.5" cy="4.5" r="3.1" fill="none" stroke="#0284C7" strokeWidth={1.4} />
                <Line x1="7.6" y1="4.5" x2="9.4" y2="4.5" stroke="#0284C7" strokeWidth={1.4} />
              </Svg>
            ) : topCharm === 'goldCoin' ? (
              <Svg width={13} height={13} viewBox="0 0 13 13">
                <Circle cx="6.5" cy="6.5" r="5.4" fill="#D4A853" stroke="#F5D78E" strokeWidth={1.1} />
                <Circle cx="5" cy="4.8" r="1.3" fill="#FFF7DF" opacity={0.85} />
              </Svg>
            ) : (
              <Svg width={13} height={12} viewBox="0 0 13 12">
                <Path
                  d="M2.2 10.2 C2.8 4.8, 6.8 1.8, 11.4 1.6 C11 6.4, 8 9.6, 2.2 10.2 Z"
                  fill="#00B86B"
                />
                <Path
                  d="M2.4 10 C5.2 7.4, 7.6 5.2, 9.8 3.2"
                  stroke="#A7F3D0"
                  strokeWidth={0.9}
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            )}
          </View>
        ) : null}
        {resolvedStage ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -Math.max(14, Math.round(size * 0.12)),
              alignSelf: 'center',
              zIndex: 4,
            }}
          >
            {resolvedStage === 'sprout' ? (
              <Svg width={20} height={14} viewBox="0 0 20 14">
                <Path d="M10 13 C10 8, 6 4, 2 3 C4 7, 7 9, 10 10" fill="#00B86B" />
                <Path d="M10 13 C10 7, 14 3, 18 2 C16 6, 13 8, 10 10" fill="#34D399" />
              </Svg>
            ) : resolvedStage === 'buddy' ? (
              <Svg width={26} height={10} viewBox="0 0 26 10">
                <Ellipse cx="7" cy="5" rx="4.5" ry="2.8" fill="#00B86B" opacity={0.9} />
                <Ellipse cx="19" cy="5" rx="4.5" ry="2.8" fill="#34D399" opacity={0.9} />
                <Ellipse cx="13" cy="5" rx="2.4" ry="2.4" fill="#059669" />
              </Svg>
            ) : resolvedStage === 'keeper' || resolvedStage === 'guardian' ? (
              <Svg width={24} height={14} viewBox="0 0 24 14">
                <Path
                  d="M2 12 L4 4 L9 8 L12 2 L15 8 L20 4 L22 12 Z"
                  fill={resolvedStage === 'guardian' ? '#0F766E' : '#D4A853'}
                  stroke={resolvedStage === 'guardian' ? '#14B8A6' : '#F3D078'}
                  strokeWidth={1}
                  strokeLinejoin="round"
                />
              </Svg>
            ) : resolvedStage === 'legend' ? (
              <Svg width={30} height={10} viewBox="0 0 30 10">
                <Ellipse
                  cx="15"
                  cy="5"
                  rx="12"
                  ry="3.2"
                  fill="none"
                  stroke="#D4A853"
                  strokeWidth={2}
                />
              </Svg>
            ) : null}
          </View>
        ) : null}
        {cfg.customText ? (
          <Text
            numberOfLines={1}
            selectable={false}
            style={[
              styles.glyphBase,
              inkBoost,
              {
                fontSize: customFontSize,
                lineHeight: Math.round(customFontSize * 1.25),
                color: resolvedInk,
              },
            ]}
          >
            {cfg.customText}
          </Text>
        ) : (
          <View style={styles.partsRow}>
            {/* Left Ear */}
            {cfg.earsLeft ? (
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    marginRight: Math.max(2, Math.round(glyphSize * 0.08)),
                    transform: [{ translateY: earLY }, { rotate: earLDeg }],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    inkBoost,
                    { fontSize: earSize, lineHeight: Math.round(earSize * 1.22), color: resolvedInk },
                  ]}
                >
                  {cfg.earsLeft}
                </Text>
              </Animated.View>
            ) : null}

            {/* Left Cheek */}
            {cfg.cheeks ? (
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    opacity: cheekOpacity,
                    transform: [{ scale: cheekScale }],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    accentBoost,
                    { fontSize: cheekSize, lineHeight: Math.round(cheekSize * 1.2), color: cfg.accent },
                  ]}
                >
                  {cfg.cheeks}
                </Text>
              </Animated.View>
            ) : null}

            {/* Eye & Mouth Core Cluster */}
            <View style={styles.faceCore}>
              {/* Left Eye */}
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    transform: [
                      { translateX: eyeX },
                      { translateY: eyeY },
                      { scale: eyeAlertScale },
                      { scaleY: eyeScaleY },
                    ],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    inkBoost,
                    { fontSize: eyeSize, lineHeight: Math.round(eyeSize * 1.22), color: resolvedInk },
                  ]}
                >
                  {displayEyeL}
                </Text>
              </Animated.View>

              {/* Mouth */}
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    marginHorizontal: Math.max(3, Math.round(glyphSize * 0.14)),
                    transform: [{ translateY: mouthY }, { scaleY: mouthScaleY }],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    inkBoost,
                    { fontSize: mouthSize, lineHeight: Math.round(mouthSize * 1.2), color: resolvedInk },
                  ]}
                >
                  {displayMouth}
                </Text>
              </Animated.View>

              {/* Right Eye */}
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    transform: [
                      { translateX: eyeX },
                      { translateY: eyeY },
                      { scale: eyeAlertScale },
                      { scaleY: eyeScaleY },
                    ],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    inkBoost,
                    { fontSize: eyeSize, lineHeight: Math.round(eyeSize * 1.22), color: resolvedInk },
                  ]}
                >
                  {displayEyeR}
                </Text>
              </Animated.View>
            </View>

            {/* Right Cheek */}
            {cfg.cheeks ? (
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    opacity: cheekOpacity,
                    transform: [{ scale: cheekScale }],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    accentBoost,
                    { fontSize: cheekSize, lineHeight: Math.round(cheekSize * 1.2), color: cfg.accent },
                  ]}
                >
                  {cfg.cheeks}
                </Text>
              </Animated.View>
            ) : null}

            {/* Right Ear */}
            {cfg.earsRight ? (
              <Animated.View
                style={[
                  styles.partBox,
                  {
                    marginLeft: Math.max(2, Math.round(glyphSize * 0.08)),
                    transform: [{ translateY: earRY }, { rotate: earRDeg }],
                  },
                ]}
              >
                <Text
                  selectable={false}
                  style={[
                    styles.glyphBase,
                    inkBoost,
                    { fontSize: earSize, lineHeight: Math.round(earSize * 1.22), color: resolvedInk },
                  ]}
                >
                  {cfg.earsRight}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );

  return (
    <View
      onLayout={handleStageLayout}
      style={[styles.stageRoot, roam ? styles.stageFullWidth : { minWidth: size }]}
    >
      {/* Conversational Speech Bubble */}
      {activeBubble ? (
        <Animated.View
          style={[
            styles.bubbleOuter,
            {
              opacity: bubbleAnim,
              transform: [
                { translateX: roam ? bubbleFollowX : 0 },
                { translateY: bubbleTranslateY },
                { scale: bubbleScale },
              ],
            },
          ]}
        >
          <Pressable
            onPress={onBubblePress ?? (interactive ? handleTap : undefined)}
            disabled={!onBubblePress && !interactive}
            accessibilityRole="button"
            accessibilityLabel={activeBubble}
            style={({ pressed }) => [
              styles.bubbleCard,
              pressed && (onBubblePress || interactive) ? styles.bubblePressed : null,
            ]}
          >
            <View style={[styles.bubbleDot, { backgroundColor: cfg.accent }]} />
            <Text style={styles.bubbleText} numberOfLines={2}>
              {activeBubble}
            </Text>
          </Pressable>
          {/* Crisp pointer tail tracking Eggy */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.bubbleTailWrap,
              {
                transform: [{ translateX: roam ? tailFollowX : 0 }],
              },
            ]}
          >
            <View style={styles.bubbleTailDiamond} />
          </Animated.View>
        </Animated.View>
      ) : null}

      {/* Interactive Eggy Character */}
      {interactive ? (
        <Pressable
          onPress={handleTap}
          onLongPress={handleLongPress}
          delayLongPress={380}
          accessibilityRole="button"
          accessibilityLabel={`Tap Eggy ${formatKaomojiString(cfg)}`}
          style={[
            styles.pressableStage,
            Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
          ]}
        >
          {characterBody}
        </Pressable>
      ) : (
        <View style={styles.pressableStage}>{characterBody}</View>
      )}
    </View>
  );
}

export const EggyPet = React.memo(EggyPetComponent);

export interface EggyAvatarProps {
  pet?: Partial<EggyPetConfig> | null;
  bgId?: AvatarId;
  size?: number;
}

export function EggyAvatar({ pet, bgId = 'shiba', size = 44 }: EggyAvatarProps): React.JSX.Element {
  const cfg = useMemo(() => resolvePetConfig(pet), [pet]);
  const theme = AVATAR_BG_COLORS[bgId] ?? AVATAR_BG_COLORS.shiba;
  const [eyeL, eyeR] = useMemo(() => parseEyePair(cfg.eyes), [cfg.eyes]);

  const isCompact = size < 52;
  const cheekColor = bgId === 'emerald' || bgId === 'night' ? theme.accent : cfg.accent;
  const fgBoost = boldBoostStyle(theme.fg);

  if (cfg.customText) {
    const len = cfg.customText.length;
    const fs = Math.max(8, Math.round(size * (len > 8 ? 0.16 : len > 5 ? 0.2 : 0.25)));
    return (
      <View
        style={[
          styles.avatarCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: theme.bg,
            borderColor: theme.border,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
          selectable={false}
          style={[
            styles.glyphBase,
            fgBoost,
            { fontSize: fs, color: theme.fg, textAlign: 'center', paddingHorizontal: 2 },
          ]}
        >
          {cfg.customText}
        </Text>
      </View>
    );
  }

  if (isCompact) {
    const compactFont = Math.max(9, Math.round(size * 0.285));
    return (
      <View
        style={[
          styles.avatarCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: theme.bg,
            borderColor: theme.border,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          selectable={false}
          style={[
            styles.glyphBase,
            fgBoost,
            {
              fontSize: compactFont,
              color: theme.fg,
              letterSpacing: -0.4,
            },
          ]}
        >
          {`${eyeL}${cfg.mouth}${eyeR}`}
        </Text>
      </View>
    );
  }

  // Studio large circular badge (e.g. Profile 86px): full bold kaomoji with tinted cheeks!
  const fullLen = (cfg.earsLeft + cfg.earsRight + cfg.cheeks + cfg.cheeks).length + 3;
  const fullFont = Math.max(12, Math.round(size * (fullLen > 8 ? 0.175 : 0.21)));

  return (
    <View
      style={[
        styles.avatarCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.bg,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={styles.avatarFaceRow}>
        {cfg.earsLeft ? (
          <Text selectable={false} style={[styles.glyphBase, fgBoost, { fontSize: fullFont, color: theme.fg }]}>
            {cfg.earsLeft}
          </Text>
        ) : null}
        {cfg.cheeks ? (
          <Text
            selectable={false}
            style={[
              styles.glyphBase,
              { fontSize: Math.round(fullFont * 0.88), color: cheekColor, fontWeight: '800' },
            ]}
          >
            {cfg.cheeks}
          </Text>
        ) : null}
        <Text
          selectable={false}
          style={[
            styles.glyphBase,
            fgBoost,
            { fontSize: fullFont, color: theme.fg, letterSpacing: -0.3 },
          ]}
        >
          {`${eyeL}${cfg.mouth}${eyeR}`}
        </Text>
        {cfg.cheeks ? (
          <Text
            selectable={false}
            style={[
              styles.glyphBase,
              { fontSize: Math.round(fullFont * 0.88), color: cheekColor, fontWeight: '800' },
            ]}
          >
            {cfg.cheeks}
          </Text>
        ) : null}
        {cfg.earsRight ? (
          <Text selectable={false} style={[styles.glyphBase, fgBoost, { fontSize: fullFont, color: theme.fg }]}>
            {cfg.earsRight}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = themedStyles({
  stageRoot: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 4,
    paddingBottom: 2,
  },
  stageFullWidth: {
    width: '100%',
  },
  bubbleOuter: {
    alignItems: 'center',
    marginBottom: 10,
    maxWidth: '92%',
    zIndex: 4,
  },
  bubbleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EAE6',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 9,
    maxWidth: 310,
    shadowColor: '#0E1111',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  bubblePressed: {
    backgroundColor: '#F7FAF8',
  },
  bubbleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  bubbleText: {
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 18,
    color: C.ink,
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  bubbleTailWrap: {
    height: 8,
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: -5,
  },
  bubbleTailDiamond: {
    width: 10,
    height: 10,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E2EAE6',
    transform: [{ rotate: '45deg' }],
  },
  pressableStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  characterAnchor: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  shadowWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientLayer: {
    position: 'absolute',
    top: -8,
    left: -12,
    right: -12,
    bottom: 0,
    zIndex: 2,
  },
  ambientGlyph: {
    position: 'absolute',
    fontFamily: F.bold,
    includeFontPadding: false,
  },
  ambientA: { top: 18, left: 6, fontSize: 15 },
  ambientB: { top: 34, right: 8, fontSize: 12 },
  ambientC: { top: 4, right: 28, fontSize: 10 },
  burstLayer: {
    position: 'absolute',
    top: '42%',
    left: '50%',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  burstGlyph: {
    position: 'absolute',
    fontFamily: F.bold,
    includeFontPadding: false,
    textAlign: 'center',
  },
  sleepyZAnchor: {
    position: 'absolute',
    top: 4,
    right: -4,
    zIndex: 3,
  },
  sleepyZText: {
    position: 'absolute',
    fontFamily: F.bold,
    color: C.ink2,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  rigRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  purrGlowRow: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '68%',
    top: '48%',
    zIndex: 0,
  },
  purrGlowDot: {
    width: 14,
    height: 9,
    borderRadius: 99,
  },
  partsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceCore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphBase: {
    fontFamily: KAOMOJI_FONT,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  avatarCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  avatarFaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingHorizontal: 3,
  },
});
