import { useMemo } from 'react';
import { currentId } from '../domain/adapt/find';
import { kept } from './kept';

const MOST = 500;
const ids = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string').map(currentId))].slice(0, MOST) : []);
/** The recipes with a heart, the last one first. Not in the book itself: whoever reads the same book may love other dishes. */
const loved = kept<string[]>('secret-recipe:loved', ids);

export const lovedIds = loved.get;
export function useLoved(): ReadonlySet<string> {
  const list = loved.use();
  return useMemo(() => new Set(list), [list]);
}
export const toggleLoved = (id: string) => { const now = loved.get(); loved.set(now.includes(id) ? now.filter(x => x !== id) : [id, ...now].slice(0, MOST)); };

/** An improvised or adapted dish that was saved is the same dish, under its new name. */
export function renameLoved(from: string, to: string) {
  if (loved.get().includes(from)) loved.set([...new Set(loved.get().map(x => (x === from ? to : x)))]);
}
