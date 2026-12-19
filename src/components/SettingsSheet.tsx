import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, themedStyles } from '../theme';
import type { Personality } from '../types';
import { loadLockConfig } from '../utils/appLock';
import { notificationsSupported, requestNotificationPermission } from '../utils/remindersNotify';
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
  onOpenBackup: () => void;
  onOpenReport: () => void;
  onOpenRecurring: () => void;
  onOpenAppLock: () => void;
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
  onOpenBackup,
  onOpenReport,
  onOpenRecurring,
  onOpenAppLock,
}) => {
  const personality = usePipStore((s) => s.personality);
  const setPersonality = usePipStore((s) => s.setPersonality);
  const inspectMode = usePipStore((s) => s.inspectMode);
  const setInspectMode = usePipStore((s) => s.setInspectMode);
  const resetAllData = usePipStore((s) => s.resetAllData);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const notificationsEnabled = usePipStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = usePipStore((s) => s.setNotificationsEnabled);
  const darkMode = usePipStore((s) => s.darkMode);
  const setDarkMode = usePipStore((s) => s.setDarkMode);
  const soundEnabled = usePipStore((s) => s.soundEnabled);
  const setSoundEnabled = usePipStore((s) => s.setSoundEnabled);
  const musicEnabled = usePipStore((s) => s.musicEnabled);
  const setMusicEnabled = usePipStore((s) => s.setMusicEnabled);
  const [confirmReset, setConfirmReset] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    loadLockConfig().then((cfg) => {
      if (active) setLockEnabled(cfg.enabled);
    });
    return () => {
      active = false;
    };
  }, [visible]);

  const handleToggleNotifications = async () => {
    if (notifBusy) return;
    if (Platform.OS === 'web') {
      triggerFeedback({
        title: 'Notifications on Android & iOS',
        subtitle: 'Local reminder alerts are available in the Eggy app.',
        kind: 'info',
      });
      return;
    }
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      triggerFeedback({ title: 'Reminder notifications off', kind: 'info' });
      return;
    }
    setNotifBusy(true);
    const granted = await requestNotificationPermission();
    setNotifBusy(false);
    if (granted) {
      setNotificationsEnabled(true);
      triggerFeedback({ title: 'Reminder notifications on', subtitle: 'Upcoming due dates will alert you', kind: 'success' });
    } else {
      triggerFeedback({ title: 'Notification permission needed', subtitle: 'Allow notifications in system settings', kind: 'warning' });
    }
  };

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

      <Text style={[styles.kicker, { marginTop: 22 }]}>APPEARANCE & SOUND</Text>
      <View style={styles.list}>
        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            setDarkMode(!darkMode);
          }}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          accessibilityRole="switch"
          accessibilityState={{ checked: darkMode }}
        >
          <View style={[styles.prefIcon, darkMode && styles.prefIconOn]}>
            <ArepIcon name="spark" size={16} color={darkMode ? C.emeraldBright : C.ink2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Dark mode</Text>
            <Text style={styles.rowSub}>Deep obsidian surfaces with soft emerald contrast</Text>
          </View>
          <View style={[styles.toggle, darkMode && styles.toggleOn]}>
            <View style={[styles.knob, { backgroundColor: '#FFFFFF' }, darkMode && styles.knobOn]} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            setSoundEnabled(!soundEnabled);
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="switch"
          accessibilityState={{ checked: soundEnabled }}
        >
          <View style={[styles.prefIcon, soundEnabled && styles.prefIconOn]}>
            <ArepIcon name="bell" size={16} color={soundEnabled ? C.emeraldBright : C.ink2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Sound effects</Text>
            <Text style={styles.rowSub}>Little pops, sparkles and chimes as you use Eggy</Text>
          </View>
          <View style={[styles.toggle, soundEnabled && styles.toggleOn]}>
            <View style={[styles.knob, { backgroundColor: '#FFFFFF' }, soundEnabled && styles.knobOn]} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            setMusicEnabled(!musicEnabled);
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="switch"
          accessibilityState={{ checked: musicEnabled }}
        >
          <View style={[styles.prefIcon, musicEnabled && styles.prefIconOn]}>
            <ArepIcon name="activity" size={16} color={musicEnabled ? C.emeraldBright : C.ink2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Wrapped music</Text>
            <Text style={styles.rowSub}>Play a mellow loop while your Year in Review unfolds</Text>
          </View>
          <View style={[styles.toggle, musicEnabled && styles.toggleOn]}>
            <View style={[styles.knob, { backgroundColor: '#FFFFFF' }, musicEnabled && styles.knobOn]} />
          </View>
        </Pressable>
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

      <Text style={[styles.kicker, { marginTop: 22 }]}>PLANNING & TOOLS</Text>
      <View style={styles.list}>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenRecurring();
          }}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Recurring transactions</Text>
            <Text style={styles.rowSub}>Auto-log or review bills, salary & subscriptions</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenReport();
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Monthly report</Text>
            <Text style={styles.rowSub}>Spend by category, month-over-month trend & savings rate</Text>
          </View>
          <ArepIcon name="chevronRight" size={16} color={C.ink3} />
        </Pressable>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenBackup();
          }}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Backup & restore</Text>
            <Text style={styles.rowSub}>Export a private JSON snapshot or recover from one</Text>
          </View>
          <ArepIcon name="share" size={15} color={C.ink3} />
        </Pressable>
        <Pressable
          onPress={handleToggleNotifications}
          style={({ pressed }) => [styles.row, styles.rowDiv, pressed && styles.rowPressed]}
          accessibilityRole="switch"
          accessibilityState={{ checked: notificationsEnabled }}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Reminder notifications</Text>
            <Text style={styles.rowSub}>
              {Platform.OS === 'web'
                ? 'Local alerts are available in the Android & iOS app'
                : 'Alert me before bills, renewals & loans are due'}
            </Text>
          </View>
          <View style={[styles.toggle, notificationsEnabled && styles.toggleOn]}>
            <View style={[styles.knob, { backgroundColor: '#FFFFFF' }, notificationsEnabled && styles.knobOn]} />
          </View>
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
            <View style={[styles.knob, { backgroundColor: '#FFFFFF' }, inspectMode && styles.knobOn]} />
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

      <Text style={[styles.kicker, { marginTop: 22 }]}>PRIVACY</Text>
      <View style={styles.list}>
        <Pressable
          onPress={() => {
            handleClose();
            onOpenAppLock();
          }}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          accessibilityRole="button"
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>App lock</Text>
            <Text style={styles.rowSub}>
              {lockEnabled ? 'On · PIN required when Eggy opens' : 'Off · protect Eggy with a PIN or biometrics'}
            </Text>
          </View>
          <Text style={[styles.lockState, lockEnabled && { color: C.accentDeep }]}>
            {lockEnabled ? 'On' : 'Off'}
          </Text>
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

const styles = themedStyles({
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
  prefIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefIconOn: { backgroundColor: C.accentTint },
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
  lockState: { fontFamily: F.semi, fontSize: 12.5, color: C.ink3 },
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
