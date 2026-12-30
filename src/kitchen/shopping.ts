import { useMemo, useSyncExternalStore } from 'react';
import { useLibrary } from '../data/library';
import { recipeOfId } from '../domain/mix/mix';
import { listOf, type Kept, type Row } from '../domain/shopping';
import { addStock, useStock } from './stock';

/** The shopping list. Kept on this device only, and it works without the internet. */
const KEY = 'secret-recipe:shopping';
const EMPTY: Kept = { recipes: [], own: [], done: {}, need: [] };

function load(): Kept {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null;
    if (!s) return EMPTY;
    return {
      recipes: (Array.isArray(s.recipes) ? s.recipes : []).filter(r => typeof r?.id === 'string' && r.scale > 0),
      own: (Array.isArray(s.own) ? s.own : []).filter(o => typeof o?.id === 'string' && typeof o.text === 'string'),
      done: s.done && typeof s.done === 'object' ? s.done : {},
      need: (Array.isArray(s.need) ? s.need : []).filter(k => typeof k === 'string'),
    };
  } catch { return EMPTY; }
}

let kept = load();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
function set(next: Partial<Kept>) {
  kept = { ...kept, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode: it lasts until the page is closed */ }
  listeners.forEach(f => f());
}

const useKept = () => useSyncExternalStore(subscribe, () => kept);

/** The list with everything worked out. A recipe that was deleted leaves it, and one that was changed is counted as it is now. */
export function useShopping() {
  const now = useKept(), have = useStock(), { recipes } = useLibrary();
  return useMemo(() => {
    const wants = now.recipes.flatMap(({ id, scale }) => { const recipe = recipes.find(r => r.id === id) ?? recipeOfId(id); return recipe ? [{ recipe, scale }] : []; });
    return { wants, ...listOf(now, wants, have) };
  }, [now, have, recipes]);
}

/** For how many times the recipe it is on the list; null when it is not. */
export const useListed = (id: string) => useKept().recipes.find(r => r.id === id)?.scale ?? null;

export const putRecipe = (id: string, scale: number) => set({ recipes: kept.recipes.some(r => r.id === id) ? kept.recipes.map(r => (r.id === id ? { id, scale } : r)) : [...kept.recipes, { id, scale }] });
export const dropRecipe = (id: string) => set({ recipes: kept.recipes.filter(r => r.id !== id) });

/** Several things may be written at once, with commas between them. */
export function addOwn(text: string) {
  const texts = text.split(/[,\n]+/).map(t => t.trim()).filter(Boolean);
  const at = Date.now().toString(36);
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

/** The shopping is over: what was taken is at home now. What is left may stay for the next time. */
export function finish(done: Row[], left: Row[]) {
  addStock([...new Set(done.map(r => r.stock).filter(s => s !== null))]);
  const at = Date.now().toString(36);
  set({ ...EMPTY, own: left.map((r, i) => ({ id: `${at}${i}`, text: r.name, ...(r.amount && { amount: r.amount }) })) });
}
