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

describe('names as people write them', () => {
  const said = (...names: string[]) => names.map(n => goodOf(n)?.name ?? null);
  const department = (...names: string[]) => names.map(n => goodOf(n)!.department);
  const list = (...i: Parameters<typeof of> extends [string, ...infer R] ? R : never) => amounts({ recipe: of('א', ...i), scale: 1 });

  it('is not turned into another product by what stands after the comma', () =>
    expect(said('בצק עלים, חמאה', 'מרציפן, 54% שקדים', 'סירופ מייפל, או מיץ תפוזים', 'שמן קוקוס, אפשר להחליף בשמן זית', 'שמרי בירה, או פרמזן', 'יוגורט 20 גרם חלבון')).toEqual(['בצק עלים', 'מרציפן', 'סירופ מייפל', 'שמן קוקוס', 'שמרי בירה', 'יוגורט']));
  it('is another product when that is what the comma says', () =>
    expect(said('שקדים, טחונים דק', 'שמרים, טריים', 'ג׳ינג׳ר, טחון', 'שוקולד, מריר 70%', 'סוכר, חום', 'פטריות פורצ׳יני, מיובשות')).toEqual(['שקדים טחונים', 'שמרים טריים', 'ג׳ינג׳ר טחון', 'שוקולד מריר', 'סוכר חום', 'פטריות פורצ׳יני מיובשות']));
  it('is not the fruit, the grain or the seasoning that it is made of', () =>
    expect(said('ריבת תפוזים', 'ליקר תפוזים', 'סיידר תפוחים', 'יין אורז', 'עוגת דבש', 'קמח שמרים', 'קמח תפוחי אדמה', 'צלפים בחומץ', 'מחית קארי ירוק', 'סלמון מעושן', 'מקל וניל')).toEqual(['ריבת תפוזים', 'ליקר תפוזים', 'סיידר תפוחים', 'יין אורז', 'עוגת דבש', 'קמח שמרים', 'קמח תפוחי אדמה', 'צלפים', 'מחית קארי ירוק', 'סלמון מעושן', 'מקלות וניל']));
  it('tells a bunch from a jar', () => {
    expect(said('ענפי תימין', 'גבעולי רוזמרין', 'ענף אורגנו', 'חופן עלי זעתר')).toEqual(['תימין טרי', 'רוזמרין טרי', 'אורגנו טרי', 'זעתר טרי']);
    expect(said('תימין', 'תימין יבש', 'אורגנו')).toEqual(['תימין', 'תימין', 'אורגנו']);
  });
  it('is one line, whatever it is called', () => {
    for (const same of [['כרשה', 'כרישה', 'גבעולי כרשה'], ['רוקט', 'ארוגולה', 'חופן עלי רוקט'], ['עלה דפנה', 'עלי דפנה'], ['תרד', 'עלי תרד', 'חבילת עלי תרד'], ['יין לבן', 'יין לבן יבש'], ['מסקרפונה', 'קופסת גבינת מסקרפונה'], ['פיתה', 'פיתות'], ['כבד עוף', 'כבדי עוף'], ['נתחי פרגיות', 'פרגיות']])
      expect(new Set(same.map(n => goodOf(n)!.key)).size, same.join()).toBe(1);
  });
  it('stays apart where one does not replace the other', () => {
    for (const apart of [['אורז', 'אורז לריזוטו', 'אורז לסושי', 'אורז מלא'], ['חומץ', 'חומץ אורז', 'חומץ בלסמי'], ['שמנת מתוקה', 'שמנת לבישול'], ['חמאה', 'חמאה מזוקקת'], ['סלרי', 'שורש סלרי'], ['פלפל שחור', 'פלפל שאטה'], ['שקדים', 'שקדים טחונים', 'שקדים פרוסים']])
      expect(new Set(apart.map(n => goodOf(n)!.key)).size, apart.join()).toBe(apart.length);
  });
  it('says the kind when every recipe means the same one', () => {
    expect(list({ name: 'אורז בסמטי', unit: 'cup' }, { name: 'שמן קנולה', unit: 'tbsp' })).toEqual({ 'אורז בסמטי': '190 גרם', 'שמן קנולה': '15 מ״ל' });
    expect(Object.keys(amounts({ recipe: of('א', { name: 'אורז בסמטי', unit: 'cup' }), scale: 1 }, { recipe: of('ב', { name: 'אורז', unit: 'cup' }), scale: 1 }))).toEqual(['אורז']);
  });
  it('finds the department', () => {
    expect(department('שרימפס', 'טקילה', 'חווייאג׳', 'למון גראס', 'ריבת תות', 'דפי ג׳לטין', 'פטריות מיובשות')).toEqual(['meat', 'drinks', 'sauces', 'greens', 'sauces', 'baking', 'dry']);
  });
  it('keeps the keys of lists that are already on phones', () =>
    expect(['יין לבן', 'תרד', 'כבדי עוף', 'אורז בסמטי', 'בצל קצוץ'].map(n => goodOf(n)!.key)).toEqual(['יין לבן יבש', 'עלי תרד', 'כבד עוף', 'rice', 'onion']));

  it('counts leaves, stems and handfuls as parts of a bunch', () => {
    expect(list({ name: 'עלי נענע', amount: 20 })).toEqual({ נענע: '1 צרור' });
    expect(list({ name: 'חופן בזיליקום', amount: 6 })).toEqual({ בזיליקום: '2 צרורות' });
    expect(list({ name: 'ענפי תימין', amount: 4 })).toEqual({ 'תימין טרי': '1 צרור' });
    expect(list({ name: 'צרור פטרוזיליה', amount: 2 })).toEqual({ פטרוזיליה: '2 צרורות' });
  });
  it('knows a clove from a head, a centimetre from a root and a loaf from a slice', () => {
    expect(list({ name: 'שן שום', amount: 3 })).toEqual({ שום: '1 ראש' });
    expect(list({ name: 'ס״מ ג׳ינג׳ר', amount: 4 })).toEqual({ 'שורש ג׳ינג׳ר': '1' });
    expect(list({ name: 'חלה' })).toEqual({ חלה: '1 כיכר' });
    expect(list({ name: 'פרוסות חלה', amount: 4 })).toEqual({ חלה: '4 פרוסות' });
  });
  it('buys packages', () => {
    expect(list({ name: 'סלסילת פטריות', amount: 2 })).toEqual({ פטריות: '500 גרם' });
    expect(list({ name: 'חבילות בישקוטים', amount: 3 })).toEqual({ בישקוטים: '3 חבילות' });
    expect(list({ name: 'בקבוק יין לבן' })).toEqual({ 'יין לבן': '750 מ״ל' });
    // 112 grams are left in a can without the oil.
    expect(list({ name: 'טונה מסוננת', unit: 'gram', amount: 448 })).toEqual({ טונה: '4 קופסאות' });
  });
  it('takes the juice of two lemons from two lemons', () => expect(list({ name: 'קליפת לימון, מגוררת מ-2 לימונים' })).toEqual({ לימונים: '2' }));
  it('adds salt by weight to salt by the spoon', () => expect(Object.values(list({ name: 'מלח', unit: 'gram', amount: 12 }, { name: 'מלח', unit: 'tsp', amount: 1 }))[0]).not.toContain('+'));
  it('does not count on a whole bottle of oil at home', () => {
    const at = (amount: number) => listOf(KEPT, [{ recipe: of('א', { name: 'שמן לטיגון עמוק', unit: 'ml', amount }), scale: 1 }], new Set(['oil']));
    expect(at(60).home).toHaveLength(1);
    expect(at(1200).buy).toHaveLength(1);
  });
});
