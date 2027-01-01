import { useEffect, useState } from 'react';
import { pathOf, type Photo, type Size } from '../domain/photos';
import { createAlbum, GitHubError, type Album } from '../github/client';
import { fileOf, keepFiles, tidyFiles } from '../kitchen/photoFiles';
import { gone, photos, waiting } from '../kitchen/photos';
import { savedKey } from './library';
import { afterSync, useSync } from './sync';

/* ---------- to the other devices ---------- */

interface List<T> { get(): T[]; set(next: T[]): unknown }
interface Lists { photos: List<Photo>; waiting: List<Photo>; gone: List<string> }
type Read = (id: string, size: Size) => Promise<ArrayBuffer | undefined>;
const SIZES: Size[] = ['large', 'small'];

/** One after the other: GitHub does not take two at once. What does not get through stays in its place and is tried again. */
export async function sendPhotos(album: Album, lists: Lists, read: Read) {
  for (let next = lists.waiting.get()[0]; next; next = lists.waiting.get()[0]) {
    const { id } = next, files = await Promise.all(SIZES.map(size => read(id, size)));
    const now = () => lists.waiting.get().find(p => p.id === id), done = () => lists.waiting.set(lists.waiting.get().filter(p => p.id !== id));
    // The device gave up what it kept. There is nothing to send, and nobody is told about it.
    if (!files[0] || !files[1]) { done(); continue; }
    for (const [k, size] of SIZES.entries()) await album.put(pathOf(id, size), files[k]!);
    // Chosen, renamed or deleted while it was on its way: what it is now counts.
    const photo = now();
    if (photo) { lists.photos.set([...lists.photos.get().filter(p => p.id !== id), photo]); done(); }
    else if (!lists.gone.get().includes(id)) lists.gone.set([...lists.gone.get(), id]);
  }
  for (const id of [...new Set(lists.gone.get())]) {
    for (const size of SIZES) await album.remove(pathOf(id, size));
    lists.gone.set(lists.gone.get().filter(x => x !== id));
  }
}

let isSending = false;
/** Runs after each time that the lists were joined: then it is certain that the repository is there, and closed to others. */
async function send() {
  const key = savedKey();
  if (!key || isSending) return;
  isSending = true;
  const work = async () => {
    if (waiting.get().length || gone.get().length) await sendPhotos(createAlbum(key), { photos, waiting, gone }, fileOf);
    await tidyFiles(new Set(photos.get().map(p => p.id)), new Set(waiting.get().map(p => p.id)));
  };
  try {
    if (navigator.locks) await navigator.locks.request('secret-recipe:photos', { ifAvailable: true }, async lock => { if (lock) await work(); });
    else await work();
  } catch { /* the next time, within a minute */ } finally { isSending = false; }
}
export const startPhotos = () => afterSync(() => void send());

/* ---------- and here ---------- */

type Found = ArrayBuffer | 'gone' | 'far';
const asked = new Map<string, Promise<Found>>();
/** From this device, or from the repository. `gone`: its files were deleted. `far`: it was not brought here yet. */
function bring(id: string, size: Size): Promise<Found> {
  const name = pathOf(id, size);
  let answer = asked.get(name);
  if (!answer) {
    answer = (async (): Promise<Found> => {
      const here = await fileOf(id, size).catch(() => undefined);
      if (here) return here;
      const key = savedKey();
      if (!key) return 'far';
      try {
        const bytes = await createAlbum(key).get(name);
        if (!bytes) return 'gone';
        await keepFiles(id, { [size]: bytes }).catch(() => { /* no room: it is shown, and brought again the next time */ });
        return bytes;
      } catch (e) { if (e instanceof GitHubError) return 'far'; throw e; }
    })().finally(() => asked.delete(name));
    asked.set(name, answer);
  }
  return answer;
}

/** The small ones that were seen stand ready, so that a page does not show its drawing first each time. */
const small = new Map<string, string>();
const urlOf = (bytes: ArrayBuffer) => URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));

/** The address of a picture, or why there is none. Null while it is on its way. */
export function usePhoto(id: string | undefined, size: Size): { url: string | null; missing: 'gone' | 'far' | null } {
  const { at } = useSync(), ready = id !== undefined && size === 'small' ? small.get(id) ?? null : null;
  const [found, setFound] = useState<{ id: string; url: string | null; missing: 'gone' | 'far' | null } | null>(null);
  const mine = found && found.id === id ? found : null, again = mine?.missing === 'far' ? at : 0;
  useEffect(() => {
    if (!id || ready) return;
    let isOver = false, url: string | undefined;
    void bring(id, size).then(answer => {
      if (isOver) return;
      if (typeof answer === 'string') { setFound({ id, url: null, missing: answer }); return; }
      url = urlOf(answer);
      if (size === 'small') small.set(id, url);
      setFound({ id, url, missing: null });
    }).catch(() => { if (!isOver) setFound({ id, url: null, missing: 'far' }); });
    return () => { isOver = true; if (url && size === 'large') URL.revokeObjectURL(url); };
    // What could not be brought is asked for again after each time that the devices met.
  }, [id, size, again]);
  return { url: ready ?? mine?.url ?? null, missing: mine?.missing ?? null };
}
