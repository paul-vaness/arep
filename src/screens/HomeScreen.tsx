import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MoneyHealth } from '../ai/fuzzy/moneyHealth';
import { isWrappedSeason, type Reminder, type SmartObservation } from '../analytics/insights';
import { ArepMascot, type ArepPose } from '../components/ArepMascot';
import { ArepLogo } from '../components/BrandMark';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, softShadow } from '../theme';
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
  if (idx === 0 || key === 'gcash') return { bg: C.obsidian, fg: '#FFFFFF', sub: '#94A3B8' };
  if (idx === 1 || key === 'maya' || key === 'bpi') return { bg: C.accent, fg: '#FFFFFF', sub: '#DBEAFE' };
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

  // Crisp one-line intelligent companion bubble right under the 3D dog
  const pillText = companionNote
    ? companionNote
    : topRem
      ? topRem.title
      : topObs
        ? topObs.title
        : goals[0]
          ? `${goals[0].name} · Save ₱100`
          : 'All bills covered today';

  const pillActionLabel = companionNote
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

  const handlePillPress = () => {
    if (companionNote) return onActionAsk();
    if (topRem) return onCompanionAction();
    if (topObs) return onOpenInsights();
    return onCompanionAction();
  };

  return (
    <View style={styles.root}>
      {/* Clean Minimal Top Bar with Duolingo-style Close-up Dog Mark + arep. Wordlogo */}
      <View style={styles.topBar}>
        <ArepLogo size={25} />
        <View style={styles.topRight}>
          <Pressable onPress={onOpenReminders} style={styles.bellBtn} hitSlop={8}>
            <Feather name="bell" size={20} color={C.ink} />
            {reminders.length > 0 && <View style={styles.bellDot} />}
          </Pressable>
          <Pressable onPress={onOpenProfile} style={[styles.avatarCircle, { backgroundColor: profile.avatarColor }]}>
            <Text style={styles.avatarTxt}>{initials || 'AR'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Main Centered Visual Hero — Bigger Interactive 3D Dog (NO green status pill!) */}
      <View style={styles.hero}>
        <Text style={styles.balLabel}>Total Balance</Text>
        <Text style={[styles.balValue, TABULAR]} numberOfLines={1} adjustsFontSizeToFit>
          {peso(totalLiquid)}
        </Text>

        {/* Bigger 3D Dog front-and-center with continuous idle + touch bounce */}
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

        {/* Optically Aligned Actionable Companion Pill */}
        <Pressable onPress={handlePillPress} style={[styles.speechPill, softShadow]}>
          <View style={styles.speechLeft}>
            <Feather
              name={topRem ? 'clock' : 'zap'}
              size={14}
              color={topRem ? C.warn : C.accent}
            />
            <Text style={styles.speechTxt} numberOfLines={1}>
              {pillText}
            </Text>
          </View>
          {pillActionLabel && (
            <View style={styles.speechRight}>
              <View style={styles.speechSep} />
              <Text style={styles.speechAction}>{pillActionLabel}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* 4 Clean Circular Quick Actions */}
      <View style={styles.quickRow}>
        <Pressable onPress={onActionAdd} style={styles.quickItem}>
          <View style={[styles.quickCircle, { backgroundColor: C.accent }]}>
            <Feather name="plus" size={22} color="#FFFFFF" />
          </View>
          <Text style={styles.quickLbl}>Add</Text>
        </Pressable>

        <Pressable onPress={onActionMove} style={styles.quickItem}>
          <View style={styles.quickCircle}>
            <Feather name="repeat" size={20} color={C.ink} />
          </View>
          <Text style={styles.quickLbl}>Move</Text>
        </Pressable>

        <Pressable onPress={onActionSms} style={styles.quickItem}>
          <View style={styles.quickCircle}>
            <Feather name="message-square" size={20} color={C.ink} />
          </View>
          <Text style={styles.quickLbl}>SMS</Text>
        </Pressable>

        <Pressable onPress={onActionAsk} style={styles.quickItem}>
          <View style={styles.quickCircle}>
            <Feather name="message-circle" size={20} color={C.ink} />
          </View>
          <Text style={styles.quickLbl}>Ask</Text>
        </Pressable>
      </View>

      {/* Dec 31 / Jan 1 ONLY: Year in Review Strip */}
      {showWrapped && (
        <Pressable onPress={onOpenWrapped} style={styles.wrappedStrip}>
          <Text style={styles.wrappedTxt}>{new Date().getFullYear()} Year in Review is ready</Text>
          <Feather name="arrow-right" size={16} color="#FFFFFF" />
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
                  <Feather
                    name={w.type === 'bank' ? 'briefcase' : w.type === 'cash' ? 'dollar-sign' : 'smartphone'}
                    size={15}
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
  root: { flex: 1, backgroundColor: C.bg, paddingBottom: 92, justifyContent: 'space-between' },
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
  stageWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 6, height: 194 },
  pedestal: {
    position: 'absolute',
    bottom: 8,
    width: 158,
    height: 32,
    borderRadius: 79,
    backgroundColor: C.accentTint,
  },
  speechPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: C.border,
    marginTop: 4,
    maxWidth: '94%',
    gap: 10,
  },
  speechLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  speechTxt: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.ink, flexShrink: 1 },
  speechRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  speechSep: { width: 1, height: 14, backgroundColor: C.border },
  speechAction: { fontFamily: F.bold, fontSize: 13.5, lineHeight: 18, color: C.accent },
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
