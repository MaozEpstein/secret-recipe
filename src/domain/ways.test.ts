import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { choose } from './mix/choose';
import { mixRecipe, TEMPLATES } from './mix/mix';
import { countOf, NO_FILTER, search, SPANS } from './search';
import { STOCK } from './stock';
import { needsWay, waysOf, type WayId } from './ways';

const book = recipes.filter(r => r.isSample);
const of = (id: string) => [...waysOf(book.find(r => r.id === id)!)].sort();

describe('what making a dish involves', () => {
  it.each<[string, WayId[]]>([
    ['lemon-cake', ['oven']], ['challah', ['knead', 'mixer', 'oven', 'rise']], ['chopped-salad', ['cold']], ['hummus', ['blender', 'cold']], ['green-tahini', ['blender', 'cold']],
    ['chicken-soup', ['chill', 'pot']], ['meatballs', ['chill', 'pan', 'pot']], ['lemon-chicken', ['pan']], ['focaccia', ['oven', 'rise']], ['hot-cocoa', ['pot']], ['sweet-chicken-mom', ['oven']],
  ])('%s', (id, ways) => expect(of(id)).toEqual(ways));
  it('is known for every recipe and every improvised dish', () => {
    const all = new Set(STOCK.map(s => s.id));
    for (const r of [...recipes, ...TEMPLATES.map(t => mixRecipe(t, choose(t, all)))]) expect(waysOf(r).size, r.id).toBeGreaterThan(0);
  });
  it('a mixer that is only offered is not needed', () => expect(needsWay(book.find(r => r.id === 'challah')!, 'mixer')).toBe(false));
});

describe('ranges of time', () => {
  it('each recipe is in exactly one, and several add up', () => {
    const each = SPANS.map(s => countOf(book, { ...NO_FILTER, spans: [s.id] }));
    expect(each.reduce((a, b) => a + b)).toBe(book.length);
    expect(countOf(book, { ...NO_FILTER, spans: ['quarter', 'long'] })).toBe(each[0]! + each[4]!);
  });
  it('work together with words', () => {
    for (const h of search(book, { ...NO_FILTER, text: 'בתנור', spans: ['half', 'hour'] })) for (const r of h.versions) { expect(waysOf(r).has('oven')).toBe(true); expect(r.totalMinutes > 15 && r.totalMinutes <= 60).toBe(true); }
  });
});
