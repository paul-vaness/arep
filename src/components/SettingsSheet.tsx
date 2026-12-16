import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F } from '../theme';
import type { Personality } from '../types';
import { ArepIcon } from './ArepIcons';
import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
  onEditProfile: () => void;
  onCustomizePet?: () => void;
  onManageWallets: () => void;
  onOpenAiInspector: () => void;
  onPreviewWrapped: () => void;
  onOpenCredits: () => void;
  onOpenTerms: () => void;
}

const TONES: { id: Personality; label: string; desc: string }[] = [
  { id: 'chill', label: 'Calm', desc: 'Quiet' },
  { id: 'nanay', label: 'Direct', desc: 'Firm' },
  { id: 'roast', label: 'Candid', desc: 'Honest' },
];

export const SettingsSheet: React.FC<Props> = ({
  visible,
  onClose,
  onEditProfile,
  onCustomizePet,
  onManageWallets,
  onOpenAiInspector,
  onPreviewWrapped,
  onOpenCredits,
  onOpenTerms,
}) => {
  const personality = usePipStore((s) => s.personality);
  const setPersonality = usePipStore((s) => s.setPersonality);
  const inspectMode = usePipStore((s) => s.inspectMode);
  const setInspectMode = usePipStore((s) => s.setInspectMode);
  const resetAllData = usePipStore((s) => s.resetAllData);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleClose = () => {
    setConfirmReset(false);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={handleClose} title="Settings" subtitle="Preferences, wallets & privacy" full>
      <Text style={styles.kicker}>COMPANION TONE</Text>
      <View style={styles.toneTabs}>
        {TONES.map((t) => {
          const on = personality === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                setPersonality(t.id);
                triggerFeedback({ title: `Tone set to ${t.label}`, kind: 'success' });
              }}
              style={[styles.toneTab, on && styles.toneTabOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.toneTxt, on && styles.toneTxtOn]}>{t.label}</Text>
              <Text style={[styles.toneSub, on && styles.toneSubOn]}>{t.desc}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>ACCOUNT</Text>
      <View style={styles.list}>
        <Pressable
          onPress={() => {
            handleClose();
            onEditProfile();
          }}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Edit profile</Text>
            <Text style={styles.rowSub}>Photo, name, virtual card theme, budget & goals</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>

        {onCustomizePet && (
          <Pressable
            onPress={() => {
              handleClose();
              onCustomizePet();
            }}
            style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
            accessibilityRole="button"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Customize Eggy</Text>
              <Text style={styles.rowSub}>Edit your kaomoji pet ears, eyes, mouth & style</Text>
            </View>
            <ArepIcon name="chevronRight" size={16} color={C.ink3} />
          </Pressable>
        )}

        <Pressable
          onPress={() => {
            handleClose();
            onManageWallets();
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Manage wallets</Text>
            <Text style={styles.rowSub}>Banks, e-wallets, cash & custom accounts</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>INSIGHTS & REASONING</Text>
      <View style={styles.list}>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenAiInspector();
          }}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Money health & habits</Text>
            <Text style={styles.rowSub}>Pulse score, spending patterns, and reasoning details</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>

        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            const next = !inspectMode;
            setInspectMode(next);
            triggerFeedback({
              title: next ? 'Reasoning inspector enabled' : 'Reasoning inspector hidden',
              kind: 'info',
            });
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="switch"
          accessibilityState={{ checked: inspectMode }}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Show reasoning in Ask Eggy</Text>
            <Text style={styles.rowSub}>Inspect how Eggy understood each message</Text>
          </View>
          <View style={[styles.toggle, inspectMode && styles.toggleOn]}>
            <View style={[styles.knob, inspectMode && styles.knobOn]} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            handleClose();
            onPreviewWrapped();
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{new Date().getFullYear()} Year in Review</Text>
            <Text style={styles.rowSub}>Auto-appears on Dec 31 – Jan 1</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>CREDITS & LEGAL</Text>
      <View style={styles.list}>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenCredits();
          }}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>About Eggy & Credits</Text>
            <Text style={styles.rowSub}>Team, course info & acknowledgements</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenTerms();
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Terms of Service & Privacy</Text>
            <Text style={styles.rowSub}>Local-first storage and usage terms</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
      </View>

      <Text style={[styles.kicker, { marginTop: 22 }]}>DATA</Text>
      {!confirmReset ? (
        <Pressable
          onPress={() => setConfirmReset(true)}
          style={({ pressed }) => [styles.resetBtn, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <ArepIcon name="trash" size={15} color={C.danger} />
          <Text style={styles.resetTxt}>Reset all data</Text>
        </Pressable>
      ) : (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmTitle}>Clear all wallets, logs & profile?</Text>
          <Text style={styles.confirmSub}>This wipes local storage on this device and restarts fresh setup.</Text>
          <View style={styles.confirmBtns}>
            <Pressable
              onPress={() => setConfirmReset(false)}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.rowPressed]}
              accessibilityRole="button"
            >
              <Text style={styles.cancelTxt}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                resetAllData();
                if (Platform.OS !== 'web') {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                }
                triggerFeedback({ title: 'All data reset', subtitle: 'Starting clean', kind: 'info' });
                setConfirmReset(false);
                onClose();
              }}
              style={({ pressed }) => [styles.confirmDangerBtn, pressed && styles.rowPressed]}
              accessibilityRole="button"
            >
              <Text style={styles.confirmDangerTxt}>Reset everything</Text>
            </Pressable>
          </View>
        </View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.9, marginBottom: 6 },
  toneTabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  toneTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  toneTabOn: { borderBottomColor: C.accent },
  toneTxt: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 19, color: C.ink2 },
  toneTxtOn: { color: C.ink },
  toneSub: { fontFamily: F.regular, fontSize: 11.5, lineHeight: 15, color: C.ink3, marginTop: 1 },
  toneSubOn: { color: C.accentDeep, fontFamily: F.medium },
  list: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  rowPressed: { opacity: 0.6 },
  rowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 19, color: C.ink },
  rowSub: { fontFamily: F.regular, fontSize: 12, lineHeight: 16, color: C.ink2, marginTop: 2 },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: C.recessed, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: C.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: C.dangerTint,
  },
  resetTxt: { fontFamily: F.semi, fontSize: 14, color: C.danger },
  confirmBox: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 16,
  },
  confirmTitle: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  confirmSub: { fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: C.ink2, marginTop: 3 },
  confirmBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    alignItems: 'center',
  },
  cancelTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  confirmDangerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: C.danger,
    alignItems: 'center',
  },
  confirmDangerTxt: { fontFamily: F.bold, fontSize: 13.5, color: '#FFFFFF' },
});
