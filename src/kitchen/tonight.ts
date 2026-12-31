import { useMemo } from 'react';
import { DIETS, type DietId } from '../domain/diet';
import { NO_LIMITS, type Limits, type Wish } from '../domain/mix/choose';
import { clampScale } from '../domain/scaling';
import { stockItem } from '../domain/stock';
import { kept } from './kept';
import { toggleStock, useStock } from './stock';
import { useEvening } from './today';

/* What tonight asks for: who does not eat what, how much time there is, what has to be used up, and for how many. */

const strings = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);

/** What somebody at the table does not eat. It stays until it is changed: an allergy is not only for tonight. */
const without = kept<DietId[]>('secret-recipe:without', s => strings(s).filter((id): id is DietId => DIETS.some(d => d.id === id)));
export const useWithout = without.use;
export const toggleWithout = (id: DietId) => without.set(without.get().includes(id) ? without.get().filter(d => d !== id) : [...without.get(), id]);

type Tonight = Omit<Limits, 'diets'>;
/** Only until the app is closed: tomorrow there may be more time. */
const limits = kept<Tonight>(null, () => ({}));
export const useLimits = limits.use;
export const setLimits = (l: Tonight) => limits.set(l);

export const MOST_FIRST = 3;
const DAYS_3 = 3 * 86_400_000;
interface First { ids: string[]; at: number }
const isNow = (f: First) => Date.now() - f.at < DAYS_3;
/** What must be used up, in the order it was pressed. After three days it was used, or it was thrown away, and this is asked. */
const first = kept<First>('secret-recipe:use-first', s => {
  const { ids, at } = (s ?? {}) as Partial<First>;
  return typeof at === 'number' ? { ids: strings(ids).filter(id => stockItem(id)).slice(0, MOST_FIRST), at } : { ids: [], at: 0 };
});
/** Returns false when there are already as many as one evening can take. */
export function toggleFirst(id: string, have: ReadonlySet<string>): boolean {
  const ids = isNow(first.get()) ? first.get().ids.filter(x => have.has(x)) : [];
  if (!ids.includes(id) && ids.length >= MOST_FIRST) return false;
  first.set({ ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id], at: Date.now() });
  return true;
}
/** Only what is still on the shelves. */
export const useFirst = () => { const have = useStock(), f = first.use(); useEvening(); return isNow(f) ? f.ids.filter(id => have.has(id)) : []; };
/** What was to be used up days ago and is still on the shelves, for asking whether it is. */
export const useForgotten = () => { const have = useStock(), f = first.use(); useEvening(); return isNow(f) ? [] : f.ids.filter(id => have.has(id)); };
export function answerForgotten(ids: string[], isLeft: boolean) {
  first.set({ ids: [], at: 0 });
  if (!isLeft) for (const id of ids) toggleStock(id);
}

export const forgetTonight = () => { limits.set({}); without.set([]); first.set({ ids: [], at: 0 }); };

/** All of it together, for the chooser. */
export function useWish(): { wish: Wish; limits: Limits; first: string[] } {
  const diets = useWithout(), now = useLimits(), must = useFirst();
  const ids = must.join();
  return useMemo(() => {
    const all: Limits = diets.length || Object.keys(now).length ? { ...now, diets } : NO_LIMITS, list = ids ? ids.split(',') : [];
    return { wish: { limits: all, first: list }, limits: all, first: list };
  }, [diets, now, ids]);
}

/* ---------- for how many ---------- */

const usual = kept<number>('secret-recipe:mix-scale', s => (typeof s === 'number' && s > 0 ? clampScale(s) : 1));
/** "מרק ל-16" is for this dish only, and does not change for how many this home cooks. */
let guests: number | null = null, asked = false;
export const mixScale = () => guests ?? usual.get();
/** `said`: the number was in the request. Changing it then is still about tonight. */
export const forGuests = (scale: number | null, said = asked) => { guests = scale === null ? null : clampScale(scale); asked = scale !== null && said; };
export const setMixScale = (scale: number) => { if (asked) guests = clampScale(scale); else { guests = null; usual.set(clampScale(scale)); } };
