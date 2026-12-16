import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MoneyHealth } from '../ai/fuzzy/moneyHealth';
import { isWrappedSeason, type Reminder, type SmartObservation } from '../analytics/insights';
import { ArepIcon } from '../components/ArepIcons';
import { ArepMascot, type ArepPose } from '../components/ArepMascot';
import { ArepLogo } from '../components/BrandMark';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR } from '../theme';
import { peso } from '../utils/format';

interface Props {
  totalLiquid: number;
  health: MoneyHealth;
  reminders: Reminder[];
  observations: SmartObservation[];
  reactionPose?: ArepPose;
  reactionKey: number;
  companionNote: string | null;
  onActionAdd: () => void;
  onActionMove: () => void;
  onActionSms: () => void;
  onActionAsk: () => void;
  onCompanionAction: () => void;
  onOpenReminders: () => void;
  onOpenWallets: () => void;
  onOpenProfile: () => void;
  onOpenWrapped: () => void;
  onOpenInsights: () => void;
  onMascotTap: () => void;
}

function walletCardTheme(key: string, idx: number): { bg: string; fg: string; sub: string; border?: string } {
  if (idx === 0 || key === 'gcash') return { bg: C.obsidian, fg: '#FFFFFF', sub: '#9BA5A0' };
  if (idx === 1 || key === 'maya' || key === 'bpi') return { bg: C.accent, fg: '#FFFFFF', sub: '#D1FAE5' };
  return { bg: C.mist, fg: C.ink, sub: C.ink2, border: C.border };
}

export const HomeScreen: React.FC<Props> = ({
  totalLiquid,
  health,
  reminders,
  observations,
  reactionPose,
  reactionKey,
  companionNote,
  onActionAdd,
  onActionMove,
  onActionSms,
  onActionAsk,
  onCompanionAction,
  onOpenReminders,
  onOpenWallets,
  onOpenProfile,
  onOpenWrapped,
  onOpenInsights,
  onMascotTap,
}) => {
  const { wallets, profile, goals } = usePipStore();
  const topRem = reminders[0];
  const topObs = observations[0];
  const showWrapped = isWrappedSeason(new Date());

  const initials = profile.displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  // Crisp one-line intelligent companion cue directly beneath the 3D dog
  const cueText = companionNote
    ? companionNote
    : topRem
      ? topRem.title
      : topObs
        ? topObs.title
        : goals[0]
          ? `${goals[0].name} · Save ₱100`
          : 'All bills covered today';

  const cueActionLabel = companionNote
    ? null
    : topRem?.kind === 'sub' || topRem?.kind === 'bill'
      ? 'Pay'
      : topRem?.kind === 'loan'
        ? 'Settle'
        : topObs
          ? 'View'
          : goals[0]
            ? 'Save'
            : null;

  const handleCuePress = () => {
    if (companionNote) return onActionAsk();
    if (topRem) return onCompanionAction();
    if (topObs) return onOpenInsights();
    return onCompanionAction();
  };

  return (
    <View style={styles.root}>
      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <View style={styles.topRight}>
          <Pressable onPress={onOpenReminders} style={styles.bellBtn} hitSlop={8}>
            <ArepIcon name="bell" size={21} color={C.ink} />
            {reminders.length > 0 && <View style={styles.bellDot} />}
          </Pressable>
          <Pressable onPress={onOpenProfile} style={[styles.avatarCircle, { backgroundColor: profile.avatarColor }]}>
            <Text style={styles.avatarTxt}>{initials || 'AR'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Main Centered Hero — Clean Balance + Interactive 3D Dog + Airy Inline Action Strip */}
      <View style={styles.hero}>
        <Text style={styles.balLabel}>Total Balance</Text>
        <Text style={[styles.balValue, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
          {peso(totalLiquid)}
        </Text>

        {/* Bigger 3D Dog front-and-center on soft mint pedestal */}
        <View style={styles.stageWrap}>
          <View style={styles.pedestal} />
          <ArepMascot
            mood={health.mood}
            pose={reactionPose}
            size={194}
            reactionKey={reactionKey}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onMascotTap();
            }}
          />
        </View>

        {/* Minimal, Airy Inline Action Strip (ZERO bulky pill/shadow) */}
        <Pressable onPress={handleCuePress} style={styles.cueStrip} hitSlop={6}>
          <View style={styles.cueLeft}>
            <ArepIcon
              name={topRem ? 'clock' : 'spark'}
              size={15}
              color={topRem ? C.warn : C.accent}
            />
            <Text style={styles.cueTxt} numberOfLines={1}>
              {cueText}
            </Text>
          </View>
          {cueActionLabel && (
            <View style={styles.cueRight}>
              <View style={styles.cueSep} />
              <Text style={styles.cueAction}>{cueActionLabel}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* 4 Clean Circular Quick Actions */}
      <View style={styles.quickRow}>
        <Pressable onPress={onActionAdd} style={styles.quickItem}>
          <View style={[styles.quickCircle, { backgroundColor: C.obsidian }]}>
            <ArepIcon name="plus" size={22} color="#FFFFFF" />
          </View>
          <Text style={styles.quickLbl}>Add</Text>
        </Pressable>

        <Pressable onPress={onActionMove} style={styles.quickItem}>
          <View style={styles.quickCircle}>
            <ArepIcon name="transfer" size={20} color={C.ink} />
          </View>
          <Text style={styles.quickLbl}>Move</Text>
        </Pressable>

        <Pressable onPress={onActionSms} style={styles.quickItem}>
          <View style={styles.quickCircle}>
            <ArepIcon name="sms" size={20} color={C.ink} />
          </View>
          <Text style={styles.quickLbl}>SMS</Text>
        </Pressable>

        <Pressable onPress={onActionAsk} style={styles.quickItem}>
          <View style={styles.quickCircle}>
            <ArepIcon name="ask" size={20} color={C.ink} />
          </View>
          <Text style={styles.quickLbl}>Ask</Text>
        </Pressable>
      </View>

      {/* Dec 31 / Jan 1 ONLY: Year in Review Strip */}
      {showWrapped && (
        <Pressable onPress={onOpenWrapped} style={styles.wrappedStrip}>
          <Text style={styles.wrappedTxt}>{new Date().getFullYear()} Year in Review is ready</Text>
          <ArepIcon name="forward" size={16} color="#FFFFFF" />
        </Pressable>
      )}

      {/* Sleek Horizontal Wallet Cards Strip */}
      <View style={styles.walletsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletsScroll}>
          {wallets.map((w, idx) => {
            const theme = walletCardTheme(w.key, idx);
            return (
              <Pressable
                key={w.id}
                onPress={onOpenWallets}
                style={[
                  styles.walletCard,
                  { backgroundColor: theme.bg },
                  theme.border ? { borderWidth: 1, borderColor: theme.border } : null,
                ]}
              >
                <View style={styles.walletTop}>
                  <Text style={[styles.walletName, { color: theme.fg }]} numberOfLines={1}>
                    {w.name}
                  </Text>
                  <ArepIcon
                    name={w.type === 'bank' ? 'bank' : w.type === 'cash' ? 'cash' : 'phone'}
                    size={16}
                    color={theme.sub}
                  />
                </View>
                <Text style={[styles.walletBal, TABULAR, { color: theme.fg }]} numberOfLines={1}>
                  {peso(w.balance)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingBottom: 88, justifyContent: 'space-between' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 4,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bellBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.accent,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  avatarCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontFamily: F.bold, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
  hero: { alignItems: 'center', paddingHorizontal: 22 },
  balLabel: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.ink2 },
  balValue: { fontFamily: F.bold, fontSize: 40, lineHeight: 46, color: C.ink, letterSpacing: -1.2, marginTop: 2 },
  stageWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 4, height: 194 },
  pedestal: {
    position: 'absolute',
    bottom: 8,
    width: 158,
    height: 32,
    borderRadius: 79,
    backgroundColor: C.accentTint,
  },
  cueStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
    marginTop: 6,
    maxWidth: '94%',
    gap: 10,
  },
  cueLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  cueTxt: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.ink, flexShrink: 1 },
  cueRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cueSep: { width: 1, height: 14, backgroundColor: C.border },
  cueAction: { fontFamily: F.bold, fontSize: 13.5, lineHeight: 18, color: C.accent },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
  },
  quickItem: { alignItems: 'center', gap: 7 },
  quickCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLbl: { fontFamily: F.medium, fontSize: 13, lineHeight: 16, color: C.ink },
  wrappedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 22,
    backgroundColor: C.obsidian,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
  },
  wrappedTxt: { fontFamily: F.semi, fontSize: 13.5, color: '#FFFFFF' },
  walletsWrap: {},
  walletsScroll: { paddingHorizontal: 22, gap: 12 },
  walletCard: {
    width: 156,
    height: 96,
    borderRadius: 20,
    padding: 15,
    justifyContent: 'space-between',
  },
  walletTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  walletName: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 18 },
  walletBal: { fontFamily: F.bold, fontSize: 19, lineHeight: 24, letterSpacing: -0.4 },
});
