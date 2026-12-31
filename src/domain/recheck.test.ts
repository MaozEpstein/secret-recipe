import { describe, expect, it } from 'vitest';
import { typed } from '../test/typed';
import { exactEgg, scaleIngredient } from './amounts';
import { isMeat } from './diet';
import { lacking, recipeOfId } from './mix/mix';
import { lookOf } from './pantry';
import type { Ingredient, Recipe } from './recipe';
import { troublesFor } from './rescue';
import { goodOf, rowsOf } from './shopping';
import { substitutesFor } from './substitutes';

/* Mistakes that were found when everything was read again as a cook reads it, on the night of 1 January 2027. */

const item = (name: string, amount: number, unit: Ingredient['unit'], id = 'x'): Ingredient => ({ id, name, amount, unit, ...lookOf(name, unit, amount) });
const dish = (over: Partial<Recipe>, ...all: Ingredient[]): Recipe => ({ ...typed[0]!, id: 'own-test', category: 'sides', kosher: 'פרווה', ...over, parts: [{ name: 'מצרכים', ingredients: all }] });
const named = (r: Recipe) => troublesFor(r).map(t => t.name);
const told = (r: Recipe) => troublesFor(r).flatMap(t => t.fixes.map(f => f.text)).join('\n');
const instead = (i: Ingredient, r: Recipe) => substitutesFor(i, r, 1).map(s => s.parts.map(p => p.name).join('+'));

describe('the shopping list', () => {
  it.each(['אורז לבן', 'קמח לבן', 'פילה דג לבן', 'יין לבן', 'גבינה לבנה', 'שעועית לבנה', 'בצל לבן', 'שומשום לבן'])('%s is not labneh', name => expect(goodOf(name)?.name).not.toBe('לאבנה'));
  it('labneh is', () => { for (const n of ['לאבנה', 'לבנה עיזים', 'גבינת לבנה']) expect(goodOf(n)?.name, n).toBe('לאבנה'); });
  it.each([['קמח תופח', 'קמח תופח'], ['קמח כוסמין מלא', 'קמח כוסמין מלא'], ['כרישות', 'כרישות'], ['פלפל צ׳ילי ירוק', 'פלפלים חריפים'], ['פלפל ירוק', 'פלפלים ירוקים']])('%s is bought as %s', (name, as) => expect(goodOf(name)?.name).toBe(as));
  it('salt for a fish is salt, and a spice for chicken is not chicken', () => { expect(goodOf('מלח לסלמון')?.key).toBe('salt'); expect(goodOf('גריל עוף')?.department).toBe('sauces'); expect(isMeat('גריל עוף')).toBe(false); });
  it('nobody buys what is left from yesterday', () => expect(rowsOf([{ recipe: dish({}, item('אורז מבושל מאתמול', 4, 'cup')), scale: 1 }])).toEqual([]));
});

describe('substitutes', () => {
  it('an omelette in a toast is not a dough', () => { const r = recipeOfId('mix-toast--main-eggs--way-pan')!; expect(instead(r.parts.flatMap(p => p.ingredients).find(i => /^ביצים/.test(i.name))!, r)).toEqual([]); });
  it('what is said beside a name is not the thing itself', () => {
    for (const n of ['מים לבישול הקינואה', 'מלח, ועוד למי הפסטה', 'מחמצת קמח לבן', 'קמח עדשים']) { const i = item(n, 200, 'gram'); expect(instead(i, dish({ category: 'breads' }, i)), n).toEqual([]); }
    const eggs = item('ביצים מופרדות לחלבונים וחלמונים', 2, 'piece'); expect(instead(eggs, dish({ category: 'cakes' }, eggs, item('קמח', 2, 'cup', 'f'))).join()).not.toMatch(/חלבון/);
  });
  it('the same weight of another hard cheese', () => { const i = item('פרמזן מגורר', 50, 'gram'); expect(substitutesFor(i, dish({ kosher: 'חלבי' }, i), 1)[0]!.parts[0]!.amount).toBe(50); });
  it('a little baking powder is a very little soda', () => { const i = item('אבקת אפייה', 10, 'gram'); expect(substitutesFor(i, dish({ category: 'cakes' }, i), 1)[0]!.parts[0]!.amount).toBeLessThan(4); });
  it('nothing does the work of soda on chickpeas', () => { const i = item('סודה לשתייה', 1, 'tsp'); expect(instead(i, dish({ category: 'spreads' }, i, item('גרגרי חומוס יבשים', 500, 'gram', 'h')))).toEqual([]); });
  it('no yogurt beside fish', () => { const i = item('מיונז', 0.25, 'cup'); expect(instead(i, dish({ category: 'salads' }, i, item('טונה בשמן', 160, 'gram', 't'))).join()).not.toMatch(/יוגורט/); });
  it('oil does not hold a base of crumbs', () => { const i = item('חמאה מומסת', 100, 'gram'); expect(instead(i, dish({ category: 'cakes', kosher: 'חלבי' }, i, item('ביסקוויטים טחונים', 250, 'gram', 'b'))).join()).not.toMatch(/שמן/); });
});

describe('when something went wrong', () => {
  it.each(['mix-toast--main-chickenbreast--way-pan', 'mix-toast--main-tuna--sauce-mayo--way-pan', 'mix-toast--main-eggs--way-pan'])('%s must not wait outside', id => expect(named(recipeOfId(id)!)).toContain('האוכל נשאר בחוץ'));
  it('a steak of tuna is raw, and a tin of it is not', () => {
    const at = (name: string) => told(dish({ title: 'דג ברוטב', category: 'fish' }, item(name, 4, 'piece'), item('עגבניות מרוסקות', 2, 'cup', 't')));
    expect(at('פרוסות של דג טונה')).toMatch(/דג מוכן כשהוא/);
    expect(at('דג לוקוס, פרוסות עם העצמות')).toMatch(/דג מוכן כשהוא/);
    expect(at('קופסאות טונה')).not.toMatch(/דג מוכן כשהוא/);
  });
  it('a schnitzel in the oven is not in a pan', () => { const id = 'mix-schnitzel--main-chickenbreast--coat-breadcrumbs--egg-egg--taste-mustard--way-oven'; expect(told(recipeOfId(id)!)).not.toMatch(/במחבת|טיגנתם/); });
});

describe('amounts', () => {
  const s = (i: Ingredient, scale: number) => scaleIngredient(i, scale);
  it('nobody measures a quarter of a spoon among eleven', () => { expect(s(item('שמן', 4.5, 'tbsp'), 2.5)).toMatchObject({ amount: '11' }); expect(s(item('מלח', 1, 'pinch'), 0.75)).toMatchObject({ amount: '1' }); });
  it('does not say that a third was rounded from a third', () => expect(s(item('דלעת', 1, 'piece'), 1 / 3 + 0.005).roundedFrom).toBe(''));
  it('a bag of baking powder and a quarter', () => expect(s(item('אבקת אפייה', 1, 'piece'), 1.25).value).toBe(1.25));
  it('three quarters of an egg are not all of it', () => expect(exactEgg(item('ביצים', 1, 'piece'), 0.75)).toContain('2½ כפות'));
});

it('what only makes a sauce better is not missing', () => {
  const r = recipeOfId('mix-stirfry--main-chickenbreast--veg-carrot-onion--taste-soy--grain-rice')!;
  expect(lacking(r, new Set(['chickenbreast', 'carrot', 'onion', 'soy', 'honey', 'garlic', 'rice', 'oil', 'salt', 'blackpepper'])).map(i => i.name)).toEqual([]);
});
