import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { understand } from './ask';
import { ideasFrom, urgentNote } from './ideas';
import { recipeOfId } from './mix/mix';
import type { Ingredient } from './recipe';
import { troublesFor } from './rescue';
import { BASICS, readList, unread } from './stock';
import { substitutesFor } from './substitutes';

describe('how people really ask', () => {
  it.each<[string, Partial<ReturnType<typeof understand>>]>([
    ['אלרגי לביצים קציצות', { diets: ['eggs'], text: 'קציצות' }], ['אין לי ביצים קציצות', { diets: ['eggs'], text: 'קציצות' }], ['מרק ל-16', { servings: 16, text: 'מרק' }], ['פסטה לשניים', { servings: 2, text: 'פסטה' }],
    ['משהו מהיר', { maxMinutes: 30, text: '' }], ['במחבת אחת', { oneVessel: true }], ['פסטה חלבית', { kosher: 'חלבי', text: 'פסטה' }], ['עוגה נטולת גלוטן', { diets: ['gluten'], text: 'עוגה' }], ['צליאק', { diets: ['gluten'] }],
    ['טבעוני', { noKinds: ['meat', 'dairy'], diets: ['fish', 'gelatin', 'eggs', 'honey'] }],
  ])('%s', (said, asked) => expect(understand(said)).toMatchObject(asked));
  it('does not take a time for guests, nor a wish for a lack', () => {
    expect(understand('עוף ל-40 דקות').servings).toBeUndefined();
    expect(understand('אין לי כוח').diets).toEqual([]);
  });
  it('a list says what there is, and not what there is not', () => {
    expect(readList('עוף, גזר, אין לי ביצים')).not.toContain('eggs');
    expect(readList('אורז מאתמול, עוף מבושל')).toEqual(['leftrice', 'leftchicken']);
    expect(readList('שאריות עוף וגזר')).toEqual(['leftchicken', 'carrot']);
    expect(unread('עוף, אבוקדולים, אין לי ביצים')).toEqual(['אבוקדולים']);
  });
});

it('the own recipes keep to what somebody does not eat, and begin with what must be used up', () => {
  const have = new Set([...BASICS, 'eggs', 'potato', 'onion', 'flour', 'zucchini', 'tomato', 'pepper', 'garlic']);
  for (const i of ideasFrom(recipes, have, { limits: { diets: ['eggs'] } })) expect(i.recipe.parts.flatMap(p => p.ingredients.map(x => x.name)).join(), i.recipe.id).not.toContain('ביצים');
  const [top] = ideasFrom(recipes, have, { first: ['potato'] });
  expect(top!.urgent).toHaveLength(1);
  expect(urgentNote(top!.urgent)).toMatch(/^מתוך מה שדחוף: .*תפוחי? אדמה/);
});

describe('substitutes that hold', () => {
  const eggs = (amount: number) => ({ id: 'eggs', name: 'ביצים', amount, unit: 'piece' as const, vessel: 'egg', color: '#fff' }) as Ingredient;
  it('few eggs have a substitute and many do not', () => {
    expect(substitutesFor(eggs(2), { category: 'cakes', kosher: 'פרווה' }, 1).length).toBeGreaterThan(1);
    expect(substitutesFor(eggs(2), { category: 'cakes', kosher: 'פרווה' }, 3).length).toBeGreaterThan(1);
    expect(substitutesFor(eggs(6), { category: 'cakes', kosher: 'פרווה' }, 1)).toEqual([]);
    expect(substitutesFor(eggs(8), { category: 'dairy', kosher: 'חלבי' }, 1)).toEqual([]);
  });
});

describe('help for an improvised dish', () => {
  const said = (id: string) => troublesFor(recipeOfId(id)!).map(t => t.id);
  it('knows what kind of dish it is', () => {
    expect(said('mix-pashtida--veg-zucchini--creamy-cottage--binder-flour')[0]).toBe('wetmiddle');
    expect(said('mix-patties--base-ground--binder-breadcrumbs--way-pan')).toContain('crumble');
    expect(said('mix-patties--base-ground--binder-breadcrumbs--way-pan')).not.toContain('rice');
    expect(said('mix-salad--base-pasta--veg-cucumber--main-chickenbreast--dressing-lemon')).toContain('raw');
    expect(said('mix-ricepot--main-chickpeas--taste-turmeric')).not.toContain('ricedone');
  });
  it('says when a fix makes the dish dairy', () => {
    const fixes = troublesFor(recipeOfId('mix-soup--veg-carrot--taste-lemon--texture-smooth')!).flatMap(t => t.fixes.map(f => f.text)).filter(t => /יוגורט|שמנת/.test(t));
    expect(fixes.length).toBeGreaterThan(0);
    for (const f of fixes) expect(f).toContain('זה הופך את המנה לחלבית');
  });
});
