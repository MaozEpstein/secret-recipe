import { useSyncExternalStore } from 'react';
import { mergeStores, readable, same, SHARED, type Stores } from '../domain/sync';
import { createCloud, GitHubError, SyncError, type Cloud, type SyncFailure } from '../github/client';
import { onChange } from '../kitchen/changed';
import { savedKey, useLibrary } from './library';

/**
 * The devices of one home know the same: hearts, the shopping list, what is at home. It goes through one file in a private repository.
 * Everything is kept on the device first, so all of it works without a connection, and what was done meanwhile is joined later.
 */
const STATE = 'secret-recipe:sync';

/** What this device last had in common with the others. */
interface Memory {
  /** Whether this device takes part. */
  on: boolean;
  /** It was asked to stop, so it does not join again by itself. */
  left?: true;
  base: Stores | null;
  sha: string | null;
  rev: number;
  marks: string[];
  /** A change that was sent and never answered. It may have arrived. */
  tried: { mark: string; stores: Stores } | null;
  /** When it last worked. */
  at: number;
}
const NOTHING: Memory = { on: false, base: null, sha: null, rev: 0, marks: [], tried: null, at: 0 };

type Disk = Pick<Storage, 'getItem' | 'setItem'>;
function remembered(disk: Disk): Memory {
  try { const saved = JSON.parse(disk.getItem(STATE) ?? 'null') as Partial<Memory> | null; return saved && typeof saved === 'object' ? { ...NOTHING, ...saved } : NOTHING; } catch { return NOTHING; }
}
const put = (disk: Disk, key: string, value: unknown) => { try { disk.setItem(key, JSON.stringify(value)); } catch { throw new SyncError('storage'); } };

/** What is kept here now. What cannot be read was damaged, and not emptied: the others still have it. */
function readMine(disk: Disk, base: Stores | null): Stores {
  return Object.fromEntries(Object.entries(SHARED).map(([name, kind]) => {
    let saved: unknown;
    try { saved = JSON.parse(disk.getItem(kind.key) ?? 'null'); } catch { /* damaged */ }
    return [name, kind.fits(saved) ? saved : base?.[name] ?? kind.start];
  }));
}

/** Whether it takes part may have been changed in the settings while an answer was on its way. */
const remember = (disk: Disk, memory: Memory) => { const { on, left } = remembered(disk); put(disk, STATE, { ...memory, on, ...(left && { left }) }); };

const MINUTE = 60_000;
/** By these a device knows its own writing when the answer was lost. One shopping trip of somebody else may be a hundred of them. */
const MARKS = 300;

/**
 * One round: what the others did comes in, and what was done here goes out. `justSend` skips the reading: when nobody else changed
 * anything since, GitHub takes the change, and otherwise it says so. `tell` is called with every name under which something new was kept.
 */
export async function syncOnce(disk: Disk, cloud: Cloud, tell: (key: string) => void, { justSend = false, now = Date.now, wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms)) } = {}): Promise<void> {
  for (let tries = 0; tries < 6; tries++) {
    let memory = remembered(disk);
    const quick = justSend && tries === 0 && memory.base !== null && memory.sha !== null && !memory.tried;
    const there = quick ? { shared: { rev: memory.rev, marks: memory.marks, stores: memory.base! }, sha: memory.sha! } : await cloud.read();
    if (there && !readable(there.shared.stores)) throw new SyncError('unreadable');
    // Read again: another window may have gone on while the answer was on its way.
    memory = remembered(disk);
    if (!there) memory = { ...memory, base: null };
    else if (memory.tried && there.shared.marks.includes(memory.tried.mark)) memory = { ...memory, base: memory.tried.stores };
    else if (there.shared.rev < memory.rev) {
      // GitHub sometimes answers for a moment with what was there before. Joining that would undo what was just done.
      if (now() - memory.at < 10 * MINUTE) throw new GitHubError('server', 'old answer');
      memory = { ...memory, base: null };
    }

    // From here to the sending nothing waits, so nothing can be marked in between and be lost.
    const mine = readMine(disk, memory.base), next = mergeStores(memory.base, mine, there?.shared.stores ?? {});
    for (const [name, kind] of Object.entries(SHARED)) {
      const saved = disk.getItem(kind.key);
      let isKept = saved === null && same(next[name], kind.start);
      if (saved !== null) try { isKept = same(JSON.parse(saved), next[name]); } catch { /* damaged */ }
      if (!isKept) { put(disk, kind.key, next[name]); tell(kind.key); }
    }
    const known: Memory = { ...memory, base: there?.shared.stores ?? null, sha: there?.sha ?? null, rev: there?.shared.rev ?? memory.rev, marks: there?.shared.marks ?? [], tried: null };
    if (there && same(next, there.shared.stores)) { remember(disk, { ...known, at: quick ? memory.at : now() }); return; }

    const mark = `${now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, rev = Math.max(memory.rev, there?.shared.rev ?? 0) + 1;
    const marks = [mark, ...known.marks].slice(0, MARKS);
    remember(disk, { ...known, tried: { mark, stores: next } });
    try {
      const sha = await cloud.write({ rev, marks, stores: next }, known.sha);
      remember(disk, { ...known, base: next, sha, rev, marks, at: now() });
      return;
    } catch (e) {
      // Another device was quicker. What it did is read and joined.
      if (!(e instanceof GitHubError) || e.failure !== 'changed') throw e;
      if (tries) await wait(300 * 2 ** tries * (0.5 + Math.random()));
    }
  }
  throw new GitHubError('server', 'busy');
}

/* ---------- when ---------- */

export interface Sync { on: boolean; busy: boolean; problem: SyncFailure | null; /** When it last worked; 0 is never. */ at: number; /** It was asked to stop. */ left: boolean; /** Why it could not join by itself. */ outside: SyncFailure | null }
const disk: Disk = { getItem: k => { try { return localStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => localStorage.setItem(k, v) };
let status: Sync = { ...pick(), busy: false, problem: null, outside: null };
function pick() { const { on, at, left } = remembered(disk); return { on, at, left: Boolean(left) }; }
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const update = (patch: Partial<Sync>) => { status = { ...status, ...patch }; listeners.forEach(f => f()); };
export const useSync = () => useSyncExternalStore(subscribe, () => status);
/** Whether what is marked here is on the other devices as well. */
export const useSynced = () => { const { canEdit } = useLibrary(); return useSync().on && canEdit; };

/** The screens hear about it the same way as when another window of the app changes something. */
const tell = (key: string) => window.dispatchEvent(new StorageEvent('storage', { key }));

/** What goes on once the lists were joined. */
const followers = new Set<() => void>();
export const afterSync = (f: () => void) => { followers.add(f); };

/** Something was marked here and is not on its way yet. */
let waiting = false, checked = false, retries = 0;
let timer: ReturnType<typeof setTimeout> | undefined, due = Infinity;
function soon(ms: number) {
  if (Date.now() + ms >= due) return;
  clearTimeout(timer);
  due = Date.now() + ms;
  timer = setTimeout(() => { due = Infinity; void run(waiting); }, ms);
}

/** Two windows of the app do not send at the same time. */
async function alone(work: () => Promise<void>): Promise<boolean> {
  if (!navigator.locks) { await work(); return true; }
  return navigator.locks.request(STATE, { ifAvailable: true }, async lock => { if (lock) await work(); return lock !== null; });
}

async function run(justSend = false, isJoining = false): Promise<SyncFailure | null> {
  const key = savedKey();
  if (!key || !pick().on) return null;
  if (status.busy) { if (waiting) soon(1000); return null; }
  clearTimeout(timer); due = Infinity;
  update({ busy: true });
  let problem: SyncFailure | null = null;
  try {
    const cloud = createCloud(key);
    const isDone = await alone(async () => {
      // Once every time the app is opened: a repository that was opened to everybody gets nothing more.
      if (!checked) { await cloud.check(); checked = true; justSend = false; }
      waiting = false;
      await syncOnce(disk, cloud, tell, { justSend });
    });
    if (!isDone) soon(3000);
    retries = 0;
  } catch (e) {
    problem = e instanceof SyncError || e instanceof GitHubError ? e.failure : 'server';
    waiting = true;
    if (problem === 'server' && !isJoining && retries++ < 3) soon(5000 * retries);
  }
  // The first time did not work: this device does not take part yet.
  if (isJoining && problem) { waiting = false; try { put(disk, STATE, NOTHING); } catch { /* it was not kept in the first place */ } }
  update({ ...pick(), busy: false, problem: isJoining ? null : problem, outside: isJoining ? problem : null });
  if (!problem) followers.forEach(f => f());
  return problem;
}

/** This device joins the others. Everything from both sides stays. */
export async function join(): Promise<SyncFailure | null> {
  if (!savedKey()) return 'key';
  if (status.on || status.busy) return null;
  try { put(disk, STATE, { ...NOTHING, on: true }); } catch { return 'storage'; }
  checked = false;
  return run(false, true);
}
/** What is on this device stays on it. */
export function leave() {
  clearTimeout(timer); due = Infinity; waiting = false;
  try { put(disk, STATE, { ...NOTHING, left: true }); } catch { /* it was not kept in the first place */ }
  update({ on: false, at: 0, problem: null, left: true, outside: null });
}
/** A device that has just got its key goes on where it was, or joins if there is anything to join. */
export const afterKey = async () => { checked = false; if (status.on) await run(); else await join(); };
export const syncNow = () => void run();
/**
 * A key that was put in before there was anything to share is enough as well: whoever put it in on two devices expects the same list on
 * both. Only a device that was asked to stop stays out. What stood in the way may be gone by the next time that the app is opened.
 */
let entered = 0;
function enter() {
  if (status.on) { void run(); return; }
  if (status.left || !savedKey() || Date.now() - entered < MINUTE) return;
  entered = Date.now();
  void join();
}

/** Whoever returns to the app sees what the others did, and what is marked here goes out within seconds. */
export function startSync() {
  const quiet = new Map(Object.values(SHARED).map(kind => [kind.key, Boolean(kind.quiet)]));
  const isSeen = () => document.visibilityState === 'visible';
  enter();
  onChange(key => {
    if (!status.on || !quiet.has(key)) return;
    waiting = true;
    soon(quiet.get(key) ? MINUTE : 2000);
  });
  window.addEventListener('online', () => { entered = 0; enter(); });
  document.addEventListener('visibilitychange', () => { if (isSeen()) enter(); else if (waiting) void run(true); });
  // On a computer the window stays in sight behind another one.
  window.addEventListener('focus', () => { if (Date.now() - status.at > 15_000) void run(); });
  // The list is open in the shop, and somebody at home adds to it.
  setInterval(() => { if (isSeen()) void run(); }, MINUTE);
  window.addEventListener('storage', e => { if (e.key === STATE && e.newValue !== null) update(pick()); });
}
