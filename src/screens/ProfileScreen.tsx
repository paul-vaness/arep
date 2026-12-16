import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { computeAchievements, computeProfileHighlights } from '../analytics/achievements';
import { getSmartObservations } from '../analytics/insights';
import { ArepIcon } from '../components/ArepIcons';
import { ArepLogo, BadgeMedal } from '../components/BrandMark';
import { Sheet } from '../components/Sheet';
import { usePipStore } from '../store/usePipStore';
import { AVATAR_COLORS, C, F, TABULAR } from '../theme';
import type { HighlightKey } from '../types';
import { compactPeso } from '../utils/format';

const DOG_MINI = require('../../assets/arep/calm.png');
const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

interface Props {
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onOpenTerms: () => void;
  onToast: (m: string) => void;
}

export const ProfileScreen: React.FC<Props> = ({ onOpenSettings, onOpenCredits, onOpenTerms, onToast }) => {
  const {
    profile,
    transactions,
    goals,
    loans,
    subscriptions,
    budgets,
    corrections,
    updateProfile,
    togglePinBadge,
    togglePinHighlight,
  } = usePipStore();

  const [editOpen, setEditOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [nameVal, setNameVal] = useState(profile.displayName);
  const [userVal, setUserVal] = useState(profile.username);
  const [bioVal, setBioVal] = useState(profile.bio);
  const [colorVal, setColorVal] = useState(profile.avatarColor);

  const ach = useMemo(
    () =>
      computeAchievements({
        transactions,
        goals,
        loans,
        subscriptions,
        correctionsCount: corrections.length,
      }),
    [transactions, goals, loans, subscriptions, corrections.length],
  );

  const highlights = useMemo(
    () => computeProfileHighlights({ transactions, goals, subscriptions }, ach.streakDays),
    [transactions, goals, subscriptions, ach.streakDays],
  );

  const observations = useMemo(
    () => getSmartObservations({ transactions, subscriptions, budgets, goals }),
    [transactions, subscriptions, budgets, goals],
  );

  const pinnedList = useMemo(() => {
    const map = new Map(ach.list.map((a) => [a.id, a]));
    const resolved = profile.pinnedBadges.map((id) => map.get(id)).filter((a): a is NonNullable<typeof a> => !!a);
    if (resolved.length < 3) {
      for (const a of ach.list) {
        if (a.earned && !resolved.some((r) => r.id === a.id)) resolved.push(a);
        if (resolved.length === 3) break;
      }
    }
    return resolved.slice(0, 3);
  }, [ach.list, profile.pinnedBadges]);

  const initials = profile.displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const openEditor = () => {
    setNameVal(profile.displayName);
    setUserVal(profile.username);
    setBioVal(profile.bio);
    setColorVal(profile.avatarColor);
    setEditOpen(true);
  };

  const saveProfile = () => {
    const cleanUser = userVal.replace(/^@+/, '').replace(/\s+/g, '').toLowerCase() || 'arepuser';
    updateProfile({
      displayName: nameVal.trim() || 'Arep User',
      username: cleanUser,
      bio: bioVal.trim(),
      avatarColor: colorVal,
    });
    setEditOpen(false);
    onToast('Profile updated');
  };

  return (
    <View style={styles.root}>
      {/* Wordmark-ONLY Top Bar */}
      <View style={styles.topBar}>
        <ArepLogo size={26} showMark={false} />
        <Pressable onPress={onOpenSettings} style={styles.gearBtn} hitSlop={8}>
          <ArepIcon name="settings" size={21} color={C.ink} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Sleek Obsidian Identity Card — 3 clean single-line stat items, zero nested pills */}
        <View style={styles.idCard}>
          <View style={styles.idTop}>
            <View style={styles.avatarWrap}>
              <View style={[styles.avatarLg, { backgroundColor: profile.avatarColor }]}>
                <Text style={styles.avatarLgTxt}>{initials || 'AR'}</Text>
              </View>
              <View style={styles.dogMiniBadge}>
                <Image source={DOG_MINI} style={{ width: 22, height: 22 }} resizeMode="contain" />
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.displayName} numberOfLines={1}>
                  {profile.displayName}
                </Text>
                <Pressable onPress={openEditor} hitSlop={8} style={styles.editIcon}>
                  <ArepIcon name="edit" size={14} color="#9BA5A0" />
                </Pressable>
              </View>
              <Text style={styles.handle}>@{profile.username}</Text>
              {profile.bio ? (
                <Text style={styles.bio} numberOfLines={1}>
                  {profile.bio}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.statStrip}>
            <View style={styles.statItem}>
              <ArepIcon name="spark" size={14} color={C.emeraldBright} />
              <Text style={[styles.statTxt, TABULAR]} numberOfLines={1}>
                {ach.streakDays}d
              </Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <ArepIcon name="shield" size={14} color={C.emeraldBright} />
              <Text style={[styles.statTxt, TABULAR]} numberOfLines={1}>
                {compactPeso(ach.totalSavedGoals)}
              </Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <ArepIcon name="award" size={14} color={C.amber} />
              <Text style={[styles.statTxt, TABULAR]} numberOfLines={1}>
                Lvl {ach.level}
              </Text>
            </View>
          </View>
        </View>

        {/* What Arep Noticed — Clean Typographic Hairline Rows (ZERO grey cards or pill tags) */}
        {observations.length > 0 && (
          <>
            <View style={styles.secRow}>
              <Text style={styles.secTitle}>What Arep Noticed</Text>
            </View>
            <View style={styles.obsList}>
              {observations.slice(0, 3).map((o, idx) => (
                <View key={o.id} style={[styles.obsRow, idx > 0 && styles.obsRowDiv]}>
                  <Text style={styles.obsTag}>{o.tag.toUpperCase()}</Text>
                  <Text style={styles.obsTitle}>{o.title}</Text>
                  <Text style={styles.obsDetail}>{o.detail}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Showcase · 3 Pinned */}
        <View style={styles.secRow}>
          <Text style={styles.secTitle}>Showcase</Text>
          <Text style={styles.secSub}>· {pinnedList.length} Pinned</Text>
        </View>
        <View style={styles.showcaseRow}>
          {pinnedList.map((b) => (
            <Pressable
              key={b.id}
              onPress={() => {
                togglePinBadge(b.id);
                Haptics.selectionAsync().catch(() => {});
                onToast(`Unpinned ${b.title}`);
              }}
              style={styles.showcaseTile}
            >
              <BadgeMedal tier={b.tier} shape={b.shape} earned={b.earned} size={46} />
              <Text style={styles.badgeName} numberOfLines={1}>
                {b.title}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Achievements Collection */}
        <View style={[styles.secRow, { marginTop: 22 }]}>
          <Text style={styles.secTitle}>Achievements</Text>
          <Text style={styles.secSub}>
            · {ach.earnedCount} of {ach.list.length}
          </Text>
        </View>
        <View style={styles.achGrid}>
          {ach.list.map((b) => {
            const isPinned = profile.pinnedBadges.includes(b.id);
            return (
              <Pressable
                key={b.id}
                onPress={() => {
                  if (!b.earned) {
                    onToast(`${b.title}: ${b.desc} (${b.progress})`);
                    return;
                  }
                  togglePinBadge(b.id);
                  Haptics.selectionAsync().catch(() => {});
                  onToast(isPinned ? `Unpinned ${b.title}` : `Pinned ${b.title}`);
                }}
                style={[styles.achTile, !b.earned && styles.achLocked]}
              >
                {!b.earned && (
                  <View style={styles.lockIcon}>
                    <ArepIcon name="lock" size={11} color={C.ink3} />
                  </View>
                )}
                <BadgeMedal tier={b.tier} shape={b.shape} earned={b.earned} size={42} />
                <View style={styles.achLabelRow}>
                  <Text style={[styles.badgeName, !b.earned && { color: C.ink3 }]} numberOfLines={1}>
                    {b.title}
                  </Text>
                  {isPinned && b.earned && <View style={styles.pinDot} />}
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Customizable Personal Highlights */}
        <View style={[styles.secBetween, { marginTop: 24 }]}>
          <Text style={styles.secTitle}>My Highlights</Text>
          <Pressable onPress={() => setCustomizeOpen(true)} hitSlop={8}>
            <Text style={styles.customLink}>Customize</Text>
          </Pressable>
        </View>
        <View style={styles.hlRow}>
          {profile.pinnedHighlights.slice(0, 2).map((key) => {
            const item = highlights[key];
            if (!item) return null;
            const ring = item.ringPct;
            const r = 16;
            const circ = 2 * Math.PI * r;
            const dash = ring !== undefined ? circ * (1 - ring / 100) : 0;
            return (
              <View key={key} style={styles.hlCard}>
                {ring !== undefined ? (
                  <Svg width={40} height={40} viewBox="0 0 40 40">
                    <Circle cx="20" cy="20" r={r} stroke={C.recessed} strokeWidth="4" fill="none" />
                    <Circle
                      cx="20"
                      cy="20"
                      r={r}
                      stroke={C.accent}
                      strokeWidth="4"
                      fill="none"
                      strokeDasharray={`${circ}`}
                      strokeDashoffset={`${dash}`}
                      strokeLinecap="round"
                      rotation="-90"
                      origin="20,20"
                    />
                  </Svg>
                ) : (
                  <View style={styles.hlIconBox}>
                    <ArepIcon
                      name={key === 'top_spot' ? 'coffee' : key === 'streak' ? 'spark' : key === 'peak_hour' ? 'clock' : 'repeat'}
                      size={18}
                      color={C.accent}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.hlLbl} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text style={[styles.hlVal, TABULAR]} numberOfLines={1}>
                    {item.value}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Footer links: Credits & Terms of Service */}
        <View style={styles.footerLinks}>
          <Pressable onPress={onOpenCredits} style={styles.footerBtn}>
            <ArepIcon name="users" size={15} color={C.ink2} />
            <Text style={styles.footerBtnTxt}>About & Credits</Text>
          </Pressable>
          <Pressable onPress={onOpenTerms} style={styles.footerBtn}>
            <ArepIcon name="doc" size={15} color={C.ink2} />
            <Text style={styles.footerBtnTxt}>Terms & Privacy</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Edit Local Profile Sheet */}
      <Sheet visible={editOpen} onClose={() => setEditOpen(false)} title="Edit Profile" subtitle="Stored locally on this device">
        <View style={styles.formGap}>
          <Text style={styles.fLbl}>Avatar color</Text>
          <View style={styles.colorRow}>
            {AVATAR_COLORS.map((col) => (
              <Pressable
                key={col}
                onPress={() => setColorVal(col)}
                style={[styles.colorDot, { backgroundColor: col }, colorVal === col && styles.colorDotOn]}
              />
            ))}
          </View>
          <Text style={styles.fLbl}>Display name</Text>
          <TextInput value={nameVal} onChangeText={setNameVal} placeholder="Your name" placeholderTextColor={C.ink3} style={[styles.input, webNoOutline]} />
          <Text style={styles.fLbl}>Username</Text>
          <TextInput value={userVal} onChangeText={setUserVal} autoCapitalize="none" placeholder="username" placeholderTextColor={C.ink3} style={[styles.input, webNoOutline]} />
          <Text style={styles.fLbl}>Personal motto or goal</Text>
          <TextInput value={bioVal} onChangeText={setBioVal} placeholder="Saving for a new phone" placeholderTextColor={C.ink3} style={[styles.input, webNoOutline]} />
          <Pressable onPress={saveProfile} style={styles.saveBtn}>
            <Text style={styles.saveBtnTxt}>Save Profile</Text>
          </Pressable>
        </View>
      </Sheet>

      {/* Customize Highlights Sheet */}
      <Sheet visible={customizeOpen} onClose={() => setCustomizeOpen(false)} title="My Highlights" subtitle="Pick 2 summaries for your profile">
        <View style={styles.pickList}>
          {(Object.keys(highlights) as HighlightKey[]).map((key, idx) => {
            const h = highlights[key];
            const on = profile.pinnedHighlights.includes(key);
            return (
              <Pressable
                key={key}
                onPress={() => {
                  togglePinHighlight(key);
                  Haptics.selectionAsync().catch(() => {});
                }}
                style={[styles.pickRow, idx > 0 && styles.pickRowDiv]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickTitle}>{h.label}</Text>
                  <Text style={styles.pickVal}>{h.value}</Text>
                </View>
                <View style={[styles.pickCheck, on && styles.pickCheckOn]}>
                  {on && <ArepIcon name="check" size={12} color="#FFFFFF" />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 10,
  },
  gearBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 22, paddingBottom: 112 },
  idCard: { backgroundColor: C.obsidian, borderRadius: 24, padding: 20 },
  idTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarWrap: { position: 'relative' },
  avatarLg: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  avatarLgTxt: { fontFamily: F.bold, fontSize: 22, lineHeight: 26, color: '#FFFFFF' },
  dogMiniBadge: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.obsidianCard,
    borderWidth: 2,
    borderColor: C.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  displayName: { fontFamily: F.bold, fontSize: 20, lineHeight: 25, color: '#FFFFFF', flexShrink: 1 },
  editIcon: { padding: 4 },
  handle: { fontFamily: F.medium, fontSize: 13, lineHeight: 17, color: '#9BA5A0', marginTop: 1 },
  bio: { fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: '#CBD5E1', marginTop: 4 },
  statStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.obsidianLine,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  statSep: { width: 1, height: 14, backgroundColor: C.obsidianLine },
  statTxt: { fontFamily: F.semi, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
  secRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 24, marginBottom: 10 },
  secBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  secTitle: { fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: C.ink },
  secSub: { fontFamily: F.medium, fontSize: 14, color: C.ink2 },
  customLink: { fontFamily: F.semi, fontSize: 13, color: C.accent },
  obsList: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  obsRow: { paddingVertical: 13 },
  obsRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  obsTag: { fontFamily: F.bold, fontSize: 10, lineHeight: 14, color: C.accent, letterSpacing: 0.9, marginBottom: 3 },
  obsTitle: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 20, color: C.ink },
  obsDetail: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: C.ink2, marginTop: 2 },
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
  badgeName: { fontFamily: F.semi, fontSize: 11.5, lineHeight: 15, color: C.ink, textAlign: 'center' },
  achGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  achTile: {
    width: '31.5%',
    backgroundColor: C.mist,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 8,
  },
  achLocked: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
  lockIcon: { position: 'absolute', top: 8, right: 8 },
  achLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%' },
  pinDot: { width: 5.5, height: 5.5, borderRadius: 3, backgroundColor: C.accent },
  hlRow: { flexDirection: 'row', gap: 10 },
  hlCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 14,
  },
  hlIconBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.accentTint, alignItems: 'center', justifyContent: 'center' },
  hlLbl: { fontFamily: F.medium, fontSize: 12, lineHeight: 16, color: C.ink2 },
  hlVal: { fontFamily: F.bold, fontSize: 16, lineHeight: 20, color: C.ink, marginTop: 1 },
  footerLinks: { flexDirection: 'row', gap: 10, marginTop: 22 },
  footerBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
  },
  footerBtnTxt: { fontFamily: F.semi, fontSize: 13, lineHeight: 16, color: C.ink2 },
  formGap: { gap: 10 },
  fLbl: { fontFamily: F.semi, fontSize: 12, color: C.ink2, marginTop: 4 },
  colorRow: { flexDirection: 'row', gap: 10 },
  colorDot: { width: 32, height: 32, borderRadius: 16 },
  colorDotOn: { borderWidth: 3, borderColor: C.ink },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: F.medium,
    fontSize: 14.5,
    color: C.ink,
  },
  saveBtn: { marginTop: 8, backgroundColor: C.accent, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnTxt: { fontFamily: F.semi, fontSize: 15, color: '#FFFFFF' },
  pickList: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  pickRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  pickRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  pickTitle: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  pickVal: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 1 },
  pickCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickCheckOn: { backgroundColor: C.accent, borderColor: C.accent },
});
