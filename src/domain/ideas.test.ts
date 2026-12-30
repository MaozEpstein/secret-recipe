import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { isDairy } from './diet';
import { ideaNote, ideasFrom } from './ideas';
import { BASICS, STOCK } from './stock';

const book = recipes.filter(r => r.isSample);
const at = (...ids: string[]) => new Set([...BASICS, ...ids]);
const find = (id: string, ...ids: string[]) => ideasFrom(book, at(...ids)).find(i => i.recipe.id === id);

describe('ideas from what is at home', () => {
  it('puts first what can be made now', () => {
    const [first] = ideasFrom(book, at('tomato', 'cucumber', 'onion', 'lemon', 'parsley'));
    expect(first!.recipe.id).toBe('chopped-salad');
    expect(ideaNote(first!.missing, first!.swaps)).toBe('יש הכול');
  });
  it('says what is missing', () => {
    const idea = find('meatballs', 'ground', 'eggs', 'onion', 'garlic', 'crushedtomatoes', 'tomatopaste', 'paprika', 'breadcrumbs')!;
    expect(ideaNote(idea.missing, idea.swaps)).toBe('חסר: פטרוזיליה');
  });
  it('solves with something at home what is missing', () => {
    const idea = find('chocolate-cookies', 'flour', 'eggs', 'brownsugar', 'sugar', 'bakingsoda', 'chocolate')!;
    expect(idea.missing.map(i => i.name)).toEqual([]);
    expect(ideaNote(idea.missing, idea.swaps)).toBe('יש הכול, עם תחליף. במקום חמאה: שמן קנולה');
  });
  it('never solves with milk what is missing in a meat or pareve dish', () => {
    const all = new Set(STOCK.map(i => i.id));
    for (const gone of STOCK) for (const i of ideasFrom(book, new Set([...all].filter(x => x !== gone.id)))) if (i.recipe.kosher !== 'חלבי') for (const s of i.swaps) for (const p of s.to.parts) expect(isDairy(p.name), `${i.recipe.id}: ${p.name}`).toBe(false);
  }, 20_000);
  it('has everything for everything when everything is at home', () => { for (const i of ideasFrom(book, new Set(STOCK.map(x => x.id)))) expect([i.recipe.id, i.missing.map(m => m.name)]).toEqual([i.recipe.id, []]); });
  it('shows one version of a dish', () => { const names = ideasFrom(book, at('chickenbreast')).map(i => i.recipe.dish ?? i.recipe.title); expect(new Set(names).size).toBe(names.length); });
  it('has no ideas for an empty kitchen', () => expect(ideasFrom(book, new Set(BASICS))).toEqual([]));
});
