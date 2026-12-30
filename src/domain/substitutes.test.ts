import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { scaleIngredient } from './amounts';
import { QUARTERS } from './reading';
import type { Ingredient, Recipe } from './recipe';
import { substitutesFor } from './substitutes';

const recipe = (id: string) => recipes.find(r => r.id === id)!;
const find = (r: Recipe, id: string) => r.parts.flatMap(p => p.ingredients).find(i => i.id === id)!;
const say = (i: Ingredient, r: Pick<Recipe, 'category' | 'kosher'>, scale = 1) =>
  substitutesFor(i, r, scale).map(s => s.parts.map(p => { const x = scaleIngredient(p, 1); return [x.amount, x.unit, x.name].filter(Boolean).join(' '); }).join(' + '));
const item = (name: string, amount: number, unit: Ingredient['unit']): Ingredient => ({ id: 'x', name, amount, unit, vessel: 'cup', color: '#FFFFFF' });

describe('substitutes', () => {
  it('know what an egg does: it lifts a cake and binds a meatball', () => {
    const cake = recipe('lemon-cake');
    expect(say(find(cake, 'eggs'), cake)[0]).toBe('¾ כוס רסק תפוחים');
    expect(say(item('ביצים', 2, 'piece'), recipe('meatballs'))[0]).toBe('⅓ כוס קמח חומוס + ⅓ כוס מים');
  });
  it('follow the scale, and count whole eggs as the recipe does', () => {
    const cake = recipe('lemon-cake');
    expect(say(find(cake, 'eggs'), cake, 1.25)[0]).toBe('1 כוס רסק תפוחים');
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
  it('do not confuse similar names', () => {
    expect(say(item('חמאת בוטנים', 1, 'cup'), { category: 'cakes', kosher: 'פרווה' })).toEqual([]);
    expect(say(item('שומשום', 1, 'tbsp'), { category: 'breads', kosher: 'פרווה' })).toEqual([]);
    expect(say(item('סוכר וניל', 1, 'tbsp'), { category: 'cakes', kosher: 'פרווה' })).toEqual([]);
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
  it('cover most of what the recipes use', () => {
    const all = recipes.flatMap(r => r.parts.flatMap(p => p.ingredients).filter(i => !/^(מים|מלח)/.test(i.name)).map(i => [i.name, substitutesFor(i, r, 1).length] as const));
    const without = [...new Set(all.filter(([, n]) => !n).map(([name]) => name))];
    if (process.env.SHOW) console.log(without);
    expect(without.length / new Set(all.map(([n]) => n)).size).toBeLessThan(0.35);
  });
});
