import { useSyncExternalStore } from 'react';
import { BASICS, stockItem } from '../domain/stock';
import { noteChange } from './changed';

/** What is at home. Kept on the device, and remembered until it is changed. */
const KEY = 'secret-recipe:stock';

function load(): ReadonlySet<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;
    if (Array.isArray(saved)) return new Set(saved.filter((id): id is string => typeof id === 'string' && Boolean(stockItem(id))));
  } catch { /* nothing readable was kept */ }
  return new Set(BASICS);
}

let have = load();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
window.addEventListener('storage', e => { if (e.key === KEY) { have = load(); listeners.forEach(f => f()); } });
export const useStock = () => useSyncExternalStore(subscribe, () => have);

function set(next: ReadonlySet<string>) {
  have = next;
  try { localStorage.setItem(KEY, JSON.stringify([...next])); } catch { /* private mode: it lasts until the page is closed */ }
  listeners.forEach(f => f());
  noteChange(KEY);
}

export const toggleStock = (id: string) => { const next = new Set(have); if (!next.delete(id)) next.add(id); set(next); };
export const addStock = (ids: string[]) => set(new Set([...have, ...ids]));
export const clearStock = () => set(new Set(BASICS));
/** Whether anything was chosen, apart from what every kitchen has. */
export const hasChosen = (stock: ReadonlySet<string>) => [...stock].some(id => !BASICS.includes(id));
