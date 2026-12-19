import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { F, themedStyles } from '../theme';

export interface BankLogoProps {
  name: string;
  color?: string;
  size?: number;
  rounded?: number;
}

type RealBankKey =
  | 'gcash'
  | 'maya'
  | 'bpi'
  | 'bdo'
  | 'unionbank'
  | 'seabank'
  | 'gotyme'
  | 'metrobank'
  | 'rcbc'
  | 'landbank'
  | 'securitybank'
  | 'cimb'
  | 'paypal'
  | 'wise'
  | 'grabpay'
  | 'shopeepay';

type BrandKey = RealBankKey | 'cash' | 'credit' | 'custom';

const BANK_LOGOS: Record<RealBankKey, ImageSourcePropType> = {
  gcash: require('../../assets/banks/gcash.png'),
  maya: require('../../assets/banks/maya.png'),
  bpi: require('../../assets/banks/bpi.png'),
  bdo: require('../../assets/banks/bdo.png'),
  unionbank: require('../../assets/banks/unionbank.png'),
  seabank: require('../../assets/banks/seabank.png'),
  gotyme: require('../../assets/banks/gotyme.png'),
  metrobank: require('../../assets/banks/metrobank.png'),
  rcbc: require('../../assets/banks/rcbc.png'),
  landbank: require('../../assets/banks/landbank.png'),
  securitybank: require('../../assets/banks/securitybank.png'),
  cimb: require('../../assets/banks/cimb.png'),
  paypal: require('../../assets/banks/paypal.png'),
  wise: require('../../assets/banks/wise.png'),
  grabpay: require('../../assets/banks/grabpay.png'),
  shopeepay: require('../../assets/banks/shopeepay.png'),
};

const BRAND_COLORS: Record<Exclude<BrandKey, 'custom'>, string> = {
  gcash: '#007DFE',
  maya: '#00B86B',
  bpi: '#B11116',
  bdo: '#0038A8',
  unionbank: '#FF6B00',
  seabank: '#F2542D',
  gotyme: '#00B8B0',
  metrobank: '#0033A0',
  rcbc: '#0057B8',
  landbank: '#00843D',
  securitybank: '#004B87',
  cimb: '#C8102E',
  paypal: '#003087',
  wise: '#5BB62C',
  grabpay: '#00B14F',
  shopeepay: '#EE4D2D',
  cash: '#009958',
  credit: '#334155',
};

function isRealBankKey(key: BrandKey): key is RealBankKey {
  return key !== 'cash' && key !== 'credit' && key !== 'custom';
}

function detectBrand(name: string): BrandKey {
  const n = (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!n) return 'custom';
  if (n.includes('gcash') || n === 'g') return 'gcash';
  if (n.includes('maya') || n.includes('paymaya')) return 'maya';
  if (n.includes('bpi') || n.includes('bankofthephilippineislands')) return 'bpi';
  if (n.includes('bdo') || n.includes('bancodeoro')) return 'bdo';
  if (n.includes('unionbank') || n === 'ub' || n.includes('ubp')) return 'unionbank';
  if (n.includes('seabank') || n.includes('maribank')) return 'seabank';
  if (n.includes('gotyme') || n.includes('tyme')) return 'gotyme';
  if (n.includes('metrobank') || n === 'mbtc') return 'metrobank';
  if (n.includes('rcbc') || n.includes('diskartech')) return 'rcbc';
  if (n.includes('landbank') || n === 'lbp') return 'landbank';
  if (n.includes('securitybank') || n === 'sbc') return 'securitybank';
  if (n.includes('cimb')) return 'cimb';
  if (n.includes('paypal')) return 'paypal';
  if (n.includes('wise') || n.includes('transferwise')) return 'wise';
  if (n.includes('grabpay') || n.includes('grab')) return 'grabpay';
  if (n.includes('shopeepay') || n.includes('shopee')) return 'shopeepay';
  if (n.includes('cash') || n.includes('wallet') || n.includes('pocket') || n.includes('pitaka')) {
    if (n === 'cash' || n.includes('cashonhand') || n.includes('pettycash') || n.includes('pitaka')) {
      return 'cash';
    }
  }
  if (n === 'creditcard' || n === 'credit') return 'credit';
  return 'custom';
}

export function getBankBrandColor(name: string, fallback = '#00B86B'): string {
  const key = detectBrand(name);
  if (key === 'custom') return fallback;
  return BRAND_COLORS[key];
}

function getMonogram(name: string): string {
  const cleaned = (name || '').trim().replace(/[^a-zA-Z0-9\s]/g, ' ');
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  const single = parts[0] || 'AC';
  if (single.length >= 2) {
    return single.slice(0, 2).toUpperCase();
  }
  return single.toUpperCase();
}

function normalizeHex6(hex?: string): string | null {
  if (!hex) return null;
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

function renderCashTile(size: number, radiusPx: number): React.JSX.Element {
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: radiusPx,
          backgroundColor: '#E9F8F0',
          borderColor: '#CBEFD9',
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <G>
          <Rect
            x="8.5"
            y="13"
            width="23"
            height="14"
            rx="3"
            fill="#FFFFFF"
            stroke="#009958"
            strokeWidth="1.9"
          />
          <Circle cx="20" cy="20" r="3.6" fill="#009958" opacity={0.14} />
          <SvgText
            x="20"
            y="23.1"
            fill="#009958"
            fontSize="9.5"
            fontWeight="800"
            fontFamily={F.bold}
            textAnchor="middle"
          >
            ₱
          </SvgText>
          <Circle cx="12.2" cy="20" r="1.2" fill="#009958" opacity={0.55} />
          <Circle cx="27.8" cy="20" r="1.2" fill="#009958" opacity={0.55} />
        </G>
      </Svg>
    </View>
  );
}

function renderCreditTile(size: number, radiusPx: number): React.JSX.Element {
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: radiusPx,
          backgroundColor: '#F1F5F9',
          borderColor: '#DCE5EE',
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <G>
          <Rect
            x="8.5"
            y="12.5"
            width="23"
            height="15"
            rx="3"
            fill="#FFFFFF"
            stroke="#334155"
            strokeWidth="1.8"
          />
          <Rect x="12.2" y="16.8" width="5.2" height="3.6" rx="1" fill="#F59E0B" />
          <Line
            x1="12.2"
            y1="23.8"
            x2="23.2"
            y2="23.8"
            stroke="#64748B"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </G>
      </Svg>
    </View>
  );
}

export function BankLogo({ name, color, size = 36, rounded }: BankLogoProps): React.JSX.Element {
  const brand = detectBrand(name);
  const radiusPx = rounded ?? Math.round(size * 0.28);

  if (isRealBankKey(brand)) {
    const pad = Math.max(3, Math.round(size * 0.14));
    return (
      <View
        style={[
          styles.tile,
          {
            width: size,
            height: size,
            borderRadius: radiusPx,
            backgroundColor: '#FFFFFF',
            borderColor: '#E8EEEC',
            padding: pad,
          },
        ]}
      >
        <Image
          source={BANK_LOGOS[brand]}
          style={styles.logoImage}
          resizeMode="contain"
          accessibilityLabel={`${name} logo`}
        />
      </View>
    );
  }

  if (brand === 'cash') {
    return renderCashTile(size, radiusPx);
  }

  if (brand === 'credit') {
    return renderCreditTile(size, radiusPx);
  }

  const hex = normalizeHex6(color) ?? '#0F766E';
  const mono = getMonogram(name);
  const fontSize = Math.max(10, Math.round(size * (mono.length === 1 ? 0.42 : 0.36)));

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: radiusPx,
          backgroundColor: `${hex}16`,
          borderColor: `${hex}38`,
        },
      ]}
    >
      <Text
        style={[
          styles.monogram,
          {
            color: hex,
            fontSize,
            lineHeight: Math.round(fontSize * 1.15),
          },
        ]}
        numberOfLines={1}
        allowFontScaling={false}
      >
        {mono}
      </Text>
    </View>
  );
}

const styles = themedStyles({
  tile: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  monogram: {
    fontFamily: F.bold,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
