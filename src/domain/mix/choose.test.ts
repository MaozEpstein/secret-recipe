import { describe, expect, it } from 'vitest';
import { containsOf, DIETS } from '../diet';
import { ANYTHING, BASICS, SPOILS, stockItem } from '../stock';
import { choose, couple, diceOf, fitsLimits, goesWith, hints, mended, NO_LIMITS, suggestions, surprise, surpriseEvening, swapsFor, unusual, urgentIn, type Limits } from './choose';
import { changeText, clash, isHome, lacking, mixId, mixRecipe, pushedOut, readMix, swapIn, TEMPLATES, templateOf, weight, type Picks } from './mix';

const FAMILY = new Set([...BASICS, 'chickenbreast', 'ground', 'eggs', 'onion', 'carrot', 'potato', 'zucchini', 'pepper', 'tomato', 'cucumber', 'rice', 'pasta', 'flour', 'sugar', 'oliveoil', 'paprika', 'cumin', 'turmeric', 'soy', 'honey', 'garlic', 'lemon', 'crushedtomatoes', 'tomatopaste', 'yellowcheese', 'cottage', 'bakingpowder', 'parsley', 'milk', 'breadcrumbs']);
const seeded = (seed: string) => { let k = 0; return () => diceOf(seed, k++)(); };
const titles = (l: ReturnType<typeof suggestions>) => l.map(s => s.recipe.title);

describe('the ideas of an evening', () => {
  it('stay the same all evening, and are others the next one', () => {
    expect(titles(suggestions(FAMILY, { evening: 5 }))).toEqual(titles(suggestions(FAMILY, { evening: 5 })));
    const evenings = [1, 2, 3, 4, 5, 6].map(evening => titles(suggestions(FAMILY, { evening })).join());
    expect(new Set(evenings).size).toBeGreaterThan(4);
  });
  it('do not repeat what was made lately', () => {
    const first = suggestions(FAMILY, { evening: 5 })[0]!, next = suggestions(FAMILY, { evening: 5, past: [first.recipe.id] });
    expect(next.map(s => s.recipe.id)).not.toContain(first.recipe.id);
  });
  it('begin with what can be made, and a cake is not dinner', () => {
    for (let evening = 0; evening < 12; evening++) {
      const list = suggestions(FAMILY, { evening }), ready = list.map(s => s.missing.length === 0);
      expect(ready).toEqual([...ready].sort((a, b) => Number(b) - Number(a)));
      expect(list[0]!.template.id).not.toBe('cake');
    }
  });
  it('never choose what is hot or odd by themselves', () => {
    for (let evening = 0; evening < 12; evening++) for (const { template: t, picks } of suggestions(FAMILY, { evening })) {
      expect(picks.hot ?? [], mixId(t, picks)).toEqual([]);
      expect(unusual(t, picks), mixId(t, picks)).toBeNull();
    }
  });
});

describe('what limits the evening', () => {
  const limits: Limits[] = [{ diets: [], minutes: 20 }, { diets: [], minutes: 30 }, { diets: [], oneVessel: true }, { diets: [], noWays: ['oven'] }, ...DIETS.map(d => ({ diets: [d.id] })), { diets: ['gluten', 'milk', 'eggs'] }];
  it.each(limits.map(l => [JSON.stringify(l), l] as const))('%s: every idea keeps to it, and there is one', (_, l) => {
    const list = suggestions(FAMILY, { evening: 2 }, { limits: l });
    expect(list.length).toBeGreaterThan(0);
    for (const s of list) expect(fitsLimits(s.recipe, l), s.recipe.id).toBe(true);
    for (let k = 0; k < 10; k++) { const s = surpriseEvening(FAMILY, [], { limits: l }, seeded(`${k}`)); expect(s && fitsLimits(s.recipe, l), s?.recipe.id).toBe(true); }
  });
});

describe('what must be used up', () => {
  it('goes into the first idea', () => {
    for (const id of FAMILY) if (SPOILS.has(id) && !['garlic', 'lemon', 'parsley'].includes(id)) {
      const top = suggestions(FAMILY, { evening: 1 }, { first: [id] })[0]!;
      expect(urgentIn(top.recipe, [id]).length, `${stockItem(id)!.name}: ${top.recipe.title}`).toBe(1);
    }
  });
  it('takes a second dish when one cannot take it all, and says what is left', () => {
    const first = ['chickenbreast', 'cottage'], wish = { first }, { list, second, left } = couple(suggestions(FAMILY, { evening: 1 }, wish), FAMILY, { evening: 1 }, wish);
    expect(second).not.toBeNull();
    expect(left).toEqual([]);
    expect(first.every(id => list.slice(0, 2).some(s => urgentIn(s.recipe, [id]).length))).toBe(true);
  });
});

describe('a surprise', () => {
  it('is another dish, as possible as this one, and keeps what was asked to be hot', () => {
    for (const t of TEMPLATES) {
      const now = { ...choose(t, FAMILY), hot: t.slots.some(s => s.id === 'hot') ? ['chiliflakes'] : [] }, lacks = weight(lacking(mixRecipe(t, choose(t, FAMILY)), FAMILY));
      for (let k = 0; k < 6; k++) {
        const p = surprise(t, now, FAMILY, [], {}, seeded(`${t.id}${k}`));
        if (!p) continue;
        expect(mixId(t, p)).not.toBe(mixId(t, now));
        if (now.hot.length) expect(p.hot).toEqual(['chiliflakes']);
        expect(weight(lacking(mixRecipe(t, { ...p, hot: [] }), FAMILY)), mixId(t, p)).toBeLessThanOrEqual(lacks + 0.01);
      }
    }
  });
  it('goes on giving other dishes', () => {
    const t = templateOf('stirfry')!, seen: string[] = [];
    let now = choose(t, ANYTHING);
    for (let k = 0; k < 15; k++) { now = surprise(t, now, ANYTHING, seen, {}, seeded(`s${k}`))!; seen.unshift(mixId(t, now)); }
    expect(new Set(seen).size).toBe(15);
    expect(new Set(seen.map(id => mixRecipe(t, readMix(id)!.picks).title)).size).toBeGreaterThan(9);
  });
  it('says when home has no other', () => {
    const t = templateOf('cake')!, bare = new Set([...BASICS, 'eggs', 'flour', 'sugar', 'bakingpowder']);
    expect(surprise(t, choose(t, bare), bare, [], {}, seeded('x'))).toBeNull();
  });
});

describe('changing a choice', () => {
  const every = (f: (t: (typeof TEMPLATES)[number], picks: Picks, slot: string, id: string) => void) => { for (const t of TEMPLATES) { const picks = choose(t, FAMILY); for (const s of t.slots) for (const o of s.options) if (!picks[s.id]!.includes(o.id)) f(t, picks, s.id, o.id); } };
  it('a blocked option comes in, and what it cannot stay with leaves', () => every((t, picks, slot, id) => {
    const o = t.slots.find(s => s.id === slot)!.options.find(x => x.id === id)!;
    if (!clash(t, picks, slot, o)) return;
    const next = swapIn(t, picks, slot, id, FAMILY);
    expect(pushedOut(t, picks, slot, o).length, `${t.id} ${id}`).toBeGreaterThan(0);
    expect(next[slot], `${t.id} ${id}`).toContain(id);
    expect(readMix(mixId(t, next))!.picks, `${t.id} ${id}`).toEqual(next);
    expect(changeText(t, picks, next)).toMatch(/יצא: .+ נכנס: /);
  }));
  it('is said in words', () => {
    const t = templateOf('pasta')!, picks = readMix('mix-pasta--sauce-cream--veg-mushrooms')!.picks, meat = swapIn(t, picks, 'main', 'ground', FAMILY);
    expect(mixRecipe(t, meat).kosher).toBe('בשרי');
    expect(changeText(t, picks, meat)).toContain('יצא: שמנת');
  });
  it.each(DIETS.map(d => d.id))('without %s: the same dish, or an honest no', diet => {
    let fine = 0;
    for (const t of TEMPLATES) { const p = mended(t, choose(t, ANYTHING), ANYTHING, [diet]); if (p) { fine++; expect(containsOf(mixRecipe(t, p)).has(diet), mixId(t, p)).toBe(false); } }
    expect(fine).toBeGreaterThan(6);
  });
  it('an ingredient that ran out is changed for another, with its own amounts', () => {
    const id = 'mix-stirfry--main-chickenbreast--veg-pepper-carrot--taste-soygarlic--grain-rice', swaps = swapsFor(id, 'גזרים', FAMILY);
    expect(swaps.length).toBeGreaterThan(0);
    for (const s of swaps) { expect(s.home).toBe(true); expect(s.recipe.id).toContain('pepper'); expect(s.recipe.id).not.toContain('carrot'); expect(s.recipe.kosher).toBe('בשרי'); }
    expect(swapsFor(id, 'שמן קנולה', FAMILY)).toEqual([]);
    expect(swapsFor('challah', 'קמח', FAMILY)).toEqual([]);
  });
});

it('a hint says with what it goes, and is never something that clashes', () => {
  const t = templateOf('stirfry')!, picks = readMix('mix-stirfry--main-chickenbreast--veg-pepper-carrot--taste-soygarlic')!.picks, list = hints(t, picks, null);
  expect(list.length).toBeGreaterThan(0);
  for (const h of list) { const slot = t.slots.find(s => s.id === h.slot)!, o = slot.options.find(x => x.id === h.id)!; expect(clash(t, picks, h.slot, o)).toBeNull(); expect(h.text).toBe(`הולך טוב עם ${goesWith(t, picks, slot, o)}`); }
  for (const h of hints(t, picks, FAMILY, { limits: NO_LIMITS })) expect(isHome(t.slots.find(s => s.id === h.slot)!.options.find(o => o.id === h.id)!, FAMILY)).toBe(true);
});
