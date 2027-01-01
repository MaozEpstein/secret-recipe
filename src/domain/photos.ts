/** What is known about one photo of a dish. The picture itself is kept apart, in two sizes. */
export interface Photo {
  id: string;
  recipe: string;
  /** When it was added. */
  at: number;
  /** The size of the large one, so that its place is ready before it arrives. */
  w: number;
  h: number;
  /** When it was chosen to stand first. */
  main: number;
}

/** The name becomes part of an address. */
const ID = /^[\w-]{1,60}$/;
const isSize = (x: unknown): x is number => typeof x === 'number' && x >= 1 && x <= 10_000;
export function isPhoto(x: unknown): x is Photo {
  const p = x as Partial<Photo> | null;
  return typeof p?.id === 'string' && ID.test(p.id) && typeof p.recipe === 'string' && typeof p.at === 'number' && isSize(p.w) && isSize(p.h) && typeof p.main === 'number';
}

/** The one that was chosen last stands first; the others follow, the newest before the older. */
export function inOrder(photos: readonly Photo[]): Photo[] {
  const byTime = [...photos].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
  const main = byTime.reduce<Photo | undefined>((best, p) => (!best || p.main > best.main ? p : best), undefined);
  return main ? [main, ...byTime.filter(p => p !== main)] : [];
}

/** As much as a large computer shows of it, and little enough to send from a kitchen with a weak connection. */
export const LARGE = 1600;
/** For the frame on the recipe page, on the sharpest screens. */
export const SMALL = 800;
/** The whole picture, in its own proportions. What is small already is not blown up. */
export function fitInto(w: number, h: number, longest: number): { w: number; h: number } {
  const by = Math.min(1, longest / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * by)), h: Math.max(1, Math.round(h * by)) };
}

export type Size = 'large' | 'small';
/** Where it stands in the private repository. A file never changes: another photo is another file. */
export const pathOf = (id: string, size: Size) => `photos/${id}${size === 'small' ? '-small' : ''}.jpg`;
