import { playSound, SOUND_IDS, SOUNDS, VOLUMES, type SoundId, type VolumeId } from './sounds';

/** A timer that has ended: the chosen sound, again and again until it is stopped. */

let context: AudioContext | null = null;
let ringing: ReturnType<typeof setInterval> | undefined;
let round = 0;

/**
 * On an iPhone, "playback" is heard even when the switch on its side is set to silent, but it also stops music.
 * So it is asked for only while a timer rings.
 */
function heardWhenSilent(on: boolean) {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = on ? 'playback' : 'auto';
}

/** Browsers allow sound only after a press, so this is called on every press that starts a timer. */
export function unlockBell() {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume();
  } catch { /* no sound on this device: the screen still says it */ }
}

/* ---------- which sound, kept on this device ---------- */

const KEY = 'secret-recipe:sound';
export interface Choice { sound: SoundId; volume: VolumeId }
const USUAL: Choice = { sound: 'kitchen', volume: 'loud' };

/** Read each time it is needed, so that a choice made in another window counts as well. */
export function chosenSound(): Choice {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Choice> | null;
    return {
      sound: SOUND_IDS.find(id => id === saved?.sound) ?? USUAL.sound,
      volume: VOLUMES.find(v => v.id === saved?.volume)?.id ?? USUAL.volume,
    };
  } catch { return USUAL; }
}
export const chooseSound = (choice: Choice) => { try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch { /* private mode: the usual sound stays */ } };

const levelOf = (id: VolumeId) => VOLUMES.find(v => v.id === id)!.level;

/* ---------- hearing one before choosing it ---------- */

let silence: (() => void) | undefined;
let trying: ReturnType<typeof setTimeout> | undefined;

/** Plays the sound once, exactly as a timer would. Does nothing while a real one rings. */
export function trySound({ sound, volume }: Choice) {
  stopTrying();
  if (ringing) return;
  unlockBell();
  if (!context) return;
  heardWhenSilent(true);
  const speaker = context;
  silence = playSound(speaker, sound, speaker.currentTime + 0.05, levelOf(volume));
  // On the first press the speaker may take a second or two to start, and the sound waits for it. So its end is
  // told by the sound's own clock, which waits as well.
  const until = speaker.currentTime + SOUNDS[sound].every / 1000;
  const end = () => { const left = until - speaker.currentTime; if (left < 0.02) stopTrying(); else trying = setTimeout(end, left * 1000); };
  end();
}
export function stopTrying() {
  clearTimeout(trying);
  if (!silence) return;
  silence();
  silence = undefined;
  if (!ringing) heardWhenSilent(false);
}

/* ---------- ringing ---------- */

function chime() {
  // After the app was closed and opened there was no press yet, and some browsers allow the sound anyway.
  if (!context) unlockBell();
  if (!context) return;
  // After a call or a lock the sound sleeps; it can often be woken without a press.
  if (context.state !== 'running') void context.resume().catch(() => {});
  // The first time is a little softer, so that nobody drops the bowl.
  const { sound, volume } = chosenSound();
  silence = playSound(context, sound, context.currentTime + 0.02, levelOf(volume) * (round++ ? 1 : 0.7));
  buzz([250, 120, 250]);
}

export function ring() {
  if (ringing) return;
  stopTrying();
  round = 0;
  heardWhenSilent(true);
  chime();
  ringing = setInterval(chime, SOUNDS[chosenSound().sound].every);
}

export function stopRinging() {
  if (!ringing) return;
  clearInterval(ringing);
  ringing = undefined;
  stopTrying();
  heardWhenSilent(false);
  buzz(0);
}

/** Browsers refuse to vibrate before the first press, and complain about it. */
function buzz(pattern: number | number[]) {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
}
