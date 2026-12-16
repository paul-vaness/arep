import { Platform } from 'react-native';
import type { ArepIconName } from './components/ArepIcons';
import type { Category } from './types';

export type IconName = ArepIconName;

/**
 * arep. Design System — Maya-Inspired Fresh Emerald Green Fintech.
 * Pure white canvas, soft sage-mist panels, obsidian ink, vibrant Maya emerald accent.
 */
export const C = {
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
