import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SoundName = 'tap' | 'pop' | 'success' | 'whoosh' | 'sparkle' | 'chirp' | 'giggle' | 'boop' | 'purr';

let soundEffectsEnabled = true;
let wrappedMusicEnabled = true;
let audioModeReady = false;

const soundSources: Record<SoundName, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  pop: require('../../assets/sounds/pop.wav'),
  success: require('../../assets/sounds/chime.wav'),
  whoosh: require('../../assets/sounds/whoosh.wav'),
  sparkle: require('../../assets/sounds/sparkle.wav'),
  chirp: require('../../assets/sounds/chirp.wav'),
  giggle: require('../../assets/sounds/giggle.wav'),
  boop: require('../../assets/sounds/boop.wav'),
  purr: require('../../assets/sounds/purr.wav'),
};

const PET_NOISES: SoundName[] = ['pop', 'chirp', 'giggle', 'boop', 'purr'];
let lastPetNoise: SoundName | null = null;

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let musicPlayer: AudioPlayer | null = null;
let musicRequested = false;
let duckTimer: ReturnType<typeof setTimeout> | null = null;
const MUSIC_BASE_VOLUME = 0.28;
const MUSIC_DUCK_VOLUME = 0.1;

function duckMusicBriefly(durationMs = 420): void {
  if (!musicPlayer || !musicRequested || !wrappedMusicEnabled) return;
  try {
    musicPlayer.volume = MUSIC_DUCK_VOLUME;
  } catch {}
  if (duckTimer) clearTimeout(duckTimer);
  duckTimer = setTimeout(() => {
    try {
      if (musicPlayer) musicPlayer.volume = MUSIC_BASE_VOLUME;
    } catch {}
  }, durationMs);
}

function ensureMode(): void {
  if (audioModeReady) return;
  audioModeReady = true;
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
}

function ensurePlayer(name: SoundName): AudioPlayer | null {
  if (players[name]) return players[name]!;
  try {
    const player = createAudioPlayer(soundSources[name]);
    player.volume = name === 'sparkle' ? 0.55 : name === 'success' ? 0.5 : 0.45;
    players[name] = player;
    return player;
  } catch {
    return null;
  }
}

export function configureSoundSettings(settings: { soundEnabled: boolean; musicEnabled: boolean }): void {
  soundEffectsEnabled = settings.soundEnabled;
  wrappedMusicEnabled = settings.musicEnabled;
  if (musicPlayer) {
    if (!wrappedMusicEnabled) {
      try {
        musicPlayer.pause();
      } catch {}
    } else if (musicRequested) {
      try {
        musicPlayer.play();
      } catch {}
    }
  }
}

export function playSound(name: SoundName): void {
  if (!soundEffectsEnabled) return;
  ensureMode();
  const player = ensurePlayer(name);
  if (!player) return;
  try {
    if (name === 'whoosh' || name === 'sparkle' || name === 'success') {
      duckMusicBriefly(name === 'whoosh' ? 320 : 560);
    }
    player.seekTo(0);
    player.play();
  } catch {}
}

/** Play a cute randomized pet noise (avoids repeating the same one twice in a row). */
export function playPetNoise(celebrating = false): void {
  if (!soundEffectsEnabled) return;
  const pool: SoundName[] = celebrating ? ['chirp', 'giggle', 'sparkle'] : PET_NOISES;
  const candidates = pool.filter((n) => n !== lastPetNoise);
  const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
  lastPetNoise = pick;
  playSound(pick);
}

function ensureMusic(): AudioPlayer | null {
  if (musicPlayer) return musicPlayer;
  try {
    musicPlayer = createAudioPlayer(require('../../assets/sounds/wrapped-loop.wav'));
    musicPlayer.loop = true;
    musicPlayer.volume = MUSIC_BASE_VOLUME;
    return musicPlayer;
  } catch {
    return null;
  }
}

export function startWrappedMusic(): void {
  musicRequested = true;
  if (!wrappedMusicEnabled) return;
  ensureMode();
  const player = ensureMusic();
  if (!player) return;
  try {
    player.play();
  } catch {}
}

export function stopWrappedMusic(): void {
  musicRequested = false;
  if (!musicPlayer) return;
  try {
    musicPlayer.pause();
    musicPlayer.seekTo(0);
  } catch {}
}

export function setWrappedMusicMuted(muted: boolean): void {
  wrappedMusicEnabled = !muted;
  if (muted) {
    try {
      musicPlayer?.pause();
    } catch {}
  } else if (musicRequested) {
    const player = ensureMusic();
    try {
      player?.play();
    } catch {}
  }
}
