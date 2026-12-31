import { describe, expect, it } from 'vitest';
import { hasOwnPic } from '../components/Pic';
import { recipes } from '../data';
import { typed } from '../test/typed';
import { dishOf } from './adapt/dish';
import { isDairy, kindOf } from './diet';
import { mixId, recipeOfId, TEMPLATES, type Picks } from './mix/mix';
import type { Recipe } from './recipe';
import { troublesFor } from './rescue';
import { STOCK } from './stock';

/** Many improvised dishes of every kind, the same ones each time. */
let seed = 11;
const roll = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const improvised = TEMPLATES.flatMap(t => Array.from({ length: 80 }, () => {
  const picks: Picks = {};
  for (const s of t.slots) { const left = [...s.options], n = s.min + roll(s.max - s.min + 1); picks[s.id] = Array.from({ length: n }, () => left.splice(roll(left.length), 1)[0]!.id); }
  return recipeOfId(mixId(t, picks));
})).filter((r): r is Recipe => Boolean(r));
const all = [...recipes, ...typed, ...improvised].map(r => {
  const troubles = troublesFor(r);
  return { r, kind: dishOf(r).kind, ids: troubles.map(t => t.id), troubles, said: troubles.flatMap(t => [t.name, ...t.fixes.map(f => f.text)]) };
});
type Dish = (typeof all)[number];
const has = (d: Dish, re: RegExp) => d.r.parts.some(p => p.ingredients.some(i => re.test(i.name)));
const steps = (d: Dish) => `${d.r.scaling[0]!.setup} ${d.r.steps.map(s => `${s.verb} ${s.detailed ?? s.short}`).join(' ')}`;
const wrong = (bad: (d: Dish) => boolean) => [...new Set(all.filter(bad).map(d => `${d.r.id} (${d.r.title}): ${d.ids.join(' ')}`))];
const of = (title: string) => all.find(d => d.r.title === title)!.ids;
const mix = (id: string) => troublesFor(recipeOfId(id)!).map(t => t.id);

describe('what may go wrong, in the book, in recipes from a link and in improvised dishes', () => {
  it('is a short list, and never an empty one', () => {
    expect(wrong(d => d.ids.length < 2 || d.ids.length > 7)).toEqual([]);
    expect(wrong(d => d.troubles.some(t => !t.fixes.length))).toEqual([]);
    expect(wrong(d => new Set(d.troubles.map(t => t.name)).size < d.ids.length)).toEqual([]);
  });

  it('never brings milk to meat, nor to fish that has none', () => expect(wrong(d => {
    const { meat, dairy } = kindOf(d.r), fish = has(d, /דג(?!ן)|סלמון|טונה|אמנון|בורי|קרפיון/);
    return (meat || (fish && !dairy)) && d.said.some(s => s.split(/[^א-ת׳]+/).some(isDairy));
  })).toEqual([]));

  it('says of a cake that it sank only when it is baked and something lifts it', () => {
    expect(wrong(d => d.ids.some(id => ['sunk', 'brown', 'drycake', 'wetcake', 'wetmiddle', 'rawoven', 'palevegetables'].includes(id)) && !/תנור|אופים|צולים/.test(steps(d)))).toEqual([]);
    expect(wrong(d => d.ids.includes('sunk') && !has(d, /אבקת אפייה|סודה לשתייה|חלבונים/))).toEqual([]);
    expect(wrong(d => d.ids.includes('sunk') && ['bread', 'pizza', 'cookies', 'tray', 'pie', 'quiche'].includes(d.kind))).toEqual([]);
  });

  it('speaks of a lid, a pot or a fire only where something cooks', () => {
    const bowl = (d: Dish) => ['salad', 'spread', 'drink'].includes(d.kind) && !/מבשלים|מטגנים|צורבים|מחממים|מרתיחים|קולים|אש/.test(steps(d));
    expect(all.filter(bowl).length).toBeGreaterThan(20);
    expect(wrong(d => bowl(d) && d.said.some(s => /מכסה|מכסים|(?<![א-ת])ב?אש(?![א-ת])|סיר(?![א-ת])|תנור/.test(s)))).toEqual([]);
  });

  it('asks what is in the dish before it speaks of it', () => {
    const only: Record<string, RegExp> = { norise: /שמרים/, tahini: /טחינה/, rice: /אורז/, ricedone: /אורז/, whites: /חלבונים/, whipped: /שמנת/, hard: /עדשים|שעועית|חומוס|אפונה|פול|גריסי/, chocolate: /שוקולד/, split: /קוקוס|שמנת|יוגורט/, breadfirst: /צהובה|מוצרלה/, drypasta: /פסטה|פנה|מקרוני|אטריות|נודלס|לזניה|ספגטי/, fire: /שמן/ };
    for (const [id, re] of Object.entries(only)) expect(wrong(d => d.ids.includes(id) && !has(d, re)), id).toEqual([]);
    expect(wrong(d => d.said.some(s => s.includes('ברוטב עגבניות')) && !has(d, /עגבני/))).toEqual([]);
    expect(wrong(d => d.said.some(s => s.includes('טוחנים חלק מהירקות')) && d.kind !== 'soup')).toEqual([]);
  });

  it('says of raw meat and fish how to know that it is done', () => {
    expect(wrong(d => has(d, /^(חזה עוף|שוקי|כרעי|בשר טחון|בשר בקר טחון)/) && !has(d, /מבושל|מאתמול/) && !d.said.some(s => s.includes('74°')))).toEqual([]);
    expect(wrong(d => d.said.some(s => s.split('74°').length > 2))).toEqual([]);
  });

  it('never sends anybody to taste raw eggs or mince', () => expect(wrong(d => ['pie', 'fried', 'quiche', 'dumpling', 'burger'].includes(d.kind) && d.ids.includes('flat'))).toEqual([]));

  it('names burning oil first, for there is no time to look for it', () => {
    expect(wrong(d => d.ids.includes('fire') && d.ids[0] !== 'fire' && !d.r.id.startsWith('mix-'))).toEqual([]);
    expect(of('פלאפל (מחומוס)')[0]).toBe('fire');
    expect(all.filter(d => d.ids.includes('fire')).every(d => d.said.some(s => s.includes('אף פעם לא מים')))).toBe(true);
  });

  it('keeps food that waited outside for last, and does not say it of bread', () => {
    expect(wrong(d => d.ids.includes('leftout') && d.ids.at(-1) !== 'leftout')).toEqual([]);
    expect(wrong(d => kindOf(d.r).meat && !d.ids.includes('leftout') && !['toast'].includes(d.r.id.split('-')[1] ?? ''))).toEqual([]);
    expect(of('חלות לשבת')).not.toContain('leftout');
  });

  it('is written like the rest of the app', () => expect(wrong(d => d.said.some(s => /[—!]|undefined|\s{2}|\{/.test(s)))).toEqual([]));
});

it('each dish gets its own troubles', () => {
  expect(of('גולש בשר')[0]).toBe('tough');
  expect(of('מוס שוקולד')).toEqual(expect.arrayContaining(['notset', 'whipped', 'chocolate']));
  expect(of('פירה')[0]).toBe('lumps');
  expect(of('קניידלך')[0]).toBe('kneidl');
  expect(of('עוגת רולדה במילוי שמנת')).toEqual(expect.arrayContaining(['roll', 'whipped']));
  expect(of('קארי עוף בקוקוס').slice(0, 2)).toEqual(['raw', 'split']);
  expect(of('סלט ישראלי')[0]).toBe('saladwater');
  expect(of('פיצה ביתית')[0]).toBe('pizza');
  // Chocolate that melts in plenty of water does not seize.
  expect(of('עוגת יום הולדת')).not.toContain('chocolate');
  expect(mix('mix-patties--base-ground--binder-crumbs--egg-egg--taste-plain--way-oven')).toContain('rawoven');
});

it('leftovers are asked once how long they are there, and honey is not for babies', () => {
  const text = (r: Recipe) => r.steps.map(s => s.detailed).join(' ');
  for (const r of improvised) {
    const left = r.parts.some(p => p.ingredients.some(i => /מאתמול/.test(i.name)));
    expect(text(r).split(/משתמשים רק במה שנכנס|מתאימים? רק אם נכנס/).length - 1, r.id).toBe(left ? 1 : 0);
    if (r.id.startsWith('mix-pancake')) expect(text(r).includes('לתינוק'), r.id).toBe(r.parts.some(p => p.ingredients.some(i => i.name === 'דבש')));
  }
});

it('dry beans are boiled hard before they go in', () => {
  for (const r of improvised.filter(r => r.parts.some(p => p.ingredients.some(i => /^שעועית לבנה/.test(i.name))))) expect(r.steps.some(s => s.detailed?.includes('מרתיחים חזק חצי שעה')), r.id).toBe(true);
});

it('every item on the shelves is drawn', () => expect(STOCK.filter(i => !hasOwnPic(i)).map(i => i.id)).toEqual([]));
