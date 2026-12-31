import { useSyncExternalStore } from 'react';
import { ring, stopRinging, unlockBell } from './bell';

/**
 * Timers are kept as the moment at which they end, so they stay right when the app sleeps, is closed or reloaded.
 */
export interface Timer {
  id: string;
  /** "אופים" */
  name: string;
  recipeId: string;
  recipeTitle: string;
  /** When it ends, in ms. While paused: null, and `left` holds what remains. */
  endsAt: number | null;
  left: number;
  /** How long it was set for, in ms, with everything that was added. */
  length: number;
  state: 'running' | 'paused' | 'ringing';
}

const KEY = 'secret-recipe:timers';
const DAY = 86_400_000;
const MINUTE = 60_000;

function load(): Timer[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Timer[];
    // A timer that ended yesterday helps nobody.
    return saved.filter(t => typeof t?.id === 'string' && typeof t.name === 'string' && Number.isFinite(t.left) && Number.isFinite(t.length) && (t.endsAt === null ? t.state === 'paused' : Number.isFinite(t.endsAt)) && !(t.endsAt !== null && Date.now() - t.endsAt > DAY));
  } catch { return []; }
}

let timers: Timer[] = load();
let alarm: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useTimers = () => useSyncExternalStore(subscribe, () => timers);
export const getTimers = () => timers;

function set(next: Timer[]) {
  timers = next;
  try { if (next.length) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); } catch { /* private mode: they live until the page is closed */ }
  schedule();
  listeners.forEach(f => f());
}

/** Turns timers that have ended into ringing ones, and wakes up again for the next. */
export function schedule() {
  clearTimeout(alarm);
  const now = Date.now();
  const ended = timers.filter(t => t.state === 'running' && t.endsAt! <= now);
  if (ended.length) {
    ended.forEach(notify);
    set(timers.map(t => (ended.includes(t) ? { ...t, state: 'ringing' } : t)));
    return;
  }
  if (timers.some(t => t.state === 'ringing')) ring(); else stopRinging();
  const next = Math.min(...timers.filter(t => t.state === 'running').map(t => t.endsAt!));
  // Long waits are cut short, because a sleeping device makes them late.
  if (Number.isFinite(next)) alarm = setTimeout(schedule, Math.min(Math.max(next - now, 0), 30_000));
}

const change = (id: string, how: (t: Timer) => Timer) => set(timers.map(t => (t.id === id ? how(t) : t)));

export const remaining = (t: Timer, now = Date.now()) => (t.endsAt === null ? t.left : t.endsAt - now);

export function startTimer(minutes: number, what: Pick<Timer, 'id' | 'name' | 'recipeId' | 'recipeTitle'>) {
  unlockBell();
  const length = minutes * MINUTE;
  set([...timers.filter(t => t.id !== what.id), { ...what, length, left: length, endsAt: Date.now() + length, state: 'running' }]);
}

/** Adds minutes, or takes them off. A ringing timer starts again from now. */
export function addMinutes(id: string, minutes: number) {
  unlockBell();
  change(id, t => {
    if (t.state === 'ringing') return { ...t, state: 'running', length: minutes * MINUTE, left: minutes * MINUTE, endsAt: Date.now() + minutes * MINUTE };
    // Taking off more than is left leaves a second, and does not ring in the middle of a press.
    const left = Math.max(1000, remaining(t) + minutes * MINUTE);
    return { ...t, left, length: Math.max(left, t.length + minutes * MINUTE), endsAt: t.endsAt === null ? null : Date.now() + left };
  });
}

export const pauseTimer = (id: string) => change(id, t => (t.state === 'running' ? { ...t, left: Math.max(1000, remaining(t)), endsAt: null, state: 'paused' } : t));
export const resumeTimer = (id: string) => { unlockBell(); change(id, t => (t.state === 'paused' ? { ...t, endsAt: Date.now() + t.left, state: 'running' } : t)); };
/** The same pot under another name: a dish that was adapted, changed or saved while it cooks. */
export function renameTimers(from: string, to: string, title?: string) {
  if (from === to || !timers.some(t => t.recipeId === from)) return;
  const moved = timers.map(t => (t.recipeId === from ? { ...t, id: t.id.replace(`${from}/`, () => `${to}/`), recipeId: to, ...(title && { recipeTitle: title }) } : t));
  set(moved.filter((t, k) => moved.findIndex(x => x.id === t.id) === k));
}
export const stopTimer = (id: string) => set(timers.filter(t => t.id !== id));

/* ---------- a notice when the window is hidden ---------- */

/** Asked only on a press, and only where it can help: on an iPhone a sleeping app cannot send it anyway. */
export const canNotify = () => 'Notification' in window && Notification.permission === 'default';
export const askToNotify = () => Notification.requestPermission();

function notify(t: Timer) {
  if (document.visibilityState === 'visible' || !('Notification' in window) || Notification.permission !== 'granted') return;
  const options: NotificationOptions = { body: t.recipeTitle, tag: t.id, icon: '/icon-192.png', lang: 'he', dir: 'rtl', requireInteraction: true };
  const title = `${t.name}: הזמן נגמר`;
  if (navigator.serviceWorker?.controller) void navigator.serviceWorker.ready.then(r => r.showNotification(title, options)).catch(() => {});
  else try { new Notification(title, options); } catch { /* some phones allow it only through the service worker */ }
}

/** Continues timers from the last visit, and catches up whenever the app comes back to the front. */
export function startTimers() {
  schedule();
  // A timer that was started before the app was reopened needs a new press for its sound. Any press will do.
  document.addEventListener('pointerup', () => { if (timers.length) unlockBell(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(); });
  window.addEventListener('storage', e => { if (e.key === KEY) { timers = load(); schedule(); listeners.forEach(f => f()); } });
}
