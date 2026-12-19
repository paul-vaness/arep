import { Platform, StyleSheet } from 'react-native';
import type { ArepIconName } from './components/ArepIcons';
import type { Category } from './types';

export type IconName = ArepIconName;

/**
 * arep. Design System — Maya-Inspired Fresh Emerald Green Fintech.
 * Pure white canvas, soft sage-mist panels, obsidian ink, vibrant Maya emerald accent.
 */
export interface ThemePalette {
  bg: string;
  webBackdrop: string;
  surface: string;
  mist: string;
  recessed: string;
  border: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentDeep: string;
  accentTint: string;
  amber: string;
  amberTint: string;
  warn: string;
  warnTint: string;
  danger: string;
  dangerTint: string;
  info: string;
  infoTint: string;
  obsidian: string;
  obsidianCard: string;
  obsidianLine: string;
  emeraldBright: string;
  brass: string;
}

const LIGHT: ThemePalette = {
  bg: '#FFFFFF',          // Pure white crisp fintech canvas
  webBackdrop: '#F5F7F6', // Subtle desktop outer backdrop around centered mobile frame
  surface: '#FFFFFF',     // Primary elevated surface
  mist: '#F5F7F6',        // Soft cool sage-mist panels & icon circles
  recessed: '#EDF1EF',    // Tracks & muted chips
  border: '#E7ECE9',      // Crisp subtle hairline border
  ink: '#0E1111',         // Deep obsidian ink
  ink2: '#5A6660',        // Secondary slate-sage ink
  ink3: '#6E7A74',        // Subtle label / placeholder ink
  accent: '#00B86B',      // Vibrant Maya Emerald primary brand accent
  accentDeep: '#009958',  // Pressed / deeper emerald
  accentTint: '#E6F8F0',  // Soft mint pedestal & active tint
  amber: '#D4A853',       // Warm brushed brass-gold highlight
  amberTint: '#FEF5E0',   // Soft amber tint
  warn: '#D97706',        // Clean amber warning
  warnTint: '#FEF3C7',    // Soft amber pill
  danger: '#DC2626',      // Crisp red alert
  dangerTint: '#FEE2E2',  // Soft red tint
  info: '#0284C7',        // Calm sky blue info
  infoTint: '#E0F2FE',    // Soft sky tint
  obsidian: '#0E1111',    // Dark membership card & Year in Review stage
  obsidianCard: '#171C1A',
  obsidianLine: '#262E2B',
  emeraldBright: '#00D67E', // Bright emerald highlight on dark stages
  brass: '#D4A853',
};

const DARK: ThemePalette = {
  bg: '#0A0F0E',
  webBackdrop: '#050807',
  surface: '#121917',
  mist: '#151D1B',
  recessed: '#202B27',
  border: '#283430',
  ink: '#F2F7F5',
  ink2: '#A8B6B0',
  ink3: '#899791',
  accent: '#00D67E',
  accentDeep: '#2EE59D',
  accentTint: '#0E2A20',
  amber: '#E4BC6A',
  amberTint: '#2C2415',
  warn: '#FBBF24',
  warnTint: '#3A2A0C',
  danger: '#F87171',
  dangerTint: '#3A1717',
  info: '#38BDF8',
  infoTint: '#0C2A3A',
  obsidian: '#070B0A',
  obsidianCard: '#111715',
  obsidianLine: '#222C29',
  emeraldBright: '#2EE59D',
  brass: '#E4BC6A',
};

export type ThemeMode = 'light' | 'dark';
let activeThemeMode: ThemeMode = 'light';

export function setThemeMode(mode: ThemeMode): void {
  activeThemeMode = mode;
}

export function getThemeMode(): ThemeMode {
  return activeThemeMode;
}

export function getPalette(): ThemePalette {
  return activeThemeMode === 'dark' ? DARK : LIGHT;
}

/** Live palette. Inline reads always resolve to the active theme. */
export const C = {} as ThemePalette;
for (const key of Object.keys(LIGHT) as (keyof ThemePalette)[]) {
  Object.defineProperty(C, key, {
    enumerable: true,
    get: () => getPalette()[key],
  });
}

const BG_MAP_LIGHT_TO_DARK: Record<string, string> = {
  '#FFFFFF': DARK.surface,
  '#F5F7F6': '#111816',
  '#F7FAF8': '#111816',
  '#FAF6F0': '#1A1915',
  '#EDF1EF': DARK.recessed,
  '#E7ECE9': DARK.border,
  '#E2EAE6': DARK.border,
  '#DCE3E0': '#313D39',
  '#E6F8F0': DARK.accentTint,
  '#FEF5E0': DARK.amberTint,
  '#FEF3C7': DARK.warnTint,
  '#FEE2E2': DARK.dangerTint,
  '#E0F2FE': DARK.infoTint,
  '#ECE4D8': DARK.border,
  '#E5D3B3': DARK.border,
};

const COLOR_KEYS = new Set([
  'color',
  'backgroundColor',
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  'borderStartColor',
  'borderEndColor',
  'outlineColor',
  'textDecorationColor',
  'tintColor',
]);

function parseHexColor(value: string): [number, number, number] | null {
  const hex = value.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function mixHex(a: string, b: string, amount: number): string {
  const pa = parseHexColor(a);
  const pb = parseHexColor(b);
  if (!pa || !pb) return b;
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * amount));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function mapDarkColor(prop: string, value: string): string {
  const upper = value.trim().toUpperCase();
  if (upper.startsWith('RGBA') || upper.startsWith('RGB')) return value;
  const parsed = parseHexColor(upper);
  if (!parsed) return value;
  const [r, g, b] = parsed;
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = max === 0 ? 0 : (max - min) / max;

  if (prop === 'color' || prop === 'textDecorationColor' || prop === 'tintColor') {
    if (upper === '#FFFFFF' || upper === '#FFF') return value;
    if (sat < 0.28) {
      if (lum < 60) return DARK.ink;
      if (lum < 115) return DARK.ink2;
      if (lum < 180) return DARK.ink3;
    }
    return value;
  }

  if (prop === 'backgroundColor' || prop.endsWith('Color')) {
    if (BG_MAP_LIGHT_TO_DARK[upper]) return BG_MAP_LIGHT_TO_DARK[upper];
    if (lum < 70 && sat < 0.35) return value;
    if (lum > 205) {
      if (sat < 0.1) return DARK.surface;
      return mixHex(`#${parsed.map((v) => v.toString(16).padStart(2, '0')).join('')}`, DARK.bg, 0.84);
    }
    if (lum > 170) {
      return mixHex(`#${parsed.map((v) => v.toString(16).padStart(2, '0')).join('')}`, DARK.recessed, 0.7);
    }
    return value;
  }
  return value;
}

function transformStyle<T extends Record<string, unknown>>(style: T): T {
  const out: Record<string, unknown> = { ...style };
  for (const [prop, value] of Object.entries(style)) {
    if (COLOR_KEYS.has(prop) && typeof value === 'string') {
      out[prop] = mapDarkColor(prop, value);
    }
  }
  return out as T;
}

const styleCache = new WeakMap<object, { mode: ThemeMode; styles: Record<string, unknown> }>();

/**
 * Wraps a StyleSheet-like object so reads resolve through the active palette.
 * Style declarations stay readable with the light palette tokens while dark
 * mode gets a complete, cached mapping with zero per-component rewrites.
 */
export const themedStyles: typeof StyleSheet.create = ((styles: Record<string, unknown>) =>
  new Proxy(styles, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (activeThemeMode === 'light' || !value || typeof value !== 'object' || Array.isArray(value)) {
        return value;
      }
      let cached = styleCache.get(target);
      if (!cached || cached.mode !== activeThemeMode) {
        cached = { mode: activeThemeMode, styles: {} as Record<string, unknown> };
        styleCache.set(target, cached);
      }
      if (typeof prop === 'string') {
        if (!(prop in cached.styles)) {
          cached.styles[prop] = transformStyle(value as Record<string, unknown>);
        }
        return cached.styles[prop];
      }
      return value;
    },
  })) as typeof StyleSheet.create;

const WEB_SANS_FALLBACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/**
 * Plus Jakarta Sans natively includes the Philippine Peso glyph (₱, U+20B1)
 * across all four weights (400–700), guaranteeing ₱ and digits render in the
 * exact same geometric sans-serif typeface on Web, Android, and iOS.
 */
export const F = {
  regular: Platform.OS === 'web' ? `PlusJakartaSans_400Regular, ${WEB_SANS_FALLBACK}` : 'PlusJakartaSans_400Regular',
  medium: Platform.OS === 'web' ? `PlusJakartaSans_500Medium, ${WEB_SANS_FALLBACK}` : 'PlusJakartaSans_500Medium',
  semi: Platform.OS === 'web' ? `PlusJakartaSans_600SemiBold, ${WEB_SANS_FALLBACK}` : 'PlusJakartaSans_600SemiBold',
  bold: Platform.OS === 'web' ? `PlusJakartaSans_700Bold, ${WEB_SANS_FALLBACK}` : 'PlusJakartaSans_700Bold',
};

export const font = F;

export const TABULAR = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] };

/** Bespoke geometric duotone icon per category (zero emojis, zero generic icon packs). */
export const CAT_ICON: Record<string, { icon: IconName; color: string }> = {
  Food: { icon: 'coffee', color: '#D97706' },
  Transport: { icon: 'ride', color: '#00B86B' },
  Groceries: { icon: 'bag', color: '#0D9488' },
  Bills: { icon: 'bolt', color: '#CA8A04' },
  Shopping: { icon: 'tag', color: '#7C3AED' },
  Subscriptions: { icon: 'repeat', color: '#0284C7' },
  'Load & Data': { icon: 'signal', color: '#009958' },
  Health: { icon: 'heart', color: '#DC2626' },
  Education: { icon: 'book', color: '#4338CA' },
  Entertainment: { icon: 'film', color: '#DB2777' },
  'Personal Care': { icon: 'scissors', color: '#5B6460' },
  'Gifts & Family': { icon: 'gift', color: '#EA580C' },
  Others: { icon: 'layers', color: '#5B6460' },
  Allowance: { icon: 'wallet', color: '#00B86B' },
  Salary: { icon: 'cash', color: '#009958' },
  Freelance: { icon: 'code', color: '#0D9488' },
  'Gifts Received': { icon: 'award', color: '#D4A853' },
  'Other Income': { icon: 'plus', color: '#00B86B' },
  Transfer: { icon: 'transfer', color: '#5B6460' },
  Utang: { icon: 'users', color: '#D97706' },
};

export const catIcon = (c: Category | string) => CAT_ICON[c] ?? CAT_ICON.Others;

export const WALLET_PRESETS: { key: string; name: string; type: 'ewallet' | 'bank' | 'cash' | 'credit'; color: string }[] = [
  { key: 'gcash', name: 'GCash', type: 'ewallet', color: '#0E1111' },
  { key: 'maya', name: 'Maya', type: 'ewallet', color: '#00B86B' },
  { key: 'gotyme', name: 'GoTyme', type: 'bank', color: '#0D9488' },
  { key: 'shopeepay', name: 'ShopeePay', type: 'ewallet', color: '#EA580C' },
  { key: 'grabpay', name: 'GrabPay', type: 'ewallet', color: '#009958' },
  { key: 'bpi', name: 'BPI', type: 'bank', color: '#B91C1C' },
  { key: 'bdo', name: 'BDO', type: 'bank', color: '#1D4ED8' },
  { key: 'unionbank', name: 'UnionBank', type: 'bank', color: '#D97706' },
  { key: 'metrobank', name: 'Metrobank', type: 'bank', color: '#1E3A8A' },
  { key: 'landbank', name: 'Landbank', type: 'bank', color: '#047857' },
  { key: 'seabank', name: 'SeaBank', type: 'bank', color: '#EA580C' },
  { key: 'cash', name: 'Cash', type: 'cash', color: '#3F4A46' },
  { key: 'credit', name: 'Credit Card', type: 'credit', color: '#191D1C' },
];

export const AVATAR_COLORS = ['#00B86B', '#0E1111', '#0D9488', '#D97706', '#4F46E5', '#E11D48'];

export const softShadow = {
  shadowColor: '#0E1111',
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
};
