import { CATEGORIES, CATEGORY_IDS, PALETTES, type PaletteId } from './categories';

/* Which palette this device shows. The choice is only here: nothing else in the app knows that there are two. */

const KEY = 'secret-recipe:colours';
const listeners = new Set<() => void>();
let current: PaletteId = 'strong';

function apply(id: PaletteId) {
  current = id;
  for (const c of CATEGORY_IDS) Object.assign(CATEGORIES[c], PALETTES[id][c]);
  // The general colours are in styles.css, under :root[data-colours].
  document.documentElement.dataset.colours = id;
}

/** Before the first screen is drawn. */
export function loadPalette() {
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEY); } catch { /* private mode */ }
  apply(kept === 'soft' ? 'soft' : 'strong');
}

export function choosePalette(id: PaletteId) {
  apply(id);
  try { localStorage.setItem(KEY, id); } catch { /* until the page is closed */ }
  for (const f of listeners) f();
}

export const palette = () => current;
export const onPalette = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
