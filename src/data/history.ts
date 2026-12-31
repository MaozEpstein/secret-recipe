import { noteChange } from '../kitchen/changed';

/** The recipes that were opened, the last one first. */
const KEY = 'secret-recipe:opened';
export const SHOWN = 20;
/** More are kept than are shown, so that a recipe that was deleted leaves no gap. */
const KEPT = 40;

export interface Opened { id: string; at: number }

/** A recipe that is opened again moves to the top, and is not listed twice. */
export const withOpened = (list: Opened[], id: string, at: number): Opened[] => [{ id, at }, ...list.filter(o => o.id !== id)].slice(0, KEPT);

let kept: Opened[] = [];
/** Read each time, because a second window of the app adds to it as well. */
export function opened(): Opened[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    kept = Array.isArray(saved) ? saved.filter((o): o is Opened => typeof o?.id === 'string' && typeof o.at === 'number') : [];
  } catch { /* what this window remembers is all there is */ }
  return kept;
}

export function rememberOpened(id: string) {
  kept = withOpened(opened(), id, Date.now());
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode: it lasts until the page is closed */ }
  noteChange(KEY);
}

/** An improvised dish that was saved: the same dish, under its new name. */
export function renameOpened(from: string, to: string) {
  const old = opened();
  if (!old.some(o => o.id === from)) return;
  kept = old.map(o => (o.id === from ? { ...o, id: to } : o)).filter((o, k, all) => all.findIndex(x => x.id === o.id) === k);
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode */ }
  noteChange(KEY);
}

const dayOf = (at: number) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000; };

/** "היום, 18:05", "אתמול, 9:30", "לפני 3 ימים", and from a week on, the date. */
export function whenText(at: number, now: number): string {
  const d = new Date(at), days = dayOf(now) - dayOf(at);
  const clock = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (days <= 0) return `היום, ${clock}`;
  if (days === 1) return `אתמול, ${clock}`;
  if (days === 2) return 'לפני יומיים';
  if (days < 7) return `לפני ${days} ימים`;
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}
