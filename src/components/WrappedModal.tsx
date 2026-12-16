import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';
import type { WrappedData } from '../analytics/insights';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR } from '../theme';
import { compactPeso, peso } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { EggyAvatar } from './EggyPet';

interface Props {
  visible: boolean;
  data: WrappedData;
  onClose: () => void;
  onToast: (m: string) => void;
}

const TOTAL_SLIDES = 10;

/**
 * 100% flat matte-obsidian Year in Review (zero gradients, zero emojis).
 * Crisp editorial typography, hairline dividers, forest-emerald & brass accents, live Eggy companion.
 */
export const WrappedModal: React.FC<Props> = ({ visible, data, onClose, onToast }) => {
  const insets = useSafeAreaInsets();
  const { profile } = usePipStore();
  const [idx, setIdx] = useState(0);
  const shotRef = useRef<React.ComponentRef<typeof ViewShot>>(null);

  const next = () => setIdx((i) => (i < TOTAL_SLIDES - 1 ? i + 1 : i));
  const prev = () => setIdx((i) => (i > 0 ? i - 1 : 0));

  const handleClose = () => {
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
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Eggy ${data.year} Year in Review` });
      } else {
        onToast('Saved Year in Review card');
      }
    } catch {
      onToast('Could not export image on this device');
    }
  };

  const maxMonth = Math.max(1, ...data.monthlyTotals.map((m) => m.total));

  const renderSlide = () => {
    switch (idx) {
      case 0:
        return (
          <View style={styles.center}>
            <EggyAvatar pet={profile.pet} bgId="emerald" size={108} />
            <Text style={styles.eyebrow}>EGGY · {data.year} YEAR IN REVIEW</Text>
            <Text style={styles.heroTitle}>Your Year in Pesos</Text>
            <Text style={styles.sub}>
              {data.txCount > 0 ? (
                <>
                  <Text style={styles.boldW}>{data.txCount.toLocaleString()} entries</Text> tracked across your wallets. Tap right to walk through your year.
                </>
              ) : (
                'Log expenses and income throughout the year to unlock your full spending story.'
              )}
            </Text>
          </View>
        );
      case 1:
        return (
          <View style={styles.center}>
            <Text style={styles.eyebrow}>TOTAL SPENT</Text>
            <Text style={[styles.hugeNum, TABULAR]}>{peso(data.totalSpent)}</Text>
            <View style={styles.calloutLine}>
              <Text style={[styles.panelTxt, TABULAR]}>
                Income {peso(data.totalIncome)} · Net saved {peso(data.totalSaved)}
              </Text>
            </View>
          </View>
        );
      case 2:
        return (
          <View style={styles.slidePad}>
            <Text style={styles.eyebrow}>TOP 5 SPOTS</Text>
            <Text style={styles.slideTitle}>Where your money went most</Text>
            <View style={styles.rankList}>
              {data.topMerchants.length === 0 ? (
                <View style={styles.rankRow}>
                  <Text style={styles.rankSub}>No spending spots recorded yet this year.</Text>
                </View>
              ) : (
                data.topMerchants.map((m, i) => (
                  <View key={m.name} style={[styles.rankRow, i > 0 && styles.obsHairlineTop]}>
                    <Text style={[styles.rankNum, TABULAR]}>0{i + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rankName}>{m.name}</Text>
                      <Text style={styles.rankSub}>{m.count} entries</Text>
                    </View>
                    <Text style={[styles.rankVal, TABULAR]}>{peso(m.total)}</Text>
                  </View>
                ))
              )}
            </View>
          </View>
        );
      case 3:
        return (
          <View style={styles.center}>
            <Text style={styles.eyebrow}>TOP CATEGORY</Text>
            <Text style={styles.heroTitle}>{data.topCategory.name}</Text>
            <Text style={[styles.hugeNum, TABULAR]}>{peso(data.topCategory.total)}</Text>
            <Text style={styles.sub}>{data.topCategory.share}% of your total spending.</Text>
            <View style={styles.calloutLine}>
              <Text style={styles.panelTxt}>{data.topCategory.conversion.sentence}</Text>
            </View>
          </View>
        );
      case 4:
        return (
          <View style={styles.center}>
            <Text style={styles.eyebrow}>HIGHEST SPEND DAY</Text>
            <Text style={styles.heroTitle}>{data.biggestDay.label}</Text>
            <Text style={[styles.hugeNum, TABULAR]}>{peso(data.biggestDay.total)}</Text>
            {data.biggestDay.highlights.length > 0 && (
              <Text style={styles.sub}>{data.biggestDay.highlights.join(' · ')}</Text>
            )}
          </View>
        );
      case 5:
        return (
          <View style={styles.center}>
            <Text style={styles.eyebrow}>PEAK SPENDING HOUR</Text>
            <Text style={[styles.hugeNum, TABULAR]}>{data.peakHour.label}</Text>
            <Text style={styles.sub}>{data.peakHour.count} transactions logged around this hour.</Text>
            <View style={styles.calloutLine}>
              <Text style={styles.panelTxt}>{data.peakHour.quip}</Text>
            </View>
          </View>
        );
      case 6:
        return (
          <View style={styles.center}>
            <Text style={styles.eyebrow}>RECURRING PLANS</Text>
            <Text style={styles.sub}>{data.subsCount} active subscriptions</Text>
            <Text style={[styles.hugeNum, TABULAR]}>{peso(data.subsYearly)}/yr</Text>
            <View style={styles.calloutLine}>
              <Text style={styles.panelTxt}>
                {data.unusedSubs.length > 0
                  ? `Low activity: ${data.unusedSubs.join(', ')}`
                  : 'All active subscriptions are in regular use.'}
              </Text>
            </View>
          </View>
        );
      case 7:
        return (
          <View style={styles.center}>
            <Text style={styles.eyebrow}>LOANS & IOUS</Text>
            <Text style={styles.heroTitle}>Given vs. Borrowed</Text>
            <View style={[styles.calloutLine, { width: '100%' }]}>
              <View style={styles.loanRow}>
                <Text style={styles.loanLbl}>Lent to others</Text>
                <Text style={[styles.loanVal, TABULAR]}>{peso(data.utangLent)}</Text>
              </View>
              <View style={[styles.loanRow, styles.obsHairlineTop]}>
                <Text style={styles.loanLbl}>Borrowed & installments</Text>
                <Text style={[styles.loanVal, TABULAR]}>{peso(data.utangBorrowed)}</Text>
              </View>
            </View>
          </View>
        );
      case 8:
        return (
          <View style={styles.slidePad}>
            <Text style={styles.eyebrow}>MONTH BY MONTH</Text>
            <Text style={styles.slideTitle}>Your {data.year} Rhythm</Text>
            <View style={styles.chartWrap}>
              {data.monthlyTotals.map((m) => {
                const h = Math.max(6, Math.round((m.total / maxMonth) * 144));
                const isBest = m.month === data.bestMonth.month;
                const isWorst = m.month === data.worstMonth.month;
                return (
                  <View key={m.month} style={styles.barCol}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: h,
                          backgroundColor: isBest ? C.emeraldBright : isWorst ? C.brass : '#5C5E5A',
                        },
                      ]}
                    />
                    <Text style={styles.barLbl}>{m.month.slice(0, 1)}</Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.calloutLine}>
              <Text style={[styles.panelTxt, TABULAR]}>
                Lowest: {data.bestMonth.month} ({compactPeso(data.bestMonth.total)}) · Highest: {data.worstMonth.month} ({compactPeso(data.worstMonth.total)})
              </Text>
            </View>
          </View>
        );
      case 9:
      default:
        return (
          <View style={styles.center}>
            <ViewShot ref={shotRef} options={{ format: 'png', quality: 0.95 }} style={styles.shareCard}>
              <Text style={styles.shareKicker}>EGGY · {data.year} YEAR IN REVIEW</Text>
              <EggyAvatar pet={profile.pet} bgId="emerald" size={88} />
              <Text style={styles.shareTagPill}>{data.personality.tag}</Text>
              <Text style={styles.shareTitle}>{data.personality.title}</Text>
              <Text style={styles.shareTag}>{data.personality.tagline}</Text>
              <View style={styles.shareStats}>
                <View style={styles.shareStat}>
                  <Text style={[styles.shareSVal, TABULAR]}>{compactPeso(data.totalSpent)}</Text>
                  <Text style={styles.shareSLbl}>Spent</Text>
                </View>
                <View style={styles.obsVDivider} />
                <View style={styles.shareStat}>
                  <Text style={styles.shareSVal} numberOfLines={1}>
                    {data.topMerchants[0]?.name ?? '—'}
                  </Text>
                  <Text style={styles.shareSLbl}>Top spot</Text>
                </View>
                <View style={styles.obsVDivider} />
                <View style={styles.shareStat}>
                  <Text style={[styles.shareSVal, TABULAR]}>{data.peakHour.label}</Text>
                  <Text style={styles.shareSLbl}>Peak hour</Text>
                </View>
              </View>
            </ViewShot>
            <Pressable onPress={handleShare} style={styles.shareBtn}>
              <ArepIcon name="share" size={16} color={C.ink} />
              <Text style={styles.shareBtnTxt}>Share Summary Card</Text>
            </Pressable>
            <Pressable onPress={handleClose} style={{ marginTop: 14 }}>
              <Text style={styles.doneTxt}>Return to Eggy</Text>
            </Pressable>
          </View>
        );
    }
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) }]}>
        <View style={styles.frame}>
          <View style={styles.topRow}>
            <Text style={styles.brand}>
              Eggy · {data.year}
            </Text>
            <View style={styles.topRight}>
              <Text style={[styles.stepMeta, TABULAR]}>
                {idx + 1} / {TOTAL_SLIDES}
              </Text>
              <Pressable onPress={handleClose} style={styles.closeBtn} hitSlop={10}>
                <ArepIcon name="close" size={16} color="#F4F3EE" />
              </Pressable>
            </View>
          </View>

          <View style={styles.stage}>
            {idx < TOTAL_SLIDES - 1 && (
              <>
                <Pressable style={styles.leftZone} onPress={prev} />
                <Pressable style={styles.rightZone} onPress={next} />
              </>
            )}
            <View pointerEvents={idx === TOTAL_SLIDES - 1 ? 'auto' : 'none'} style={styles.content}>
              {renderSlide()}
            </View>
          </View>

          {idx < TOTAL_SLIDES - 1 && (
            <View style={styles.navRow}>
              <Pressable onPress={prev} disabled={idx === 0} style={styles.navBtn} hitSlop={8}>
                <ArepIcon name="back" size={15} color={idx === 0 ? '#5C5E5A' : '#F4F3EE'} />
                <Text style={[styles.navHint, idx === 0 && { color: '#5C5E5A' }]}>Back</Text>
              </Pressable>
              <Pressable onPress={next} style={styles.navBtn} hitSlop={8}>
                <Text style={styles.navHint}>Next</Text>
                <ArepIcon name="forward" size={15} color="#F4F3EE" />
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.obsidian, paddingHorizontal: 20 },
  frame: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.obsidianLine,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { fontFamily: F.semi, fontSize: 14, color: '#A3A59E' },
  stepMeta: { fontFamily: F.medium, fontSize: 12.5, color: '#8B8D87' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.obsidianLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: { flex: 1, justifyContent: 'center' },
  leftZone: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '35%', zIndex: 5 },
  rightZone: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '65%', zIndex: 5 },
  content: { zIndex: 10 },
  center: { alignItems: 'center', paddingHorizontal: 8 },
  slidePad: { paddingHorizontal: 2 },
  eyebrow: { fontFamily: F.semi, fontSize: 11, color: C.emeraldBright, letterSpacing: 1.4, marginTop: 14 },
  heroTitle: { fontFamily: F.bold, fontSize: 30, color: '#F4F3EE', textAlign: 'center', marginTop: 8, letterSpacing: -0.6 },
  slideTitle: { fontFamily: F.bold, fontSize: 24, color: '#F4F3EE', marginTop: 6, letterSpacing: -0.4 },
  hugeNum: { fontFamily: F.bold, fontSize: 42, color: '#F4F3EE', marginTop: 10, textAlign: 'center', letterSpacing: -1 },
  sub: { fontFamily: F.regular, fontSize: 14.5, color: '#A3A59E', textAlign: 'center', marginTop: 10, lineHeight: 22 },
  boldW: { fontFamily: F.semi, color: '#F4F3EE' },
  calloutLine: {
    marginTop: 22,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.obsidianLine,
    width: '100%',
  },
  panelTxt: { fontFamily: F.medium, fontSize: 13.5, color: '#F4F3EE', textAlign: 'center' },
  rankList: {
    marginTop: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.obsidianLine,
  },
  obsHairlineTop: { borderTopWidth: 1, borderTopColor: C.obsidianLine },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  rankNum: { fontFamily: F.bold, fontSize: 15, color: C.emeraldBright, width: 26 },
  rankName: { fontFamily: F.semi, fontSize: 15, color: '#F4F3EE' },
  rankSub: { fontFamily: F.regular, fontSize: 12, color: '#8B8D87' },
  rankVal: { fontFamily: F.bold, fontSize: 15, color: '#F4F3EE' },
  loanRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  loanLbl: { fontFamily: F.regular, fontSize: 14, color: '#A3A59E' },
  loanVal: { fontFamily: F.semi, fontSize: 15, color: '#F4F3EE' },
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 174,
    marginTop: 24,
    paddingHorizontal: 4,
  },
  barCol: { alignItems: 'center', flex: 1 },
  bar: { width: 12, borderRadius: 2 },
  barLbl: { fontFamily: F.semi, fontSize: 11, color: '#A3A59E', marginTop: 6 },
  shareCard: {
    width: '100%',
    backgroundColor: C.obsidian,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.obsidianLine,
    borderRadius: 12,
  },
  shareKicker: { fontFamily: F.semi, fontSize: 10, color: '#8B8D87', letterSpacing: 1.4, marginBottom: 8 },
  shareTagPill: { fontFamily: F.bold, fontSize: 10, color: C.emeraldBright, letterSpacing: 1.2, marginTop: 8 },
  shareTitle: { fontFamily: F.bold, fontSize: 24, color: '#F4F3EE', textAlign: 'center', marginTop: 4, letterSpacing: -0.4 },
  shareTag: { fontFamily: F.regular, fontSize: 13, color: '#A3A59E', textAlign: 'center', marginTop: 6, lineHeight: 19 },
  shareStats: {
    flexDirection: 'row',
    marginTop: 18,
    width: '100%',
    borderTopWidth: 1,
    borderColor: C.obsidianLine,
    paddingTop: 14,
  },
  shareStat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  obsVDivider: { width: 1, alignSelf: 'stretch', backgroundColor: C.obsidianLine },
  shareSVal: { fontFamily: F.bold, fontSize: 13.5, color: '#F4F3EE', textAlign: 'center' },
  shareSLbl: { fontFamily: F.regular, fontSize: 10.5, color: '#8B8D87', marginTop: 2 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    backgroundColor: '#F4F3EE',
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 8,
  },
  shareBtnTxt: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  doneTxt: { fontFamily: F.medium, fontSize: 13.5, color: '#A3A59E' },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.obsidianLine,
  },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  navHint: { fontFamily: F.semi, fontSize: 13.5, color: '#F4F3EE' },
});
