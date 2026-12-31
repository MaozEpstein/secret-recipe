import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { PALETTES } from '../theme/categories';
import { exactEgg, isolate, scaleIngredient, toFraction } from './amounts';
import { QUARTERS as quarters, readingProblems } from './reading';
import { recipeSchema } from './recipe';
import { markPosition, nudge, parseScale, SCALE_MARKS, servingsLabel, setupFor } from './scaling';
import { renderStepText } from './stepText';

const strip = (s: string) => s.replace(/[\u2066\u2069]/g, '');
const cake = recipes.find(r => r.id === 'lemon-cake')!;
const ing = (id: string) => cake.parts.flatMap(p => p.ingredients).find(i => i.id === id)!;
const stepText = (id: string, scale: number, kind: 'short' | 'detailed' = 'short') =>
  strip(renderStepText(cake.steps.find(s => s.id === id)![kind]!, cake, scale).map(s => s.text).join(''));

describe('amounts', () => {
  it('writes numbers the way a cook reads them', () => {
    expect([0.25, 1 / 3, 0.875, 1.25, 2.5, 2.99, 3].map(toFraction)).toEqual(['¼', '⅓', '⅞', '1¼', '2½', '3', '3']);
  });
  it('tells a small part of a cup in spoons, when no mark on the cup is near it', () => {
    const sugar = (amount: number) => { const s = scaleIngredient({ ...ing('sugar'), amount }, 1); return `${s.amount} ${s.unit}`; };
    expect([3 / 16, 1 / 6, 1 / 16, 1 / 8, 1 / 4].map(sugar)).toEqual(['3 כפות', '2⅔ כפות', '1 כף', '2 כפות', '¼ כוס']);
  });
  it('tells many spoons in cups, and leaves alone what has no mark on a cup', () => {
    const of = (amount: number, unit: 'tbsp' | 'tsp' | 'cup') => { const s = scaleIngredient({ ...ing('sugar'), amount, unit }, 1); return `${s.amount} ${s.unit}`; };
    expect([of(8, 'tbsp'), of(12, 'tbsp'), of(16, 'tbsp'), of(10, 'tbsp'), of(7, 'tbsp'), of(6, 'tsp'), of(4, 'tsp')]).toEqual(['½ כוס', '¾ כוס', '1 כוס', '10 כפות', '7 כפות', '2 כפות', '4 כפיות']);
    expect([of(3.1, 'cup'), of(1.125, 'cup')]).toEqual(['3 כוסות', '1 כוס ועוד 2 כפות']);
  });
  it('halves an onion, but never an egg', () => {
    const onions = { ...ing('eggs'), name: 'בצלים קצוצים', singular: 'בצל קצוץ', vessel: 'onion' as const };
    const said = (n: number) => { const s = scaleIngredient({ ...onions, amount: n }, 1); return `${s.amount} ${s.name}`; };
    expect([0.5, 1, 1.5, 3.5].map(said)).toEqual(['½ בצל קצוץ', '1 בצל קצוץ', '1½ בצלים קצוצים', '3½ בצלים קצוצים']);
    expect(scaleIngredient({ ...ing('eggs'), amount: 1 }, 0.5).amount).toBe('1');
    // Whoever wrote half an egg meant it.
    expect(scaleIngredient({ ...ing('eggs'), amount: 0.5 }, 1).amount).toBe('½');
  });
  it('divides what is sold in a package, and keeps to the marks of a cup', () => {
    const of = (name: string, amount: number, unit: 'piece' | 'cup' | 'gram', scale: number) => { const s = scaleIngredient({ ...ing('eggs'), name, singular: undefined, amount, unit, metric: undefined }, scale); return [s.amount, s.unit].filter(Boolean).join(' '); };
    expect([of('מיכל שמנת מתוקה', 0.5, 'piece', 1), of('שקית אבקת אפייה', 1, 'piece', 0.5), of('כרוב', 1 / 3, 'piece', 2)]).toEqual(['½', '½', '⅔']);
    expect([of('סוכר', 1 / 3, 'cup', 1.25), of('סוכר', 0.25, 'cup', 1.5), of('סוכר', 0.75, 'cup', 1.5), of('סוכר', 1 / 3, 'cup', 2)]).toEqual(['⅓ כוס ועוד כף', '6 כפות', '1 כוס ועוד 2 כפות', '⅔ כוס']);
    expect([of('ג׳לטין', 10, 'gram', 1.25), of('קמח', 12, 'gram', 1.25), of('שמרים יבשים', 2.5, 'gram', 1)]).toEqual(['13 גרם', '15 גרם', '2½ גרם']);
    expect([1, 1.25, 2, 4].map(n => of('שמן לטיגון עמוק', 4, 'cup', n))).toEqual(['4 כוסות', '4 כוסות', '6 כוסות', '6 כוסות']);
  });
  it('says how to take a part of an egg, where it matters', () => {
    const egg = (amount: number, scale: number) => exactEgg({ ...ing('eggs'), amount }, scale);
    expect([egg(1, 0.5), egg(1, 1.25), egg(3, 1.25), egg(2, 2)]).toEqual(['לדיוק: טורפים את הביצה, ולוקחים ממנה רק 2 כפות.', 'לדיוק: טורפים עוד ביצה, ומוסיפים ממנה כף.', '', '']);
  });
  it('never writes zero', () => expect(toFraction(0.01)).toBe('⅛'));
  it('chooses one or many', () => {
    expect(scaleIngredient(ing('sugar'), 1)).toMatchObject({ amount: '1', unit: 'כוס', metric: '200 גרם' });
    expect(scaleIngredient(ing('sugar'), 1.25)).toMatchObject({ amount: '1¼', unit: 'כוסות', metric: '250 גרם' });
    expect(scaleIngredient(ing('oil'), 1).unit).toBe('כוס');
  });
  it('rounds eggs to whole eggs and says so', () => {
    expect(scaleIngredient(ing('eggs'), 1.25)).toMatchObject({ amount: '4', roundedFrom: '3¾', name: 'ביצים' });
    expect(scaleIngredient(ing('eggs'), 1).roundedFrom).toBe('');
  });
  it('moves from grams to kilograms', () => {
    const beef = recipes.find(r => r.id === 'meatballs')!.parts[0]!.ingredients[0]!;
    expect(scaleIngredient(beef, 1.25)).toMatchObject({ amount: '625', unit: 'גרם' });
    expect(scaleIngredient(beef, 3)).toMatchObject({ amount: '1½', unit: 'ק״ג' });
  });
  it('isolates numbers that would flip in Hebrew', () => {
    expect(isolate('2½ כוסות, 45–50 דק׳')).toBe('\u20662½\u2069 כוסות, \u206645–50\u2069 דק׳');
  });
});

describe('scaling', () => {
  it('steps by quarters, also from a typed value', () => {
    expect(nudge(1, 1)).toBe(1.25);
    expect(nudge(1.3, 1)).toBe(1.5);
    expect(nudge(1.3, -1)).toBe(1.25);
    expect(nudge(4, 1)).toBe(4);
    expect(nudge(0.5, -1)).toBe(0.5);
  });
  it.each([['1.25', 1.25], ['1,25', 1.25], ['1¼', 1.25], ['1 1/4', 1.25], ['1/2', 0.5], [' 2 ', 2], ['½', 0.5], ['9', 4], ['0.1', 0.5]])(
    'reads %s', (typed, value) => expect(parseScale(typed)).toBe(value));
  it.each(['', 'abc', '0', '-1', '1/0', '1.2.3'])('refuses "%s"', typed => expect(parseScale(typed)).toBeNull());
  it('places marks evenly and keeps rising in between', () => {
    expect(SCALE_MARKS.map(markPosition)).toEqual([0, 1, 2, 3, 4, 5]);
    const at = quarters.map(markPosition);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
  it('changes the pan but does not multiply baking time', () => {
    expect(setupFor(cake, 1).note).toBe('');
    expect(setupFor(cake, 1.25).setup).toContain('עגולה');
    expect(setupFor(cake, 3)).toMatchObject({ setup: 'אופים ב-3 תבניות אינגליש קייק, 30 ס״מ', time: '45–50 דק׳' });
  });
  it('scales servings', () => expect(servingsLabel(cake, 1.25)).toBe('13 פרוסות'));
});

describe('step text', () => {
  it('carries the scaled amounts', () => {
    expect(stepText('whisk', 1)).toBe('3 ביצים + 1 כוס סוכר, עד בהיר.');
    expect(stepText('whisk', 1.25)).toBe('4 ביצים + 1¼ כוסות סוכר, עד בהיר.');
    expect(stepText('add', 1)).toContain('מ-2 לימונים');
    expect(stepText('add', 0.5)).toContain('מלימון אחד');
    expect(stepText('bake', 0.5)).toContain('30–35 דק׳');
  });
});

describe.each(recipes.map(r => [r.id, r] as const))('recipe %s', (_, recipe) => {
  it('reads well at every amount', () => expect(readingProblems(recipe)).toEqual([]));
});

describe('recipe files', () => {
  it('has at least one real or sample recipe to test with', () => expect(recipes.length).toBeGreaterThan(0));
  const broken = (change: (r: any) => void) => { const r = structuredClone(cake) as any; change(r); return recipeSchema.safeParse(r).success; };
  it('refuses an unknown ingredient in a step', () => expect(broken(r => { r.steps[1].short += ' {salt}'; r.steps[1].detailed += ' {salt}'; })).toBe(false));
  it('refuses an ingredient that no step uses', () => expect(broken(r => { r.steps[5].short = r.steps[5].detailed = 'x'; })).toBe(false));
  it('finds what would look broken on the screen', () => {
    const odd = structuredClone(cake);
    odd.steps[0]!.short += ' {} #';
    odd.scaling[3]!.setup = 'אופים ב-1 תבניות';
    expect(readingProblems(odd).length).toBeGreaterThan(1);
  });
  it('accepts missing texts only in a draft', () => {
    expect(broken(r => { delete r.steps[1].detailed; })).toBe(false);
    expect(broken(r => { delete r.steps[1].detailed; delete r.steps[1].doneWhen; r.draft = true; })).toBe(true);
  });
  it('refuses short and detailed texts that disagree', () => expect(broken(r => { r.steps[1].short = '{eggs}'; })).toBe(false));
});

describe('category colours', () => {
  const channel = (h: string, i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const light = (h: string) => 0.2126 * channel(h, 1) + 0.7152 * channel(h, 3) + 0.0722 * channel(h, 5);
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
  it('the first palette stays as it was approved', () => {
    expect(Object.values(PALETTES.strong).map(c => c.hero)).toEqual(['#FF9DB0', '#F4604F', '#6DB1FF', '#FF9A3C', '#86CF62', '#F6C445', '#3DBFC2', '#C3A6F5', '#BDBE48', '#9FE8D2']);
  });
  it.each(Object.entries(PALETTES).flatMap(([p, all]) => Object.entries(all).map(([id, c]) => [`${p} ${id}`, c] as const)))('%s is readable', (_, c) => {
    for (const [ink, ground] of [[c.deep, c.hero], [c.deep, c.heroSoft], [c.deep2, c.heroSoft], [c.deep, c.pop], [c.pop, c.deep], [c.line, '#FFFFFF'], [c.deep2, '#FCFCFD']] as const)
      expect(contrast(ink, ground), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  });
});
