import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { recipes } from '../data';
import { lovedRecipes } from '../screens/lovedRecipes';
import { search, NO_FILTER, isFiltering, summary } from '../domain/search';
import { mixId, recipeOfId } from '../domain/mix/mix';
import { TEMPLATES } from '../domain/mix/templates';

const store = new Map<string, string>();
let full = false;
beforeEach(() => {
  store.clear(); full = false; vi.resetModules(); vi.useFakeTimers({ now: new Date(2026, 11, 31, 19) });
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); store.set(k, v); } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const HOUR = 3_600_000, ID = 'savta-beef-goulash';
const load = () => import('./cooked');

it('counts one evening once, and the next day again', async () => {
  const c = await load();
  c.markCooked(ID); vi.advanceTimersByTime(2 * HOUR); c.markCooked(ID);
  expect(c.cookedLog()).toHaveLength(1);
  vi.advanceTimersByTime(20 * HOUR); c.markCooked(ID);
  expect(c.cookedLog()).toHaveLength(2);
  expect(c.cookedLog()[0]!.at).toBeGreaterThan(c.cookedLog()[1]!.at);
});
it('changes an answer, takes it back, and forgets the whole time', async () => {
  const c = await load(), made = c.markCooked(ID);
  c.answerHow(made, 'good'); expect(c.cookedLog()[0]!.how).toBe('good');
  c.answerHow(made, 'great'); expect(c.saidOf(c.cookedLog()[0]!)).toBe('יצא מצוין');
  c.answerHow(made, 'great'); expect(c.cookedLog()).toEqual([made]);
  expect(c.wasCooked(ID)).toBe(true);
  c.dropCooked(made); expect(c.wasCooked(ID)).toBe(false);
});
it('is there after the app was closed, and reads past what is broken', async () => {
  (await load()).answerHow((await load()).markCooked(ID), 'change');
  vi.resetModules();
  expect((await load()).cookedLog()).toEqual([{ id: ID, at: Date.now(), how: 'change' }]);
  for (const junk of ['junk', '{"a":1}', 'null', '[null,1,{"id":3,"at":1},{"id":"x"}]']) { store.set('secret-recipe:cooked', junk); store.set('secret-recipe:loved', junk); store.set('secret-recipe:own-notes', junk); vi.resetModules(); expect((await load()).cookedLog()).toEqual([]); expect((await import('./loved')).lovedIds()).toEqual([]); }
  store.set('secret-recipe:cooked', JSON.stringify([{ id: 'a', at: 1, how: 'awful' }, { id: 'b', at: 2, how: 'good' }])); vi.resetModules();
  expect((await load()).cookedLog()).toEqual([{ id: 'b', at: 2, how: 'good' }, { id: 'a', at: 1 }]);
});
it('does not grow for ever', async () => {
  const c = await load();
  for (let i = 0; i < 520; i++) c.markCooked(`r${i}`);
  expect(c.cookedLog()).toHaveLength(500); expect(c.cookedLog()[0]!.id).toBe('r519');
});
it('all of it follows a dish that was saved, also a note that was still being written', async () => {
  const c = await load(), l = await import('./loved'), { renameDish } = await import('./rename');
  l.toggleLoved('mix-x'); l.toggleLoved(ID); c.markCooked('mix-x'); c.addOwnNote('mix-x', ' פחות מלח ');
  renameDish('mix-x', 'own-1');
  expect(l.lovedIds()).toEqual([ID, 'own-1']); expect(c.wasCooked('own-1')).toBe(true); expect(c.wasCooked('mix-x')).toBe(false);
  c.addOwnNote('mix-x', 'עוד לימון');
  const notes = JSON.parse(store.get('secret-recipe:own-notes')!) as Array<{ recipe: string; text: string }>;
  expect(notes.map(n => [n.recipe, n.text])).toEqual([['own-1', 'פחות מלח'], ['own-1', 'עוד לימון']]);
});
it('says when there is no room for a note', async () => {
  const c = await load(); expect(c.addOwnNote(ID, 'א')).toBe(true); full = true; expect(c.addOwnNote(ID, 'ב')).toBe(false);
});
it('a saved dish that was really made does not say that it was not tried', async () => {
  const [{ fitted, readFit, fitOf }, { saveFit }, { getLibrary }] = [await import('../domain/adapt/adapt'), await import('../data/saveFit'), await import('../data/library')], c = await load();
  const make = (fit: string) => { const base = getLibrary().recipes.find(r => r.id === ID)!, made = fitted(base, readFit(`${ID}--fit-${fit}`)!.wanted); expect(fitOf(made)).toBeTruthy(); return made; };
  const hot = make('hot2'), sour = make('sour1');
  c.markCooked(hot.id);
  const story = (id: string | null) => getLibrary().recipes.find(r => r.id === id)!.source.story;
  expect(story(saveFit(hot))).toContain('כבר הוכנו במטבח'); expect(story(saveFit(sour))).toContain('עוד לא נוסו');
});

it('hearts are found in the book, among the improvised and the adapted, and searched in', async () => {
  const made = recipeOfId(mixId(TEMPLATES[0]!, {}))!;
  const ids = new Set([ID, `${ID}--fit-hot2`, 'was-deleted', made.id]);
  const { recipes: loved, about } = lovedRecipes(recipes, ids);
  expect(loved.map(r => r.id)).toEqual([ID, `${ID}--fit-hot2`, made.id]);
  expect(about.get(`${ID}--fit-hot2`)).toBe('מותאם: הרבה יותר חריף'); expect(about.has(ID)).toBe(false);
  // Each stands by itself, so that none hides behind another.
  expect(search(loved, { ...NO_FILTER, loved: true })).toHaveLength(loved.length);
  expect(search(loved, { ...NO_FILTER, loved: true, text: 'גולש' })).toHaveLength(2);
  expect(isFiltering({ ...NO_FILTER, loved: true })).toBe(true);
  expect(summary({ ...NO_FILTER, loved: true }).map(s => s.label)).toEqual(['מועדפים']);
});
