/** The sounds a timer can ring with. All are made here, note by note, so there is nothing to download. */

export const SOUND_IDS = ['kitchen', 'gentle', 'marimba', 'bell', 'guitar', 'cuckoo', 'beep'] as const;
export type SoundId = (typeof SOUND_IDS)[number];

/** [when, pitch, how long it sounds] in seconds and Hz. */
type Note = readonly [when: number, pitch: number, length: number];
/** Plays one note into `out`. */
type Instrument = (on: BaseAudioContext, out: AudioNode, at: number, pitch: number, length: number) => void;

interface Sound {
  name: string;
  about: string;
  notes: readonly Note[];
  play: Instrument;
  /** Brings all sounds to about the same loudness, as measured in e2e/sounds.spec.ts. */
  gain: number;
  /** How hard it is pressed together first: short sounds need more, to be heard as well as long ones. */
  drive: number;
  /** From one round to the next, in ms. */
  every: number;
}

/** Overtones, each fading by itself: [times the pitch, share, how much of the length]. */
type Parts = ReadonlyArray<readonly [times: number, share: number, part: number]>;
const struck = (parts: Parts, attack = 0.006): Instrument => (on, out, at, pitch, length) => {
  for (const [times, share, part] of parts) {
    const end = at + length * part, tone = on.createOscillator(), fade = on.createGain();
    tone.frequency.value = pitch * times;
    fade.gain.setValueAtTime(0.0001, at);
    fade.gain.exponentialRampToValueAtTime(share * 0.5, at + attack);
    fade.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(fade).connect(out);
    tone.start(at);
    tone.stop(end);
  }
};

/** A tone that holds and then stops, as from a pipe or a buzzer. */
const held = (overtones: number[], attack: number, breath = 0): Instrument => (on, out, at, pitch, length) => {
  const fade = on.createGain(), end = at + length;
  fade.gain.setValueAtTime(0, at);
  fade.gain.linearRampToValueAtTime(0.5, at + attack);
  fade.gain.setValueAtTime(0.5, Math.max(at + attack, end - attack * 2));
  fade.gain.linearRampToValueAtTime(0, end);
  fade.connect(out);
  overtones.forEach((share, k) => {
    const tone = on.createOscillator(), level = on.createGain();
    tone.frequency.setValueAtTime(pitch * (k + 1) * (1 + breath), at);
    tone.frequency.exponentialRampToValueAtTime(pitch * (k + 1), at + 0.05);
    level.gain.value = share;
    tone.connect(level).connect(fade);
    tone.start(at);
    tone.stop(end);
  });
};

/** A plucked string: a burst of noise that runs round and round and loses its edge each time. */
const plucked: Instrument = (on, out, at, pitch, length) => {
  const rate = on.sampleRate, period = Math.round(rate / pitch), size = Math.round(rate * length);
  const buffer = on.createBuffer(1, size, rate), data = buffer.getChannelData(0);
  // The same noise every time, so that the sound is always the same.
  let seed = 7;
  for (let k = 0; k < period; k++) { seed = (seed * 16807) % 2147483647; data[k] = (seed / 2147483647) * 2 - 1; }
  for (let k = period; k < size; k++) data[k] = 0.4985 * (data[k - period]! + data[k - period + 1]!);
  const end = Math.min(size, Math.round(rate * 0.05));
  for (let k = 0; k < end; k++) data[size - 1 - k]! *= k / end;
  const string = on.createBufferSource();
  string.buffer = buffer;
  string.connect(out);
  string.start(at);
};

/** The hammer of a wind-up timer, running between two small bells. */
const hammered: Instrument = (on, out, at, pitch, length) => {
  const strike = struck([[1, 0.8, 1], [2.32, 0.6, 0.7], [4.25, 0.3, 0.4]], 0.002);
  for (let k = 0; k * 0.055 < length; k++) strike(on, out, at + k * 0.055, k % 2 ? pitch : pitch * 1.12, 0.16);
};

/** The same two bells, made of something softer: slower, lower and warm, a third apart, and each ring swells instead of starting at once. */
const trilled: Instrument = (on, out, at, pitch, length) => {
  const strike = struck([[1, 0.9, 1], [2, 0.22, 0.5], [2.76, 0.1, 0.25]], 0.006), swell = on.createGain();
  swell.gain.setValueAtTime(0.35, at);
  swell.gain.linearRampToValueAtTime(1, at + length * 0.45);
  swell.connect(out);
  for (let k = 0; k * 0.078 < length; k++) strike(on, swell, at + k * 0.078, k % 2 ? pitch : pitch * 1.26, 0.42);
};

const MARIMBA: Parts = [[1, 1, 1], [2, 0.4, 0.6], [3, 0.16, 0.4], [4, 0.24, 0.22]];
const BELL: Parts = [[0.5, 0.35, 1], [1, 1, 0.8], [1.19, 0.35, 0.6], [1.5, 0.25, 0.5], [2, 0.5, 0.45], [2.74, 0.25, 0.3], [4.07, 0.15, 0.15]];

export const SOUNDS: Record<SoundId, Sound> = {
  marimba: { name: 'מרימבה', about: 'מנגינה קצרה ועליזה', notes: [[0, 784, 0.7], [0.15, 1047, 0.7], [0.3, 1319, 0.7], [0.45, 1568, 1.1], [0.85, 1319, 0.7], [1, 1568, 1.4]], play: struck(MARIMBA), gain: 1.5, drive: 1, every: 2700 },
  bell: { name: 'פעמון', about: 'דינג־דונג של דלת', notes: [[0, 1319, 1.9], [0.62, 1047, 2.4]], play: struck(BELL, 0.004), gain: 1.6, drive: 1.8, every: 3300 },
  guitar: { name: 'גיטרה', about: 'רך ונעים', notes: [[0, 392, 1.8], [0.13, 494, 1.7], [0.26, 587, 1.6], [0.39, 784, 1.5], [0.8, 587, 1.2], [0.93, 784, 1.2], [1.06, 988, 1.6]], play: plucked, gain: 1.75, drive: 3, every: 3000 },
  cuckoo: { name: 'קוקייה', about: 'שעון קיר ישן', notes: [[0, 1175, 0.24], [0.34, 932, 0.42], [1, 1175, 0.24], [1.34, 932, 0.42]], play: held([1, 0.35, 0.12], 0.025, 0.03), gain: 1.35, drive: 1, every: 2700 },
  kitchen: { name: 'צלצול מטבח', about: 'כמו טיימר קפיצי. קשה לפספס', notes: [[0, 1760, 1.5]], play: hammered, gain: 1.9, drive: 4, every: 2400 },
  gentle: { name: 'צלצול מטבח רך', about: 'אותו סגנון, חם ונעים יותר', notes: [[0, 1047, 0.7], [1.05, 1047, 0.9]], play: trilled, gain: 1.6, drive: 1.6, every: 3000 },
  beep: { name: 'צפצוף', about: 'חד וברור, למטבח רועש', notes: [[0, 1976, 0.1], [0.17, 1976, 0.1], [0.34, 1976, 0.1], [0.51, 1976, 0.16], [1.1, 1976, 0.1], [1.27, 1976, 0.1], [1.44, 1976, 0.1], [1.61, 1976, 0.16]], play: held([1, 0.3, 0.3, 0.05, 0.12], 0.006), gain: 1.45, drive: 1, every: 2600 },
};

export const VOLUMES = [{ id: 'soft', name: 'עדין', level: 0.35 }, { id: 'loud', name: 'חזק', level: 1 }] as const;
export type VolumeId = (typeof VOLUMES)[number]['id'];

/** Rounds off what is still too high, instead of letting the speaker cut it: quiet parts pass as they are, and nothing goes over 0.95. */
const REACH = 4;
const ROUNDED = Float32Array.from({ length: 4097 }, (_, k) => {
  const x = (k / 2048 - 1) * REACH, over = Math.abs(x) - 0.6;
  return over > 0 ? Math.sign(x) * (0.6 + 0.35 * Math.tanh(over / 0.35)) : x;
});

/** Plays one round. What is returned stops it at once. */
export function playSound(on: BaseAudioContext, id: SoundId, start: number, level: number): () => void {
  const sound = SOUNDS[id];
  // Evens out the peaks, so that the whole can be loud without crackling.
  const even = on.createDynamicsCompressor(), volume = on.createGain(), before = on.createGain(), reach = on.createGain(), round = on.createWaveShaper();
  even.threshold.value = -18; even.knee.value = 8; even.ratio.value = 8; even.attack.value = 0.002; even.release.value = 0.12;
  reach.gain.value = sound.gain / REACH;
  round.curve = ROUNDED;
  volume.gain.value = level;
  before.gain.value = sound.drive;
  before.connect(even).connect(reach).connect(round).connect(volume).connect(on.destination);
  for (const [when, pitch, length] of sound.notes) sound.play(on, before, start + when, pitch, length);
  return () => {
    volume.gain.setValueAtTime(volume.gain.value, on.currentTime);
    volume.gain.linearRampToValueAtTime(0, on.currentTime + 0.04);
    setTimeout(() => volume.disconnect(), 80);
  };
}
