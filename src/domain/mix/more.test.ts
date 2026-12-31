import { describe, expect, it } from 'vitest';
import { changesOf, fitted, offersOf } from '../adapt/adapt';
import type { DirectionId } from '../adapt/directions';
import { understand } from '../ask';
import { breaksDiet, containsOf, type DietId } from '../diet';
import { offers } from '../instead';
import type { Recipe } from '../recipe';
import { troublesFor } from '../rescue';
import { NO_FILTER } from '../search';
import { BASICS, readList, STOCK } from '../stock';
import { choose, diceOf, NO_LIMITS, suggestions, surpriseEvening } from './choose';
import { mixId, mixRecipe, recipeOfId, swapIn, templateOf, toggle, type Picks } from './mix';
import { MORE } from './more';

const everything = new Set(STOCK.map(i => i.id));
const home = (...ids: string[]) => new Set([...BASICS, ...ids]);
const T = (id: string) => templateOf(id)!;
const things = (r: Recipe) => r.parts.flatMap(p => p.ingredients);
const by = (r: Recipe, id: string) => things(r).find(i => i.id === id);
const read = (r: Recipe) => r.steps.map(s => `${s.short} ${s.detailed} ${s.doneWhen}`).join(' ');
/** A hundred dishes of a template, from a full kitchen. */
const many = (id: string) => [...new Map(Array.from({ length: 100 }, (_, k) => mixRecipe(T(id), choose(T(id), everything, diceOf(id, k)))).map(r => [r.id, r])).values()];
/** Every dish of a template with these picks, whatever else is in it. */
const withPick = (id: string, slot: string, option: string) => many(id).map(r => r.id).map(x => { const t = T(id), p = Object.fromEntries(t.slots.map(s => [s.id, (new RegExp(`--${s.id}-([a-z0-9-]+?)(?=--|$)`).exec(x)?.[1] ?? '').split('-').filter(Boolean)])) as Picks; return p[slot]?.includes(option) ? recipeOfId(x)! : recipeOfId(mixId(t, toggle(t, p, slot, option)))!; });

describe('the usual proportions', () => {
  it('pancake: for two cups of flour, two eggs and three spoons of powder; without eggs there is more powder', () => {
    for (const r of withPick('pancake', 'flour', 'flour')) {
      const eggs = by(r, 'eggs');
      expect(by(r, 'flour')).toMatchObject({ amount: 2, unit: 'cup' });
      expect(by(r, 'powder')!.amount, r.id).toBe(eggs ? 3 : 4);
      if (eggs) expect(eggs.amount).toBe(2); else expect(by(r, 'vinegar'), r.id).toBeDefined();
    }
  });
  it('pancake of ground almonds: only eggs hold it, and the liquid is little', () => {
    for (const r of withPick('pancake', 'flour', 'groundalmonds')) {
      expect(by(r, 'flour')!.name, r.id).toBe('שקדים טחונים'); expect(by(r, 'eggs')!.amount, r.id).toBeGreaterThan(2);
      expect(by(r, 'liquid')!.amount! + (by(r, 'water')?.amount ?? 0), r.id).toBeLessThanOrEqual(0.5);
      expect(containsOf(r).has('gluten'), r.title).toBe(false); expect(r.title).toContain('שקדים');
      expect(offersOf(r).has('noeggs') || offersOf(r).has('nonuts'), r.title).toBe(false);
    }
  });
  it('almond cake: only almonds hold it, with no flour and no bread crumbs', () => {
    for (const r of many('almondcake')) {
      expect(containsOf(r).has('gluten'), r.title).toBe(false);
      expect(things(r).some(i => /קמח/.test(i.name) && !/שקדים/.test(i.name)), r.title).toBe(false);
      expect(by(r, 'eggs')!.amount! * 50 / (by(r, 'almonds')!.amount! * 100), r.title).toBeGreaterThan(0.6);
    }
  });
  it('schnitzel: chicken is done when nothing is pink, and is never washed down with milk', () => {
    for (const r of withPick('schnitzel', 'main', 'chickenbreast')) { expect(read(r), r.title).toMatch(/ורוד/); expect(containsOf(r).has('milk'), r.title).toBe(false); }
  });
});

describe('for whoever cannot eat something', () => {
  const asks: Array<[string, DietId[]]> = [['toast', ['milk']], ['toast', ['eggs']], ['ptitim', ['milk']], ['schnitzel', ['eggs']], ['schnitzel', ['gluten']], ['pancake', ['eggs']], ['pancake', ['gluten', 'milk']], ['pancake', ['eggs', 'milk']], ['almondcake', ['gluten']], ['almondcake', ['milk']]];
  it.each(asks)('%s without %s', (id, diets) => {
    const found = suggestions(everything, {}, { limits: { ...NO_LIMITS, diets } }).find(s => s.template.id === id);
    expect(found, id).toBeDefined();
    for (const i of things(found!.recipe)) expect(breaksDiet(i.name, diets), i.name).toBe(false);
  });
  it('ground almonds are never just left out: with no flour there is nothing else', () => {
    for (const r of many('almondcake')) expect(offersOf(r).has('nonuts'), r.title).toBe(false);
  });
  it('each change for an allergy leaves nothing of it', () => {
    const ways: Array<[DirectionId, DietId]> = [['nogluten', 'gluten'], ['noeggs', 'eggs'], ['nomilk', 'milk']];
    for (const t of MORE) for (const r of many(t.id).slice(0, 40)) for (const [way, diet] of ways) {
      if (!offersOf(r).has(way)) continue;
      const wanted = { picks: [[way, 1] as const], off: [] };
      expect(changesOf(r, wanted), `${r.title} ${way}`).not.toBeNull();
      for (const i of things(fitted(r, wanted))) expect(breaksDiet(i.name, [diet]), `${r.title} ${way}: ${i.name}`).toBe(false);
    }
  });
});

describe('what is offered', () => {
  it('sweet things are not dinner', () => {
    for (let k = 0; k < 25; k++) expect(surpriseEvening(everything, [], {}, diceOf('evening', k))?.recipe.category).not.toBe('cakes');
    const kitchen = home('flour', 'eggs', 'milk', 'sugar', 'bakingpowder', 'banana', 'groundalmonds', 'pasta', 'crushedtomatoes', 'garlic', 'onion', 'zucchini');
    expect(suggestions(kitchen)[0]!.recipe.category).not.toBe('cakes');
  });
  it('a savoury filling turns a sweet pancake into a savoury one', () => {
    const t = T('pancake'), sweet: Picks = { style: ['sweet'], add: ['banana'], taste: ['cinnamon'], flour: ['flour'], egg: ['egg'], liquid: ['milk'], top: ['silan'] };
    const next = swapIn(t, sweet, 'add', 'zucchini', everything);
    expect(next.style).toEqual(['savory']); expect(next.add).toContain('zucchini'); expect(next.add).not.toContain('banana');
    const r = mixRecipe(t, next);
    expect(r.title).toContain('מלוח'); expect(things(r).some(i => /סילאן|קינמון|בננ/.test(i.name)), r.title).toBe(false);
  });
  it.each([['טוסט', 'toast'], ['כריך חם', 'toast'], ['פנקייק', 'pancake'], ['פנקייקים בלי ביצים', 'pancake'], ['שניצל בלי ביצים', 'schnitzel'], ['שניצל ללא גלוטן', 'schnitzel'], ['נאגטס', 'schnitzel'], ['פתיתים', 'ptitim'], ['פנקייק בלי גלוטן', 'pancake'], ['עוגה בלי גלוטן', 'almondcake'], ['עוגת שקדים', 'almondcake']])('looking for %s', (text, id) => {
    const found = offers({ ...NO_FILTER, text }, null), diets = understand(text).diets;
    expect(found.map(o => o.template.id)).toContain(id);
    for (const o of found) for (const i of things(o.recipe)) expect(breaksDiet(i.name, diets), `${o.recipe.title}: ${i.name}`).toBe(false);
  });
  it('a written list knows the two new things', () => expect(readList('שקדים טחונים, קורנפלקס, שקדים')).toEqual(expect.arrayContaining(['groundalmonds', 'cornflakes', 'almonds'])));
});

describe('when something goes wrong', () => {
  const said = (r: Recipe) => troublesFor(r).map(t => t.id);
  it.each(MORE.map(t => t.id))('%s: advice of its own comes first', id => {
    for (const r of many(id)) { const list = said(r); expect(list.length, r.id).toBeGreaterThan(1); expect(troublesFor(r)[0]!.mix, r.id).toContain(id); expect(new Set(troublesFor(r).map(t => t.name)).size, `${r.id}: ${list}`).toBe(list.length); }
  });
  it('nothing about a pot or a dough where there is none', () => {
    for (const id of ['toast', 'schnitzel', 'pancake']) for (const r of many(id)) for (const t of ['thin', 'thick', 'burnt', 'sticky', 'norise', 'sunk', 'brown', 'lumps', 'rice']) expect(said(r), r.id).not.toContain(t);
    for (const r of many('ptitim')) expect(said(r)).not.toContain('thin');
  });
  it('melting only where something melts', () => {
    for (const r of many('toast')) expect(said(r).includes('breadfirst'), r.title).toBe(things(r).some(i => /צהובה|מוצרלה/.test(i.name)));
  });
});
