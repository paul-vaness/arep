import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from 'expo-audio';
import { Image, Platform } from 'react-native';

export type SoundName =
  | 'tap'
  | 'toggle'
  | 'jump'
  | 'flip'
  | 'slide'
  | 'save'
  | 'transfer'
  | 'badge'
  | 'levelUp'
  | 'wrappedOpen'
  | 'petSqueak'
  | 'petBoop'
  | 'petTrill'
  | 'petPip'
  | 'petYay'
  | 'petPurr';

const SOUND_ASSETS: Record<SoundName, unknown> = {
  tap: require('../../assets/sounds/tap.wav'),
  toggle: require('../../assets/sounds/toggle.wav'),
  jump: require('../../assets/sounds/jump.wav'),
  flip: require('../../assets/sounds/flip.wav'),
  slide: require('../../assets/sounds/slide.wav'),
  save: require('../../assets/sounds/save.wav'),
  transfer: require('../../assets/sounds/transfer.wav'),
  badge: require('../../assets/sounds/badge.wav'),
  levelUp: require('../../assets/sounds/level-up.wav'),
  wrappedOpen: require('../../assets/sounds/wrapped-open.wav'),
  petSqueak: require('../../assets/sounds/pet-squeak.wav'),
  petBoop: require('../../assets/sounds/pet-boop.wav'),
  petTrill: require('../../assets/sounds/pet-trill.wav'),
  petPip: require('../../assets/sounds/pet-pip.wav'),
  petYay: require('../../assets/sounds/pet-yay.wav'),
  petPurr: require('../../assets/sounds/pet-purr.wav'),
};

const ALL_SOUNDS = Object.keys(SOUND_ASSETS) as SoundName[];
const PET_SOUNDS: readonly SoundName[] = ['petSqueak', 'petBoop', 'petTrill', 'petPip', 'petYay'];
const PET_CELEBRATE_SOUNDS: readonly SoundName[] = ['petTrill', 'petYay', 'petSqueak'];

/** Sounds that receive subtle organic pitch micro-variation (0.97-1.04) so repeated cues feel alive. */
const ORGANIC_PITCH_SOUNDS = new Set<SoundName>([
  'tap',
  'toggle',
  'slide',
  'jump',
  'petSqueak',
  'petBoop',
  'petTrill',
  'petPip',
  'petYay',
  'petPurr',
]);

/** Relative per-clip loudness trim so micro-taps feel gentle and celebrations bloom warmly. */
const CLIP_VOLUME: Record<SoundName, number> = {
  tap: 0.72,
  toggle: 0.68,
  jump: 0.88,
  flip: 0.82,
  slide: 0.74,
  save: 0.94,
  transfer: 0.94,
  badge: 1.0,
  levelUp: 1.0,
  wrappedOpen: 0.96,
  petSqueak: 0.92,
  petBoop: 0.92,
  petTrill: 0.94,
  petPip: 0.9,
  petYay: 0.96,
  petPurr: 0.88,
};

const WEB_MASTER_GAIN = 0.42;
const NATIVE_MASTER_VOLUME = 0.52;
const NATIVE_POOL_SIZE = 2;

let soundEnabled = true;
let lastPetSound: SoundName | null = null;

function getOrganicRate(name: SoundName): number {
  if (!ORGANIC_PITCH_SOUNDS.has(name)) return 1.0;
  return 0.97 + Math.random() * 0.07;
}

// ──────────────────────────────────────────────────────────────────────────────
// Web Audio Engine (AudioBuffer decode cache + instant zero-latency playback)
// ──────────────────────────────────────────────────────────────────────────────

let webCtx: AudioContext | null = null;
let webMaster: GainNode | null = null;
let webPrewarmBound = false;
let webPrewarmStarted = false;
const webBuffers: Partial<Record<SoundName, AudioBuffer>> = {};
const webPending: Partial<Record<SoundName, Promise<AudioBuffer | null>>> = {};

function resolveWebAssetUri(asset: unknown): string | null {
  if (!asset) return null;
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'object') {
    const obj = asset as { uri?: unknown; default?: unknown };
    if (typeof obj.uri === 'string') return obj.uri;
    if (obj.default) return resolveWebAssetUri(obj.default);
  }
  if (typeof asset === 'number') {
    try {
      const resolved = Image.resolveAssetSource?.(asset);
      if (resolved?.uri) return resolved.uri;
    } catch {
      return null;
    }
  }
  return null;
}

function getWebGraph(): { ctx: AudioContext; master: GainNode } | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!webCtx) {
      webCtx = new AudioCtx();
      webMaster = webCtx.createGain();
      webMaster.gain.value = WEB_MASTER_GAIN;
      webMaster.connect(webCtx.destination);
    }
    if (!webMaster) return null;
    return { ctx: webCtx, master: webMaster };
  } catch {
    return null;
  }
}

function decodeWebSound(name: SoundName, ctx: AudioContext): Promise<AudioBuffer | null> {
  const cached = webBuffers[name];
  if (cached) return Promise.resolve(cached);
  const inflight = webPending[name];
  if (inflight) return inflight;

  const uri = resolveWebAssetUri(SOUND_ASSETS[name]);
  if (!uri) return Promise.resolve(null);

  const task = fetch(uri)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((arr) => (arr ? ctx.decodeAudioData(arr.slice(0)) : null))
    .then((buffer) => {
      if (buffer) webBuffers[name] = buffer;
      delete webPending[name];
      return buffer;
    })
    .catch(() => {
      delete webPending[name];
      return null;
    });

  webPending[name] = task;
  return task;
}

function prewarmWebAudio(): void {
  if (webPrewarmStarted) return;
  const graph = getWebGraph();
  if (!graph) return;
  webPrewarmStarted = true;
  if (graph.ctx.state === 'suspended') {
    graph.ctx.resume().catch(() => {});
  }
  for (const name of ALL_SOUNDS) {
    void decodeWebSound(name, graph.ctx);
  }
}

function bindWebGesturePrewarm(): void {
  if (Platform.OS !== 'web' || webPrewarmBound || typeof window === 'undefined') return;
  webPrewarmBound = true;
  const onFirstGesture = (): void => {
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('touchstart', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
    prewarmWebAudio();
  };
  try {
    window.addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true, capture: true });
  } catch {
    // Ignore listener errors in non-DOM environments
  }
}

bindWebGesturePrewarm();

function triggerWebBuffer(ctx: AudioContext, master: GainNode, name: SoundName, buffer: AudioBuffer): void {
  try {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = getOrganicRate(name);

    const clipGain = ctx.createGain();
    clipGain.gain.value = CLIP_VOLUME[name] ?? 0.9;

    source.connect(clipGain);
    clipGain.connect(master);
    source.start(0);
  } catch {
    // Ignore playback errors silently
  }
}

function playWebSound(name: SoundName): void {
  const graph = getWebGraph();
  if (!graph) return;
  const { ctx, master } = graph;

  const readyToPlay = (): void => {
    if (!soundEnabled || ctx.state !== 'running') return;
    const cached = webBuffers[name];
    if (cached) {
      triggerWebBuffer(ctx, master, name, cached);
      return;
    }
    const startedAt = Date.now();
    void decodeWebSound(name, ctx).then((buffer) => {
      if (!buffer || !soundEnabled || ctx.state !== 'running') return;
      if (Date.now() - startedAt > 350) return;
      triggerWebBuffer(ctx, master, name, buffer);
    });
  };

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        if (!webPrewarmStarted) prewarmWebAudio();
        readyToPlay();
      })
      .catch(() => {
        // Autoplay blocked before first gesture; fail silently
      });
    return;
  }

  if (!webPrewarmStarted) prewarmWebAudio();
  readyToPlay();
}

// ──────────────────────────────────────────────────────────────────────────────
// Native Audio Engine (expo-audio pooled players sharing the same WAV assets)
// ──────────────────────────────────────────────────────────────────────────────

let nativeModeReady = false;
const nativePools: Partial<Record<SoundName, AudioPlayer[]>> = {};
const nativeCursor: Partial<Record<SoundName, number>> = {};

function ensureNativeAudioMode(): void {
  if (nativeModeReady) return;
  nativeModeReady = true;
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
}

function acquireNativePlayer(name: SoundName): AudioPlayer | null {
  let pool = nativePools[name];
  if (!pool) {
    pool = [];
    nativePools[name] = pool;
  }

  const maxVoices = ORGANIC_PITCH_SOUNDS.has(name) ? NATIVE_POOL_SIZE : 1;
  const cursor = nativeCursor[name] ?? 0;

  if (pool.length < maxVoices) {
    try {
      const player = createAudioPlayer(SOUND_ASSETS[name] as AudioSource);
      player.volume = Math.min(1, NATIVE_MASTER_VOLUME * (CLIP_VOLUME[name] ?? 0.9));
      pool.push(player);
      nativeCursor[name] = pool.length % maxVoices;
      return player;
    } catch {
      return pool[0] ?? null;
    }
  }

  const player = pool[cursor % pool.length] ?? null;
  nativeCursor[name] = (cursor + 1) % pool.length;
  return player;
}

function playNativeSound(name: SoundName): void {
  ensureNativeAudioMode();
  const player = acquireNativePlayer(name);
  if (!player) return;

  try {
    if (ORGANIC_PITCH_SOUNDS.has(name)) {
      try {
        player.shouldCorrectPitch = false;
        player.setPlaybackRate(getOrganicRate(name));
      } catch {
        // Fallback to default rate on platforms that disallow dynamic rate change
      }
    }
    const seekResult = player.seekTo(0);
    if (seekResult && typeof seekResult.then === 'function') {
      seekResult
        .then(() => {
          try {
            player.play();
          } catch {}
        })
        .catch(() => {
          try {
            player.play();
          } catch {}
        });
    } else {
      player.play();
    }
  } catch {
    // Ignore native audio errors silently
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Public Cross-Platform API
// ──────────────────────────────────────────────────────────────────────────────

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = Boolean(enabled);
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function configureSoundSettings(settings: { soundEnabled: boolean; musicEnabled?: boolean }): void {
  soundEnabled = Boolean(settings.soundEnabled);
}

export function playSound(name: SoundName): void {
  if (!soundEnabled) return;
  if (Platform.OS === 'web') {
    playWebSound(name);
  } else {
    playNativeSound(name);
  }
}

/** Play a cute randomized Eggy pet voice (never repeats the same sound twice in a row). */
export function playPetSound(celebrating = false): void {
  if (!soundEnabled) return;
  const pool = celebrating ? PET_CELEBRATE_SOUNDS : PET_SOUNDS;
  const candidates = pool.filter((s) => s !== lastPetSound);
  const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
  lastPetSound = pick;
  playSound(pick);
}
