import { CATEGORIES, CATEGORY_IDS, PALETTES, type PaletteId } from './categories';

/* Which palette this device shows. The choice is only here: nothing else in the app knows that there are two. */

/** A new name since the gentle look was made again: what was chosen before that was chosen between other looks, so every device starts from the gentle one. */
const KEY = 'secret-recipe:look';
const listeners = new Set<() => void>();
let current: PaletteId = 'soft';

function apply(id: PaletteId) {
  current = id;
  for (const c of CATEGORY_IDS) Object.assign(CATEGORIES[c], PALETTES[id][c]);
  // The general colours are in styles.css, under :root[data-colours].
  document.documentElement.dataset.colours = id;
}

/** Before the first screen is drawn. The gentle colours, unless the strong ones were chosen on this device. */
export function loadPalette() {
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEY); } catch { /* private mode */ }
  apply(kept === 'strong' ? 'strong' : 'soft');
}

export function choosePalette(id: PaletteId) {
  apply(id);
  try { localStorage.setItem(KEY, id); } catch { /* until the page is closed */ }
  for (const f of listeners) f();
}

export const palette = () => current;
export const onPalette = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
