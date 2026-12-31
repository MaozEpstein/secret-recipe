import { useSyncExternalStore } from 'react';
import { noteChange } from './changed';

/** One small thing that this device remembers. Where storage is blocked it lasts until the page is closed. */
export function kept<T>(key: string | null, read: (saved: unknown) => T) {
  const load = (): T => { try { return read(key === null ? null : JSON.parse(localStorage.getItem(key) ?? 'null')); } catch { return read(null); } };
  let now = load();
  const listeners = new Set<() => void>(), tell = () => listeners.forEach(f => f());
  const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
  // A second window of the app changed it.
  if (key !== null && typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === key) { now = load(); tell(); } });
  return {
    get: () => now,
    use: () => useSyncExternalStore(subscribe, () => now),
    /** Returns whether it will be there the next time. */
    set(next: T): boolean {
      now = next;
      let stored = key !== null;
      if (key !== null) try { localStorage.setItem(key, JSON.stringify(next)); } catch { stored = false; }
      tell();
      if (stored) noteChange(key!);
      return stored;
    },
  };
}
