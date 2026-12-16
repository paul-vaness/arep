import React from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { Mood } from '../ai/fuzzy/moneyHealth';
import { usePipStore } from '../store/usePipStore';
import type { AvatarId, EggyPetConfig } from '../types';
import {
  AVATAR_BG_COLORS,
  DEFAULT_PET,
  EggyAvatar,
  EggyPet,
  PET_PRESETS,
  type EggyMood,
  type EggyPetProps,
} from './EggyPet';

export type { AvatarId, EggyMood, EggyPetConfig, EggyPetProps };
export { AVATAR_BG_COLORS, DEFAULT_PET, EggyAvatar, EggyPet, PET_PRESETS };

export type ArepMood = EggyMood;
export type ArepPose = 'calm' | 'happy' | 'alert' | 'celebrating';

export interface ArepMascotProps extends EggyPetProps {
  mood?: ArepMood | Mood;
  pose?: ArepMood;
  speech?: string;
}

export const AVATAR_ASSETS: Record<AvatarId, ImageSourcePropType> = {
  shiba: require('../../assets/arep/avatar-shiba.png'),
  emerald: require('../../assets/arep/avatar-emerald.png'),
  night: require('../../assets/arep/avatar-night.png'),
  gold: require('../../assets/arep/avatar-gold.png'),
};

export const AVATAR_LABELS: Record<AvatarId, string> = {
  shiba: 'Cream',
  emerald: 'Emerald',
  night: 'Obsidian',
  gold: 'Sand',
};

export function moodToPose(mood: ArepMood | Mood): ArepPose {
  if (mood === 'celebrating' || mood === 'party') return 'celebrating';
  if (mood === 'happy') return 'happy';
  if (mood === 'alert' || mood === 'thinking' || mood === 'worried' || mood === 'panic') return 'alert';
  return 'calm';
}

/**
 * Thin backward-compatibility wrapper that delegates directly to the new
 * motion-graphics bold kaomoji EggyPet engine.
 */
export function ArepMascot({ pet, bubbleText, speech, ...rest }: ArepMascotProps): React.JSX.Element {
  const storePet = usePipStore((s) => s.profile.pet);
  return <EggyPet {...rest} pet={pet ?? storePet ?? DEFAULT_PET} bubbleText={bubbleText ?? speech} />;
}
