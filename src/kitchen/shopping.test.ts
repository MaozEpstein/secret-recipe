import { afterAll, expect, it, vi } from 'vitest';

afterAll(() => vi.unstubAllGlobals());
it('ticks of recipes that left the list do not wait for the next one', async () => {
  const kept = { recipes: [], own: [{ id: 'a', text: 'נייר' }], done: { 'own:a': 1, butter: 200 }, need: ['salt'] };
  const store = new Map([['secret-recipe:shopping', JSON.stringify(kept)]]);
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } });
  const { addOwn } = await import('./shopping');
  addOwn('סבון');
  const now = JSON.parse(store.get('secret-recipe:shopping')!) as typeof kept;
  expect(now.done).toEqual({ 'own:a': 1 }); expect(now.need).toEqual([]); expect(now.own.map(o => o.text)).toContain('סבון');
});
