import { afterAll, expect, it, vi } from 'vitest';

afterAll(() => vi.unstubAllGlobals());
it('ticks of recipes that left the list do not wait for the next one', async () => {
  const kept = { recipes: [], own: [{ id: 'a', text: 'נייר' }], done: { 'own:a': 1, butter: 200 }, need: ['salt'] };
  const store = new Map([['secret-recipe:shopping', JSON.stringify(kept)]]);
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } });
  const { addOwn, finish } = await import('./shopping');
  addOwn('סבון');
  const now = JSON.parse(store.get('secret-recipe:shopping')!) as typeof kept;
  expect(now.done).toEqual({ 'own:a': 1 }); expect(now.need).toEqual([]); expect(now.own.map(o => o.text)).toContain('סבון');
  // What is left keeps its name, so that two devices that finish the same list do not write it twice.
  const row = (key: string, name: string) => ({ key, name, amount: '', department: 'other' as const, stock: null, total: 1, from: [] });
  const left = () => (JSON.parse(store.get('secret-recipe:shopping')!) as typeof kept).own.map(o => o.id);
  finish([], [row('flour', 'קמח'), row('own:a', 'נייר')], true);
  const [paper, flour] = left(); expect(paper).toBe('a'); expect(flour).toMatch(/^left-/);
  finish([], [row('flour', 'קמח'), row(`own:${flour}`, 'קמח'), row('own:a', 'נייר')], true);
  expect(new Set(left()).size).toBe(3); expect(left()).toContain(flour);
});
