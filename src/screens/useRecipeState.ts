import { useEffect, useState } from 'react';
import { clampScale } from '../domain/scaling';

export const VIEWS = [
  { id: 'items', label: 'מצרכים' },
  { id: 'short', label: 'קצר' },
  { id: 'detailed', label: 'מפורט' },
] as const;
export type View = (typeof VIEWS)[number]['id'];

interface Saved { scale: number; view: View; ticked: string[] }
const FRESH: Saved = { scale: 1, view: 'short', ticked: [] };

/** An improvised cake says in its address that it has an egg, and older ones did not: what was kept for them is still found. */
export const keptAt = (key: string) => localStorage.getItem(key) ?? localStorage.getItem(key.replace('--egg-egg', ''));

function load(key: string): Saved {
  try {
    const s = JSON.parse(keptAt(key) ?? 'null') as Partial<Saved> | null;
    if (!s) return FRESH;
    return {
      scale: typeof s.scale === 'number' && s.scale > 0 ? clampScale(s.scale) : FRESH.scale,
      view: VIEWS.some(v => v.id === s.view) ? s.view! : FRESH.view,
      ticked: Array.isArray(s.ticked) ? s.ticked.filter(t => typeof t === 'string') : [],
    };
  } catch {
    return FRESH;
  }
}

const keyFor = (recipeId: string) => `secret-recipe:${recipeId}`;
const store = (key: string, value: Saved) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: nothing to remember */ } };

/** Sets the scale another recipe will open with. */
export const carryScale = (recipeId: string, scale: number) => store(keyFor(recipeId), { ...load(keyFor(recipeId)), scale });

/** The same dish under another id: how much, how it is shown, and what is already on the counter. */
export const carryState = (from: string, to: string, scale: number, has: (ingredient: string) => boolean = () => true) => { const was = load(keyFor(from)); store(keyFor(to), { ...was, scale, ticked: was.ticked.filter(has) }); };

/** Where the cooking stopped. */
export const placeKey = (recipeId: string) => `secret-recipe:cooking:${recipeId}`;
export const carryPlace = (from: string, to: string) => { try { const at = localStorage.getItem(placeKey(from)); if (at) localStorage.setItem(placeKey(to), at); } catch { /* private mode */ } };

/** Scale, view and ticked ingredients, remembered on this device for each recipe. */
export function useRecipeState(recipeId: string) {
  const key = keyFor(recipeId);
  const [saved, setSaved] = useState(() => load(key));
  /** Counts scale changes, so that changed amounts can flash; zero until the first change. */
  const [pulse, setPulse] = useState(0);

  useEffect(() => store(key, saved), [key, saved]);
  // The same recipe in another window: the last press counts in both.
  useEffect(() => {
    const heard = (e: StorageEvent) => { if (e.key === key && e.newValue) setSaved(load(key)); };
    window.addEventListener('storage', heard);
    return () => window.removeEventListener('storage', heard);
  }, [key]);

  const setScale = (scale: number) => {
    if (scale === saved.scale) return;
    setSaved(s => ({ ...s, scale }));
    setPulse(p => p + 1);
  };
  return {
    ...saved,
    pulse,
    setScale,
    setView: (view: View) => setSaved(s => ({ ...s, view })),
    toggle: (id: string) => setSaved(s => ({ ...s, ticked: s.ticked.includes(id) ? s.ticked.filter(t => t !== id) : [...s.ticked, id] })),
    reset: () => { setScale(1); setSaved(s => ({ ...s, scale: 1, ticked: [] })); },
    isChanged: saved.scale !== 1 || saved.ticked.length > 0,
  };
}
