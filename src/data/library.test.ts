import { afterAll, expect, it, vi } from 'vitest';

afterAll(() => vi.unstubAllGlobals());
it('what a newer version of the app wrote is kept, although it cannot be read here', async () => {
  const newer = { id: 'own-new', path: 'src/data/recipes/own-new.json', recipe: { id: 'own-new', title: 'חדש', somethingNew: 1 }, before: null, sha: null, state: 'waiting' };
  const store = new Map([['secret-recipe:changes', JSON.stringify([newer])]]);
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } });
  const { addNote, findRecipe, getLibrary } = await import('./library');
  expect(getLibrary().changes).toEqual([]);
  addNote(findRecipe('savta-challah')!, 'פחות סוכר');
  const kept = JSON.parse(store.get('secret-recipe:changes')!) as Array<{ id: string }>;
  expect(kept.map(c => c.id).sort()).toEqual(['own-new', 'savta-challah']); expect(kept.find(c => c.id === 'own-new')).toEqual(newer);
  expect(getLibrary().changes.map(c => c.id)).toEqual(['savta-challah']);
});
