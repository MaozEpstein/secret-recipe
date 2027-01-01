import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useLibrary } from '../data/library';
import { currentId, findRecipe } from '../domain/adapt/find';
import { listOf, withPast, withRestored, type Kept, type Past, type Row } from '../domain/shopping';
import { noteChange } from './changed';
import { addStock, useStock } from './stock';

/** The shopping list. Kept on the device, and it works without the internet. */
const KEY = 'secret-recipe:shopping';
const PAST_KEY = 'secret-recipe:shopping-past';
const EMPTY: Kept = { recipes: [], own: [], done: {}, need: [] };

/** What was ticked belongs to a list. With nothing left on it, the next list begins clean. */
const settled = (k: Kept): Kept => (k.recipes.length ? k
  : k.own.length ? { ...k, need: [], done: Object.fromEntries(Object.entries(k.done).filter(([key]) => key.startsWith('own:'))) } : EMPTY);

const clean = (s: Partial<Kept> | null): Kept => settled({
  // An improvised dish that was listed by an older version has another address now.
  recipes: (Array.isArray(s?.recipes) ? s.recipes : []).filter(r => typeof r?.id === 'string' && r.scale > 0).map(r => ({ ...r, id: currentId(r.id) })).filter((r, k, all) => all.findIndex(x => x.id === r.id) === k),
  own: (Array.isArray(s?.own) ? s.own : []).filter(o => typeof o?.id === 'string' && typeof o.text === 'string' && (o.amount === undefined || typeof o.amount === 'string')),
  done: s?.done && typeof s.done === 'object' ? s.done : {},
  need: (Array.isArray(s?.need) ? s.need : []).filter(k => typeof k === 'string'),
});
function load(): Kept {
  try { return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null); } catch { return EMPTY; }
}
function loadPasts(): Past[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PAST_KEY) ?? '[]') as unknown;
    return (Array.isArray(saved) ? saved as Partial<Past>[] : []).filter(p => typeof p?.at === 'number').map(p => { const { recipes, own, need } = clean(p); return { at: p.at!, recipes, own, need }; });
  } catch { return []; }
}

let kept = load(), pasts = loadPasts();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
// A second window of the app changed it.
window.addEventListener('storage', e => {
  if (e.key === KEY) kept = load(); else if (e.key === PAST_KEY) pasts = loadPasts(); else return;
  listeners.forEach(f => f());
});
function set(next: Partial<Kept>) {
  kept = settled({ ...kept, ...next });
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode: it lasts until the page is closed */ }
  listeners.forEach(f => f());
  noteChange(KEY);
}

const useKept = () => useSyncExternalStore(subscribe, () => kept);

/** The list with everything worked out. A recipe that was deleted leaves it, and one that was changed is counted as it is now. */
export function useShopping() {
  const now = useKept(), have = useStock(), wantsOf = useWants();
  return useMemo(() => { const wants = wantsOf(now); return { wants, ...listOf(now, wants, have) }; }, [now, have, wantsOf]);
}
function useWants() {
  const { recipes } = useLibrary();
  return useCallback((list: Pick<Kept, 'recipes'>) => list.recipes.flatMap(({ id, scale }) => { const recipe = findRecipe(recipes, id); return recipe ? [{ recipe, scale }] : []; })
    // An old address of an improvised dish may be the same dish as a new one.
    .filter((w, k, all) => all.findIndex(x => x.recipe.id === w.recipe.id) === k), [recipes]);
}

/** The lists that are over, the newest first, with what had to be bought for each. One that only had recipes that were deleted is left out. */
export function usePastLists() {
  const all = useSyncExternalStore(subscribe, () => pasts), wantsOf = useWants();
  return useMemo(() => all.map(past => {
    const wants = wantsOf(past), need = new Set(past.need);
    return { past, wants, rows: listOf({ ...EMPTY, own: past.own }, wants, new Set()).buy.filter(r => r.key.startsWith('own:') || need.has(r.key)) };
  }).filter(p => p.wants.length || p.past.own.length), [all, wantsOf]);
}

/** How many recipes were on the list and are no longer in the book. */
export function useLost() {
  const { recipes } = useLibrary(), now = useKept();
  return now.recipes.filter(({ id }) => !findRecipe(recipes, id)).map(r => r.id);
}
/** For how many times the recipe it is on the list; null when it is not. */
export const useListed = (id: string) => useKept().recipes.find(r => r.id === id || currentId(r.id) === id)?.scale ?? null;

export const putRecipe = (id: string, scale: number) => set({ recipes: kept.recipes.some(r => r.id === id) ? kept.recipes.map(r => (r.id === id ? { id, scale } : r)) : [...kept.recipes, { id, scale }] });
/** An improvised dish that was saved is the same dish on the list. */
export const renameRecipe = (from: string, to: string) => { const old = kept.recipes.find(r => r.id === from); if (old && !kept.recipes.some(r => r.id === to)) set({ recipes: kept.recipes.map(r => (r === old ? { ...r, id: to } : r)) }); else if (old) dropRecipe(from); };
export const dropLost = (ids: string[]) => set({ recipes: kept.recipes.filter(r => !ids.includes(r.id)) });
export const dropRecipe = (id: string) => set({ recipes: kept.recipes.filter(r => r.id !== id && currentId(r.id) !== id) });

/** The time alone is not enough: two devices that add in the same moment would look like one line, and one of them would be lost. */
const stamp = (at: number) => `${at.toString(36)}${Math.random().toString(36).slice(2, 8)}-`;

/** Several things may be written at once, with commas between them. */
export function addOwn(text: string) {
  const texts = text.split(/,(?!\d)|\n/).map(t => t.trim()).filter(Boolean);
  const at = stamp(Date.now());
  set({ own: [...kept.own, ...texts.map((t, i) => ({ id: `${at}${i}`, text: t }))] });
}
export const dropOwn = (key: string) => set({ own: kept.own.filter(o => `own:${o.id}` !== key) });

export function tick(row: Row, on: boolean) {
  const done = { ...kept.done };
  if (on) done[row.key] = row.total; else delete done[row.key];
  set({ done });
}
/** It is on the shelves, but there is not enough of it. */
export const isMissing = (key: string) => set({ need: [...kept.need, key] });

/** Two devices that finish the same list must call what is left by the same name, or it would be there twice. */
const leftId = (key: string, { recipes }: Kept) => { let h = 5381; for (const c of JSON.stringify([key, recipes.map(r => `${r.id} ${r.scale}`).sort()])) h = (h * 33 + c.charCodeAt(0)) >>> 0; return `left-${h.toString(36)}`; };

/** The shopping is over: what was taken is at home now. What is left may stay for the next time. The whole list goes to the history. */
export function finish(done: Row[], left: Row[], keep: boolean) {
  addStock([...new Set(done.map(r => r.stock).filter(s => s !== null))]);
  const now = Date.now(), ids = new Set<string>(), idOf = (r: Row) => { let id = r.key.startsWith('own:') ? r.key.slice(4) : leftId(r.key, kept); while (ids.has(id)) id += '-'; ids.add(id); return id; };
  pasts = withPast(pasts, kept, [...done, ...left], now);
  try { localStorage.setItem(PAST_KEY, JSON.stringify(pasts)); } catch { /* private mode: it lasts until the page is closed */ }
  set({ ...EMPTY, own: keep ? [...left].sort((a, b) => Number(b.key.startsWith('own:')) - Number(a.key.startsWith('own:'))).map(r => ({ id: idOf(r), text: r.name, past: now, ...(r.amount && { amount: r.amount }) })) : [] });
}
export const restore = (past: Past) => set(withRestored(kept, past));
