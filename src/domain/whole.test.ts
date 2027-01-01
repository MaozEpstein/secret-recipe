import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { dishOf } from './adapt/dish';
import { breaksDiet, containsOf } from './diet';
import { readText } from './import/text';
import { toImportedForm } from './import/toForm';
import type { Recipe } from './recipe';
import { isRefused } from './search';
import { goodOf } from './shopping';
import { stockIdOf } from './stock';
import { substitutesFor } from './substitutes';

/** Found by following 401 recipes from the web through every feature, as somebody who cooks from them. */
type Line = Partial<Recipe['parts'][0]['ingredients'][0]> & { name: string };
const own = (title: string, lines: Line[], steps: string[], more: Partial<Recipe> = {}): Recipe =>
  ({ ...recipes[0]!, id: `own-${title}`, title, kosher: 'פרווה', category: 'cakes', parts: [{ ingredients: lines.map((i, n) => ({ id: `i${n}`, amount: 1, unit: 'cup', ...i })) }], steps: steps.map((s, n) => ({ id: `s${n}`, verb: s.split(' ')[0]!, short: s, detailed: s })), ...more }) as Recipe;
const read = (title: string, minutes: number, text: string) => toImportedForm({ ...readText(text, title, true)!, minutes }, { kind: 'web', label: 'אתר', url: 'https://example.com/' });

describe('an allergen that only the method names', () => {
  it('sesame on a challah, nuts on a cake, and the flour that the list forgot', () => {
    expect(containsOf(own('חלה', [{ name: 'קמח' }], ['מברישים בביצה ומפזרים שומשום.']))).toContain('sesame');
    expect(containsOf(own('עוגה', [{ name: 'סוכר' }], ['מפזרים אגוזים קצוצים.']))).toContain('nuts');
    const dough = containsOf(own('בצק', [{ name: 'מים' }], ['מוסיפים את הקמח ולשים.'])); expect(dough).toContain('gluten'); expect(dough).toContain('chametz');
  });
  it('is not what is served beside it, or comes instead', () => {
    const c = containsOf(own('מרק', [{ name: 'עדשים' }], ['מגישים עם שקדי מרק או אגוזים.', 'אפשר להסמיך במקום קמח בתפוח אדמה.', 'מתבלים באגוז מוסקט.', 'מגלגלים לרולדה הדוקה.']));
    for (const d of ['nuts', 'sesame', 'eggs', 'gluten'] as const) expect(c, d).not.toContain(d);
  });
  it('the recipes of the book are told by their lists, as before', () => { const r = recipes[0]!; expect(containsOf({ ...r, steps: [{ ...r.steps[0]!, detailed: 'מפזרים שומשום.' }] } as Recipe).has('sesame')).toBe(containsOf(r).has('sesame')); });
});

describe('names', () => {
  it('knows what is in them', () => {
    expect(breaksDiet('סויה', ['gluten'])).toBe(true); expect(breaksDiet('ביסקוויטים, ר׳ הערות לגרסה ללא גלוטן', ['gluten'])).toBe(true);
    expect(breaksDiet('עוגיות בישקוטי', ['eggs'])).toBe(true); expect(breaksDiet('ממרח פררה רושה', ['nuts'])).toBe(true);
    for (const n of ['קמח תפוח אדמה', 'קמח תפו״ח']) { expect(breaksDiet(n, ['gluten', 'chametz']), n).toBe(false); expect(stockIdOf(n), n).toBe('cornflour'); }
  });
  it.each([['חלב או מיץ תפוזים', 'milk'], ['שמן, או 50 גרם חמאה', 'oil'], ['גזר, או דלעת', 'carrot'], ['כוסברה או פטרוזיליה', 'cilantro']])('%s is its first thing', (name, id) => expect(stockIdOf(name)).toBe(stockIdOf(name.split(/,| או/)[0]!) ?? id));
  it('refuses what goes in by the same line', () => { expect(isRefused('שמן זית, פפריקה ופטרוזיליה להגשה', 'פטרוזיליה')).toBe(true); expect(isRefused('פטרוזיליה, או כוסברה', 'פטרוזיליה')).toBe(true); });
  it('cocoa nibs and a spread are not cocoa powder', () => { for (const n of ['ממרח אגוזי לוז וקקאו', 'פולי קקאו גרוסים']) expect(goodOf(n)?.stock ?? null, n).not.toBe('cocoa'); });
});

describe('bringing a recipe in', () => {
  it('one and a half cups, written backwards', () => { const { form } = read('עוגה', 40, 'מצרכים:\n1/2 1 כוס סוכר\n2 ביצים\nהכנה:\nמערבבים ואופים 30 דקות.'); expect(form.parts[0]!.ingredients[0]).toMatchObject({ name: 'סוכר', amount: '1½' }); });
  it('a night in water is a part of the time', () => { const { form, checks } = read('חומוס', 20, 'מצרכים:\n2 כוסות חומוס\n1 כוס טחינה\nהכנה:\nמשרים את החומוס 12 שעות.\nמבשלים שעה.'); expect(Number(form.minutes)).toBeGreaterThan(700); expect(checks.some(c => c.field === 'minutes')).toBe(true); });
});

describe('advice for the dish that it is', () => {
  it('mascarpone is no crêpe, doughnuts of yeast are a dough, and meatballs are not a stir-fry', () => {
    expect(dishOf(own('עוגת מסקרפונה', [{ name: 'מסקרפונה' }, { name: 'סוכר' }], ['מערבבים ומקררים.'])).kind).not.toBe('pancake');
    expect(dishOf(own('סופגניות', [{ name: 'קמח' }, { name: 'שמרים יבשים', unit: 'tbsp' }, { name: 'ביצים', unit: 'piece' }, { name: 'חלב' }, { name: 'סוכר' }], ['לשים לבצק.', 'מטגנים בשמן עמוק.'], { category: 'breads' })).kind).not.toBe('pancake');
    expect(dishOf(own('קציצות ברוטב', [{ name: 'בשר טחון' }, { name: 'רסק עגבניות' }], ['מקפיצים בצל.', 'מבשלים את הקציצות ברוטב.'], { category: 'meat', kosher: 'בשרי' })).kind).not.toBe('pan');
  });
  it('flax does not replace an egg that is beaten into a foam, and does where it only binds', () => {
    const lines: Line[] = [{ name: 'ביצים', amount: 3, unit: 'piece' }, { name: 'סוכר' }, { name: 'קמח' }], flax = (r: Recipe) => substitutesFor(r.parts[0]!.ingredients[0]!, r, 1).some(s => /פשתן/.test(s.parts[0]!.name));
    expect(flax(own('טורט', lines, ['מקציפים {i0} עם {i1} עד שהתערובת בהירה.', 'מקפלים {i2} ואופים.']))).toBe(false);
    expect(flax(own('בחושה', lines, ['מערבבים {i0}, {i1} ו-{i2} ואופים.']))).toBe(true);
  });
});
