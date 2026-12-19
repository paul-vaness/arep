import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { C, F, themedStyles } from '../theme';
import { authenticateWithBiometrics, isBiometricAvailable, verifyPin, type LockConfig } from '../utils/appLock';
import { ArepIcon } from './ArepIcons';
import { ArepLogo } from './BrandMark';

interface Props {
  config: LockConfig;
  onUnlocked: () => void;
}

const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null;

export const AppLockScreen: React.FC<Props> = ({ config, onUnlocked }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    let active = true;
    if (config.biometrics) {
      isBiometricAvailable().then((ok) => {
        if (active) setBioAvailable(ok);
      });
    }
    return () => {
      active = false;
    };
  }, [config.biometrics]);

  const tryUnlock = (value = pin) => {
    if (verifyPin(value, config)) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setPin('');
      setError('');
      onUnlocked();
    } else {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      setError('Incorrect PIN. Try again.');
      setPin('');
      inputRef.current?.focus();
    }
  };

  const tryBiometric = async () => {
    setError('');
    const ok = await authenticateWithBiometrics();
    if (ok) {
      onUnlocked();
    } else {
      setError('Biometric unlock cancelled. Use your PIN instead.');
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <ArepLogo size={30} />
        <View style={styles.lockBadge}>
          <ArepIcon name="lock" size={22} color={C.accentDeep} />
        </View>
        <Text style={styles.title}>Eggy is locked</Text>
        <Text style={styles.subtitle}>Enter your PIN to open your money workspace</Text>

        <TextInput
          ref={inputRef}
          value={pin}
          onChangeText={(v) => {
            setError('');
            setPin(v.replace(/[^0-9]/g, '').slice(0, 6));
          }}
          onSubmitEditing={() => tryUnlock()}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          placeholder="••••"
          placeholderTextColor="#B8C2BD"
          style={[styles.input, webNoOutline]}
          accessibilityLabel="Enter PIN"
          autoFocus
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={() => tryUnlock()}
          style={({ pressed }) => [styles.unlockBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Unlock Eggy"
        >
          <Text style={styles.unlockTxt}>Unlock</Text>
        </Pressable>

        {config.biometrics && bioAvailable && (
          <Pressable
            onPress={tryBiometric}
            style={({ pressed }) => [styles.bioBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Unlock with biometrics"
          >
            <ArepIcon name="shield" size={16} color={C.ink} />
            <Text style={styles.bioTxt}>Unlock with biometrics</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = themedStyles({
  root: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: { width: '100%', maxWidth: 360, alignItems: 'center' },
  lockBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: C.accentTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
    marginBottom: 14,
  },
  title: { fontFamily: F.bold, fontSize: 23, color: C.ink, letterSpacing: -0.4 },
  subtitle: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: C.ink2, textAlign: 'center', marginTop: 5 },
  input: {
    width: 190,
    marginTop: 26,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    textAlign: 'center',
    fontFamily: F.bold,
    fontSize: 24,
    letterSpacing: 10,
    color: C.ink,
  },
  error: { fontFamily: F.medium, fontSize: 12.5, color: C.danger, marginTop: 8 },
  unlockBtn: {
    width: 190,
    marginTop: 16,
    backgroundColor: C.obsidian,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  unlockTxt: { fontFamily: F.bold, fontSize: 14.5, color: '#FFFFFF' },
  bioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.mist,
  },
  bioTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  pressed: { opacity: 0.7 },
});
