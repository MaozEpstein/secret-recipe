import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { breaksDiet, CHOSEN_DIETS, containsOf, isMeat } from './diet';
import { readList, STOCK, stockIdOf } from './stock';

describe('the shelves', () => {
  it('have safe and different ids', () => {
    expect(new Set(STOCK.map(i => i.id)).size).toBe(STOCK.length);
    for (const i of STOCK) expect(i.id).toMatch(/^[a-z]+$/);
  });
  it('know every item by its own name', () => expect(STOCK.filter(i => stockIdOf(i.name) !== i.id && i.id !== 'chickenparts').map(i => [i.name, stockIdOf(i.name)])).toEqual([]));
  it('know every ingredient of every sample recipe', () =>
    expect([...new Set(recipes.filter(r => r.isSample).flatMap(r => r.parts.flatMap(p => p.ingredients.map(i => i.name))))].filter(n => !stockIdOf(n))).toEqual([]));
  it.each([
    ['קמח לבן', 'flour'], ['קמח לחם', 'flour'], ['קמח מצה', 'matzomeal'], ['מיץ לימון', 'lemon'], ['לימונים, רק הגרידה', 'lemon'], ['עגבניות שרי', 'tomato'], ['רסק עגבניות', 'tomatopaste'],
    ['שום כתוש', 'garlic'], ['שומשום', 'sesame'], ['בשר בקר טחון', 'ground'], ['חמאה רכה', 'butter'], ['חמאת שקדים טבעית', null], ['פלפל שחור', 'blackpepper'], ['פלפלים', 'pepper'],
    ['מים רותחים', 'water'], ['טונה במים', 'tuna'], ['שמן זית, להגשה', 'oliveoil'], ['שמן לטיגון', 'oil'], ['קוביות דלעת', 'pumpkin'], ['כרובית', 'cauliflower'], ['כרוב סגול קצוץ דק', 'cabbage'], ['אבקת מרק', null],
  ])('%s is %s', (name, id) => expect(stockIdOf(name)).toBe(id));
  it.each([
    ['עוף, גזר, 2 בצלים', ['chickenbreast', 'carrot', 'onion']], ['שתי עגבניות וגזר', ['tomato', 'carrot']], ['סוכר חום קמח וביצים', ['brownsugar', 'flour', 'eggs']],
    ['יש לי תפוח אדמה ותפוח', ['potato', 'apple']], ['שמנת חמוצה', ['sourcream']], ['משהו מוזר', []], ['', []], ['בשר טחון, פסטה ורוטב עגבניות', ['ground', 'pasta', 'crushedtomatoes']],
  ])('reads "%s"', (text, ids) => expect(readList(text)).toEqual(ids));
});

describe('what is in a name', () => {
  const eats = (name: string) => CHOSEN_DIETS.filter(d => breaksDiet(name, [d.id])).map(d => d.id);
  it.each<[string, string[]]>([
    ['חלה', ['gluten', 'eggs']], ['אבקת מרק עוף', ['gluten', 'meat']], ['אטריות אורז', []], ['קמח ללא גלוטן', []], ['פנקו', ['gluten']], ['לבן', ['milk']], ['יין לבן', []], ['בצל לבן', []],
    ['שוקולד לבן', ['milk', 'cocoa', 'sugar']], ['חמאת קקאו', ['cocoa']], ['חלב אורז', []], ['נוטלה', ['milk', 'nuts', 'cocoa', 'sugar']], ['שקדי מרק', ['gluten']], ['ביצי דגים', ['fish']], ['ביצי חופש', ['eggs']], ['חלבה', ['sesame', 'sugar']],
  ])('%s', (name, has) => expect(eats(name)).toEqual(has));
  it('knows meat from what is only shaped like it', () => {
    for (const n of ['סטייק', 'שניצל עוף', 'צלי בקר', 'קורקבנים', 'שווארמה']) expect(isMeat(n), n).toBe(true);
    for (const n of ['סטייק כרובית', 'שניצל תירס', 'לבבות דקל', 'חציל צלוי', 'סטייק טונה', 'תפוחי אדמה']) expect(isMeat(n), n).toBe(false);
  });
  it('does not put different things on one shelf', () => {
    for (const n of ['חלבה', 'קמח ללא גלוטן', 'חלב אורז', 'עגבניות מיובשות', 'כוסברה טחונה', 'כרוב כבוש', 'מיץ תפוחים', 'חמאת קקאו', 'סוכר קוקוס', 'פלפל לבן', 'אבקת חלב']) expect(stockIdOf(n), n).toBeNull();
    expect(stockIdOf('פלפל צ׳ילי')).toBe('hotpepper');
  });
});

describe('what a recipe contains', () => {
  const of = (id: string) => [...containsOf(recipes.find(r => r.id === id)!)].sort();
  it('is read from its ingredients', () => {
    expect(of('challah')).toEqual(['chametz', 'eggs', 'gluten', 'sesame', 'sugar']);
    expect(of('cheese-lasagna')).toContain('milk');
    expect(of('green-tahini')).toEqual(['sesame']);
    expect(of('almond-rice')).toEqual(['nuts']);
    expect(of('sweet-chicken-mom')).toEqual(['chametz', 'gluten', 'honey', 'legumes', 'meat', 'soy', 'sugar']);
  });
});
