/** The sound of a timer that has ended: a short tune on wooden bars, again and again until it is stopped. */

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

/** [when, pitch, how long it sounds] in seconds and Hz: a C major chord that climbs, and an answer. */
const TUNE = [[0, 784, 0.7], [0.15, 1047, 0.7], [0.3, 1319, 0.7], [0.45, 1568, 1.1], [0.85, 1319, 0.7], [1, 1568, 1.4]] as const;
/** [times the pitch, share, how much of the length]. The high parts fade first, as they do on a marimba, and carry over a kitchen's noise. */
const PARTS = [[1, 1, 1], [2, 0.4, 0.6], [3, 0.16, 0.4], [4, 0.24, 0.22]] as const;
const EVERY = 2700;
/** Above 1 because the evening-out leaves room: the highest peak is then about 0.9. */
const LOUD = 1.5;

/** Plays the tune once. `loud` is at most LOUD. */
export function playTune(on: BaseAudioContext, start: number, loud: number) {
  // Evens out the peaks, so that the whole can be loud without crackling.
  const even = on.createDynamicsCompressor();
  even.threshold.value = -18; even.knee.value = 8; even.ratio.value = 8; even.attack.value = 0.002; even.release.value = 0.12;
  const volume = on.createGain();
  volume.gain.value = loud;
  even.connect(volume).connect(on.destination);
  for (const [when, pitch, length] of TUNE)
    for (const [times, share, part] of PARTS) {
      const at = start + when, end = at + length * part;
      const tone = on.createOscillator(), fade = on.createGain();
      tone.frequency.value = pitch * times;
      fade.gain.setValueAtTime(0.0001, at);
      fade.gain.exponentialRampToValueAtTime(share * 0.5, at + 0.006);
      fade.gain.exponentialRampToValueAtTime(0.0001, end);
      tone.connect(fade).connect(even);
      tone.start(at);
      tone.stop(end);
    }
}

function chime() {
  // After the app was closed and opened there was no press yet, and some browsers allow the sound anyway.
  if (!context) unlockBell();
  if (!context) return;
  // After a call or a lock the sound sleeps; it can often be woken without a press.
  if (context.state !== 'running') void context.resume().catch(() => {});
  // The first time is a little softer, so that nobody drops the bowl.
  playTune(context, context.currentTime + 0.02, round++ ? LOUD : LOUD * 0.7);
  buzz([250, 120, 250]);
}

export function ring() {
  if (ringing) return;
  round = 0;
  heardWhenSilent(true);
  chime();
  ringing = setInterval(chime, EVERY);
}

export function stopRinging() {
  if (!ringing) return;
  clearInterval(ringing);
  ringing = undefined;
  heardWhenSilent(false);
  buzz(0);
}

/** Browsers refuse to vibrate before the first press, and complain about it. */
function buzz(pattern: number | number[]) {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
}
