import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WALLET_CATALOG, WALLET_COLORS, WALLET_TYPE_LABELS } from '../data/seed';
import { usePipStore, type OnboardingPayload } from '../store/usePipStore';
import { C, F, TABULAR } from '../theme';
import type { AvatarId, EggyPetConfig, Wallet, WalletType } from '../types';
import { peso, uid } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { BankLogo, getBankBrandColor } from './BankLogo';
import { EggyLogo } from './BrandMark';
import {
  AVATAR_BG_COLORS,
  DEFAULT_PET,
  EggyAvatar,
  EggyPet,
  PET_PRESETS,
  formatKaomojiString,
} from './EggyPet';

export interface OnboardingFlowProps {
  onComplete?: (payload: OnboardingPayload) => void;
}

interface DraftWallet {
  tempId: string;
  name: string;
  type: WalletType;
  color: string;
  balanceText: string;
  isCustom?: boolean;
}

const AVATAR_IDS: AvatarId[] = ['shiba', 'emerald', 'night', 'gold'];
const WALLET_TYPES: WalletType[] = ['ewallet', 'bank', 'cash', 'savings', 'credit'];
const BUDGET_PRESETS = [5000, 10000, 20000, 35000];
const GOAL_PRESETS = ['Save more', 'Track daily spending', 'Pay off loans', 'Build emergency fund'];

const STEP0_BUBBLES = [
  'hi! tap me to jump!',
  'wheee! let us track together!',
  'you can edit my face next!',
];

const LANDING_POINTS = [
  { lead: 'Plain Taglish & bank SMS', detail: 'Chat what you spent or paste any bank alert.' },
  { lead: 'Every wallet and bank', detail: 'Track PH banks, e-wallets, and custom accounts.' },
  { lead: 'Private on your phone', detail: '100% local — no bank logins required.' },
];

const TOTAL_STEPS = 5;
const USE_NATIVE = Platform.OS !== 'web';

function parseBalance(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : 0;
}

function buildInitialWallets(): DraftWallet[] {
  const defaults = WALLET_CATALOG.filter((w) => w.name === 'GCash' || w.name === 'Cash');
  if (defaults.length > 0) {
    return defaults.map((w) => ({
      tempId: `cat_${w.name.toLowerCase()}`,
      name: w.name,
      type: w.type,
      color: w.name === 'Cash' ? C.accent : w.color,
      balanceText: '',
      isCustom: false,
    }));
  }
  return [];
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const completeOnboarding = usePipStore((s) => s.completeOnboarding);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [step0TapIdx, setStep0TapIdx] = useState(0);

  // Step 1 — Profile, Kaomoji Pet & Badge Theme
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleTouched, setHandleTouched] = useState(false);
  const [selectedPet, setSelectedPet] = useState<EggyPetConfig>(DEFAULT_PET);
  const [avatarId, setAvatarId] = useState<AvatarId>('shiba');

  // Step 2 — Wallets & Custom Creator
  const [selectedWallets, setSelectedWallets] = useState<DraftWallet[]>(buildInitialWallets);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState<WalletType>('bank');
  const [customColor, setCustomColor] = useState<string>(WALLET_COLORS[1] ?? C.accent);
  const [customBalance, setCustomBalance] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  // Step 3 — Monthly Pace & Goal
  const [budgetText, setBudgetText] = useState('10000');
  const [primaryGoal, setPrimaryGoal] = useState(GOAL_PRESETS[0]);
  const [customGoal, setCustomGoal] = useState('');

  // Animations: directional horizontal slide + opacity + continuous progress bar
  const slideX = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(1 / TOTAL_STEPS)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    slideX.setValue(direction * 30);
    fade.setValue(0);
    Animated.parallel([
      Animated.timing(slideX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(fade, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(progress, {
        toValue: (step + 1) / TOTAL_STEPS,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step, direction, slideX, fade, progress]);

  const goTo = (next: number) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const toggleCatalogWallet = (item: (typeof WALLET_CATALOG)[number]) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    const id = `cat_${item.name.toLowerCase()}`;
    setSelectedWallets((prev) => {
      const exists = prev.some((w) => w.tempId === id || (!w.isCustom && w.name.toLowerCase() === item.name.toLowerCase()));
      if (exists) {
        return prev.filter((w) => w.tempId !== id && (w.isCustom || w.name.toLowerCase() !== item.name.toLowerCase()));
      }
      return [
        ...prev,
        {
          tempId: id,
          name: item.name,
          type: item.type,
          color: item.name === 'Cash' ? C.accent : item.color,
          balanceText: '',
          isCustom: false,
        },
      ];
    });
  };

  const handleAddCustomWallet = () => {
    const trimmedName = customName.trim();
    if (!trimmedName) {
      setCustomError('Enter a name for your bank or wallet.');
      return;
    }
    const duplicate = selectedWallets.some((w) => w.name.toLowerCase() === trimmedName.toLowerCase());
    if (duplicate) {
      setCustomError(`${trimmedName} is already in your list.`);
      return;
    }

    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }

    setSelectedWallets((prev) => [
      ...prev,
      {
        tempId: uid('custom'),
        name: trimmedName,
        type: customType,
        color: customColor,
        balanceText: customBalance.replace(/[^0-9.]/g, ''),
        isCustom: true,
      },
    ]);
    setCustomName('');
    setCustomBalance('');
    setCustomType('bank');
    setCustomError(null);
    setCreatorOpen(false);
  };

  const updateWalletBalanceText = (tempId: string, val: string) => {
    setSelectedWallets((prev) => prev.map((w) => (w.tempId === tempId ? { ...w, balanceText: val } : w)));
  };

  const removeWallet = (tempId: string) => {
    setSelectedWallets((prev) => prev.filter((w) => w.tempId !== tempId));
  };

  const openingTotal = useMemo(
    () =>
      selectedWallets
        .filter((w) => w.type !== 'credit')
        .reduce((sum, w) => sum + parseBalance(w.balanceText), 0),
    [selectedWallets],
  );

  const resolvedBudget = useMemo(() => parseBalance(budgetText), [budgetText]);
  const resolvedGoal = customGoal.trim() || primaryGoal;
  const cleanName = name.trim();
  const firstName = cleanName.split(/\s+/)[0] || '';
  const cleanHandle = handle.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').toLowerCase();

  const handleFinish = () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    const walletsPayload: Array<Omit<Wallet, 'id'>> = selectedWallets.map((w) => ({
      name: w.name,
      type: w.type,
      balance: parseBalance(w.balanceText),
      color: w.color,
      isCustom: w.isCustom,
    }));

    const payload: OnboardingPayload = {
      profile: {
        name: cleanName || 'Eggy User',
        handle: cleanHandle,
        bio: resolvedGoal || 'Staying on top of every peso',
        avatarId,
        pet: selectedPet,
        monthlyBudget: resolvedBudget,
        primaryGoal: resolvedGoal,
      },
      wallets: walletsPayload,
    };

    if (onComplete && onComplete.length >= 1) {
      onComplete(payload);
    } else {
      completeOnboarding(payload);
      onComplete?.(payload);
    }

    triggerFeedback({
      title: 'Welcome to Eggy',
      subtitle: walletsPayload.length > 0 ? 'Your wallets are ready' : 'Add a wallet anytime in Wallets',
      kind: 'success',
    });
  };

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const walletSummaryNames = useMemo(() => {
    if (selectedWallets.length === 0) return 'You can add accounts later';
    const names = selectedWallets.slice(0, 3).map((w) => w.name);
    const extra = selectedWallets.length - names.length;
    return extra > 0 ? `${names.join(', ')} +${extra} more` : names.join(', ');
  }, [selectedWallets]);

  const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
        style={{ flex: 1 }}
      >
        {/* Refined minimal top bar */}
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            {step > 0 ? (
              <Pressable
                onPress={() => goTo(step - 1)}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
                hitSlop={10}
                accessibilityLabel="Back"
                accessibilityRole="button"
              >
                <ArepIcon name="back" size={20} color={C.ink} />
              </Pressable>
            ) : (
              <EggyLogo size={24} showMark={false} />
            )}
          </View>

          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>

          <View style={styles.topRight} />
        </View>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <Animated.View style={[styles.contentFrame, { opacity: fade, transform: [{ translateX: slideX }] }]}>
            {/* STEP 0 — Meet Eggy */}
            {step === 0 && (
              <View style={styles.welcomeWrap}>
                <View style={styles.petStage}>
                  <EggyPet
                    mood="happy"
                    pet={selectedPet}
                    size={150}
                    interactive
                    roam
                    bubbleText={STEP0_BUBBLES[step0TapIdx % STEP0_BUBBLES.length]}
                    onInteract={() => setStep0TapIdx((n) => n + 1)}
                  />
                </View>

                <Text style={styles.heroTitle}>Meet Eggy.</Text>
                <Text style={styles.heroSub}>
                  Track wallets, banks, and daily habits in plain Taglish or English.
                </Text>

                <View style={styles.pointsWrap}>
                  {LANDING_POINTS.map((pt, idx) => (
                    <View key={pt.lead} style={[styles.pointRow, idx > 0 && styles.hairlineTop]}>
                      <View style={styles.pointDot} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pointLead}>{pt.lead}</Text>
                        <Text style={styles.pointDetail}>{pt.detail}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* STEP 1 — Profile & Eggy Companion */}
            {step === 1 && (
              <View style={styles.stepWrap}>
                <Text style={styles.stepTitle}>Make it yours</Text>
                <Text style={styles.stepSub}>
                  Pick your Eggy pet style and how Eggy greets you. Everything stays private on your phone.
                </Text>

                {/* Live Interactive Companion & Badge Preview */}
                <View style={styles.petPreviewCard}>
                  <EggyAvatar pet={selectedPet} bgId={avatarId} size={74} />
                  <View style={styles.petPreviewInfo}>
                    <Text style={styles.petPreviewName} numberOfLines={1}>
                      {cleanName || 'Your Eggy'}
                    </Text>
                    <Text style={styles.petPreviewSub} numberOfLines={1}>
                      {cleanHandle ? `@${cleanHandle}` : `${PET_PRESETS.find((p) => p.presetId === selectedPet.presetId)?.label ?? 'Pup'} · ${AVATAR_BG_COLORS[avatarId].label}`}
                    </Text>
                  </View>
                </View>

                {/* Quick Eggy Kaomoji Pet Preset Selector */}
                <Text style={styles.fieldLabel}>Choose your Eggy pet</Text>
                <View style={styles.presetGrid}>
                  {PET_PRESETS.map((preset) => {
                    const active = selectedPet.presetId === preset.presetId;
                    return (
                      <Pressable
                        key={preset.presetId}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setSelectedPet({
                            presetId: preset.presetId,
                            earsLeft: preset.earsLeft,
                            earsRight: preset.earsRight,
                            eyes: preset.eyes,
                            mouth: preset.mouth,
                            cheeks: preset.cheeks,
                            accent: preset.accent,
                          });
                        }}
                        style={({ pressed }) => [styles.presetCard, active && styles.presetCardOn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[styles.presetFace, active && styles.presetFaceOn]} numberOfLines={1}>
                          {formatKaomojiString(preset)}
                        </Text>
                        <Text style={[styles.presetLabel, active && styles.presetLabelOn]}>{preset.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* 4 Background Theme Circles */}
                <Text style={styles.fieldLabel}>Badge background</Text>
                <View style={styles.themeRow}>
                  {AVATAR_IDS.map((id) => {
                    const theme = AVATAR_BG_COLORS[id];
                    const active = avatarId === id;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setAvatarId(id);
                        }}
                        style={({ pressed }) => [styles.themeChoice, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <View style={[styles.themeRing, active && styles.themeRingOn]}>
                          <View
                            style={[
                              styles.themeCircle,
                              { backgroundColor: theme.bg, borderColor: theme.border },
                            ]}
                          >
                            {active && (
                              <ArepIcon
                                name="check"
                                size={15}
                                color={id === 'emerald' || id === 'night' ? '#FFFFFF' : C.ink}
                              />
                            )}
                          </View>
                        </View>
                        <Text style={[styles.themeLabel, active && styles.themeLabelOn]}>{theme.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Your name</Text>
                <TextInput
                  value={name}
                  onChangeText={(val) => {
                    setName(val);
                    if (!handleTouched) {
                      setHandle(val.toLowerCase().replace(/[^a-z0-9]/g, ''));
                    }
                  }}
                  placeholder="Your name"
                  placeholderTextColor={C.ink3}
                  autoCapitalize="words"
                  style={[styles.boxInput, webNoOutline]}
                />

                <Text style={styles.fieldLabel}>Handle (optional)</Text>
                <View style={styles.prefixBox}>
                  <Text style={styles.prefixChar}>@</Text>
                  <TextInput
                    value={handle}
                    onChangeText={(v) => {
                      setHandleTouched(true);
                      setHandle(v.replace(/^@+/, ''));
                    }}
                    placeholder="username"
                    placeholderTextColor={C.ink3}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[styles.prefixInput, webNoOutline]}
                  />
                </View>
              </View>
            )}

            {/* STEP 2 — Your Wallets & Banks (+ Custom Creator) */}
            {step === 2 && (
              <View style={styles.stepWrap}>
                <Text style={styles.stepTitle}>Your wallets & banks</Text>
                <Text style={styles.stepSub}>
                  Pick popular PH accounts or add any custom bank, e-wallet, or cash stash.
                </Text>

                {/* Popular PH Catalog 2-Column Multi-Select Grid with Real Official Bank Logos */}
                <View style={styles.catalogGrid}>
                  {WALLET_CATALOG.map((item) => {
                    const selected = selectedWallets.some(
                      (w) => !w.isCustom && w.name.toLowerCase() === item.name.toLowerCase(),
                    );
                    const brandColor = getBankBrandColor(item.name, item.name === 'Cash' ? C.accent : item.color);
                    return (
                      <Pressable
                        key={item.name}
                        onPress={() => toggleCatalogWallet(item)}
                        style={({ pressed }) => [styles.catalogTile, selected && styles.catalogTileOn, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${item.name}, ${WALLET_TYPE_LABELS[item.type]}`}
                      >
                        <BankLogo name={item.name} color={brandColor} size={34} />
                        <View style={styles.catalogInfo}>
                          <Text style={[styles.catalogName, selected && styles.catalogNameOn]} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.catalogType} numberOfLines={1}>
                            {WALLET_TYPE_LABELS[item.type]}
                          </Text>
                        </View>
                        <View style={[styles.tileCheck, selected && styles.tileCheckOn]}>
                          {selected && <ArepIcon name="check" size={11} color="#FFFFFF" />}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Clean Light Custom Wallet / Bank Creator */}
                {!creatorOpen ? (
                  <Pressable
                    onPress={() => setCreatorOpen(true)}
                    style={({ pressed }) => [styles.addCustomBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.addCustomTxt}>+ Custom bank or wallet</Text>
                  </Pressable>
                ) : (
                  <View style={styles.creatorCard}>
                    <View style={styles.creatorHeader}>
                      <View style={styles.creatorPreviewRow}>
                        <BankLogo
                          name={customName.trim() || 'Custom'}
                          color={customName.trim() ? getBankBrandColor(customName.trim(), customColor) : customColor}
                          size={34}
                        />
                        <View>
                          <Text style={styles.creatorTitle}>
                            {customName.trim() || 'New custom account'}
                          </Text>
                          <Text style={styles.creatorSub}>{WALLET_TYPE_LABELS[customType]}</Text>
                        </View>
                      </View>
                      <Pressable
                        onPress={() => {
                          setCreatorOpen(false);
                          setCustomError(null);
                        }}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Close custom account creator"
                      >
                        <ArepIcon name="close" size={16} color={C.ink2} />
                      </Pressable>
                    </View>

                    <Text style={styles.miniLabel}>Account name</Text>
                    <TextInput
                      value={customName}
                      onChangeText={(v) => {
                        setCustomName(v);
                        if (customError) setCustomError(null);
                      }}
                      placeholder="e.g. PayPal, Wise, EastWest, Allowance"
                      placeholderTextColor={C.ink3}
                      style={[styles.creatorInput, webNoOutline]}
                    />

                    <Text style={styles.miniLabel}>Account type</Text>
                    <View style={styles.typeChipsRow}>
                      {WALLET_TYPES.map((t) => {
                        const on = customType === t;
                        return (
                          <Pressable
                            key={t}
                            onPress={() => setCustomType(t)}
                            style={[styles.typeChip, on && styles.typeChipOn]}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                          >
                            <Text style={[styles.typeChipTxt, on && styles.typeChipTxtOn]}>
                              {WALLET_TYPE_LABELS[t]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={styles.miniLabel}>Color</Text>
                    <View style={styles.swatchesRow}>
                      {WALLET_COLORS.map((col) => {
                        const on = customColor === col;
                        return (
                          <Pressable
                            key={col}
                            onPress={() => setCustomColor(col)}
                            style={[styles.colorSwatch, { backgroundColor: col }, on && styles.colorSwatchOn]}
                            accessibilityRole="button"
                            accessibilityLabel={`Color ${col}`}
                            accessibilityState={{ selected: on }}
                          >
                            {on && <ArepIcon name="check" size={12} color="#FFFFFF" />}
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={styles.miniLabel}>Starting balance</Text>
                    <View style={styles.creatorBalBox}>
                      <Text style={[styles.pesoSign, TABULAR]}>₱</Text>
                      <TextInput
                        value={customBalance}
                        onChangeText={setCustomBalance}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={C.ink3}
                        style={[styles.creatorBalInput, TABULAR, webNoOutline]}
                      />
                    </View>

                    {customError ? <Text style={styles.errorTxt}>{customError}</Text> : null}

                    <Pressable
                      onPress={handleAddCustomWallet}
                      style={({ pressed }) => [styles.creatorAddBtn, pressed && styles.primaryBtnPressed]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.creatorAddTxt}>Add account</Text>
                    </Pressable>
                  </View>
                )}

                {/* Selected Wallets with Inline Starting Balance Inputs */}
                {selectedWallets.length > 0 && (
                  <View style={styles.balancesSection}>
                    <View style={styles.balancesHeader}>
                      <Text style={styles.balancesHeading}>Starting balances</Text>
                      <Text style={[styles.balancesTotal, TABULAR]}>Total {peso(openingTotal)}</Text>
                    </View>

                    <View style={styles.balancesList}>
                      {selectedWallets.map((w, idx) => (
                        <View key={w.tempId} style={[styles.balanceRow, idx > 0 && styles.hairlineTop]}>
                          <BankLogo
                            name={w.name}
                            color={getBankBrandColor(w.name, w.color)}
                            size={32}
                          />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={styles.balanceNameRow}>
                              <Text style={styles.balanceName} numberOfLines={1}>
                                {w.name}
                              </Text>
                              {w.isCustom && <Text style={styles.customTag}>Custom</Text>}
                            </View>
                            <Text style={styles.balanceType}>{WALLET_TYPE_LABELS[w.type]}</Text>
                          </View>

                          <View style={styles.inlineBalInputWrap}>
                            <Text style={[styles.inlinePeso, TABULAR]}>₱</Text>
                            <TextInput
                              value={w.balanceText}
                              onChangeText={(v) => updateWalletBalanceText(w.tempId, v)}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={C.ink3}
                              style={[styles.inlineBalInput, TABULAR, webNoOutline]}
                            />
                          </View>

                          {w.isCustom && (
                            <Pressable
                              onPress={() => removeWallet(w.tempId)}
                              hitSlop={8}
                              style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}
                              accessibilityRole="button"
                              accessibilityLabel={`Remove ${w.name}`}
                            >
                              <ArepIcon name="close" size={14} color={C.ink3} />
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* STEP 3 — Monthly Pace & Goal */}
            {step === 3 && (
              <View style={styles.stepWrap}>
                <Text style={styles.stepTitle}>Monthly pace & goal</Text>
                <Text style={styles.stepSub}>
                  Set a comfortable monthly spending target so Eggy can help answer "Can I afford this?"
                </Text>

                <Text style={styles.fieldLabel}>Monthly spending budget</Text>
                <View style={styles.bigBudgetBox}>
                  <Text style={[styles.bigPeso, TABULAR]}>₱</Text>
                  <TextInput
                    value={budgetText}
                    onChangeText={(v) => setBudgetText(v.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    placeholder="10000"
                    placeholderTextColor={C.ink3}
                    style={[styles.bigBudgetInput, TABULAR, webNoOutline]}
                  />
                </View>

                <View style={styles.budgetChipsRow}>
                  {BUDGET_PRESETS.map((amt) => {
                    const on = resolvedBudget === amt;
                    return (
                      <Pressable
                        key={amt}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setBudgetText(String(amt));
                        }}
                        style={[styles.budgetChip, on && styles.budgetChipOn]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.budgetChipTxt, TABULAR, on && styles.budgetChipTxtOn]}>
                          {peso(amt)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.fieldLabel, { marginTop: 24 }]}>Primary money goal</Text>
                <View style={styles.goalChipsWrap}>
                  {GOAL_PRESETS.map((goal) => {
                    const on = !customGoal.trim() && primaryGoal === goal;
                    return (
                      <Pressable
                        key={goal}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setPrimaryGoal(goal);
                          setCustomGoal('');
                        }}
                        style={[styles.goalChip, on && styles.goalChipOn]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.goalChipTxt, on && styles.goalChipTxtOn]}>{goal}</Text>
                        {on && <ArepIcon name="check" size={14} color={C.accentDeep} />}
                      </Pressable>
                    );
                  })}
                </View>

                <TextInput
                  value={customGoal}
                  onChangeText={setCustomGoal}
                  placeholder="Or write your own goal..."
                  placeholderTextColor={C.ink3}
                  style={[styles.boxInput, { marginTop: 12 }, webNoOutline]}
                />
              </View>
            )}

            {/* STEP 4 — Ready */}
            {step === 4 && (
              <View style={styles.readyWrap}>
                <View style={styles.readyPetStage}>
                  <EggyPet
                    mood="celebrating"
                    pet={selectedPet}
                    size={150}
                    interactive
                    roam
                    bubbleText="all set! let's go!"
                  />
                </View>

                <Text style={styles.heroTitle}>
                  {firstName ? `You're ready, ${firstName}.` : "You're all set."}
                </Text>
                <Text style={styles.heroSub}>
                  Your accounts are set up and ready for your first entry.
                </Text>

                {/* Clean Personalized Preview Card */}
                <View style={styles.previewCard}>
                  <View style={styles.previewProfileRow}>
                    <EggyAvatar pet={selectedPet} bgId={avatarId} size={52} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewName} numberOfLines={1}>
                        {cleanName || 'Eggy User'}
                      </Text>
                      <Text style={styles.previewSub} numberOfLines={1}>
                        {cleanHandle ? `@${cleanHandle}` : resolvedGoal}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.previewStatsRow, styles.hairlineTop]}>
                    <View style={styles.previewStat}>
                      <Text style={styles.previewStatLbl}>Accounts</Text>
                      <Text style={[styles.previewStatVal, TABULAR]}>
                        {selectedWallets.length} {selectedWallets.length === 1 ? 'wallet' : 'wallets'}
                      </Text>
                      <Text style={styles.previewStatHint} numberOfLines={1}>
                        {walletSummaryNames}
                      </Text>
                    </View>
                    <View style={styles.previewStatDivider} />
                    <View style={styles.previewStat}>
                      <Text style={styles.previewStatLbl}>Opening balance</Text>
                      <Text style={[styles.previewStatVal, TABULAR]}>{peso(openingTotal)}</Text>
                      <Text style={styles.previewStatHint} numberOfLines={1}>
                        {resolvedBudget > 0 ? `${peso(resolvedBudget)}/mo plan` : 'Flexible budget'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </Animated.View>
        </ScrollView>

        {/* Footer CTA */}
        <View style={styles.footer}>
          <View style={styles.footerInner}>
            {step < TOTAL_STEPS - 1 ? (
              <Pressable
                onPress={() => goTo(step + 1)}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryTxt}>
                  {step === 0 ? 'Get started' : step === 2 && selectedWallets.length === 0 ? 'Add later' : 'Continue'}
                </Text>
                <ArepIcon name="forward" size={18} color="#FFFFFF" />
              </Pressable>
            ) : (
              <Pressable
                onPress={handleFinish}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryTxt}>Start using Eggy</Text>
                <ArepIcon name="check" size={18} color="#FFFFFF" />
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  pressed: { opacity: 0.62 },
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 10,
  },
  topLeft: {
    width: 72,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  topRight: {
    width: 72,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    width: 112,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EDF1EF',
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: C.accent,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 24,
    alignItems: 'center',
  },
  contentFrame: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  welcomeWrap: {
    alignItems: 'center',
    paddingTop: 6,
  },
  petStage: {
    width: '100%',
    minHeight: 168,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  readyPetStage: {
    width: '100%',
    minHeight: 164,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroTitle: {
    fontFamily: F.bold,
    fontSize: 32,
    lineHeight: 38,
    color: C.ink,
    letterSpacing: -0.9,
    textAlign: 'center',
    marginTop: 8,
  },
  heroSub: {
    fontFamily: F.regular,
    fontSize: 15.5,
    lineHeight: 23,
    color: C.ink2,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 320,
  },
  pointsWrap: {
    width: '100%',
    marginTop: 28,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 15,
  },
  pointDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: C.accent,
    marginTop: 7,
  },
  pointLead: {
    fontFamily: F.semi,
    fontSize: 15,
    lineHeight: 20,
    color: C.ink,
  },
  pointDetail: {
    fontFamily: F.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: C.ink2,
    marginTop: 2,
  },
  hairlineTop: {
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  stepWrap: {
    paddingTop: 6,
  },
  stepTitle: {
    fontFamily: F.bold,
    fontSize: 28,
    lineHeight: 34,
    color: C.ink,
    letterSpacing: -0.7,
  },
  stepSub: {
    fontFamily: F.regular,
    fontSize: 14.5,
    lineHeight: 21,
    color: C.ink2,
    marginTop: 6,
    marginBottom: 18,
  },
  petPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F7FAF8',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 6,
  },
  petPreviewInfo: {
    flex: 1,
    minWidth: 0,
  },
  petPreviewName: {
    fontFamily: F.bold,
    fontSize: 17,
    color: C.ink,
    letterSpacing: -0.3,
  },
  petPreviewSub: {
    fontFamily: F.medium,
    fontSize: 13,
    color: C.ink2,
    marginTop: 2,
  },
  fieldLabel: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink2,
    marginBottom: 8,
    marginTop: 14,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetCard: {
    width: '31%',
    flexGrow: 1,
    minWidth: 96,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5ECE8',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  presetCardOn: {
    backgroundColor: '#F2FBF6',
    borderColor: C.accent,
  },
  presetFace: {
    fontFamily:
      Platform.OS === 'web'
        ? 'PlusJakartaSans_700Bold, "Noto Sans", "Noto Sans Symbols 2", "Noto Sans Georgian", "Noto Sans Gujarati", "Noto Sans Canadian Aboriginal", "Noto Sans CJK SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        : F.bold,
    fontWeight: '800',
    fontSize: 13.5,
    color: C.ink,
    letterSpacing: -0.4,
  },
  presetFaceOn: {
    color: C.ink,
  },
  presetLabel: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
  },
  presetLabelOn: {
    fontFamily: F.semi,
    color: C.accentDeep,
  },
  themeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
  },
  themeChoice: {
    flex: 1,
    alignItems: 'center',
  },
  themeRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    padding: 3,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeRingOn: {
    borderColor: C.accent,
  },
  themeCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeLabel: {
    fontFamily: F.medium,
    fontSize: 12,
    color: C.ink2,
    marginTop: 5,
    textAlign: 'center',
  },
  themeLabelOn: {
    fontFamily: F.semi,
    color: C.accentDeep,
  },
  boxInput: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontFamily: F.medium,
    fontSize: 15.5,
    color: C.ink,
  },
  prefixBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 4,
    overflow: 'hidden',
  },
  prefixChar: {
    fontFamily: F.semi,
    fontSize: 15.5,
    color: C.ink3,
  },
  prefixInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontFamily: F.medium,
    fontSize: 15.5,
    color: C.ink,
    padding: 0,
  },
  catalogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  catalogTile: {
    width: '48%',
    flexGrow: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 11,
  },
  catalogTileOn: {
    backgroundColor: '#F2FBF6',
    borderColor: C.accent,
  },
  catalogInfo: {
    flex: 1,
    minWidth: 0,
  },
  tileCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#D5DDD9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCheckOn: {
    backgroundColor: C.accent,
    borderColor: C.accent,
  },
  catalogName: {
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.ink,
  },
  catalogNameOn: {
    color: C.ink,
  },
  catalogType: {
    fontFamily: F.regular,
    fontSize: 11.5,
    color: C.ink3,
    marginTop: 1,
  },
  addCustomBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.accent,
    backgroundColor: '#F4FCF8',
  },
  addCustomTxt: {
    fontFamily: F.semi,
    fontSize: 14,
    color: C.accentDeep,
  },
  creatorCard: {
    marginTop: 14,
    backgroundColor: C.mist,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2EBE6',
    padding: 16,
  },
  creatorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  creatorPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  creatorTitle: {
    fontFamily: F.bold,
    fontSize: 15,
    color: C.ink,
  },
  creatorSub: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 1,
  },
  miniLabel: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink2,
    marginTop: 10,
    marginBottom: 6,
  },
  creatorInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 14.5,
    color: C.ink,
  },
  typeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  typeChipOn: {
    backgroundColor: C.obsidian,
    borderColor: C.obsidian,
  },
  typeChipTxt: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink2,
  },
  typeChipTxtOn: {
    color: '#FFFFFF',
  },
  swatchesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatchOn: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#0E1111',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  creatorBalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
    overflow: 'hidden',
  },
  pesoSign: {
    fontFamily: F.bold,
    fontSize: 15,
    color: C.ink2,
  },
  creatorBalInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontFamily: F.bold,
    fontSize: 15,
    color: C.ink,
    padding: 0,
  },
  errorTxt: {
    fontFamily: F.medium,
    fontSize: 12,
    color: C.danger,
    marginTop: 8,
  },
  creatorAddBtn: {
    marginTop: 14,
    backgroundColor: C.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  creatorAddTxt: {
    fontFamily: F.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  balancesSection: {
    marginTop: 22,
  },
  balancesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  balancesHeading: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink2,
  },
  balancesTotal: {
    fontFamily: F.bold,
    fontSize: 13.5,
    color: C.accentDeep,
  },
  balancesList: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  balanceNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  balanceName: {
    fontFamily: F.semi,
    fontSize: 14.5,
    color: C.ink,
  },
  customTag: {
    fontFamily: F.semi,
    fontSize: 10.5,
    color: C.accentDeep,
    backgroundColor: C.accentTint,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  balanceType: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink3,
    marginTop: 1,
  },
  inlineBalInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    width: 118,
    gap: 3,
    overflow: 'hidden',
  },
  inlinePeso: {
    fontFamily: F.bold,
    fontSize: 14,
    color: C.ink3,
  },
  inlineBalInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontFamily: F.bold,
    fontSize: 14,
    color: C.ink,
    textAlign: 'right',
    padding: 0,
  },
  removeBtn: {
    padding: 4,
  },
  bigBudgetBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
    overflow: 'hidden',
  },
  bigPeso: {
    fontFamily: F.bold,
    fontSize: 24,
    color: C.ink3,
  },
  bigBudgetInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontFamily: F.bold,
    fontSize: 26,
    color: C.ink,
    letterSpacing: -0.5,
    padding: 0,
  },
  budgetChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  budgetChip: {
    flex: 1,
    minWidth: 74,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  budgetChipOn: {
    backgroundColor: C.obsidian,
    borderColor: C.obsidian,
  },
  budgetChipTxt: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink,
  },
  budgetChipTxtOn: {
    color: '#FFFFFF',
  },
  goalChipsWrap: {
    gap: 8,
  },
  goalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5ECE8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  goalChipOn: {
    backgroundColor: '#F2FBF6',
    borderColor: C.accent,
  },
  goalChipTxt: {
    fontFamily: F.medium,
    fontSize: 14.5,
    color: C.ink2,
  },
  goalChipTxtOn: {
    fontFamily: F.semi,
    color: C.ink,
  },
  readyWrap: {
    alignItems: 'center',
    paddingTop: 4,
  },
  previewCard: {
    width: '100%',
    marginTop: 22,
    backgroundColor: C.mist,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5ECE8',
    padding: 18,
  },
  previewProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingBottom: 14,
  },
  previewName: {
    fontFamily: F.bold,
    fontSize: 18,
    color: C.ink,
    letterSpacing: -0.3,
  },
  previewSub: {
    fontFamily: F.regular,
    fontSize: 13.5,
    color: C.ink2,
    marginTop: 2,
  },
  previewStatsRow: {
    flexDirection: 'row',
    paddingTop: 14,
    gap: 14,
  },
  previewStat: {
    flex: 1,
  },
  previewStatDivider: {
    width: 1,
    backgroundColor: C.border,
  },
  previewStatLbl: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink3,
  },
  previewStatVal: {
    fontFamily: F.bold,
    fontSize: 18,
    color: C.ink,
    marginTop: 3,
    letterSpacing: -0.3,
  },
  previewStatHint: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 2,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  footerInner: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.accent,
    paddingVertical: 16,
    borderRadius: 16,
  },
  primaryBtnPressed: {
    backgroundColor: C.accentDeep,
  },
  primaryTxt: {
    fontFamily: F.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
});
