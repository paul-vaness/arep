import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePipStore } from '../store/usePipStore';
import { C, F, themedStyles } from '../theme';
import type { EggyPetConfig } from '../types';
import { ArepIcon } from './ArepIcons';
import { DEFAULT_PET, EggyPet, PET_PRESETS, PET_TRAITS, formatKaomojiString, resolvePetConfig } from './EggyPet';

export interface EggyCustomizerSheetProps {
  visible: boolean;
  onClose: () => void;
}

const EAR_OPTIONS: readonly { label: string; left: string; right: string }[] = [
  { label: '૮  ა', left: '૮', right: 'ა' },
  { label: '(=  =)', left: '(=', right: '=)' },
  { label: '( ᐢ  ᐢ )', left: '( ᐢ', right: 'ᐢ )' },
  { label: 'ʕ  ʔ', left: 'ʕ', right: 'ʔ' },
  { label: '(  )', left: '(', right: ')' },
  { label: 'U  U', left: 'U', right: 'U' },
  { label: 'ฅ  ฅ', left: 'ฅ', right: 'ฅ' },
  { label: '/ᐠ  ᐟ\\', left: '/ᐠ', right: 'ᐟ\\' },
];

const EYE_OPTIONS: readonly string[] = ['• •', '^ ^', '◕ ◕', 'ᵔ ᵔ', '◉ ◉', '˘ ˘', '> <', 'o o'];

const MOUTH_OPTIONS: readonly string[] = ['ᴥ', 'ω', 'ᴗ', '‿', '▽', '人', 'ー'];

const CHEEK_OPTIONS: readonly { label: string; value: string }[] = [
  { label: 'None', value: '' },
  { label: '˶', value: '˶' },
  { label: '〃', value: '〃' },
  { label: '･', value: '･' },
  { label: '｡', value: '｡' },
];

const ACCENT_SWATCHES: readonly { hex: string; name: string }[] = [
  { hex: '#00B86B', name: 'Emerald' },
  { hex: '#F472B6', name: 'Blush' },
  { hex: '#2563EB', name: 'Cobalt' },
  { hex: '#EA580C', name: 'Tangerine' },
  { hex: '#7C3AED', name: 'Violet' },
  { hex: '#0E1111', name: 'Obsidian' },
];

const PREVIEW_LINES = [
  'Looking good!',
  'Hehe, tap me again!',
  'Mix and match my parts!',
  'Ready for your wallet!',
];

const USE_NATIVE = Platform.OS !== 'web';

export function EggyCustomizerSheet({ visible, onClose }: EggyCustomizerSheetProps): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const savedPet = usePipStore((s) => s.profile.pet);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);

  const [mounted, setMounted] = useState(visible);
  const [draft, setDraft] = useState<EggyPetConfig>(() => resolvePetConfig(savedPet));
  const [customInput, setCustomInput] = useState<string>(savedPet?.customText ?? '');
  const [previewPulse, setPreviewPulse] = useState(0);
  const [bubbleIdx, setBubbleIdx] = useState(0);

  const heightRef = useRef(height);

  const savedPetRef = useRef(savedPet);


  useEffect(() => {
    heightRef.current = height;
    savedPetRef.current = savedPet;

  }, [height, savedPet]);


  const [backdropOp] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [translateY] = useState(() => new Animated.Value(visible ? 0 : height));

  // Mount + seed draft on open; animate out on close (runs only when visibility changes).
  useEffect(() => {
    if (visible) {
      const initial = resolvePetConfig(savedPetRef.current);
      setDraft(initial);
      setCustomInput(initial.customText ?? '');
      setBubbleIdx(0);
      setMounted(true);
      return;
    }
    if (!mounted) return;
    Animated.parallel([
      Animated.timing(backdropOp, {
        toValue: 0,
        duration: 170,
        easing: Easing.in(Easing.quad),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(translateY, {
        toValue: heightRef.current,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start(({ finished }) => {
      if (finished) setMounted(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Animate in once mounted.
  useEffect(() => {
    if (!visible || !mounted) return;
    backdropOp.setValue(0);
    translateY.setValue(heightRef.current);
    Animated.parallel([
      Animated.timing(backdropOp, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 26,
        stiffness: 300,
        mass: 0.9,
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, visible]);

  const panResponder = useMemo(() => {
    let startY = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        translateY.stopAnimation((value) => {
          startY = value;
        });
      },
      onPanResponderMove: (_, g) => {
        const next = Math.max(0, startY + g.dy);
        translateY.setValue(next);
        backdropOp.setValue(Math.max(0.25, 1 - next / (height * 0.55)));
      },
      onPanResponderRelease: (_, g) => {
        if ((startY + g.dy > 96) || g.vy > 0.55) {
          onClose();
          return;
        }
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            damping: 24,
            stiffness: 280,
            mass: 0.85,
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(backdropOp, { toValue: 1, duration: 160, useNativeDriver: USE_NATIVE }),
        ]).start();
      },
      onPanResponderTerminate: () => {
        Animated.parallel([
          Animated.spring(translateY, { toValue: 0, damping: 24, stiffness: 280, useNativeDriver: USE_NATIVE }),
          Animated.timing(backdropOp, { toValue: 1, duration: 160, useNativeDriver: USE_NATIVE }),
        ]).start();
      },
    });
  }, [backdropOp, height, onClose, translateY]);

  const hapticTick = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const applyPreset = useCallback(
    (preset: (typeof PET_PRESETS)[number]) => {
      hapticTick();
      setCustomInput('');
      setDraft({
        presetId: preset.presetId,
        earsLeft: preset.earsLeft,
        earsRight: preset.earsRight,
        eyes: preset.eyes,
        mouth: preset.mouth,
        cheeks: preset.cheeks,
        accent: draft.accent || preset.accent,
        customText: undefined,
      });
      setPreviewPulse((p) => p + 1);
    },
    [draft.accent, hapticTick],
  );

  const patchPart = useCallback(
    (patch: Partial<EggyPetConfig>) => {
      hapticTick();
      setCustomInput('');
      setDraft((prev) => ({
        ...prev,
        ...patch,
        presetId: 'custom',
        customText: undefined,
      }));
    },
    [hapticTick],
  );

  const handleCustomChange = useCallback((text: string) => {
    setCustomInput(text);
    const cleaned = text.trim();
    setDraft((prev) => ({
      ...prev,
      presetId: cleaned ? 'custom' : prev.presetId,
      customText: cleaned || undefined,
    }));
  }, []);

  const handleClearCustom = useCallback(() => {
    hapticTick();
    setCustomInput('');
    setDraft((prev) => ({
      ...prev,
      customText: undefined,
    }));
    setPreviewPulse((p) => p + 1);
  }, [hapticTick]);

  const handleReset = useCallback(() => {
    hapticTick();
    setCustomInput('');
    setDraft({ ...DEFAULT_PET });
    setPreviewPulse((p) => p + 1);
  }, [hapticTick]);

  const handlePreviewTap = useCallback(() => {
    setBubbleIdx((i) => (i + 1) % PREVIEW_LINES.length);
  }, []);

  const handleSave = useCallback(() => {
    const cleanDraft: EggyPetConfig = {
      ...draft,
      customText: customInput.trim() || undefined,
    };
    const state = usePipStore.getState() as unknown as {
      updatePet?: (pet: Partial<EggyPetConfig>) => void;
      updateProfile: (patch: { pet: EggyPetConfig }) => void;
    };
    if (typeof state.updatePet === 'function') {
      state.updatePet(cleanDraft);
    } else {
      state.updateProfile({ pet: cleanDraft });
    }
    triggerFeedback({
      title: 'Eggy updated',
      subtitle: 'Your companion has a fresh look',
      kind: 'success',
    });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    onClose();
  }, [customInput, draft, onClose, triggerFeedback]);

  if (!mounted) return null;

  const usingCustomText = Boolean(customInput.trim());

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
        style={styles.root}
      >
        <Animated.View style={[styles.backdrop, { opacity: backdropOp }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close customizer" />
        </Animated.View>

        <Animated.View
          style={[
            styles.panel,
            {
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Handle */}
          <Pressable
            onPress={onClose}
            style={styles.handleWrap}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close customizer"
            {...panResponder.panHandlers}
          >
            <View style={styles.handle} />
          </Pressable>

          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Customize Eggy</Text>
              <Text style={styles.subtitle}>Pick a pet, mix parts, or type your own kaomoji</Text>
            </View>
            <Pressable onPress={handleReset} style={styles.resetBtn} hitSlop={8}>
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8} accessibilityLabel="Close customizer">
              <ArepIcon name="close" size={16} color={C.ink2} />
            </Pressable>
          </View>

          {/* Scrollable Body */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Live Interactive Preview Stage */}
            <View style={styles.previewStage}>
              <EggyPet
                pet={draft}
                size={136}
                interactive
                reactionTrigger={previewPulse}
                bubbleText={PREVIEW_LINES[bubbleIdx]}
                onInteract={handlePreviewTap}
              />
              <Text style={styles.previewHint}>{PET_TRAITS[draft.presetId]?.line ?? 'Tap to jump · Hold to pet'}</Text>
            </View>

            {/* Quick Presets */}
            <Text style={styles.sectionLabel}>Presets</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {PET_PRESETS.map((preset) => {
                const active = !usingCustomText && draft.presetId === preset.presetId;
                return (
                  <Pressable
                    key={preset.presetId}
                    onPress={() => applyPreset(preset)}
                    style={[styles.presetCard, active && styles.presetCardActive]}
                  >
                    <Text style={[styles.presetGlyph, active && styles.presetGlyphActive]} numberOfLines={1}>
                      {formatKaomojiString(preset)}
                    </Text>
                    <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>{preset.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Ears / Frame */}
            <Text style={styles.sectionLabel}>Ears & frame</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {EAR_OPTIONS.map((opt) => {
                const active =
                  !usingCustomText && draft.earsLeft === opt.left && draft.earsRight === opt.right;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => patchPart({ earsLeft: opt.left, earsRight: opt.right })}
                    style={[styles.partChip, active && styles.partChipActive]}
                  >
                    <Text style={[styles.partChipText, active && styles.partChipTextActive]}>{opt.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Eyes */}
            <Text style={styles.sectionLabel}>Eyes</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {EYE_OPTIONS.map((opt) => {
                const active = !usingCustomText && draft.eyes === opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => patchPart({ eyes: opt })}
                    style={[styles.partChip, active && styles.partChipActive]}
                  >
                    <Text style={[styles.partChipText, active && styles.partChipTextActive]}>{opt}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Mouth */}
            <Text style={styles.sectionLabel}>Mouth</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {MOUTH_OPTIONS.map((opt) => {
                const active = !usingCustomText && draft.mouth === opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => patchPart({ mouth: opt })}
                    style={[styles.partChip, styles.partChipSquare, active && styles.partChipActive]}
                  >
                    <Text style={[styles.partChipText, active && styles.partChipTextActive]}>{opt}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Cheeks & Accent Row */}
            <View style={styles.dualRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionLabel}>Cheeks</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {CHEEK_OPTIONS.map((opt) => {
                    const active = !usingCustomText && draft.cheeks === opt.value;
                    return (
                      <Pressable
                        key={opt.label}
                        onPress={() => patchPart({ cheeks: opt.value })}
                        style={[styles.partChip, active && styles.partChipActive]}
                      >
                        <Text style={[styles.partChipText, active && styles.partChipTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            {/* Accent Color */}
            <Text style={styles.sectionLabel}>Cheek & accent tint</Text>
            <View style={styles.swatchRow}>
              {ACCENT_SWATCHES.map((sw) => {
                const active = draft.accent.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <Pressable
                    key={sw.hex}
                    onPress={() => {
                      hapticTick();
                      setDraft((prev) => ({ ...prev, accent: sw.hex }));
                    }}
                    accessibilityLabel={sw.name}
                    style={[
                      styles.swatchOuter,
                      active && { borderColor: sw.hex, backgroundColor: `${sw.hex}18` },
                    ]}
                  >
                    <View style={[styles.swatchDot, { backgroundColor: sw.hex }]} />
                  </Pressable>
                );
              })}
            </View>

            {/* Freeform Custom Kaomoji Input */}
            <View style={styles.customHeaderRow}>
              <Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 0 }]}>
                Or type any custom kaomoji
              </Text>
              {usingCustomText ? (
                <Pressable onPress={handleClearCustom} hitSlop={8}>
                  <Text style={styles.clearLink}>Use builder</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.inputWrap}>
              <TextInput
                value={customInput}
                onChangeText={handleCustomChange}
                placeholder="e.g. (⌐■_■)  or  (*^ω^*)  or  o(≧▽≦)o"
                placeholderTextColor={C.ink3}
                maxLength={24}
                autoCorrect={false}
                autoCapitalize="none"
                style={styles.customInput}
              />
              {usingCustomText ? (
                <Pressable onPress={handleClearCustom} style={styles.clearIconBtn} hitSlop={8}>
                  <ArepIcon name="close" size={14} color={C.ink2} />
                </Pressable>
              ) : null}
            </View>
          </ScrollView>

          {/* Pinned Footer CTA — never clips on mobile or desktop */}
          <View style={styles.footer}>
            <Pressable
              onPress={handleSave}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed]}
            >
              <Text style={styles.saveBtnText}>Save Eggy</Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themedStyles({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14,17,17,0.44)',
  },
  panel: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 6,
    shadowColor: '#0E1111',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  handleWrap: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DCE3E0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  title: {
    fontFamily: F.bold,
    fontSize: 20,
    color: C.ink,
    letterSpacing: -0.35,
  },
  subtitle: {
    fontFamily: F.regular,
    fontSize: 12.5,
    color: C.ink2,
    marginTop: 2,
  },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  resetText: {
    fontFamily: F.semi,
    fontSize: 13,
    color: C.ink2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 14,
  },
  previewStage: {
    backgroundColor: '#F5F8F6',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    paddingTop: 14,
    paddingBottom: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  previewHint: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink3,
    marginTop: 2,
  },
  sectionLabel: {
    fontFamily: F.semi,
    fontSize: 12.5,
    color: C.ink2,
    marginTop: 12,
    marginBottom: 7,
    letterSpacing: -0.1,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 8,
  },
  presetCard: {
    backgroundColor: C.mist,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 9,
    alignItems: 'center',
    minWidth: 96,
  },
  presetCardActive: {
    backgroundColor: C.accentTint,
    borderColor: C.accent,
  },
  presetGlyph: {
    fontFamily: F.bold,
    fontWeight: '800',
    fontSize: 15,
    color: C.ink,
    marginBottom: 3,
  },
  presetGlyphActive: {
    color: C.ink,
  },
  presetLabel: {
    fontFamily: F.medium,
    fontSize: 11.5,
    color: C.ink2,
  },
  presetLabelActive: {
    fontFamily: F.semi,
    color: C.accentDeep,
  },
  partChip: {
    backgroundColor: C.mist,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
  },
  partChipSquare: {
    minWidth: 44,
  },
  partChipActive: {
    backgroundColor: C.accentTint,
    borderColor: C.accent,
  },
  partChipText: {
    fontFamily: F.bold,
    fontWeight: '700',
    fontSize: 14.5,
    color: C.ink,
  },
  partChipTextActive: {
    color: C.accentDeep,
  },
  dualRow: {
    flexDirection: 'row',
    gap: 10,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  swatchOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  customHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 7,
  },
  clearLink: {
    fontFamily: F.semi,
    fontSize: 12.5,
    color: C.accentDeep,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.mist,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  customInput: {
    flex: 1,
    fontFamily: F.bold,
    fontSize: 15,
    color: C.ink,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  clearIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E5EBE8',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  saveBtn: {
    backgroundColor: C.accent,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnPressed: {
    backgroundColor: C.accentDeep,
  },
  saveBtnText: {
    fontFamily: F.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
