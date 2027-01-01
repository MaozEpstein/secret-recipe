import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { TEMPLATES } from '../mix/templates';
import { mixId, recipeOfId } from '../mix/mix';
import { choose, diceOf } from '../mix/choose';
import { SHELVES } from '../stock';
import { recipeSchema, rootOf, type Recipe } from '../recipe';
import { buildRecipe, toForm } from '../form';
import { changesOf, fitted, offersOf } from './adapt';
import type { DirectionId, Level, Picks } from './directions';
import { dishOf } from './dish';
import { troublesFor } from '../rescue';
import { substitutesFor } from '../substitutes';

/* A version that was kept has an id of its own, and is still the dish that it was. All of it by the functions that really save. */

const store = new Map<string, string>();
let lib: typeof import('../../data/library'), saveFit: typeof import('../../data/saveFit').saveFit, saveMix: typeof import('../../data/saveMix').saveMix;
beforeAll(async () => {
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } });
  [lib, { saveFit }, { saveMix }] = [await import('../../data/library'), await import('../../data/saveFit'), await import('../../data/saveMix')];
});
afterAll(() => vi.unstubAllGlobals());

const book = (id: string) => lib.findRecipe(id)!;
const keep = (r: Recipe, ...picks: Array<[DirectionId, Level]>) => lib.findRecipe(saveFit(fitted(r, { picks, off: [] }))!)!;
const all = new Set(SHELVES.flatMap(s => s.items.map(i => i.id)));
const mixes = TEMPLATES.flatMap(t => [3, 9, 21].map(k => recipeOfId(mixId(t, choose(t, all, diceOf(t.id, k))))!));
const offers = (r: Recipe) => [...offersOf(r)].flatMap(([id, o]) => o.levels.map((_, k) => [id, (k + 1) as Level] as const));
const texts = (r: Recipe) => r.steps.map(s => `${s.short} ${s.detailed ?? ''}`).join(' ');

describe('a version that was kept', () => {
  test('is helped, and has substitutes, like the improvised dish that it was', () => {
    for (const m of mixes) {
      const kept: Recipe = { ...m, id: 'own-kept', root: m.id };
      expect(troublesFor(kept).map(t => t.id), m.id).toEqual(troublesFor(m).map(t => t.id));
      for (const i of m.parts.flatMap(p => p.ingredients)) expect(substitutesFor(i, kept, 1), `${m.id} ${i.name}`).toEqual(substitutesFor(i, m, 1));
    }
  });
  test('knows what it was made of, also when it is adapted and kept again', () => {
    const once = keep(book('savta-beef-goulash'), ['hot', 1]), twice = keep(once, ['sour', 1]);
    expect(once.id).toMatch(/^own-/); expect(twice.id).not.toBe(once.id);
    expect([once, twice].map(rootOf)).toEqual(['savta-beef-goulash', 'savta-beef-goulash']);
    for (const r of [once, twice]) { expect(recipeSchema.safeParse(JSON.parse(JSON.stringify(r))).success).toBe(true); expect(dishOf(r)).toMatchObject({ kind: 'stew', typed: false, kept: true }); }
  });

  test('is not offered what its own dish refuses', () => {
    // A roll has no muffins, fish balls no sauce, and fish roe loses its foam with half of the oil.
    const has = (id: string, ...picks: Array<[DirectionId, Level]>) => [...offersOf(keep(book(id), ...picks)).keys()];
    const same = (id: string, ...picks: Array<[DirectionId, Level]>) => { const was = [...offersOf(book(id)).keys()], more = has(id, ...picks).filter(x => !was.includes(x)); expect(more, id).toEqual([]); };
    for (const id of ['savta-mocha-roll', 'savta-birthday-cake', 'savta-soup-dumplings', 'savta-ikra', 'savta-kreplach', 'savta-naftali-cake', 'savta-gefilte-fish']) { const first = offers(book(id))[0]; if (first) same(id, [first[0], first[1]]); }
    expect(has('savta-mocha-roll', ['strong', 1])).not.toContain('quick');
  });

  test('an improvised dish stays what it is', () => {
    for (const m of mixes) { const r = lib.findRecipe(saveMix(m)!)!; expect(r.id).toMatch(/^own-/); expect([dishOf(r).kind, dishOf(r).mix], m.id).toEqual([dishOf(m).kind, dishOf(m).mix]); expect([...offersOf(r).keys()].filter(x => !offersOf(m).has(x)), m.id).toEqual([]); }
  });

  test('every direction still makes a proper recipe, and nothing is told twice', () => {
    const wrong: string[] = [];
    for (const r of [...lib.getLibrary().recipes.filter(x => x.id.startsWith('own-')), keep(book('savta-falafel'), ['fat', 2]), keep(book('savta-lecho'), ['thick', 1]), keep(book('savta-date-rolls'), ['crisp', 1]), keep(book('savta-friday-cheese'), ['thick', 1])]) for (const [id, level] of offers(r)) {
      const c = changesOf(r, { picks: [[id, level]], off: [] })!, at = `${r.title} ${id}${level}`;
      if (!recipeSchema.safeParse(c.recipe).success) wrong.push(`${at}: not a recipe`);
      for (const s of c.recipe.steps) { const said = s.short.split(/(?<=\.) /).filter(x => x.length > 14); if (new Set(said).size < said.length) wrong.push(`${at}: ${s.short}`); }
      for (const e of c.rows) if (e.set && r.parts.some(p => p.ingredients.some(i => i.id === e.set!.id && i.unit === (e.set!.unit ?? i.unit) && i.amount === e.set!.to))) wrong.push(`${at}: the same amount of ${e.set.id}`);
    }
    expect(wrong).toEqual([]);
  });

  test('muffins that were kept are muffins, whichever came first', () => {
    const r = book('savta-orange-cake'), syrup = (x: Recipe, id: DirectionId) => texts(changesOf(x, { picks: [[id, 1]], off: [] })!.recipe);
    for (const t of [syrup(keep(r, ['quick', 1]), 'moist'), syrup(keep(r, ['moist', 1]), 'quick')]) { expect(t).toContain('על המאפינס החמים'); expect(t).not.toMatch(/על העוגה|לחלק בין התבניות/); }
  });

  test('a recipe without a root is what its own id says', () => {
    const { root: _, ...old } = keep(book('savta-beef-goulash'), ['strong', 1]);
    expect(rootOf(old)).toBe(old.id); expect(recipeSchema.safeParse(old).success).toBe(true);
    expect(() => offersOf(old)).not.toThrow(); expect(dishOf(old).kept).toBe(false);
    expect(rootOf({ id: 'savta-pizza--fit-hot1' })).toBe('savta-pizza');
  });
});

describe('a kept version that was edited', () => {
  const edit = (r: Recipe, change: (f: ReturnType<typeof toForm>) => void) => { const form = toForm(r); change(form); return buildRecipe(form, { id: r.id, original: r, book: lib.getLibrary().recipes }).recipe; };

  test('keeps its root through the form, until it is mostly another dish', () => {
    const r = keep(book('savta-ikra'), ['hot', 1]), named = edit(r, f => { f.title = 'איקרה של החג'; });
    expect(named!.root).toBe('savta-ikra');
    const other = edit(r, f => { f.category = f.category === 'cakes' ? 'soups' : 'cakes'; });
    if (other) expect(other.root).toBeUndefined();
  });

  test('with steps and ingredients that are gone, nothing breaks', () => {
    const wrong: string[] = [];
    for (const base of lib.getLibrary().recipes.filter(r => !r.id.startsWith('own-'))) {
      const r = { ...base, id: `own-cut-${base.id}`, root: base.id };
      // One step out, then one ingredient out with every sentence that names it, then all the steps under other names.
      const cut = [...r.steps.map(s => ({ ...r, steps: r.steps.filter(x => x !== s) })), ...r.parts.flatMap(p => p.ingredients).map(i => ({ ...r, parts: r.parts.map(p => ({ ...p, ingredients: p.ingredients.filter(x => x !== i) })).filter(p => p.ingredients.length), steps: r.steps.map(s => ({ ...s, short: s.short.split(`{${i.id}}`).join('זה'), ...(s.detailed && { detailed: s.detailed.split(`{${i.id}}`).join('זה') }) })) })), { ...r, steps: r.steps.map((s, k) => ({ ...s, id: `q${k}` })) }].filter(x => x.steps.length && x.parts.length);
      for (const x of cut as Recipe[]) try { for (const [id, level] of offers(x)) { const c = changesOf(x, { picks: [[id, level]] as Picks, off: [] }); if (!c) continue; const ids = new Set(c.recipe.parts.flatMap(p => p.ingredients.map(i => i.id))), bad = [...texts(c.recipe).matchAll(/\{([a-z0-9]+)[}:?]/g)].map(m => m[1]!).find(m => m !== 'time' && !ids.has(m) && !texts(x).includes(`{${m}`)); if (bad) wrong.push(`${base.title} ${id}${level}: ${bad}`); } } catch (e) { wrong.push(`${base.title}: ${String(e)}`); }
    }
    expect([...new Set(wrong)]).toEqual([]);
  }, 120_000);
});
