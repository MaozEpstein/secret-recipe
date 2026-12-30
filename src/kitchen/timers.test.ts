import { afterEach, beforeEach, expect, test, vi } from 'vitest';

type Timers = typeof import('./timers');
const what = { id: 'cake/bake', name: 'אופים', recipeId: 'cake', recipeTitle: 'עוגה' };
const MIN = 60_000;
let store: Map<string, string>;

/** Loads the module as a freshly opened app does, with whatever the device has kept. */
async function open(): Promise<Timers> {
  vi.resetModules();
  const t = await import('./timers');
  t.startTimers();
  return t;
}
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-01-01T10:00:00') });
  store = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {} });
  vi.stubGlobal('window', { addEventListener: () => {} });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

test('counts down and rings on time', async () => {
  const t = await open();
  t.startTimer(45, what);
  vi.advanceTimersByTime(45 * MIN - 1000);
  expect(t.getTimers()[0]).toMatchObject({ state: 'running' });
  expect(t.remaining(t.getTimers()[0]!)).toBe(1000);
  vi.advanceTimersByTime(1000);
  expect(t.getTimers()[0]!.state).toBe('ringing');
});

test('minutes are added and taken off, never below a second', async () => {
  const t = await open();
  t.startTimer(10, what);
  t.addMinutes(what.id, 5);
  expect(t.remaining(t.getTimers()[0]!)).toBe(15 * MIN);
  t.addMinutes(what.id, -1);
  expect(t.remaining(t.getTimers()[0]!)).toBe(14 * MIN);
  t.addMinutes(what.id, -60);
  expect(t.remaining(t.getTimers()[0]!)).toBe(1000);
});

test('a pause keeps what is left, also through closing the app', async () => {
  let t = await open();
  t.startTimer(10, what);
  vi.advanceTimersByTime(4 * MIN);
  t.pauseTimer(what.id);
  vi.advanceTimersByTime(60 * MIN);
  t = await open();
  expect(t.getTimers()[0]).toMatchObject({ state: 'paused', left: 6 * MIN });
  t.addMinutes(what.id, 1);
  t.resumeTimer(what.id);
  vi.advanceTimersByTime(7 * MIN - 1);
  expect(t.getTimers()[0]!.state).toBe('running');
  vi.advanceTimersByTime(1);
  expect(t.getTimers()[0]!.state).toBe('ringing');
});

test('a timer that ended while the app was closed rings on opening, and says since when', async () => {
  let t = await open();
  t.startTimer(10, what);
  vi.clearAllTimers();
  vi.setSystemTime(Date.now() + 13 * MIN);
  t = await open();
  expect(t.getTimers()[0]!.state).toBe('ringing');
  expect(t.remaining(t.getTimers()[0]!)).toBe(-3 * MIN);
  t.addMinutes(what.id, 5);
  expect(t.getTimers()[0]).toMatchObject({ state: 'running', length: 5 * MIN });
});

test('yesterday\'s timer is forgotten, and damaged data does no harm', async () => {
  let t = await open();
  t.startTimer(10, what);
  vi.clearAllTimers();
  vi.setSystemTime(Date.now() + 25 * 60 * MIN);
  t = await open();
  expect(t.getTimers()).toEqual([]);
  store.set('secret-recipe:timers', '{"a":');
  expect((await open()).getTimers()).toEqual([]);
});

test('two timers are independent, and starting the same step again restarts it', async () => {
  const t = await open();
  t.startTimer(10, what);
  t.startTimer(20, { ...what, id: 'soup/boil', name: 'מבשלים' });
  vi.advanceTimersByTime(10 * MIN);
  expect(t.getTimers().map(x => x.state)).toEqual(['ringing', 'running']);
  t.stopTimer(what.id);
  expect(t.getTimers().map(x => x.id)).toEqual(['soup/boil']);
  t.startTimer(20, { ...what, id: 'soup/boil', name: 'מבשלים' });
  expect(t.getTimers()).toHaveLength(1);
  expect(t.remaining(t.getTimers()[0]!)).toBe(20 * MIN);
});
