import { configureSoundSettings, playPetSound, playSound as playStudioSound, type SoundName as StudioSoundName } from './sounds';

export type SoundName = 'tap' | 'pop' | 'success' | 'whoosh' | 'sparkle' | 'chirp' | 'giggle' | 'boop' | 'purr';

const LEGACY_SOUND_MAP: Record<SoundName, StudioSoundName> = {
  tap: 'tap',
  pop: 'petBoop',
  success: 'save',
  whoosh: 'flip',
  sparkle: 'levelUp',
  chirp: 'petSqueak',
  giggle: 'petTrill',
  boop: 'petBoop',
  purr: 'petPurr',
};

export { configureSoundSettings };

export function playSound(name: SoundName): void {
  playStudioSound(LEGACY_SOUND_MAP[name] ?? 'tap');
}

export function playPetNoise(celebrating = false): void {
  playPetSound(celebrating);
}

export function startWrappedMusic(): void {}
export function stopWrappedMusic(): void {}
export function setWrappedMusicMuted(_muted: boolean): void {}
