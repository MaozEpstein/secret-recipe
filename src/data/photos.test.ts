import { describe, expect, it, vi } from 'vitest';
import { fitInto, inOrder, isPhoto, pathOf, type Photo } from '../domain/photos';
import { mergeStores } from '../domain/sync';
import { GitHubError, type Album } from '../github/client';

vi.stubGlobal('window', { addEventListener: () => {} });
const { sendPhotos } = await import('./photos');

const photo = (id: string, more: Partial<Photo> = {}): Photo => ({ id, recipe: 'a', at: 1, w: 1600, h: 1200, main: 1, ...more });
const list = <T,>(start: T[] = []) => { let now = start; return { get: () => now, set: (next: T[]) => { now = next; } }; };
function setup({ waiting = [] as Photo[], gone = [] as string[], shared = [] as Photo[] } = {}) {
  const files = new Map<string, number>(), log: string[] = [], state = { failAt: -1, during: null as null | (() => void) };
  const step = (what: string) => { if (log.length === state.failAt) throw new GitHubError('offline'); log.push(what); const d = state.during; state.during = null; d?.(); };
  const album: Album = {
    async put(path, bytes) { step(`put ${path}`); files.set(path, bytes.byteLength); },
    async get(path) { return files.has(path) ? new ArrayBuffer(files.get(path)!) : null; },
    async remove(path) { step(`remove ${path}`); files.delete(path); },
  };
  const lists = { waiting: list(waiting), photos: list(shared), gone: list(gone) };
  return { album, files, log, state, lists, send: (read: Parameters<typeof sendPhotos>[2] = async (_, size) => new ArrayBuffer(size === 'large' ? 9 : 3)) => sendPhotos(album, lists, read) };
}

describe('sending photos', () => {
  it('a photo is on the shared list only after both its files arrived', async () => {
    const s = setup({ waiting: [photo('p1'), photo('p2')] });
    s.state.failAt = 1;
    await expect(s.send()).rejects.toThrow('offline');
    expect(s.lists.photos.get()).toEqual([]); expect(s.lists.waiting.get()).toHaveLength(2);
    s.state.failAt = -1; await s.send();
    expect(s.lists.photos.get().map(p => p.id)).toEqual(['p1', 'p2']); expect(s.lists.waiting.get()).toEqual([]);
    expect([...s.files.keys()].sort()).toEqual([pathOf('p1', 'small'), pathOf('p1', 'large'), pathOf('p2', 'small'), pathOf('p2', 'large')].sort());
  });
  it('what was deleted or changed while it was on its way is taken as it is now', async () => {
    const s = setup({ waiting: [photo('p1'), photo('p2')] });
    s.state.during = () => s.lists.waiting.set([photo('p2', { recipe: 'saved', main: 7 })]);
    await s.send();
    expect(s.lists.photos.get()).toEqual([photo('p2', { recipe: 'saved', main: 7 })]);
    expect([...s.files.keys()]).toEqual([pathOf('p2', 'large'), pathOf('p2', 'small')]); expect(s.lists.gone.get()).toEqual([]);
  });
  it('files that the device lost do not stop the others', async () => {
    const s = setup({ waiting: [photo('p1'), photo('p2')] });
    await s.send(async id => (id === 'p1' ? undefined : new ArrayBuffer(2)));
    expect(s.lists.photos.get().map(p => p.id)).toEqual(['p2']); expect(s.lists.waiting.get()).toEqual([]);
  });
  it('a deletion that did not get through is tried again', async () => {
    const s = setup({ gone: ['p1'] }); s.state.failAt = 1;
    await expect(s.send()).rejects.toThrow(); expect(s.lists.gone.get()).toEqual(['p1']);
    s.state.failAt = -1; await s.send(); expect(s.lists.gone.get()).toEqual([]);
  });
});

describe('the list of photos on two devices', () => {
  const merged = (base: Photo[], mine: Photo[], theirs: Photo[]) => (mergeStores({ photos: base }, { photos: mine }, { photos: theirs }).photos as Photo[]).map(p => `${p.id} ${p.main}`).sort();
  const a = photo('a'), b = photo('b');
  it('new ones from both stay, and the later choice counts', () => {
    expect(merged([a], [a, b], [a, photo('c')])).toEqual(['a 1', 'b 1', 'c 1']);
    expect(merged([a], [{ ...a, main: 5 }], [{ ...a, main: 9 }])).toEqual(['a 9']);
  });
  it('deleted is deleted, also when it was chosen elsewhere meanwhile', () => {
    expect(merged([a, b], [b], [{ ...a, main: 9 }, b])).toEqual(['b 1']);
    expect(merged([a, b], [{ ...a, main: 9 }, b], [b])).toEqual(['b 1']);
  });
});

describe('a photo', () => {
  it('keeps its proportions and is never blown up', () => {
    expect(fitInto(4032, 3024, 1600)).toEqual({ w: 1600, h: 1200 }); expect(fitInto(3024, 4032, 1600)).toEqual({ w: 1200, h: 1600 });
    expect(fitInto(300, 200, 1600)).toEqual({ w: 300, h: 200 }); expect(fitInto(9000, 3, 800)).toEqual({ w: 800, h: 1 });
  });
  it('the chosen one stands first, then the newest', () => {
    expect(inOrder([photo('a', { at: 1, main: 9 }), photo('b', { at: 2, main: 2 }), photo('c', { at: 3, main: 3 })]).map(p => p.id)).toEqual(['a', 'c', 'b']);
    expect(inOrder([])).toEqual([]);
  });
  it('a name that could lead elsewhere in the repository is no photo', () => {
    expect(isPhoto(photo('p-1a'))).toBe(true);
    for (const id of ['../kitchen', 'a/b', '', 'a?b']) expect(isPhoto(photo(id))).toBe(false);
    expect(isPhoto({ ...photo('a'), w: 0 })).toBe(false); expect(isPhoto(null)).toBe(false);
  });
});
