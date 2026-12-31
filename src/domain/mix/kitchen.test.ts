import { describe, expect, it } from 'vitest';
import { gramsOf, portionOf } from '../adapt/nutrition';
import type { Recipe } from '../recipe';
import { mixId, recipeOfId, TEMPLATES, type Picks, type Template } from './mix';

/** Many dishes of every kind, the same ones each time. */
let seed = 7;
const roll = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const any = (t: Template): Recipe | null => {
  const picks: Picks = {};
  for (const s of t.slots) { const left = [...s.options], n = s.min + roll(s.max - s.min + 1); picks[s.id] = Array.from({ length: n }, () => left.splice(roll(left.length), 1)[0]!.id); }
  return recipeOfId(mixId(t, picks)) ?? null;
};
const dishes = TEMPLATES.map(t => [t.id, Array.from({ length: 150 }, () => any(t)).filter(r => r !== null)] as const);
const items = (r: Recipe) => r.parts.flatMap(p => p.ingredients);

/** Grams of salt for a kilo of food: what is salted, and what is salty by itself. Not what is poured away with the water. */
const salt = (r: Recipe) => {
  let food = 0, salty = 0;
  for (const i of items(r)) {
    const g = gramsOf(i) ?? 0;
    if (/למים|לבישול|לטיגון/.test(i.name) || (i.name === 'מלח' && i.unit === 'tbsp')) continue;
    food += g;
    salty += /^מלח/.test(i.name) ? g : g * (/סויה/.test(i.name) ? 0.15 : /בולגרית|זיתים/.test(i.name) ? 0.03 : /פרמזן|צהובה|חרדל/.test(i.name) ? 0.02 : 0);
  }
  return (salty / food) * 1000;
};
const minutes = (t: string) => Number(/(\d+) דק/.exec(t)?.[1] ?? 0) + (/שעתיים/.test(t) ? 120 : /שעה/.test(t) ? 60 : 0);

describe('dishes that a kitchen knows', () => {
  // Published recipes salt a kilo of food with 3 to 10 grams. A sweet thing takes about one.
  it.each(dishes)('%s: is salted like food', (id, all) => {
    const sweet = ['cake', 'almondcake', 'pancake'].includes(id), loose = id === 'pasta' || id === 'toast';
    expect(all.filter(r => { const s = salt(r); return s > 13 || s < (loose ? 0 : sweet ? 1 : 2); }).map(r => `${r.id} ${salt(r).toFixed(1)}`)).toEqual([]);
  });
  it.each(dishes)('%s: what is in it is known, so what is said about it is true', (_, all) => expect(all.filter(r => !portionOf(r)).map(r => r.id)).toEqual([]));
  it.each(dishes)('%s: takes no less time than its steps', (_, all) => {
    expect(all.filter(r => r.steps.reduce((n, s) => n + minutes(s.time === '{time}' ? r.scaling.find(x => x.upTo >= 1)!.time : s.time ?? ''), 0) > r.totalMinutes + 5).map(r => r.id)).toEqual([]);
  });
});
