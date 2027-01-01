import { describe, expect, it, vi } from 'vitest';
import { mergeStores, same, SHARED, type Stores } from '../domain/sync';
import { BASICS } from '../domain/stock';
import { GitHubError, SyncError, type Cloud, type Shared } from '../github/client';

vi.stubGlobal('window', { addEventListener: () => {} });
const { syncOnce } = await import('./sync');

const HOUR = 3_600_000, NOW = Date.UTC(2026, 11, 31, 12);
type Mode = 'ok' | 'offline' | 'lost' | 'readonly' | 'stale';
/** One private repository, and what may go wrong on the way to it. */
function github() {
  const versions: Array<{ shared: Shared; sha: string }> = [];
  const state = { mode: 'ok' as Mode, before: null as null | (() => Promise<void> | void), writes: 0 };
  const cloud: Cloud = {
    async check() {},
    async read() {
      if (state.mode === 'offline') throw new GitHubError('offline');
      const seen = versions[versions.length - (state.mode === 'stale' ? 2 : 1)];
      return seen ? structuredClone(seen) : null;
    },
    async write(shared, sha) {
      const before = state.before; state.before = null; await before?.();
      if (state.mode === 'offline') throw new GitHubError('offline');
      if (state.mode === 'readonly') throw new GitHubError('permission');
      if ((versions.at(-1)?.sha ?? null) !== sha) throw new GitHubError('changed');
      versions.push({ shared: structuredClone(shared), sha: `v${versions.length}` }); state.writes++;
      if (state.mode === 'lost') { state.mode = 'ok'; throw new GitHubError('offline'); }
      return versions.at(-1)!.sha;
    },
  };
  return { cloud, state, versions, now: () => versions.at(-1)?.shared.stores };
}
function device(gh: ReturnType<typeof github>, clock = { at: NOW }) {
  const kept = new Map<string, string>();
  const disk = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  const told: string[] = [];
  const get = <T>(name: string) => JSON.parse(kept.get(SHARED[name]!.key) ?? 'null') as T ?? SHARED[name]!.start as T;
  return {
    kept, disk, told, get,
    set: (name: string, x: unknown) => { kept.set(SHARED[name]!.key, JSON.stringify(x)); },
    sync: (justSend = false) => syncOnce(disk, gh.cloud, k => told.push(k), { justSend, now: () => clock.at, wait: async () => {} }),
  };
}
const EMPTY = { recipes: [], own: [], done: {}, need: [] };
const item = (id: string, text = id) => ({ id, text });

describe('two devices', () => {
  it('meet for the first time: everything from both stays', async () => {
    const gh = github(), phone = device(gh), computer = device(gh);
    phone.set('loved', ['a', 'b']); phone.set('without', ['nuts']); phone.set('stock', [...BASICS.slice(1), 'chicken']);
    computer.set('loved', ['c', 'b']); computer.set('without', ['milk']); computer.set('eating', 'vegetarian');
    computer.set('notes', [{ id: 'n1', recipe: 'a', date: '2026-12-01', text: 'טוב' }]);
    await phone.sync(); await computer.sync(); await phone.sync();
    for (const d of [phone, computer]) {
      expect([...d.get<string[]>('loved')].sort()).toEqual(['a', 'b', 'c']);
      expect([...d.get<string[]>('without')].sort()).toEqual(['milk', 'nuts']);
      expect(d.get('eating')).toBe('vegetarian');
      expect(d.get('notes')).toHaveLength(1);
      // What the phone took off the shelves does not come back from a computer on which nothing was ever marked.
      expect(d.get('stock')).toContain('chicken'); expect(d.get('stock')).not.toContain(BASICS[0]);
    }
  });
  it('take off what was taken off, and add what was added', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('loved', ['x', 'y']); await a.sync(); await b.sync();
    a.set('loved', ['y']); b.set('loved', ['z', 'x', 'y']);
    await b.sync(); await a.sync(); await b.sync();
    expect(a.get('loved')).toEqual(['z', 'y']); expect(b.get('loved')).toEqual(['z', 'y']);
  });
  it('write on the same shopping list, and one of them finishes it', async () => {
    const gh = github(), shop = device(gh), home = device(gh);
    shop.set('shopping', { ...EMPTY, recipes: [{ id: 'soup', scale: 1 }], own: [item('1', 'חלב')], need: ['salt'] }); await shop.sync(); await home.sync();
    home.set('shopping', { ...home.get<object>('shopping'), own: [item('1', 'חלב'), item('2', 'לחם')], done: { 'own:1': 1, carrot: 3 } });
    shop.set('shopping', { ...shop.get<object>('shopping'), own: [item('1', 'חלב'), item('3', 'ביצים')] });
    await home.sync(); await shop.sync();
    expect(shop.get<{ own: Array<{ text: string }> }>('shopping').own.map(o => o.text)).toEqual(['חלב', 'לחם', 'ביצים']);
    expect(shop.get<{ done: object }>('shopping').done).toEqual({ 'own:1': 1, carrot: 3 });
    await home.sync();
    shop.set('shopping', EMPTY); await shop.sync();
    home.set('shopping', { ...home.get<{ own: object[]; done: object }>('shopping'), own: [...home.get<{ own: object[] }>('shopping').own, item('4', 'נרות')], done: { ...home.get<{ done: object }>('shopping').done, onion: 2 } });
    await home.sync(); await shop.sync();
    for (const d of [shop, home]) expect(d.get('shopping')).toEqual({ ...EMPTY, own: [item('4', 'נרות')] });
  });
  it('mark the same pot once, and keep the answer', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('cooked', [{ id: 's', at: NOW }]); b.set('cooked', [{ id: 's', at: NOW + HOUR, how: 'great' }, { id: 's', at: NOW - 30 * HOUR, how: 'good' }]);
    await a.sync(); await b.sync(); await a.sync();
    expect(a.get('cooked')).toEqual([{ id: 's', at: NOW, how: 'great' }, { id: 's', at: NOW - 30 * HOUR, how: 'good' }]);
    expect(b.get('cooked')).toEqual(a.get('cooked'));
  });
  it('do not agree on what is eaten: the stricter one', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('eating', 'vegetarian'); await a.sync(); await b.sync();
    a.set('eating', 'vegan'); b.set('eating', 'all'); await a.sync(); await b.sync(); await a.sync();
    expect([a.get('eating'), b.get('eating')]).toEqual(['vegan', 'vegan']);
    b.set('eating', 'all'); await b.sync(); await a.sync(); expect(a.get('eating')).toBe('all');
  });
});

describe('what may go wrong', () => {
  it('nothing new writes nothing', async () => {
    const gh = github(), a = device(gh);
    a.set('loved', ['x']); await a.sync(); await a.sync(); await a.sync(true);
    expect(gh.state.writes).toBe(1); expect(a.told).toEqual([]);
  });
  it('an answer that was lost does not bring back what was then taken off', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('loved', ['x']); await a.sync(); await b.sync();
    a.set('loved', ['y', 'x']); gh.state.mode = 'lost'; await expect(a.sync(true)).rejects.toThrow('offline');
    a.set('loved', ['x']);
    b.set('loved', ['z', 'x']); await b.sync(); await a.sync(); await b.sync();
    expect([...a.get<string[]>('loved')].sort()).toEqual(['x', 'z']); expect([...b.get<string[]>('loved')].sort()).toEqual(['x', 'z']);
  });
  it('a lost answer is known also after a whole shopping trip of somebody else', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('loved', ['x']); await a.sync(); await b.sync();
    a.set('loved', ['milk', 'x']); gh.state.mode = 'lost'; await expect(a.sync(true)).rejects.toThrow('offline'); gh.state.mode = 'ok';
    await b.sync(); b.set('loved', ['x']); await b.sync();
    for (let k = 0; k < 60; k++) { b.set('loved', [`n${k}`, 'x']); await b.sync(); }
    await a.sync(); await b.sync();
    expect(a.get<string[]>('loved')).not.toContain('milk'); expect(b.get<string[]>('loved')).not.toContain('milk');
  });
  it('the same list that was finished on two devices is once in the past', async () => {
    const gh = github(), a = device(gh), b = device(gh), list = { recipes: [{ id: 'r', scale: 1 }], own: [item('o', 'לחם')], need: [] };
    await a.sync(); await b.sync();
    a.set('pastLists', [{ at: NOW, ...list }]); b.set('pastLists', [{ at: NOW + 5000, ...list }, { at: NOW - 99 * HOUR, ...list }]);
    await a.sync(); await b.sync(); await a.sync();
    expect(a.get<Array<{ at: number }>>('pastLists').map(p => p.at)).toEqual([NOW + 5000, NOW - 99 * HOUR]); expect(b.get('pastLists')).toEqual(a.get('pastLists'));
  });
  it('the one that finished later syncs first: what is left belongs to the same list of the past', async () => {
    const gh = github(), a = device(gh), b = device(gh), list = { recipes: [{ id: 'r', scale: 1 }], own: [], need: [] };
    a.set('shopping', { ...EMPTY, recipes: list.recipes }); await a.sync(); await b.sync();
    const end = (d: typeof a, at: number) => { d.set('shopping', { ...EMPTY, own: [{ id: 'left-1', text: 'קמח', past: at }] }); d.set('pastLists', [{ at, ...list }]); };
    end(a, NOW); end(b, NOW + 5000); await b.sync(); await a.sync(); await b.sync();
    for (const d of [a, b]) { expect(d.get<typeof EMPTY>('shopping').own).toEqual([{ id: 'left-1', text: 'קמח', past: NOW + 5000 }]); expect(d.get<Array<{ at: number }>>('pastLists').map(p => p.at)).toEqual([NOW + 5000]); }
  });
  it('an old answer from GitHub undoes nothing', async () => {
    const gh = github(), clock = { at: NOW }, a = device(gh, clock);
    a.set('loved', ['x']); await a.sync(); a.set('loved', ['y', 'x']); await a.sync();
    gh.state.mode = 'stale'; await expect(a.sync()).rejects.toThrow('server'); expect(a.get('loved')).toEqual(['y', 'x']);
    // Somebody put an old version of the file back by hand: from then on it counts, and nothing is thrown away.
    clock.at += HOUR; gh.state.mode = 'ok'; gh.versions.push({ ...gh.versions[0]!, sha: 'by hand' });
    await a.sync(); expect(a.get('loved')).toEqual(['y', 'x']); expect(gh.now()!.loved).toEqual(['y', 'x']);
  });
  it('two at the same moment: the second one reads and joins', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('loved', ['x']); await a.sync(); await b.sync();
    a.set('loved', ['a', 'x']); b.set('loved', ['b', 'x']); gh.state.before = () => b.sync(true);
    await a.sync(true); await b.sync();
    expect([...b.get<string[]>('loved')].sort()).toEqual(['a', 'b', 'x']); expect(b.get('loved')).toEqual(gh.now()!.loved);
  });
  it('something marked while the answer is on its way is not lost', async () => {
    const gh = github(), a = device(gh);
    a.set('loved', ['x']); gh.state.before = () => a.set('loved', ['late', 'x']);
    await a.sync(); expect(a.get('loved')).toEqual(['late', 'x']);
    await a.sync(true); expect(gh.now()!.loved).toEqual(['late', 'x']);
  });
  it('a repository that was deleted is filled again', async () => {
    const gh = github(), a = device(gh), b = device(gh);
    a.set('loved', ['x']); await a.sync(); await b.sync(); gh.versions.length = 0;
    await b.sync(); await a.sync(); expect(a.get('loved')).toEqual(['x']); expect(gh.now()!.loved).toEqual(['x']);
  });
  it('damage on one device does not empty the others', async () => {
    const gh = github(), a = device(gh);
    a.set('loved', ['x']); a.set('stock', ['chicken']); await a.sync();
    a.kept.set('secret-recipe:loved', '["x'); a.kept.delete('secret-recipe:stock'); await a.sync();
    expect(a.get('loved')).toEqual(['x']); expect(a.get('stock')).toEqual(['chicken']); expect(gh.now()!.loved).toEqual(['x']);
  });
  it('a file that cannot be read is not written over', async () => {
    const gh = github(), a = device(gh); a.set('loved', ['x']);
    gh.versions.push({ shared: { rev: 1, marks: [], stores: { loved: 'junk' } }, sha: 'v' });
    await expect(a.sync()).rejects.toBeInstanceOf(SyncError); expect(gh.state.writes).toBe(0); expect(a.get('loved')).toEqual(['x']);
  });
  it('passes on what only a newer version of the app knows', async () => {
    const gh = github(), a = device(gh);
    gh.versions.push({ shared: { rev: 1, marks: [], stores: { plans: { monday: 'soup' }, stock: ['chicken', 'dragonfruit'], without: ['moonlight'] } }, sha: 'v' });
    await a.sync(); a.set('stock', ['chicken', 'carrot']); a.set('without', []); await a.sync();
    expect(gh.now()).toMatchObject({ plans: { monday: 'soup' }, stock: ['chicken', 'dragonfruit', 'carrot'], without: ['moonlight'] });
  });
  it('a full device says so, and tries the same thing again', async () => {
    const gh = github(), a = device(gh), b = device(gh); a.set('loved', ['x']); await a.sync();
    const { setItem } = b.disk; b.disk.setItem = () => { throw new Error('full'); };
    await expect(b.sync()).rejects.toThrow('storage'); b.disk.setItem = setItem;
    await b.sync(); expect(b.get('loved')).toEqual(['x']); expect(gh.now()!.loved).toEqual(['x']);
  });
  it('never sends the key', async () => {
    const gh = github(), a = device(gh); a.kept.set('secret-recipe:key', JSON.stringify('github_pat_secret')); a.set('loved', ['x']); await a.sync();
    expect(JSON.stringify(gh.versions)).not.toContain('github_pat');
    expect(Object.values(SHARED).map(k => k.key)).not.toContain('secret-recipe:key');
  });
});

/** Repeatable chance. */
function chance(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

it('three devices, many days, a bad connection: they end up the same, and what was done last to each thing is what stays', async () => {
  for (let seed = 1; seed <= 150; seed++) {
    const r = chance(seed), pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
    const gh = github(), clock = { at: NOW }, devices = [device(gh, clock), device(gh, clock), device(gh, clock)];
    // Every thing belongs to one device, so it is known what has to come out.
    const loved = new Set<string>(), own = new Set<string>();
    for (let step = 0; step < 60; step++) {
      clock.at += 60_000;
      const k = Math.floor(r() * 3), d = devices[k]!, id = `${k}-${Math.floor(r() * 5)}`;
      if (r() < 0.5) {
        const has = d.get<string[]>('loved').includes(id);
        d.set('loved', has ? d.get<string[]>('loved').filter(x => x !== id) : [id, ...d.get<string[]>('loved')]); if (has) loved.delete(id); else loved.add(id);
      } else {
        const list = d.get<{ own: Array<{ id: string }> }>('shopping'), has = list.own.some(o => o.id === id);
        d.set('shopping', { ...list, own: has ? list.own.filter(o => o.id !== id) : [...list.own, item(id)] }); if (has) own.delete(id); else own.add(id);
      }
      if (r() < 0.6) { gh.state.mode = pick<Mode>(['ok', 'ok', 'ok', 'offline', 'lost']); await pick(devices).sync(r() < 0.5).catch(() => {}); gh.state.mode = 'ok'; }
    }
    for (let round = 0; round < 2; round++) for (const d of devices) await d.sync();
    for (const d of devices) {
      expect([...d.get<string[]>('loved')].sort(), `seed ${seed}`).toEqual([...loved].sort());
      expect(d.get<{ own: Array<{ id: string }> }>('shopping').own.map(o => o.id).sort(), `seed ${seed}`).toEqual([...own].sort());
      expect(d.get('loved')).toEqual(gh.now()!.loved);
    }
  }
});

it('joining twice is the same as joining once, for everything that is shared', () => {
  const mine: Stores = { loved: ['b', 'a'], cooked: [{ id: 'a', at: NOW, how: 'good' }], opened: [{ id: 'a', at: 5 }], shopping: { ...EMPTY, own: [item('1')] }, useFirst: { ids: ['chicken'], at: 3 }, onlyFit: true, improvised: [{ id: 'mix-1', at: NOW }] };
  const theirs: Stores = { loved: ['c', 'a'], cooked: [{ id: 'a', at: NOW - HOUR }], opened: [{ id: 'a', at: 9 }, { id: 'b', at: 7 }], shopping: { ...EMPTY, own: [item('2')] }, useFirst: { ids: ['milk'], at: 8 }, pastLists: [{ at: 4, recipes: [], own: [], need: [] }] };
  const once = mergeStores(null, mine, theirs);
  expect(same(mergeStores(theirs, once, theirs), once)).toBe(true);
  expect(same(mergeStores(once, once, once), once)).toBe(true);
  expect(once).toMatchObject({ opened: [{ id: 'a', at: 9 }, { id: 'b', at: 7 }], useFirst: { ids: ['milk'] }, onlyFit: true, cooked: [{ id: 'a', at: NOW - HOUR, how: 'good' }] });
});
