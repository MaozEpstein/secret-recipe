import { describe, expect, it } from 'vitest';
import { bookProblems, buildBook, settled, versionsOf } from './book';
import type { Recipe } from './recipe';
import { isFiltering, markMatches, NO_FILTER, quickFilters, search } from './search';

type Overrides = Omit<Partial<Recipe>, 'source'> & { from?: string; kind?: Recipe['source']['kind']; has?: Array<[amount: number, unit: 'cup' | 'piece', name: string, singular?: string]> };
let n = 0;
const make = ({ from = 'AI', kind = 'ai', has = [], ...r }: Overrides): Recipe => ({
  id: `r${n++}`, title: 'מנה', category: 'meat', kosher: 'בשרי', tags: [], servings: { amount: 4, one: 'מנה', many: 'מנות' },
  totalTime: 'שעה', totalMinutes: 60, illustration: { id: 'x', alt: 'x' }, source: { kind, label: from },
  parts: [{ name: 'מצרכים', ingredients: has.map(([amount, unit, name, singular], k) => ({ id: `i${k}`, name, singular, amount, unit, vessel: 'cup', color: '#FFFFFF' })) }],
  steps: [], scaling: [], ...r,
});

const chicken = { topic: 'חזה עוף', dish: 'חזה עוף מתוק' };
const mom = make({ ...chicken, title: 'חזה עוף מתוק בתנור', from: 'אמא', kind: 'family', tags: ['שבת', 'ילדים אוהבים'] });
const insta = make({ ...chicken, title: 'חזה עוף מתוק ופריך', from: 'אינסטגרם', kind: 'instagram', totalMinutes: 30 });
const ai = make({ ...chicken, title: 'חזה עוף מתוק בתפוז', totalMinutes: 25 });
const lemon = make({ topic: 'חזה עוף', title: 'חזה עוף בלימון', totalMinutes: 30 });
const meatballs = make({ title: 'קציצות ברוטב', tags: ['שבת'], has: [[2, 'cup', 'עגבניות מרוסקות']] });
const salad = make({ title: 'סלט קצוץ', category: 'salads', kosher: 'פרווה', totalMinutes: 15, has: [[6, 'piece', 'עגבניות', 'עגבניה'], [1, 'piece', 'לימונים', 'לימון']] });
const soup = make({ title: 'צח עם ירקות', category: 'soups', tags: ['שבת'] });
const book = [ai, meatballs, insta, salad, mom, soup, lemon];
const names = (text: string, more = {}) => search(book, { ...NO_FILTER, text, ...more }).map(h => h.name);

describe('several recipes for the same thing', () => {
  const meat = buildBook(book).find(c => c.id === 'meat')!;
  it('puts dishes about one thing under it, and versions under their dish', () => {
    const topic = meat.groups.find(g => g.name === 'חזה עוף')!;
    expect(topic.dishes.map(d => [d.name, d.versions.length])).toEqual([['חזה עוף בלימון', 1], ['חזה עוף מתוק', 3]]);
  });
  it('puts single dishes before topics, so that they do not look like a part of one', () => expect(meat.groups.map(g => g.name)).toEqual([undefined, 'חזה עוף']));
  it('gives no heading to a dish that is alone', () => expect(meat.groups.find(g => g.dishes[0]!.name === 'קציצות ברוטב')!.name).toBeUndefined());
  it('counts recipes, not dishes', () => expect(meat.count).toBe(5));
  it('keeps every category, also an empty one', () => { expect(buildBook(book)).toHaveLength(10); expect(buildBook([]).every(c => c.count === 0)).toBe(true); });
  it('finds the other versions', () => { expect(versionsOf(ai, book)).toEqual([mom, insta, ai]); expect(versionsOf(lemon, book)).toEqual([lemon]); });
  it('accepts a sound book', () => expect(bookProblems(book)).toEqual([]));
  it.each([
    ['the same version name twice', make({ ...chicken, from: 'אמא' })],
    ['one dish in two categories', make({ ...chicken, from: 'ספר', category: 'fish' })],
    ['one dish under two topics', make({ ...chicken, from: 'ספר', topic: 'עוף' })],
    ['the same id twice', make({ id: mom.id, title: 'אחר' })],
  ])('refuses %s', (_, bad) => expect(bookProblems([...book, bad])).toHaveLength(1));
  it('settles what two devices added without knowing of each other', () => {
    expect(settled(book)).toBe(book);
    const clash = [...book, make({ ...chicken, from: 'אמא' }), make({ ...chicken, from: 'אמא' }), make({ ...chicken, from: 'ספר', category: 'fish', topic: 'דג' })];
    const fixed = settled(clash);
    expect(bookProblems(fixed)).toEqual([]);
    expect(fixed.slice(-3).map(r => [r.source.label, r.category, r.topic])).toEqual([['אמא 2', 'meat', 'חזה עוף'], ['אמא 3', 'meat', 'חזה עוף'], ['ספר', 'meat', 'חזה עוף']]);
  });
});

describe('search', () => {
  it('finds all chicken breast dishes, with their versions inside', () => {
    const hits = search(book, { ...NO_FILTER, text: 'חזה עוף' });
    expect(hits.map(h => h.name).sort()).toEqual(['חזה עוף בלימון', 'חזה עוף מתוק']);
    expect(hits.find(h => h.name === 'חזה עוף מתוק')!.versions).toHaveLength(3);
  });
  it.each([
    ['עגבניה', 'one for many'], ['עגבנייה', 'the other spelling'], ['עגבניות', 'as written'], ['עגב', 'half a word'], ['עֲגבניות', 'with vowel points'],
  ])('finds tomatoes by %s (%s)', q => expect(names(q).sort()).toEqual(['סלט קצוץ', 'קציצות ברוטב']));
  it('says why', () => {
    const reasons = Object.fromEntries(search(book, { ...NO_FILTER, text: 'עגבניה' }).map(h => [h.name, h.reason]));
    expect(reasons).toEqual({ 'סלט קצוץ': 'יש בו 6 עגבניות', 'קציצות ברוטב': 'יש בו 2 כוסות עגבניות מרוסקות' });
  });
  it('says one as people do', () => expect(search([salad], { ...NO_FILTER, text: 'לימונים' })[0]!.reason).toBe('יש בו לימון'));
  it('reads through ב, and through final letters', () => {
    expect(names('לימון')).toEqual(['חזה עוף בלימון', 'סלט קצוץ']);
    expect(names('בלימון')).toContain('חזה עוף בלימון');
    expect(names('לימונים')).toContain('סלט קצוץ');
  });
  it('reads a typed prefix letter when nothing else fits', () => expect(names('הקציצות')).toEqual(['קציצות ברוטב']));
  it('finds by category, tag and source', () => {
    expect(names('מרק')).toEqual(['צח עם ירקות']);
    expect(names('ילדים')).toEqual(['חזה עוף מתוק']);
    expect(search(book, { ...NO_FILTER, text: 'אמא' })[0]!.versions).toEqual([mom]);
  });
  it('needs every word', () => { expect(names('עוף מתוק')).toEqual(['חזה עוף מתוק']); expect(names('עוף שוקולד')).toEqual([]); });
  it('does not find what is not there', () => { expect(names('סושי')).toEqual([]); expect(names('חלה')).toEqual([]); });
  it('survives odd input', () => { for (const q of ['(', '\\', '"', '  ', '׳', '*', '🍋']) expect(() => names(q)).not.toThrow(); });
  it('marks the found word', () => expect(markMatches('סלט, 6 עגבניות', 'עגבניה').filter(p => p.hit).map(p => p.text)).toEqual(['עגבניות']));
});

describe('quick filters', () => {
  const quick = Object.fromEntries(quickFilters(book).map(q => [q.label, q]));
  it('offers only what the book has', () => { expect(Object.keys(quick)).toEqual(['עד חצי שעה', 'בשרי', 'פרווה', 'שבת']); });
  it('keeps only the versions that fit', () => {
    const f = quick['בשרי']!.toggle(quick['עד חצי שעה']!.toggle(NO_FILTER));
    expect(search(book, f).find(h => h.name === 'חזה עוף מתוק')!.versions).toEqual([insta, ai]);
    expect(search(book, f)).toHaveLength(2);
  });
  it('turns off again', () => { for (const q of Object.values(quick)) expect(isFiltering(q.toggle(q.toggle(NO_FILTER)))).toBe(false); });
  it('works together with text', () => expect(names('שבת', { kosher: 'בשרי', tags: ['שבת'] }).sort()).toEqual(['חזה עוף מתוק', 'צח עם ירקות', 'קציצות ברוטב'].sort()));
});
