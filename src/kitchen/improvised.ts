import { eveningOf } from '../domain/mix/choose';
import { isMix } from '../domain/mix/mix';
import { noteChange } from './changed';

/** The dishes that were improvised on this device, the last one first, so that tonight is not like yesterday. */
const KEY = 'secret-recipe:improvised';
const KEPT = 60;
interface Seen { id: string; at: number }

let kept: Seen[] = [];
/** Read each time, because a second window of the app adds to it as well. */
function seen(): Seen[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    if (Array.isArray(saved)) kept = saved.filter((o): o is Seen => typeof o?.id === 'string' && isMix(o.id) && typeof o.at === 'number').slice(0, KEPT);
  } catch { /* what this window remembers is all there is */ }
  return kept;
}

/** Called when a surprise lands, and when the recipe of an improvised dish is opened. */
export function rememberImprovised(id: string, at = Date.now()) {
  // Once an evening. Yesterday's line stays, or the ideas would move when yesterday's dish is opened again.
  kept = [{ id, at }, ...seen().filter(o => o.id !== id || eveningOf(o.at) !== eveningOf(at))].slice(0, KEPT);
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode: it lasts until the page is closed */ }
  noteChange(KEY);
}

/** All of them for a surprise; for the ideas screen only those from before this evening, so that nothing moves under one's finger. */
export const improvised = () => seen().map(o => o.id);
export const improvisedBefore = (now: number) => seen().filter(o => eveningOf(o.at) < eveningOf(now)).map(o => o.id);
