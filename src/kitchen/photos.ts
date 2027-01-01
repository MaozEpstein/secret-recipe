import { useMemo } from 'react';
import { currentId } from '../domain/adapt/find';
import { newId } from '../domain/changes';
import { inOrder, isPhoto, type Photo } from '../domain/photos';
import { kept } from './kept';
import { dropFiles, keepFiles } from './photoFiles';
import type { Shrunk } from './shrink';

const read = (saved: unknown) => (Array.isArray(saved) ? saved : []).filter(isPhoto).map(p => ({ ...p, recipe: currentId(p.recipe) }));
/** What the devices share. A photo enters this list only after its files are in the private repository, so no device looks for what is not there. */
export const photos = kept<Photo[]>('secret-recipe:photos', read);
/** What is only on this device so far. */
export const waiting = kept<Photo[]>('secret-recipe:photos-waiting', read);
/** Deleted here, and its files are still in the repository. */
export const gone = kept<string[]>('secret-recipe:photos-gone', saved => (Array.isArray(saved) ? saved : []).filter((x): x is string => typeof x === 'string'));

/** The photos of a dish, the one that stands first at the beginning. */
export function usePhotos(recipe: string): Photo[] {
  const sent = photos.use(), here = waiting.use();
  return useMemo(() => inOrder([...sent, ...here.filter(p => !sent.some(s => s.id === p.id))].filter(p => p.recipe === recipe)), [sent, here, recipe]);
}
export const useIsWaiting = (id: string) => waiting.use().some(p => p.id === id);

/** Fails when there is no room for it on the device. */
export async function addPhoto(recipe: string, { w, h, large, small }: Shrunk) {
  const at = Date.now(), photo: Photo = { id: newId('p'), recipe: moved.get(recipe) ?? recipe, at, w, h, main: at };
  await keepFiles(photo.id, { large, small });
  if (!waiting.set([...waiting.get(), photo])) { waiting.set(waiting.get().filter(p => p.id !== photo.id)); await dropFiles(photo.id); throw new Error('no room'); }
}
const change = (how: (p: Photo) => Photo) => { for (const list of [photos, waiting]) { const next = list.get().map(how); if (next.some((p, k) => p !== list.get()[k])) list.set(next); } };
export const putFirst = (id: string) => change(p => (p.id === id ? { ...p, main: Date.now() } : p));

/** `everywhere`: this device takes part with the others, so it leaves them as well. */
export function removePhoto(id: string, everywhere: boolean) {
  if (everywhere) gone.set([...gone.get(), id]);
  for (const list of [photos, waiting]) if (list.get().some(p => p.id === id)) list.set(list.get().filter(p => p.id !== id));
  dropFiles(id).catch(() => { /* it is tidied away later */ });
}

/** Where a dish went when it was saved, for a photo that was still being made smaller. */
const moved = new Map<string, string>();
/** An improvised or adapted dish that was saved is the same dish, under its new name. */
export function renamePhotos(from: string, to: string) {
  if (from === to) return;
  moved.set(from, to);
  change(p => (p.recipe === from ? { ...p, recipe: to } : p));
}
