import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVATAR_COLORS, C, F, TABULAR } from '../theme';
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
const WALLET_OPTIONS = [
  { key: 'gcash', name: 'GCash', sub: 'E-wallet', icon: 'smartphone' as const },
  { key: 'maya', name: 'Maya', sub: 'E-wallet', icon: 'smartphone' as const },
  { key: 'bpi', name: 'BPI', sub: 'Bank', icon: 'briefcase' as const },
  { key: 'bdo', name: 'BDO', sub: 'Bank', icon: 'briefcase' as const },
  { key: 'gotyme', name: 'GoTyme', sub: 'Bank', icon: 'credit-card' as const },
  { key: 'cash', name: 'Cash', sub: 'On hand', icon: 'dollar-sign' as const },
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
  const slideY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    fade.setValue(0);
    slideY.setValue(18);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(slideY, { toValue: 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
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
      {/* Top progress header */}
      <View style={styles.topRow}>
        {step > 0 ? (
          <Pressable onPress={() => go(step - 1)} style={styles.backBtn} hitSlop={8}>
            <Feather name="arrow-left" size={19} color={C.ink} />
          </Pressable>
        ) : (
          <ArepLogo size={24} />
        )}
        <View style={styles.dots}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotOn, i < step && styles.dotDone]} />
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
          {/* STEP 0 — Welcome & Brief Introduction to Arep */}
          {step === 0 && (
            <View style={styles.centerStep}>
              <View style={styles.heroStage}>
                <View style={styles.heroPedestal} />
                <ArepMascot pose={poseForStep} size={204} />
              </View>
              <Text style={styles.title}>Meet Arep.</Text>
              <Text style={styles.desc}>
                Your intelligent money companion. Tell Arep what you spent in plain Taglish or English, paste e-wallet alerts, spot spending habits automatically, and stay ahead of every bill — all privately on your phone.
              </Text>
              <View style={styles.highlights}>
                <View style={styles.hlRow}>
                  <View style={styles.hlIcon}>
                    <Feather name="message-circle" size={16} color={C.accent} />
                  </View>
                  <Text style={styles.hlText}>Understands casual Taglish, typos & bank SMS</Text>
                </View>
                <View style={styles.hlRow}>
                  <View style={styles.hlIcon}>
                    <Feather name="trending-up" size={16} color={C.accent} />
                  </View>
                  <Text style={styles.hlText}>Learns your spots, habits & affordability in real time</Text>
                </View>
                <View style={styles.hlRow}>
                  <View style={styles.hlIcon}>
                    <Feather name="lock" size={16} color={C.accent} />
                  </View>
                  <Text style={styles.hlText}>100% local on-device — no bank passwords needed</Text>
                </View>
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
              <View style={styles.presetWrap}>
                {MOTTO_PRESETS.map((m) => {
                  const on = bio === m;
                  return (
                    <Pressable key={m} onPress={() => setBio(m)} style={[styles.presetPill, on && styles.presetPillOn]}>
                      <Text style={[styles.presetTxt, on && styles.presetTxtOn]}>{m}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Or write your own goal..."
                placeholderTextColor={C.ink3}
                style={[styles.input, { marginTop: 10 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
              />

              <Text style={[styles.fieldLbl, { marginTop: 18 }]}>Monthly spending plan</Text>
              <View style={styles.budgetGrid}>
                {BUDGET_PRESETS.map((amt) => {
                  const on = !customBudget && budget === amt;
                  return (
                    <Pressable
                      key={amt}
                      onPress={() => {
                        setBudget(amt);
                        setCustomBudget('');
                      }}
                      style={[styles.budgetTile, on && styles.budgetTileOn]}
                    >
                      <Text style={[styles.budgetTxt, TABULAR, on && { color: '#FFFFFF' }]}>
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
                style={[styles.input, { marginTop: 10 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
              />
            </View>
          )}

          {/* STEP 3 — Choose Wallets */}
          {step === 3 && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepTag}>STEP 3 OF 4</Text>
              <Text style={styles.titleLeft}>Where do you keep money?</Text>
              <Text style={styles.subLeft}>Select the accounts you use so Arep tracks transfers accurately.</Text>

              <View style={styles.walletGrid}>
                {WALLET_OPTIONS.map((w) => {
                  const on = walletKeys.includes(w.key);
                  return (
                    <Pressable key={w.key} onPress={() => toggleWallet(w.key)} style={[styles.wTile, on && styles.wTileOn]}>
                      <View style={[styles.wIcon, on && { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                        <Feather name={w.icon} size={18} color={on ? '#FFFFFF' : C.ink} />
                      </View>
                      <Text style={[styles.wName, on && { color: '#FFFFFF' }]}>{w.name}</Text>
                      <Text style={[styles.wSub, on && { color: '#DBEAFE' }]}>{w.sub}</Text>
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
                <ArepMascot pose="celebrating" size={196} />
              </View>
              <Text style={styles.title}>You're all set, {displayName.split(' ')[0] || 'friend'}.</Text>
              <Text style={styles.desc}>
                Want to explore Arep with a realistic year of sample history first, or begin with a clean slate? You can switch anytime in Settings.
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
            <Feather name="arrow-right" size={18} color="#FFFFFF" />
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 8 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.recessed },
  dotOn: { width: 22, backgroundColor: C.accent },
  dotDone: { backgroundColor: '#93C5FD' },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 20 },
  centerStep: { alignItems: 'center', paddingTop: 6 },
  heroStage: { alignItems: 'center', justifyContent: 'center', height: 212 },
  heroPedestal: { position: 'absolute', bottom: 8, width: 158, height: 34, borderRadius: 79, backgroundColor: C.accentTint },
  title: { fontFamily: F.bold, fontSize: 30, color: C.ink, letterSpacing: -0.7, textAlign: 'center', marginTop: 12 },
  desc: { fontFamily: F.regular, fontSize: 15, color: C.ink2, textAlign: 'center', lineHeight: 22, marginTop: 10 },
  highlights: { width: '100%', gap: 10, marginTop: 22 },
  hlRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.mist, padding: 13, borderRadius: 16 },
  hlIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.accentTint, alignItems: 'center', justifyContent: 'center' },
  hlText: { flex: 1, fontFamily: F.medium, fontSize: 13.5, color: C.ink },
  stepWrap: { paddingTop: 6 },
  stepTag: { fontFamily: F.bold, fontSize: 11.5, color: C.accent, letterSpacing: 1 },
  titleLeft: { fontFamily: F.bold, fontSize: 28, color: C.ink, letterSpacing: -0.6, marginTop: 6 },
  subLeft: { fontFamily: F.regular, fontSize: 14.5, color: C.ink2, marginTop: 6, lineHeight: 21, marginBottom: 18 },
  avatarPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 18 },
  avatarLg: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontFamily: F.bold, fontSize: 22, color: '#FFFFFF' },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, flex: 1 },
  colorDot: { width: 30, height: 30, borderRadius: 15 },
  colorDotOn: { borderWidth: 3, borderColor: C.ink },
  fieldLbl: { fontFamily: F.semi, fontSize: 13, color: C.ink2, marginBottom: 8, marginTop: 10 },
  input: { backgroundColor: C.mist, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 14, fontFamily: F.medium, fontSize: 15, color: C.ink },
  prefixInput: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mist, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 14, gap: 4 },
  prefix: { fontFamily: F.semi, fontSize: 15, color: C.ink3 },
  inputBare: { flex: 1, fontFamily: F.medium, fontSize: 15, color: C.ink, padding: 0 },
  presetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetPill: { backgroundColor: C.mist, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14 },
  presetPillOn: { backgroundColor: C.accent },
  presetTxt: { fontFamily: F.medium, fontSize: 13, color: C.ink },
  presetTxtOn: { color: '#FFFFFF' },
  budgetGrid: { flexDirection: 'row', gap: 10 },
  budgetTile: { flex: 1, backgroundColor: C.mist, paddingVertical: 14, borderRadius: 16, alignItems: 'center' },
  budgetTileOn: { backgroundColor: C.obsidian },
  budgetTxt: { fontFamily: F.bold, fontSize: 16, color: C.ink },
  walletGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  wTile: { width: '48%', backgroundColor: C.mist, borderRadius: 20, padding: 16, gap: 6 },
  wTileOn: { backgroundColor: C.accent },
  wIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  wName: { fontFamily: F.bold, fontSize: 16, color: C.ink },
  wSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.accent,
    paddingVertical: 16,
    borderRadius: 18,
  },
  primaryTxt: { fontFamily: F.bold, fontSize: 16, color: '#FFFFFF' },
  secondaryBtn: { backgroundColor: C.mist, paddingVertical: 15, borderRadius: 18, alignItems: 'center' },
  secondaryTxt: { fontFamily: F.semi, fontSize: 15, color: C.ink },
});
