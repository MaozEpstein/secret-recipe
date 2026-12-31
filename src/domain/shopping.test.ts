import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { shoppingMessage } from '../export/content';
import type { Recipe } from './recipe';
import { byDepartment, goodOf, listOf, rowsOf, withPast, withRestored, type Kept, type Past, type Want } from './shopping';
import { STOCK } from './stock';

const want = (id: string, scale = 1): Want => ({ recipe: recipes.find(r => r.id === id)!, scale });
const bare = (text: string) => text.replace(/[\u2066-\u2069\u200e\u200f]/g, '');
/** A recipe with nothing but these ingredients. */
const of = (title: string, ...ingredients: Array<Partial<Recipe['parts'][0]['ingredients'][0]>>): Recipe =>
  ({ ...recipes[0]!, id: title, title, parts: [{ ingredients: ingredients.map((i, n) => ({ id: `i${n}`, amount: 1, unit: 'piece', ...i })) }] }) as Recipe;
const amounts = (...wants: Want[]) => Object.fromEntries(rowsOf(wants).map(r => [r.name, bare(r.amount)]));
const KEPT: Kept = { recipes: [], own: [], done: {}, need: [] };

describe('from recipes to a shopping list', () => {
  it('knows every item at home that it points to', () => {
    const ids = new Set(STOCK.map(i => i.id));
    for (const r of rowsOf(recipes.map(recipe => ({ recipe, scale: 1 })))) if (r.stock) expect(ids).toContain(r.stock);
  });
  it('never buys fewer than the steps ask for', () => {
    const r = of('עוגה', { name: 'ביצים', singular: 'ביצה', amount: 1 });
    expect(amounts({ recipe: r, scale: 0.5 }, { recipe: { ...r, id: 'b', title: 'ב' }, scale: 0.5 })).toEqual({ ביצים: '2' });
  });
  it('keeps apart what is not the same thing', () => {
    expect(['חומץ', 'חומץ בלסמי', 'פפריקה', 'פפריקה מעושנת', 'חלב', 'חלבה', 'פלפל לבן'].map(n => goodOf(n)!.name)).toEqual(['חומץ', 'חומץ בלסמי', 'פפריקה מתוקה', 'פפריקה מעושנת', 'חלב', 'חלבה', 'פלפל לבן']);
  });
  it('gives every ingredient of every recipe a line with an amount, in every quantity', () => {
    for (const recipe of recipes)
      for (const scale of [0.5, 1, 3]) {
        const rows = rowsOf([{ recipe, scale }]);
        const keys = new Set(rows.map(r => r.key));
        expect(keys.size).toBe(rows.length);
        for (const i of recipe.parts.flatMap(p => p.ingredients)) { const good = goodOf(i.name); if (good) expect(keys).toContain(good.key); else expect(i.name).toMatch(/מי|קרח/); }
        for (const r of rows) { expect(bare(r.amount), `${recipe.id} ${r.name}`).toMatch(/^[\d½¼¾⅓⅔⅛.]+|^קורט/); expect(r.amount).not.toMatch(/NaN|undefined/); expect(r.total).toBeGreaterThan(0); }
      }
  });
  it('reads what stands before the comma, and not what is said about it', () => {
    const names = (...n: string[]) => n.map(x => goodOf(x)?.name ?? null);
    expect(names('סוכר, להפעלת השמרים', 'ביצה גדולה, אפשר במקומה 2 כפות שמן זית', 'מלח לטחינה', 'מלח לבשר', 'קוביות קרח')).toEqual(['סוכר', 'ביצים', 'מלח', 'מלח', null]);
    expect(names('ג׳לטין מעורבב עם 60 מ״ל מים', 'שמיר יבש', 'ג׳ינג׳ר טחון', 'שורש פטרוזיליה')).toEqual(['ג׳לטין', 'שמיר יבש', 'ג׳ינג׳ר טחון', 'שורש פטרוזיליה']);
  });
  it('joins a package to the same thing by weight, and oil to fry in does not grow with the food', () => {
    expect(amounts({ recipe: of('א', { name: 'מיכל שמנת מתוקה', amount: 1 }, { name: 'חבילת חמאה', amount: 1 }), scale: 1 }, { recipe: of('ב', { name: 'שמנת מתוקה', unit: 'ml', amount: 150 }, { name: 'חמאה', unit: 'gram', amount: 100 }), scale: 1 })).toEqual({ 'שמנת מתוקה': '400 מ״ל', חמאה: '300 גרם' });
    expect(rowsOf([want('savta-kichlach', 4)]).find(r => r.key === 'oil')!.total).toBeLessThan(rowsOf([want('savta-kichlach')]).find(r => r.key === 'oil')!.total * 2);
  });
  it('leaves water out', () => expect(rowsOf([{ recipe: of('א', { name: 'מים רותחים', unit: 'cup' }, { name: 'גזר' }), scale: 1 }]).map(r => r.name)).toEqual(['גזר']));
  it('writes one line for one thing, and tells who needs how much', () => {
    const eggs = rowsOf([want('savta-challah'), want('savta-orange-cake'), want('savta-kneidlach')]).find(r => r.key === 'eggs')!;
    expect(eggs.from.map(f => f.title)).toHaveLength(3);
    expect(Number(bare(eggs.amount))).toBe(eggs.from.reduce((n, f) => n + Number(bare(f.amount)), 0));
  });
  it('takes the yolks and the whites of one cake from the same eggs, and those of two cakes from different ones', () => {
    const cake = of('א', { name: 'חלבונים', amount: 6 }, { name: 'חלמונים', amount: 4 }), other = of('ב', { name: 'חלמונים', amount: 2 });
    expect(amounts({ recipe: cake, scale: 1 }, { recipe: other, scale: 1 })).toEqual({ 'ביצים': '8' });
  });
  it('takes the peel and the juice from the same lemon', () =>
    expect(amounts({ recipe: of('א', { name: 'לימון, רק הגרידה' }, { name: 'מיץ לימון', unit: 'tbsp', amount: 3 }), scale: 1 })).toEqual({ 'לימון': '1' }));
  it('joins what is only cut differently', () =>
    expect(amounts({ recipe: of('א', { name: 'בצל קצוץ', amount: 1 }), scale: 2 }, { recipe: of('ב', { name: 'בצלים גדולים', amount: 3 }), scale: 1 })).toEqual({ 'בצלים': '5' }));
  it('keeps apart what is not the same thing', () => {
    const names = Object.keys(amounts({ recipe: of('א', { name: 'אבקת מרק עוף', unit: 'tbsp' }, { name: 'אבקת מרק פרווה', unit: 'tbsp' }, { name: 'קמח', unit: 'cup' }, { name: 'קמח תירס', unit: 'cup' }, { name: 'פפריקה מתוקה', unit: 'tsp' }, { name: 'פפריקה חריפה', unit: 'tsp' }), scale: 1 }));
    expect(names).toHaveLength(6);
  });
  it('never buys less than is needed', () => {
    expect(amounts({ recipe: of('א', { name: 'גזר', amount: 1.3 }), scale: 1 })).toEqual({ 'גזרים': '2' });
    expect(amounts({ recipe: of('א', { name: 'חמאה', unit: 'gram', amount: 113 }), scale: 1 })).toEqual({ 'חמאה': '120 גרם' });
    expect(amounts({ recipe: of('א', { name: 'קמח', unit: 'gram', amount: 1260 }), scale: 1 })).toEqual({ 'קמח': '1.3 ק״ג' });
    expect(amounts({ recipe: of('א', { name: 'שום', unit: 'clove', amount: 14 }), scale: 1 })).toEqual({ 'שום': '2 ראשים' });
  });
});

describe('the list as it is shown', () => {
  const wants = [{ recipe: of('א', { name: 'גזר', amount: 2 }, { name: 'קמח', unit: 'gram', amount: 500 }), scale: 1 }];
  const keys = (list: ReturnType<typeof listOf>) => [list.buy, list.home, list.done].map(rows => rows.map(r => r.key));
  it('puts what is probably at home aside, until it turns out to be missing', () => {
    expect(keys(listOf(KEPT, wants, new Set(['flour'])))).toEqual([['carrot'], ['flour'], []]);
    expect(keys(listOf({ ...KEPT, need: ['flour'] }, wants, new Set(['flour'])))).toEqual([['carrot', 'flour'], [], []]);
  });
  it('asks again for what was taken only when more of it is needed', () => {
    const kept = { ...KEPT, done: { carrot: 2 } };
    expect(keys(listOf(kept, wants, new Set()))).toEqual([['flour'], [], ['carrot']]);
    expect(keys(listOf(kept, [{ ...wants[0]!, scale: 2 }], new Set()))[0]).toEqual(['carrot', 'flour']);
    expect(keys(listOf(kept, [{ ...wants[0]!, scale: 0.5 }], new Set()))[2]).toEqual(['carrot']);
  });
  it('keeps what was written by hand as it was written, in its department, also when it is at home', () => {
    const { buy } = listOf({ ...KEPT, own: [{ id: '1', text: '2 בננות' }, { id: '2', text: 'נייר סופג' }, { id: '3', text: 'קמח' }] }, [], new Set(['flour']));
    expect(buy.map(r => [r.name, r.department])).toEqual([['2 בננות', 'greens'], ['נייר סופג', 'other'], ['קמח', 'baking']]);
  });
  it('is sent by departments, and ends with what is worth checking at home', () => {
    const { buy, home } = listOf({ ...KEPT, own: [{ id: '1', text: 'נייר סופג' }] }, wants, new Set(['flour']));
    const lines = bare(shoppingMessage(buy, home, ['א'])).split('\n');
    expect(lines[0]).toContain('*רשימת קניות*');
    expect(lines.filter(l => l.startsWith('*'))).toEqual(['*ירקות ופירות*', '*עוד*', '*לבדוק אם יש בבית*']);
    expect(lines).toContain('▪️ גזרים: 2');
    expect(lines.at(-1)).toBe('▪️ קמח: 500 גרם');
    expect(byDepartment(buy).flatMap(d => d.rows)).toHaveLength(2);
  });
});

describe('lists that are over', () => {
  const one: Kept = { ...KEPT, recipes: [{ id: 'a', scale: 2 }], own: [{ id: '1', text: 'נייר סופג' }] };
  it('are kept newest first, the same one once, and an empty one not at all', () => {
    let pasts: Past[] = withPast([], KEPT, [], 1);
    expect(pasts).toEqual([]);
    pasts = withPast(withPast(withPast([], one, [], 1), { ...one, own: [] }, [], 2), { ...one, own: [{ id: '9', text: 'נייר סופג' }] }, [], 3);
    expect(pasts.map(p => p.at)).toEqual([3, 2]);
    for (let i = 0; i < 40; i++) pasts = withPast(pasts, { ...KEPT, own: [{ id: `${i}`, text: `דבר ${i}` }] }, [], 10 + i);
    expect(pasts).toHaveLength(20);
  });
  it('join the present list with nothing twice, and without what was left of them', () => {
    const past: Past = { at: 5, recipes: one.recipes, own: one.own, need: ['eggs'] };
    const now: Kept = { recipes: [{ id: 'a', scale: 1 }, { id: 'b', scale: 1 }], own: [{ id: 'x', text: 'ביצים', amount: '6', past: 5 }, { id: 'y', text: 'חלב' }], done: {}, need: [] };
    expect(withRestored(now, past)).toEqual({ recipes: now.recipes, own: [{ id: 'y', text: 'חלב' }, { id: '1', text: 'נייר סופג' }], done: {}, need: ['eggs'] });
    expect(withRestored(withRestored(now, past), past)).toEqual(withRestored(now, past));
  });
});
