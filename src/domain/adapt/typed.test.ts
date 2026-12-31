import { describe, expect, test } from 'vitest';
import { failed, typed } from '../../test/typed';
import { scaleIngredient } from '../amounts';
import { containsOf, isDairy, isMeat } from '../diet';
import { manyOf } from '../plural';
import { recipeSchema, type Recipe } from '../recipe';
import { referencedIds, renderStepText } from '../stepText';
import { changesOf, fitted, offersOf, told } from './adapt';
import { press, type DirectionId, type Level, type Picks } from './directions';
import { dishOf } from './dish';
import { WITHOUT } from './not';

const items = (r: Recipe) => r.parts.flatMap(p => p.ingredients);
const named = (title: string) => typed.find(r => r.title === title)!;
const offers = (title: string) => [...offersOf(named(title)).keys()];
const change = (r: Recipe, ...picks: Array<[DirectionId, Level]>) => changesOf(r, { picks, off: [] })!;
/** All that must hold for any recipe, whatever was asked of it. */
function wrong(r: Recipe, picks: Picks, off: string[] = []): string[] {
  const at = `${r.title} ${picks.map(p => p.join('')).join('-')}${off.length ? ` without ${off.join()}` : ''}`, c = changesOf(r, { picks, off });
  if (!c) return [`${at}: nothing`];
  const m = c.recipe, out: string[] = [], parsed = recipeSchema.safeParse(m), names = items(m).map(i => i.name), said = new Set(m.steps.flatMap(s => referencedIds(s.short)));
  if (!parsed.success) out.push(parsed.error.issues[0]!.message);
  if (names.some(isMeat) && names.some(isDairy)) out.push('meat and milk');
  if (!off.length) for (const [d] of picks) if (WITHOUT[d]?.some(x => containsOf(m).has(x))) out.push(`still has what ${d} leaves out`);
  for (const i of items(m)) if (i.id.startsWith('x') && !said.has(i.id)) out.push(`${i.name} is in no step`);
  for (const k of [0.5, 1, 3]) {
    for (const i of items(m)) if (/NaN|undefined|^0$/.test(String(scaleIngredient(i, k).amount))) out.push(`${i.name} ×${k}`);
    for (const s of m.steps) for (const t of [s.short, s.detailed ?? '']) { const text = renderStepText(t, m, k).map(x => x.text).join(''); if (/[{}]| {2}|\.\.|undefined|NaN|\s[.,]/.test(text)) out.push(text); }
    for (const e of c.all) { const { head, tag } = told(e, r, m, k); if (!head || !tag || /undefined|NaN|[{}]/.test(head + tag)) out.push(`${head} | ${tag}`); }
  }
  return out.map(x => `${at}: ${x}`);
}
const each = (r: Recipe) => [...offersOf(r)].flatMap(([id, o]) => o.levels.map((_, k) => [id, (k + 1) as Level] as const));

describe('recipes that somebody typed', () => {
  test('are read, and can be adapted although they are only drafts', () => {
    expect(failed).toEqual([]);
    expect(typed.length).toBeGreaterThan(50);
    expect(typed.filter(r => !offersOf(r).size).map(r => r.title)).toEqual([]);
    expect(typed.filter(r => r.draft).length).toBeGreaterThan(30);
  });

  test('every direction makes a proper recipe', () => { expect(typed.flatMap(r => each(r).flatMap(p => wrong(r, [p])))).toEqual([]); });

  test('several at once, also with some of it taken out', () => {
    let n = 7; const dice = (m: number) => { n = (n * 48271) % 2147483647; return n % m; };
    const bad = typed.flatMap(r => { const ids = [...offersOf(r).keys()]; return Array.from({ length: 12 }, () => {
      let picks: Picks = []; for (let k = 0; k < 2 + dice(4); k++) picks = press(picks, ids[dice(ids.length)]!, (1 + dice(2)) as Level).picks;
      if (!picks.length) return [];
      const keys = changesOf(r, { picks, off: [] })?.all.map(e => e.key) ?? [], off = keys.filter(() => dice(3) === 0);
      return [...wrong(r, picks), ...(off.length && off.length < keys.length ? wrong(r, picks, off) : [])];
    }).flat(); });
    expect(bad).toEqual([]);
  });

  test('a version that was kept can be adapted again', () => {
    const bad = typed.flatMap(r => [...offersOf(r).keys()].flatMap(id => { const kept: Recipe = { ...fitted(r, { picks: [[id, 1]], off: [] }), id: `own-kept-${id}` }; return [...offersOf(kept).keys()].flatMap(next => wrong(kept, [[next, 1]])); }));
    expect(bad).toEqual([]);
  });

  test('where the steps are only words, nothing in them is contradicted', () => {
    for (const r of typed) {
      const plain: Recipe = { ...r, id: `${r.id}-plain`, steps: r.steps.map(s => { const f = (t: string) => t.replace(/\{([a-z0-9]+)\}/g, (_, id) => items(r).find(i => i.id === id)!.name); return { ...s, short: f(s.short), ...(s.detailed && { detailed: f(s.detailed) }) }; }) };
      for (const [id, level] of each(plain)) expect(changesOf(plain, { picks: [[id, level]], off: [] })!.all.filter(e => e.set || e.swap || e.drop).map(e => `${r.title} ${id} ${e.key}`)).toEqual([]);
    }
  });
});

describe('what they are', () => {
  test.each([['שניצל עוף', 'breaded'], ['שניצל דג', 'breaded'], ['המבורגר ביתי', 'burger'], ['פנקייקים', 'pancake'], ['פנקייק אמריקאי', 'pancake'], ['לביבות גבינה', 'pancake'], ['קיש בצל', 'quiche'], ['לזניה', 'baked'], ['פסטה בולונז בתנור', 'baked'], ['פירה', 'puree'], ['לימונדה', 'drink'], ['סלט טונה', 'salad'], ['מוקפץ בקר', 'pan'], ['לביבות תפוחי אדמה', 'fried'], ['בולונז', 'pasta'], ['חמין לשבת', 'stew'], ['בראוניז', 'batter']])('%s: %s', (title, kind) => { expect(dishOf(named(title)).kind).toBe(kind); });

  // Each of these was offered once, and would have spoiled the dish.
  test.each<[string, DirectionId[]]>([
    ['שניצל עוף', ['veg', 'sauce', 'sweet', 'thick', 'creamy']], ['פנקייקים', ['hot', 'veg', 'sour', 'sauce', 'protein']], ['מרק עוף', ['thick', 'creamy', 'protein']], ['אורז לבן', ['light', 'sauce']], ['פירה', ['hot', 'veg', 'sauce']],
    ['חמין לשבת', ['sour', 'veg', 'thick']], ['תפוחי אדמה בתנור', ['light']], ['חביתת ירק', ['sour']], ['קיש בצל', ['quick']], ['לחם מחיטה מלאה', ['hot', 'veg', 'nogluten']], ['טירמיסו', ['hot', 'nomilk', 'strong']],
  ])('%s is not offered what does not suit it', (title, not) => { expect(offers(title).filter(id => not.includes(id))).toEqual([]); });

  test.each<[string, DirectionId[]]>([
    ['שניצל עוף', ['hot', 'sour', 'strong', 'protein', 'fat', 'crisp', 'noeggs', 'nogluten']], ['בולונז', ['hot', 'sauce', 'veg', 'light', 'protein', 'nogluten']], ['קארי עוף בקוקוס', ['sauce', 'sour', 'hot', 'veg']], ['מרק כתום', ['thick', 'creamy', 'nomilk']], ['שקשוקה', ['sauce', 'hot', 'protein']], ['מוקפץ בקר', ['sauce', 'protein', 'nosoy']], ['חמין לשבת', ['hot', 'sauce', 'light']],
  ])('%s is offered what people ask of it', (title, wanted) => { expect(wanted.filter(id => !offers(title).includes(id))).toEqual([]); });
});

describe('as a cook would do it', () => {
  const step = (r: Recipe, ...picks: Array<[DirectionId, Level]>) => change(r, ...picks).recipe.steps.map(s => `${s.verb} ${s.short}`).join('\n');
  test('what is put on a cutlet is dry', () => { expect(step(named('שניצל עוף'), ['nogluten', 1])).not.toMatch(/מים קרים/); });
  test('peppers go into the sauce, and not into the meatballs', () => { const c = change(named('קציצות ברוטב'), ['veg', 2]).recipe; expect(c.steps.find(s => s.short.includes('{xgamba}'))!.short).toMatch(/מבשלים/); });
  test('the egg that is added is in the filling', () => { const r = named('קיש בצל'), e = change(r, ['protein', 1]).all[0]!; expect(items(r).find(i => i.id === e.set!.id)!.name).toMatch(/למילוי/); });
  test('no tomato paste in a coconut curry', () => { for (const id of ['strong', 'sauce'] as const) expect(items(change(named('קארי עוף בקוקוס'), [id, 2]).recipe).some(i => /רסק/.test(i.name))).toBe(false); });
  test('no garlic in a sweet kugel', () => { expect(items(change(named('קוגל אטריות'), ['strong', 2]).recipe).some(i => /שום/.test(i.name))).toBe(false); });
  test('no crushed garlic for an hour in the oven', () => { expect(items(change(named('תפוחי אדמה בתנור'), ['strong', 2]).recipe).find(i => /שום/.test(i.name))!.name).toMatch(/בקליפה/); });
  test('the starch goes in after the potatoes are squeezed', () => { const c = change(named('לביבות תפוחי אדמה'), ['crisp', 2]).recipe.steps; expect(c.findIndex(s => s.short.includes('{xstarch}'))).toBeGreaterThan(c.findIndex(s => /סוחטים/.test(s.short))); });
  test('two of something are called by their name', () => {
    expect(['ביצה', 'עוף שלם', 'בצל קטן', 'תפוח אדמה', 'ביצה קשה', 'קופסת טונה', 'חזה עוף', 'עגבנייה גדולה', 'לימון, רק המיץ'].map(manyOf)).toEqual(['ביצים', 'עופות שלמים', 'בצלים קטנים', 'תפוחי אדמה', 'ביצים קשות', 'קופסאות טונה', 'חזה עוף', 'עגבניות גדולות', 'לימונים, רק המיץ']);
  });
});
