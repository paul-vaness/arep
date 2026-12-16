import type { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { Category } from './types';

export type IconName = ComponentProps<typeof Feather>['name'];

/**
 * arep. Design System — Modern Royal Cobalt & Warm Amber Fintech.
 * Zero green, crisp pure white canvas, cool pearl mist, deep midnight ink, royal cobalt accent.
 */
export const C = {
  bg: '#FFFFFF',          // Pure white crisp fintech canvas
  surface: '#FFFFFF',     // Primary elevated surface
  mist: '#F4F6FA',        // Soft cool pearl mist panels & icon circles
  recessed: '#E8EDF5',    // Tracks & muted chips
  border: '#E4E8F0',      // Crisp subtle hairline border
  ink: '#0D101B',         // Deep midnight ink
  ink2: '#555E70',        // Secondary slate ink
  ink3: '#8B94A6',        // Subtle label / placeholder ink
  accent: '#2563EB',      // Vibrant Royal Cobalt primary brand accent
  accentDeep: '#1D4ED8',  // Pressed / deeper cobalt
  accentTint: '#EAF1FF',  // Soft sky-cobalt pedestal & active tint
  amber: '#F59E0B',       // Warm brushed gold/amber highlight
  amberTint: '#FEF3C7',   // Soft amber tint
  warn: '#D97706',        // Clean amber warning
  warnTint: '#FEF3C7',    // Soft amber pill
  danger: '#DC2626',      // Crisp red alert
  dangerTint: '#FEE2E2',  // Soft red tint
  obsidian: '#0D101B',    // Dark membership card & Year in Review stage
  obsidianCard: '#171C2C',
  obsidianLine: '#273047',
  emeraldBright: '#60A5FA', // Cobalt sky highlight on dark stages (kept key name for compatibility)
  brass: '#F59E0B',
};

export const F = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semi: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
};

export const TABULAR = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] };

/** Crisp monochrome/brand Feather vector icon per category (zero emojis, zero green). */
export const CAT_ICON: Record<string, { icon: IconName; color: string }> = {
  Food: { icon: 'coffee', color: '#D97706' },
  Transport: { icon: 'navigation', color: '#2563EB' },
  Groceries: { icon: 'shopping-bag', color: '#4F46E5' },
  Bills: { icon: 'zap', color: '#CA8A04' },
  Shopping: { icon: 'tag', color: '#7C3AED' },
  Subscriptions: { icon: 'repeat', color: '#0284C7' },
  'Load & Data': { icon: 'wifi', color: '#2563EB' },
  Health: { icon: 'heart', color: '#DC2626' },
  Education: { icon: 'book-open', color: '#4338CA' },
  Entertainment: { icon: 'film', color: '#DB2777' },
  'Personal Care': { icon: 'scissors', color: '#555E70' },
  'Gifts & Family': { icon: 'gift', color: '#EA580C' },
  Others: { icon: 'layers', color: '#555E70' },
  Allowance: { icon: 'briefcase', color: '#2563EB' },
  Salary: { icon: 'dollar-sign', color: '#1D4ED8' },
  Freelance: { icon: 'terminal', color: '#4F46E5' },
  'Gifts Received': { icon: 'award', color: '#D97706' },
  'Other Income': { icon: 'plus-circle', color: '#2563EB' },
  Transfer: { icon: 'repeat', color: '#555E70' },
  Utang: { icon: 'users', color: '#D97706' },
};

export const catIcon = (c: Category | string) => CAT_ICON[c] ?? CAT_ICON.Others;

export const WALLET_PRESETS: { key: string; name: string; type: 'ewallet' | 'bank' | 'cash' | 'credit'; color: string }[] = [
  { key: 'gcash', name: 'GCash', type: 'ewallet', color: '#0D101B' },
  { key: 'maya', name: 'Maya', type: 'ewallet', color: '#2563EB' },
  { key: 'gotyme', name: 'GoTyme', type: 'bank', color: '#4F46E5' },
  { key: 'shopeepay', name: 'ShopeePay', type: 'ewallet', color: '#EA580C' },
  { key: 'grabpay', name: 'GrabPay', type: 'ewallet', color: '#1E40AF' },
  { key: 'bpi', name: 'BPI', type: 'bank', color: '#B91C1C' },
  { key: 'bdo', name: 'BDO', type: 'bank', color: '#1D4ED8' },
  { key: 'unionbank', name: 'UnionBank', type: 'bank', color: '#D97706' },
  { key: 'metrobank', name: 'Metrobank', type: 'bank', color: '#1E3A8A' },
  { key: 'landbank', name: 'Landbank', type: 'bank', color: '#334155' },
  { key: 'seabank', name: 'SeaBank', type: 'bank', color: '#EA580C' },
  { key: 'cash', name: 'Cash', type: 'cash', color: '#475569' },
  { key: 'credit', name: 'Credit Card', type: 'credit', color: '#1E293B' },
];

export const AVATAR_COLORS = ['#2563EB', '#0D101B', '#4F46E5', '#D97706', '#7C3AED', '#E11D48'];

export const softShadow = {
  shadowColor: '#0D101B',
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
};
