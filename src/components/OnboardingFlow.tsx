import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVATAR_COLORS, C, F, TABULAR } from '../theme';
import { ArepIcon, type ArepIconName } from './ArepIcons';
import { ArepMascot, type ArepPose } from './ArepMascot';
import { ArepLogo } from './BrandMark';

interface Props {
  onComplete: (opts: {
    displayName: string;
    username: string;
    bio: string;
    avatarColor: string;
    monthlyBudget: number;
    walletKeys: string[];
    withSampleHistory: boolean;
  }) => void;
}

const MOTTO_PRESETS = ['Saving for a new phone', 'Building an emergency fund', 'Travel fund 2027', 'Staying under budget'];
const BUDGET_PRESETS = [5000, 10000, 15000, 25000];
const WALLET_OPTIONS: { key: string; name: string; sub: string; icon: ArepIconName }[] = [
  { key: 'gcash', name: 'GCash', sub: 'E-wallet', icon: 'phone' },
  { key: 'maya', name: 'Maya', sub: 'E-wallet', icon: 'phone' },
  { key: 'bpi', name: 'BPI', sub: 'Bank', icon: 'bank' },
  { key: 'bdo', name: 'BDO', sub: 'Bank', icon: 'bank' },
  { key: 'gotyme', name: 'GoTyme', sub: 'Bank', icon: 'wallet' },
  { key: 'cash', name: 'Cash', sub: 'On hand', icon: 'cash' },
];

const LANDING_POINTS = [
  { lead: 'Plain Taglish & bank SMS', detail: 'Type "150 jollibee gcash" or paste an alert' },
  { lead: 'Real-time habit clarity', detail: 'Spots patterns and answers "kaya pa ba?"' },
  { lead: 'Private on your phone', detail: '100% local — no bank logins required' },
];

const TOTAL_STEPS = 5;

export const OnboardingFlow: React.FC<Props> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState('Paul Ramos');
  const [username, setUsername] = useState('paulramos');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [bio, setBio] = useState(MOTTO_PRESETS[0]);
  const [budget, setBudget] = useState(15000);
  const [customBudget, setCustomBudget] = useState('');
  const [walletKeys, setWalletKeys] = useState<string[]>(['gcash', 'maya', 'bpi', 'cash']);

  const fade = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    fade.setValue(0);
    slideY.setValue(16);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(slideY, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [step, fade, slideY]);

  const go = (next: number) => {
    Haptics.selectionAsync().catch(() => {});
    setStep(next);
  };

  const toggleWallet = (key: string) => {
    Haptics.selectionAsync().catch(() => {});
    setWalletKeys((prev) => (prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key]));
  };

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const resolvedBudget = parseInt(customBudget.replace(/[^0-9]/g, ''), 10) || budget;
  const poseForStep: ArepPose = step === 4 ? 'celebrating' : step === 0 ? 'happy' : 'calm';

  const finish = (withSampleHistory: boolean) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onComplete({
      displayName,
      username,
      bio,
      avatarColor,
      monthlyBudget: resolvedBudget,
      walletKeys,
      withSampleHistory,
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Clean top bar — wordmark only on step 0, thin progress indicators */}
      <View style={styles.topRow}>
        {step > 0 ? (
          <Pressable onPress={() => go(step - 1)} style={styles.backBtn} hitSlop={10}>
            <ArepIcon name="back" size={20} color={C.ink} />
          </Pressable>
        ) : (
          <ArepLogo size={26} showMark={false} />
        )}
        <View style={styles.stepsBar}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.stepSeg,
                i === step && styles.stepSegOn,
                i < step && styles.stepSegDone,
              ]}
            />
          ))}
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
      >
        <Animated.View style={{ opacity: fade, transform: [{ translateY: slideY }], flex: 1 }}>
          {/* STEP 0 — Clean Typographic Welcome (ZERO boxed icon cards) */}
          {step === 0 && (
            <View style={styles.centerStep}>
              <View style={styles.heroStage}>
                <View style={styles.heroPedestal} />
                <ArepMascot pose={poseForStep} size={200} />
              </View>
              <Text style={styles.title}>Meet Arep.</Text>
              <Text style={styles.desc}>
                Your private money companion for daily spending, upcoming bills, and effortless saving.
              </Text>

              <View style={styles.pointsList}>
                {LANDING_POINTS.map((pt, idx) => (
                  <View key={pt.lead} style={[styles.pointRow, idx > 0 && styles.pointRowDiv]}>
                    <Text style={styles.pointLead}>{pt.lead}</Text>
                    <Text style={styles.pointDetail}>{pt.detail}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* STEP 1 — Profile Identity */}
          {step === 1 && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepTag}>STEP 1 OF 4</Text>
              <Text style={styles.titleLeft}>Create your profile</Text>
              <Text style={styles.subLeft}>Stored locally on your device — personalize how Arep greets you.</Text>

              <View style={styles.avatarPreviewRow}>
                <View style={[styles.avatarLg, { backgroundColor: avatarColor }]}>
                  <Text style={styles.avatarTxt}>{initials || 'AR'}</Text>
                </View>
                <View style={styles.colorGrid}>
                  {AVATAR_COLORS.map((col) => (
                    <Pressable
                      key={col}
                      onPress={() => setAvatarColor(col)}
                      style={[styles.colorDot, { backgroundColor: col }, avatarColor === col && styles.colorDotOn]}
                    />
                  ))}
                </View>
              </View>

              <Text style={styles.fieldLbl}>Display name</Text>
              <TextInput
                value={displayName}
                onChangeText={(v) => {
                  setDisplayName(v);
                  if (!username || username === displayName.toLowerCase().replace(/\s+/g, '')) {
                    setUsername(v.toLowerCase().replace(/[^a-z0-9]/g, ''));
                  }
                }}
                placeholder="e.g. Paul Ramos"
                placeholderTextColor={C.ink3}
                style={[styles.input, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
              />

              <Text style={styles.fieldLbl}>Username</Text>
              <View style={styles.prefixInput}>
                <Text style={styles.prefix}>@</Text>
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  placeholder="paulramos"
                  placeholderTextColor={C.ink3}
                  style={[styles.inputBare, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
                />
              </View>
            </View>
          )}

          {/* STEP 2 — Goal & Monthly Budget */}
          {step === 2 && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepTag}>STEP 2 OF 4</Text>
              <Text style={styles.titleLeft}>What are you aiming for?</Text>
              <Text style={styles.subLeft}>Arep uses this to pace your spending and answer "Can I afford this?"</Text>

              <Text style={styles.fieldLbl}>Your money motto</Text>
              <View style={styles.mottoList}>
                {MOTTO_PRESETS.map((m, idx) => {
                  const on = bio === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setBio(m)}
                      style={[styles.mottoRow, idx > 0 && styles.mottoRowDiv]}
                    >
                      <Text style={[styles.mottoTxt, on && styles.mottoTxtOn]}>{m}</Text>
                      {on && <ArepIcon name="check" size={16} color={C.accent} />}
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Or write your own goal..."
                placeholderTextColor={C.ink3}
                style={[styles.input, { marginTop: 12 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
              />

              <Text style={[styles.fieldLbl, { marginTop: 22 }]}>Monthly spending plan</Text>
              <View style={styles.budgetRow}>
                {BUDGET_PRESETS.map((amt, idx) => {
                  const on = !customBudget && budget === amt;
                  return (
                    <Pressable
                      key={amt}
                      onPress={() => {
                        setBudget(amt);
                        setCustomBudget('');
                      }}
                      style={[
                        styles.budgetCell,
                        idx > 0 && styles.budgetCellDiv,
                        on && styles.budgetCellOn,
                      ]}
                    >
                      <Text style={[styles.budgetTxt, TABULAR, on && styles.budgetTxtOn]}>
                        ₱{(amt / 1000).toFixed(0)}k
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={customBudget}
                onChangeText={setCustomBudget}
                keyboardType="number-pad"
                placeholder="Or enter a custom amount (₱)"
                placeholderTextColor={C.ink3}
                style={[styles.input, { marginTop: 12 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
              />
            </View>
          )}

          {/* STEP 3 — Choose Wallets (clean hairline list, zero nested circles) */}
          {step === 3 && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepTag}>STEP 3 OF 4</Text>
              <Text style={styles.titleLeft}>Where do you keep money?</Text>
              <Text style={styles.subLeft}>Select the accounts you use so Arep tracks transfers accurately.</Text>

              <View style={styles.walletList}>
                {WALLET_OPTIONS.map((w, idx) => {
                  const on = walletKeys.includes(w.key);
                  return (
                    <Pressable
                      key={w.key}
                      onPress={() => toggleWallet(w.key)}
                      style={[styles.wRow, idx > 0 && styles.wRowDiv]}
                    >
                      <ArepIcon name={w.icon} size={20} color={on ? C.accent : C.ink2} active={on} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.wName, on && { color: C.ink }]}>{w.name}</Text>
                        <Text style={styles.wSub}>{w.sub}</Text>
                      </View>
                      <View style={[styles.checkBox, on && styles.checkBoxOn]}>
                        {on && <ArepIcon name="check" size={13} color="#FFFFFF" />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* STEP 4 — Ready */}
          {step === 4 && (
            <View style={styles.centerStep}>
              <View style={styles.heroStage}>
                <View style={styles.heroPedestal} />
                <ArepMascot pose="celebrating" size={200} />
              </View>
              <Text style={styles.title}>You're all set, {displayName.split(' ')[0] || 'friend'}.</Text>
              <Text style={styles.desc}>
                Explore Arep with a realistic year of sample history first, or begin with a clean slate. You can switch anytime in Settings.
              </Text>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {/* Bottom CTA */}
      <View style={styles.footer}>
        {step < 4 ? (
          <Pressable onPress={() => go(step + 1)} style={styles.primaryBtn}>
            <Text style={styles.primaryTxt}>{step === 0 ? 'Get started' : 'Continue'}</Text>
            <ArepIcon name="forward" size={18} color="#FFFFFF" />
          </Pressable>
        ) : (
          <View style={{ gap: 10 }}>
            <Pressable onPress={() => finish(true)} style={styles.primaryBtn}>
              <Text style={styles.primaryTxt}>Explore with sample history</Text>
            </Pressable>
            <Pressable onPress={() => finish(false)} style={styles.secondaryBtn}>
              <Text style={styles.secondaryTxt}>Start with empty accounts</Text>
            </Pressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backBtn: { width: 36, height: 36, alignItems: 'flex-start', justifyContent: 'center' },
  stepsBar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepSeg: { width: 14, height: 3, borderRadius: 2, backgroundColor: C.recessed },
  stepSegOn: { width: 28, backgroundColor: C.accent },
  stepSegDone: { backgroundColor: C.accent, opacity: 0.4 },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 20 },
  centerStep: { alignItems: 'center', paddingTop: 4 },
  heroStage: { alignItems: 'center', justifyContent: 'center', height: 210 },
  heroPedestal: { position: 'absolute', bottom: 8, width: 158, height: 32, borderRadius: 79, backgroundColor: C.accentTint },
  title: { fontFamily: F.bold, fontSize: 32, lineHeight: 38, color: C.ink, letterSpacing: -0.9, textAlign: 'center', marginTop: 10 },
  desc: { fontFamily: F.regular, fontSize: 15, color: C.ink2, textAlign: 'center', lineHeight: 22, marginTop: 8, maxWidth: 310 },
  pointsList: { width: '100%', marginTop: 26, borderTopWidth: 1, borderTopColor: C.border },
  pointRow: { paddingVertical: 14 },
  pointRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  pointLead: { fontFamily: F.semi, fontSize: 15, lineHeight: 20, color: C.ink },
  pointDetail: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: C.ink2, marginTop: 2 },
  stepWrap: { paddingTop: 6 },
  stepTag: { fontFamily: F.bold, fontSize: 11, color: C.accent, letterSpacing: 1.1 },
  titleLeft: { fontFamily: F.bold, fontSize: 28, lineHeight: 34, color: C.ink, letterSpacing: -0.7, marginTop: 6 },
  subLeft: { fontFamily: F.regular, fontSize: 14.5, color: C.ink2, marginTop: 6, lineHeight: 21, marginBottom: 20 },
  avatarPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  avatarLg: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontFamily: F.bold, fontSize: 21, color: '#FFFFFF' },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, flex: 1 },
  colorDot: { width: 28, height: 28, borderRadius: 14 },
  colorDotOn: { borderWidth: 2.5, borderColor: C.ink },
  fieldLbl: { fontFamily: F.semi, fontSize: 12.5, color: C.ink2, marginBottom: 8, marginTop: 12 },
  input: {
    borderBottomWidth: 1.5,
    borderBottomColor: C.border,
    paddingHorizontal: 2,
    paddingVertical: 12,
    fontFamily: F.medium,
    fontSize: 15.5,
    color: C.ink,
  },
  prefixInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: C.border,
    paddingHorizontal: 2,
    paddingVertical: 12,
    gap: 4,
  },
  prefix: { fontFamily: F.semi, fontSize: 15.5, color: C.ink3 },
  inputBare: { flex: 1, fontFamily: F.medium, fontSize: 15.5, color: C.ink, padding: 0 },
  mottoList: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  mottoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13 },
  mottoRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  mottoTxt: { fontFamily: F.medium, fontSize: 14.5, color: C.ink2 },
  mottoTxtOn: { fontFamily: F.semi, color: C.ink },
  budgetRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    overflow: 'hidden',
  },
  budgetCell: { flex: 1, paddingVertical: 13, alignItems: 'center', backgroundColor: C.bg },
  budgetCellDiv: { borderLeftWidth: 1, borderLeftColor: C.border },
  budgetCellOn: { backgroundColor: C.obsidian },
  budgetTxt: { fontFamily: F.bold, fontSize: 15.5, color: C.ink },
  budgetTxtOn: { color: '#FFFFFF' },
  walletList: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  wRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  wRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  wName: { fontFamily: F.semi, fontSize: 15.5, color: C.ink2 },
  wSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink3, marginTop: 1 },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: C.accent, borderColor: C.accent },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.accent,
    paddingVertical: 16,
    borderRadius: 16,
  },
  primaryTxt: { fontFamily: F.bold, fontSize: 16, color: '#FFFFFF' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
  },
  secondaryTxt: { fontFamily: F.semi, fontSize: 15, color: C.ink },
});
