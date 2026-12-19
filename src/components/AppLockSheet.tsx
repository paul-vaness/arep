import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { usePipStore } from '../store/usePipStore';
import { C, F, themedStyles } from '../theme';
import {
  DEFAULT_LOCK_CONFIG,
  hashPin,
  isBiometricAvailable,
  isValidPin,
  loadLockConfig,
  makeSalt,
  saveLockConfig,
  verifyPin,
  type LockConfig,
} from '../utils/appLock';
import { ArepIcon } from './ArepIcons';
import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
  onConfigSaved: (config: LockConfig) => void;
  onLockNow?: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

export const AppLockSheet: React.FC<Props> = ({
  visible,
  onClose,
  onConfigSaved,
  onLockNow,
}) => {
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const [config, setConfig] = useState<LockConfig>(DEFAULT_LOCK_CONFIG);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [biometricsDraft, setBiometricsDraft] = useState(false);
  const [panel, setPanel] = useState<'none' | 'setup' | 'change' | 'disable'>('none');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setError('');
    setPin('');
    setConfirmPin('');
    setCurrentPin('');
    setBusy(false);
    loadLockConfig().then((c) => {
      if (!active) return;
      setConfig(c);
      setBiometricsDraft(c.biometrics);
      setPanel(c.enabled ? 'none' : 'setup');
    });
    isBiometricAvailable().then((ok) => {
      if (active) setBioAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, [visible]);

  const persist = async (next: LockConfig, toast: string, closeAfter = true) => {
    setBusy(true);
    try {
      await saveLockConfig(next);
      setConfig(next);
      onConfigSaved(next);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setError('');
      setPin('');
      setConfirmPin('');
      setCurrentPin('');
      setPanel('none');
      triggerFeedback({ title: toast, kind: 'success' });
      if (closeAfter) onClose();
    } catch {
      setError('Could not save app lock settings.');
    } finally {
      setBusy(false);
    }
  };

  const enableLock = () => {
    if (!isValidPin(pin)) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }
    if (pin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }
    const salt = makeSalt();
    persist(
      {
        enabled: true,
        salt,
        pinHash: hashPin(pin, salt),
        biometrics: biometricsDraft && bioAvailable,
      },
      'App lock enabled',
    );
  };

  const changePin = () => {
    if (!verifyPin(currentPin, config)) {
      setError('Current PIN is incorrect.');
      return;
    }
    if (!isValidPin(pin)) {
      setError('New PIN must be 4 to 6 digits.');
      return;
    }
    if (pin !== confirmPin) {
      setError('New PINs do not match.');
      return;
    }
    const salt = makeSalt();
    persist({ ...config, salt, pinHash: hashPin(pin, salt), enabled: true }, 'PIN updated');
  };

  const disableLock = () => {
    if (!verifyPin(currentPin, config)) {
      setError('Current PIN is incorrect.');
      return;
    }
    persist({ ...DEFAULT_LOCK_CONFIG }, 'App lock turned off');
  };

  const toggleBiometrics = async () => {
    setError('');
    if (!config.enabled) {
      if (!bioAvailable) {
        setError('Set up biometrics in your device settings first.');
        return;
      }
      setBiometricsDraft((v) => !v);
      return;
    }
    if (!config.biometrics && !bioAvailable) {
      setError('Set up biometrics in your device settings first.');
      return;
    }
    await persist(
      { ...config, biometrics: !config.biometrics },
      !config.biometrics ? 'Biometric unlock on' : 'Biometric unlock off',
      false,
    );
  };

  const renderToggle = (on: boolean) => (
    <View style={[styles.toggle, on && styles.toggleOn]}>
      <View style={[styles.knob, on && styles.knobOn]} />
    </View>
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="App lock"
      subtitle="Keep your money private with a PIN or biometrics"
    >
      {panel === 'setup' && !config.enabled && (
        <>
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <ArepIcon name="lock" size={20} color={C.accentDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>Protect Eggy on this device</Text>
              <Text style={styles.heroSub}>You will be asked for your PIN whenever Eggy opens or resumes.</Text>
            </View>
          </View>

          <Text style={styles.kicker}>NEW PIN (4–6 DIGITS)</Text>
          <TextInput
            value={pin}
            onChangeText={(v) => {
              setError('');
              setPin(v.replace(/[^0-9]/g, '').slice(0, 6));
            }}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            placeholder="••••"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
            accessibilityLabel="New PIN"
          />
          <Text style={styles.kicker}>CONFIRM PIN</Text>
          <TextInput
            value={confirmPin}
            onChangeText={(v) => {
              setError('');
              setConfirmPin(v.replace(/[^0-9]/g, '').slice(0, 6));
            }}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            placeholder="••••"
            placeholderTextColor={C.ink3}
            style={[styles.input, webNoOutline]}
            accessibilityLabel="Confirm PIN"
          />

          <Pressable
            onPress={toggleBiometrics}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="switch"
            accessibilityState={{ checked: biometricsDraft }}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Biometric unlock</Text>
              <Text style={styles.rowSub}>
                {bioAvailable
                  ? 'Use fingerprint or face on this device'
                  : Platform.OS === 'web'
                    ? 'Available in the Android app'
                    : 'No biometrics enrolled on this device'}
              </Text>
            </View>
            {renderToggle(biometricsDraft)}
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={enableLock}
            disabled={busy}
            style={({ pressed }) => [styles.primaryBtn, (pressed || busy) && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Enable app lock"
          >
            <Text style={styles.primaryTxt}>{busy ? 'Saving…' : 'Enable app lock'}</Text>
          </Pressable>
        </>
      )}

      {config.enabled && (
        <>
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <ArepIcon name="shield" size={20} color={C.accentDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>App lock is on</Text>
              <Text style={styles.heroSub}>A PIN is required when Eggy launches or returns from background.</Text>
            </View>
          </View>

          {panel === 'none' && (
            <>
              <Pressable
                onPress={toggleBiometrics}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                accessibilityRole="switch"
                accessibilityState={{ checked: config.biometrics }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Biometric unlock</Text>
                  <Text style={styles.rowSub}>
                    {bioAvailable
                      ? 'Allow fingerprint or face to unlock Eggy'
                      : Platform.OS === 'web'
                        ? 'Available in the Android app'
                        : 'No biometrics enrolled on this device'}
                  </Text>
                </View>
                {renderToggle(config.biometrics)}
              </Pressable>

              {onLockNow && (
                <Pressable
                  onPress={onLockNow}
                  style={({ pressed }) => [styles.lockNowBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Lock Eggy now"
                >
                  <ArepIcon name="lock" size={15} color="#FFFFFF" />
                  <Text style={styles.lockNowTxt}>Lock Eggy now</Text>
                </Pressable>
              )}

              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => {
                    setPanel('change');
                    setError('');
                    setPin('');
                    setConfirmPin('');
                    setCurrentPin('');
                  }}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryTxt}>Change PIN</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setPanel('disable');
                    setError('');
                    setCurrentPin('');
                  }}
                  style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.dangerTxt}>Turn off</Text>
                </Pressable>
              </View>
            </>
          )}

          {(panel === 'change' || panel === 'disable') && (
            <>
              <Text style={styles.kicker}>CURRENT PIN</Text>
              <TextInput
                value={currentPin}
                onChangeText={(v) => {
                  setError('');
                  setCurrentPin(v.replace(/[^0-9]/g, '').slice(0, 6));
                }}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                placeholder="••••"
                placeholderTextColor={C.ink3}
                style={[styles.input, webNoOutline]}
                accessibilityLabel="Current PIN"
              />
              {panel === 'change' && (
                <>
                  <Text style={styles.kicker}>NEW PIN (4–6 DIGITS)</Text>
                  <TextInput
                    value={pin}
                    onChangeText={(v) => {
                      setError('');
                      setPin(v.replace(/[^0-9]/g, '').slice(0, 6));
                    }}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    placeholder="••••"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, webNoOutline]}
                    accessibilityLabel="New PIN"
                  />
                  <Text style={styles.kicker}>CONFIRM NEW PIN</Text>
                  <TextInput
                    value={confirmPin}
                    onChangeText={(v) => {
                      setError('');
                      setConfirmPin(v.replace(/[^0-9]/g, '').slice(0, 6));
                    }}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    placeholder="••••"
                    placeholderTextColor={C.ink3}
                    style={[styles.input, webNoOutline]}
                    accessibilityLabel="Confirm new PIN"
                  />
                </>
              )}

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => {
                    setPanel('none');
                    setError('');
                  }}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryTxt}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={panel === 'change' ? changePin : disableLock}
                  disabled={busy}
                  style={({ pressed }) => [
                    panel === 'change' ? styles.primaryBtnInline : styles.dangerBtn,
                    (pressed || busy) && { opacity: 0.7 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={panel === 'change' ? styles.primaryTxt : styles.dangerTxt}>
                    {panel === 'change' ? 'Save new PIN' : 'Confirm turn off'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 6,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.accentTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontFamily: F.bold, fontSize: 14.5, color: C.ink },
  heroSub: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: C.ink2, marginTop: 2 },
  kicker: { fontFamily: F.semi, fontSize: 10.5, color: C.ink3, letterSpacing: 0.8, marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: F.semi,
    fontSize: 16,
    letterSpacing: 4,
    color: C.ink,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  rowTitle: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  rowSub: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: C.ink2, marginTop: 2 },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: C.recessed, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: C.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' },
  error: { fontFamily: F.semi, fontSize: 12.5, color: C.danger, marginTop: 10 },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: C.obsidian,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnInline: {
    flex: 1,
    backgroundColor: C.obsidian,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryTxt: { fontFamily: F.bold, fontSize: 14, color: '#FFFFFF' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  lockNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.obsidian,
    borderRadius: 13,
    paddingVertical: 13,
    marginTop: 4,
  },
  lockNowTxt: { fontFamily: F.bold, fontSize: 13.5, color: '#FFFFFF' },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.ink },
  dangerBtn: {
    flex: 1,
    backgroundColor: C.dangerTint,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerTxt: { fontFamily: F.semi, fontSize: 13.5, color: C.danger },
  pressed: { opacity: 0.65 },
});
