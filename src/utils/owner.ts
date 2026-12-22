import * as Crypto from 'expo-crypto';
import type { UserProfile } from '../types';

// Only the digest goes into private builds. A missing configuration disables access.
const digest = process.env.EXPO_PUBLIC_OWNER_DIGEST;
export function ownerProfile(profile: Pick<UserProfile, 'name' | 'handle'>) {
  return (
    !!digest &&
    profile.name.trim().toLowerCase() === 'paulvanessramos' &&
    profile.handle.trim().replace(/^@/, '').toLowerCase() === 'salieri'
  );
}
export async function verifyOwner(key: string) {
  if (!digest || !key.trim()) return false;
  return (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, key.trim())) === digest;
}
