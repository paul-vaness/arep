import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import type { MedalShape, MedalTier } from '../analytics/achievements';
import { C, F, getThemeMode, themedStyles } from '../theme';

const FACE_ICON = require('../../assets/arep/face-icon.png');

export const ArepLogo: React.FC<{ size?: number; light?: boolean; showMark?: boolean }> = ({
  size = 24,
  light = false,
  showMark = false,
}) => {
  const isDark = light || getThemeMode() === 'dark';
  const markSize = Math.round(size * 1.18);
  const dotSize = Math.max(5, Math.round(size * 0.22));
  const dotGap = Math.max(1.5, Math.round(size * 0.055));
  return (
    <View style={styles.logoRow}>
      {showMark && (
        <View
          style={[
            styles.markWrap,
            {
              width: markSize,
              height: markSize,
              borderRadius: Math.round(markSize * 0.28),
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)',
            },
          ]}
        >
          <Image source={FACE_ICON} style={{ width: markSize, height: markSize }} resizeMode="cover" />
        </View>
      )}
      <View style={styles.wordWrap}>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[
            styles.logoText,
            {
              fontSize: size,
              lineHeight: Math.round(size * 1.22),
              letterSpacing: Number((-size * 0.042).toFixed(2)),
              color: light ? '#FFFFFF' : C.ink,
            },
          ]}
        >
          eggy
        </Text>
        <View
          style={[
            styles.logoDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: Math.ceil(dotSize / 2),
              marginLeft: dotGap,
              marginBottom: Math.round(size * 0.22),
              backgroundColor: isDark ? '#FFCE58' : '#F2AE1C',
            },
          ]}
        />
      </View>
    </View>
  );
};

export const EggyLogo = ArepLogo;

// Maya Emerald, Obsidian, Brushed Gold, and Fresh Mint achievement medal tiers
const TIER_COLORS: Record<MedalTier, { outer: string; inner: string; accent: string }> = {
  emerald: { outer: '#00B86B', inner: '#009958', accent: '#E6F8F0' },
  obsidian: { outer: '#191D1C', inner: '#0E1111', accent: '#D4A853' },
  gold: { outer: '#D4A853', inner: '#B68934', accent: '#FFFBEB' },
  mint: { outer: '#0D9488', inner: '#0F766E', accent: '#CCFBF1' },
};

/**
 * Clean geometric vector achievement medal (zero emojis).
 */
export const BadgeMedal: React.FC<{
  tier: MedalTier;
  shape: MedalShape;
  earned: boolean;
  size?: number;
}> = ({ tier, shape, earned, size = 44 }) => {
  const pal = earned
    ? TIER_COLORS[tier]
    : { outer: '#C3CEC8', inner: '#E6ECE9', accent: '#7C8983' };

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {shape === 'shield' && (
        <>
          <Path d="M24 5 L39 11 V24 C39 33.5 32.5 40 24 43 C15.5 40 9 33.5 9 24 V11 Z" fill={pal.outer} />
          <Path d="M24 10 L34 14.2 V23.6 C34 30.2 29.6 34.9 24 37.2 C18.4 34.9 14 30.2 14 23.6 V14.2 Z" fill={pal.inner} />
          <Path d="M19 24 L22.5 27.5 L30 19.5" fill="none" stroke={pal.accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {shape === 'ribbon' && (
        <>
          <Path d="M16 32 L12 43 L20 39 L24 43 L28 39 L36 43 L32 32 Z" fill={pal.inner} />
          <Circle cx="24" cy="21" r="14" fill={pal.outer} />
          <Circle cx="24" cy="21" r="9.5" fill={pal.inner} />
          <Polygon points="24,14 26.2,18.8 31.4,19.4 27.5,22.9 28.6,28 24,25.4 19.4,28 20.5,22.9 16.6,19.4 21.8,18.8" fill={pal.accent} />
        </>
      )}
      {shape === 'star' && (
        <>
          <Polygon points="24,4 29.8,15.8 42.8,17.7 33.4,26.8 35.6,39.8 24,33.7 12.4,39.8 14.6,26.8 5.2,17.7 18.2,15.8" fill={pal.outer} />
          <Circle cx="24" cy="23.5" r="7.5" fill={pal.inner} />
          <Circle cx="24" cy="23.5" r="3.2" fill={pal.accent} />
        </>
      )}
      {shape === 'hex' && (
        <>
          <Polygon points="24,5 40,14.5 40,33.5 24,43 8,33.5 8,14.5" fill={pal.outer} />
          <Polygon points="24,11 35,17.5 35,30.5 24,37 13,30.5 13,17.5" fill={pal.inner} />
          <Path d="M19 24 H29 M24 19 V29" stroke={pal.accent} strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {shape === 'target' && (
        <>
          <Circle cx="24" cy="24" r="17" fill={pal.outer} />
          <Circle cx="24" cy="24" r="11" fill={pal.accent} />
          <Circle cx="24" cy="24" r="6.5" fill={pal.inner} />
          <Circle cx="24" cy="24" r="2.5" fill={pal.accent} />
        </>
      )}
      {shape === 'chevron' && (
        <>
          <Path d="M24 6 L39 14 V31 L24 42 L9 31 V14 Z" fill={pal.outer} />
          <Path d="M16 21 L24 15 L32 21 M16 29 L24 23 L32 29" fill="none" stroke={pal.accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
};

const styles = themedStyles({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markWrap: { overflow: 'hidden', backgroundColor: C.accent },
  wordWrap: { flexDirection: 'row', alignItems: 'flex-end' },
  logoText: { fontFamily: F.bold, includeFontPadding: false },
  logoDot: {},
});
