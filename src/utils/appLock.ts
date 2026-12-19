import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export interface LockConfig {
  enabled: boolean;
  pinHash: string | null;
  salt: string;
  biometrics: boolean;
}

const LOCK_KEY = 'eggy-app-lock-v1';

export const DEFAULT_LOCK_CONFIG: LockConfig = {
  enabled: false,
  pinHash: null,
  salt: '',
  biometrics: false,
};

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function makeSalt(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function hashPin(pin: string, salt: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const input = `${salt}:${pin}:eggy`;
  for (let round = 0; round < 4; round += 1) {
    for (let i = 0; i < input.length; i += 1) {
      const code = input.charCodeAt(i) + round * 31;
      h1 ^= code;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (Math.imul(h2 ^ code, 0x85ebca6b) + round) >>> 0;
    }
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export async function loadLockConfig(): Promise<LockConfig> {
  try {
    const raw = await AsyncStorage.getItem(LOCK_KEY);
    if (!raw) return DEFAULT_LOCK_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled && parsed?.pinHash),
      pinHash: typeof parsed?.pinHash === 'string' ? parsed.pinHash : null,
      salt: typeof parsed?.salt === 'string' ? parsed.salt : '',
      biometrics: Boolean(parsed?.biometrics),
    };
  } catch {
    return DEFAULT_LOCK_CONFIG;
  }
}

export async function saveLockConfig(config: LockConfig): Promise<void> {
  await AsyncStorage.setItem(LOCK_KEY, JSON.stringify(config));
}

export function verifyPin(pin: string, config: LockConfig): boolean {
  if (!config.pinHash) return false;
  return hashPin(pin, config.salt) === config.pinHash;
}

export async function isBiometricAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const LA = await import('expo-local-authentication');
    const hasHardware = await LA.hasHardwareAsync();
    const enrolled = await LA.isEnrolledAsync();
    return Boolean(hasHardware && enrolled);
  } catch {
    return false;
  }
}

export async function authenticateWithBiometrics(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const LA = await import('expo-local-authentication');
    const result = await LA.authenticateAsync({
      promptMessage: 'Unlock Eggy',
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    });
    return Boolean(result.success);
  } catch {
    return false;
  }
}

export async function clearLockConfig(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LOCK_KEY);
  } catch {
    // ignore storage errors during reset
  }
}
