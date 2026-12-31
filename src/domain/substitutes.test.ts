import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { CATEGORY_IDS } from '../theme/categories';
import { scaleIngredient } from './amounts';
import { isDairy, isMeat } from './diet';
import { QUARTERS } from './reading';
import type { Ingredient, Recipe } from './recipe';
import { recipeOfId } from './mix/mix';
import { substitutesFor } from './substitutes';

const recipe = (id: string) => recipes.find(r => r.id === id)!;
const find = (r: Recipe, id: string) => r.parts.flatMap(p => p.ingredients).find(i => i.id === id)!;
const say = (i: Ingredient, r: Pick<Recipe, 'category' | 'kosher'>, scale = 1) =>
  substitutesFor(i, r, scale).map(s => s.parts.map(p => { const x = scaleIngredient(p, 1); return [x.amount, x.unit, x.name].filter(Boolean).join(' '); }).join(' + '));
const item = (name: string, amount: number, unit: Ingredient['unit']): Ingredient => ({ id: 'x', name, amount, unit, vessel: 'cup', color: '#FFFFFF' });

describe('substitutes', () => {
  it('do not offer applesauce for a boiled egg, nor sugar for sweet nuts', () => {
    expect(say(item('ביצים קשות', 2, 'piece'), { category: 'salads', kosher: 'פרווה' })).toEqual([]);
    expect(say(item('ביצים קשות', 2, 'piece'), { category: 'cakes', kosher: 'פרווה' })).toEqual([]);
    expect(say(item('פקאן מסוכר', 0.5, 'cup'), { category: 'salads', kosher: 'פרווה' }).join()).toMatch(/אגוזי מלך/);
    expect(say(item('שמן קנולה לאפייה', 4, 'cup'), { category: 'cakes', kosher: 'פרווה' }).join()).not.toMatch(/חמאה|תפוחים/);
    expect(say(item('קמח שקדים', 1, 'cup'), { category: 'cakes', kosher: 'פרווה' }).join()).not.toMatch(/כוסמין/);
    expect(say(item('חלבה', 1, 'cup'), { category: 'cakes', kosher: 'פרווה' })).toEqual([]);
  });
  it('know what an egg does: it lifts a cake and binds a meatball', () => {
    const cake = recipe('lemon-cake');
    expect(say(find(cake, 'eggs'), cake)[1]).toBe('¾ כוס רסק תפוחים');
    expect(say(item('ביצים', 2, 'piece'), recipe('meatballs'))[0]).toBe('6 כפות קמח חומוס + 6 כפות מים');
  });
  it('follow the scale, and count whole eggs as the recipe does', () => {
    const cake = recipe('lemon-cake');
    expect(say(find(cake, 'eggs'), cake, 1.25)[1]).toBe('1 כוס רסק תפוחים');
  });
  it('choose a spoon or a cup by the amount', () => {
    const r = { category: 'cakes', kosher: 'פרווה' } as const;
    expect(say(item('אבקת אפייה', 2, 'tsp'), r)).toEqual(['½ כפית סודה לשתייה + 1 כפית מיץ לימון']);
    expect(say(item('חמאה', 200, 'gram'), r)[0]).toBe('⅔ כוס שמן קנולה');
    expect(say(item('שמרים יבשים', 1, 'tbsp'), { category: 'breads', kosher: 'פרווה' })).toEqual(['25 גרם שמרים טריים']);
  });
  it('never offer dairy in a meat recipe, and say when a recipe would become dairy', () => {
    expect(say(item('מיונז', 1, 'cup'), { category: 'salads', kosher: 'בשרי' })).toEqual(['1 כוס טחינה מוכנה']);
    expect(substitutesFor(item('מיונז', 1, 'cup'), { category: 'salads', kosher: 'פרווה' }, 1).map(s => s.makesDairy)).toEqual([false, true]);
    expect(substitutesFor(item('מיונז', 1, 'cup'), { category: 'salads', kosher: 'חלבי' }, 1).map(s => s.makesDairy)).toEqual([false, false]);
  });
  it('judge a dish by what is in it, even when it is marked wrongly', () => {
    const r = { category: 'meat', kosher: 'פרווה', parts: [{ name: 'א', ingredients: [item('חזה עוף', 500, 'gram'), item('מיונז', 1, 'cup')] }] } as const;
    expect(say(item('מיונז', 1, 'cup'), r as never)).toEqual(['1 כוס טחינה מוכנה']);
    const own = { ...item('מרגרינה', 1, 'cup'), substitutes: [{ name: 'חמאה', amount: 1, unit: 'cup' as const, note: 'טוב.' }] };
    expect(say(own, r as never)).toEqual([]);
    expect(say(own, { category: 'cakes', kosher: 'פרווה' })).toEqual(['1 כוס חמאה']);
  });
  it('never bring milk to meat or meat to milk, whatever is replaced', () => {
    const wrong: string[] = [];
    const all = [...new Set(recipes.flatMap(r => r.parts.flatMap(p => p.ingredients)))];
    for (const category of CATEGORY_IDS) for (const i of all) {
      for (const s of substitutesFor(i, { category, kosher: 'בשרי' }, 1)) if (s.parts.some(p => isDairy(p.name)) || s.makesDairy) wrong.push(`${i.name} ← ${s.parts[0]!.name}`);
      for (const s of substitutesFor(i, { category, kosher: 'חלבי' }, 1)) if (s.parts.some(p => isMeat(p.name))) wrong.push(`${i.name} ← ${s.parts[0]!.name}`);
    }
    expect(wrong).toEqual([]);
  });
  it.each(['חלב', 'יוגורט סמיך', 'חמאה מומסת', 'קוטג׳, מרוסק חלק', 'מוצרלה מגוררת', 'שמנת חמוצה', 'שוקולד חלב קצוץ', 'גבינת ריקוטה', 'בולגרית מפוררת'])('%s is dairy', n => expect([isDairy(n), isMeat(n)]).toEqual([true, false]));
  it.each(['פרגיות', 'הודו טחון', 'בשר בקר טחון', 'שוקי עוף', 'נקניקיות'])('%s is meat', n => expect([isDairy(n), isMeat(n)]).toEqual([false, true]));
  it.each(['קרם קוקוס', 'משקה סויה', 'חמאת שקדים טבעית', 'טופו קשה', 'אורז לבן', 'שעועית לבנה מבושלת', 'מרגרינה', 'ביצים', 'סלמון', 'שוקולד מריר קצוץ'])('%s is neither', n => expect([isDairy(n), isMeat(n)]).toEqual([false, false]));
  it('do not confuse similar names', () => {
    expect(say(item('חמאת בוטנים', 1, 'cup'), { category: 'cakes', kosher: 'פרווה' })).toEqual([]);
    expect(say(item('שומשום', 1, 'tbsp'), { category: 'breads', kosher: 'פרווה' })).toEqual([]);
    expect(say(item('סוכר וניל', 1, 'tbsp'), { category: 'cakes', kosher: 'פרווה' })).toEqual(['1 כף סוכר + 1¼ כפיות תמצית וניל']);
  });
  it('prefer what was written for this recipe', () => {
    const own = { ...item('ביצים', 2, 'piece'), substitutes: [{ name: 'טופו רך', amount: 0.5, unit: 'cup' as const, note: 'נבדק.' }] };
    expect(say(own, { category: 'cakes', kosher: 'פרווה' }, 2)).toEqual(['1 כוס טופו רך']);
  });
  it('read well for every ingredient at every amount', () => {
    const wrong: string[] = [];
    for (const r of recipes) for (const i of r.parts.flatMap(p => p.ingredients)) for (const scale of QUARTERS)
      for (const text of say(i, r, scale)) if (/NaN|undefined|(^|\+ )0/.test(text)) wrong.push(`${r.id} ${i.name} x${scale}: ${text}`);
    expect(wrong).toEqual([]);
  });
  describe('look at where the ingredient stands', () => {
    const at = (mix: string, name: RegExp) => { const r = recipeOfId(mix)!, i = r.parts.flatMap(p => p.ingredients).find(x => name.test(x.name))!; return say(i, r).join(' / '); };
    const book = (id: string, part: RegExp, name: RegExp) => { const r = recipe(id), i = r.parts.find(p => part.test(p.name))!.ingredients.find(x => name.test(x.name))!; return say(i, r).join(' / '); };
    it('the bread of a toast is not crumbs, and what fries is not applesauce', () => {
      expect(at('mix-toast--main-leftchicken--veg-pepper--way-pan', /לחם|חלה/)).not.toMatch(/פירורי/);
      expect(at('mix-pancake--style-sweet--flour-flour--egg-egg--liquid-milk', /שמן למחבת/)).not.toMatch(/תפוחים|חמאה/);
    });
    it('what only eggs hold keeps its eggs', () => {
      expect(at('mix-pancake--style-sweet--flour-groundalmonds--egg-egg--liquid-milk', /ביצים/)).toBe('');
      expect(at('mix-almondcake--taste-orange--fat-oil', /ביצים/)).toBe('');
      expect(at('mix-almondcake--taste-orange--fat-oil', /שקדים/)).toMatch(/טחונים/);
    });
    it('flour that coats is not the flour of a sauce', () => expect(at('mix-schnitzel--main-chickenbreast--coat-breadcrumbs--egg-egg--taste-mustard--way-pan', /^קמח/)).toBe('½ כוס קורנפלור'));
    it('a cream stays a cream', () => {
      expect(book('savta-maayan-cake', /קרם/, /ביצים/)).toMatch(/מפוסטרת/);
      expect(book('savta-coffee-layer-cake', /קרם/, /חמאה/)).not.toMatch(/שמן/);
      expect(book('savta-yeast-lemon-cake', /מילוי/, /לימון/)).not.toMatch(/חומץ/);
    });
    it('pareve bread is not offered butter', () => { const r = recipe('savta-challah'); expect(r.parts.flatMap(p => p.ingredients).filter(i => /שמן|מרגרינה/.test(i.name)).flatMap(i => say(i, r)).join()).not.toMatch(/חמאה/); });
    it.each([['פלפל ירוק חריף', /גמבות/], ['גרעיני דלעת', /בטטה/], ['חלב מרוכז', /שיבולת/], ['חלב אורז', /בורגול/], ['חמאת קקאו', /שוקולד/], ['מלפפונים כבושים', /קולרבי/], ['קמח כוסמת', /כוסמין/], ['אטריות אורז', /ספגטי/], ['בשר טחון מהצומח', /הודו|עוף/], ['יוגורט סויה', /שמנת/]] as const)('%s is something else', (name, not) => {
      for (const unit of ['cup', 'gram', 'piece'] as const) for (const category of CATEGORY_IDS) expect(say(item(name, 1, unit), { category, kosher: 'פרווה' }).join()).not.toMatch(not);
    });
    it('weighs what was weighed', () => expect(say(item('שמנת חמוצה', 600, 'gram'), { category: 'cakes', kosher: 'חלבי' })).toEqual(['600 גרם יוגורט סמיך']));
  });
  it('cover most of what the recipes use', () => {
    const all = recipes.flatMap(r => r.parts.flatMap(p => p.ingredients).filter(i => !/^(מים|מלח)/.test(i.name)).map(i => [i.name, substitutesFor(i, r, 1).length] as const));
    const without = [...new Set(all.filter(([, n]) => !n).map(([name]) => name))];
    if (process.env.SHOW) console.log(without);
    expect(without.length / new Set(all.map(([n]) => n)).size).toBeLessThan(0.35);
  });
});
