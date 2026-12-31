import { describe, expect, test } from 'vitest';
import { typed } from '../../test/typed';
import { choose, diceOf } from '../mix/choose';
import { mixRecipe, TEMPLATES } from '../mix/mix';
import type { Recipe } from '../recipe';
import { setupFor } from '../scaling';
import { SHELVES } from '../stock';
import { changesOf, offersOf, type Changes } from './adapt';
import { press, type DirectionId, type Level, type Picks } from './directions';
import { dishOf } from './dish';
import { gramsOf, isFrying, portionOf } from './nutrition';
import { minutesOf } from './oven';

/* What is promised is what the numbers and the steps say. General rules over all recipes: none of these is about one dish. */

const files = import.meta.glob('../../data/recipes/*.json', { eager: true, import: 'default' }) as Record<string, Recipe>;
const all = new Set(SHELVES.flatMap(s => s.items.map(i => i.id)));
const mixes = TEMPLATES.flatMap(t => Array.from({ length: 12 }, (_, k) => mixRecipe(t, choose(t, all, diceOf(t.id, k + 40))))).filter((r, k, a) => a.findIndex(x => x.id === r.id) === k);
const recipes = [...Object.values(files), ...typed, ...mixes];
const items = (r: Recipe) => r.parts.flatMap(p => p.ingredients);
const by = (r: Recipe) => new Map(items(r).map(i => [i.id, i]));
const change = (r: Recipe, picks: Picks, off: string[] = []) => changesOf(r, { picks, off });
type Way = { r: Recipe; id: DirectionId; level: Level; c: Changes; at: string };
const ways: Way[] = recipes.flatMap(r => [...offersOf(r)].flatMap(([id, o]) => o.levels.map((_, k) => ({ r, id, level: (k + 1) as Level, c: change(r, [[id, (k + 1) as Level]])!, at: `${r.title} (${r.id}) ${id}${k + 1}` }))));
const of = (...ids: DirectionId[]) => ways.filter(w => ids.includes(w.id));
/** The same recipes with a few directions at once, always the same ones. */
const several = (() => {
  let n = 11; const dice = (m: number) => { n = (n * 48271) % 2147483647; return n % m; };
  return recipes.flatMap(r => { const ids = [...offersOf(r).keys()]; return ids.length < 2 ? [] : Array.from({ length: 5 }, () => { let picks: Picks = []; for (let k = 0; k < 2 + dice(5); k++) picks = press(picks, ids[dice(ids.length)]!, (1 + dice(2)) as Level).picks; const c = picks.length ? change(r, picks) : null; return c ? [{ r, c, at: `${r.title} (${r.id}) ${picks.map(p => p.join('')).join('+')}` }] : []; }).flat(); });
})();
const texts = (r: Recipe) => r.steps.flatMap(s => [s.short, s.detailed ?? s.short].map(text => ({ s, text })));

describe('what was fried and is baked now', () => {
  const FRIED = /שמן יחזור|לפני הטיגון|על נייר סופג|מחבת אחרת|לטגן מעט|על אש|אש בינונית|אש גבוהה/;
  const baked = recipes.flatMap(r => { const o = offersOf(r), fat = o.get('fat'); return (fat?.levels ?? []).flatMap((l, k) => l.edits.some(e => e.key === 'oven') ? [[], ...(o.get('crisp')?.levels ?? []).map((_, c) => ['crisp', (c + 1) as Level] as const)].map(more => ({ r, l, picks: [['fat', (k + 1) as Level], ...(more.length ? [more] : [])] as Picks })) : []); });
  test('is not told anything about hot oil', () => {
    const wrong = baked.flatMap(({ r, l, picks }) => { const c = change(r, picks)!, own = l.edits.find(e => e.key === 'oven')!.redo![0]!.id; return texts(c.recipe).filter(({ s, text }) => (s.id === own ? FRIED : /שמן יחזור|לפני הטיגון|על נייר סופג/).test(text)).map(x => `${r.title} ${picks.join('+')}: ${x.text}`).concat(FRIED.test(c.rows.map(e => e.head ?? '').join(' ')) ? [`${r.title}: ${c.rows.map(e => e.head).join()}`] : []); });
    expect(wrong).toEqual([]);
    expect(baked.length).toBeGreaterThan(30);
  });
  test('goes into an oven that was lit in time, and the recipe takes as long as its steps', () => {
    const wrong = baked.flatMap(({ r, l, picks }) => {
      const m = change(r, picks)!.recipe, own = l.edits.find(e => e.key === 'oven')!.redo![0]!.id, at = m.steps.findIndex(s => s.id === own), lit = m.steps.findIndex(s => /^תנור ל-\d+°/.test(s.short) || /מחממים תנור|לחמם תנור/.test(s.short)), t = setupFor(m, 1).time;
      const degrees = m.steps[at]!.short.match(/(\d{3})°/)?.[1], least = m.steps.reduce((n, s) => n + (s.time || s.id === own ? minutesOf(s, t.replace(/\d+–/, '')) : 0), 0);
      return [...(lit < 0 || lit > at ? [`${r.title}: nobody lights the oven`] : []), ...(degrees && lit >= 0 && !m.steps[lit]!.short.includes(degrees) ? [`${r.title}: ${m.steps[lit]!.short} / ${degrees}`] : []), ...(m.totalMinutes < Math.min(least, m.totalMinutes + 1) - 5 || (r.totalMinutes < least - 5 && m.totalMinutes < least - 5) ? [`${r.title}: ${m.totalMinutes} for ${least}`] : [])];
    });
    expect(wrong).toEqual([]);
  });
  test('and with the oven taken out it is fried again', () => {
    for (const { r, picks } of baked) { const c = change(r, picks, ['oven']); if (c) expect(texts(c.recipe).some(x => /על רשת שמונחת/.test(x.text)), r.title).toBe(false); }
  });
});

describe('where it is said', () => {
  /** A sentence that sends the cook back: the thing goes in with the rest, and the rest was poured, covered or served already. */
  test('nothing is added after the step poured, covered or served', () => {
    const DONE = /(שופכים|לשפוך|יוצקים|לצקת|מגישים|ולהגיש|ואופים|ומכסים|מכסים בשאר|לסגור|לתבנית ו|ומסננים)/, back = /(?:^|\. )((?:לרוטב|לתערובת|לבלילה|עם הבצל|עם הירקות|עם התבלינים|עם השום|עם הגזרים|לפני שסוגרים|לקערה|לסלט)[^.]*\{x[a-z0-9]+\})/;
    const wrong = [...ways, ...several].flatMap(({ r, c, at }) => texts(c.recipe).flatMap(({ s, text }) => {
      const was = r.steps.find(x => x.id === s.id), m = was && text.match(back);
      if (!m || /^(לפני כן|בקערה)/.test(text)) return [];
      return DONE.test(text.slice(0, m.index)) ? [`${at}: ${text}`] : [];
    }));
    expect([...new Set(wrong)]).toEqual([]);
    expect(several.length).toBeGreaterThan(600);
  });
  test('garlic is fried only where something is fried', () => {
    const wrong = [...ways, ...several].flatMap(({ c, at }) => c.recipe.steps.filter(s => /ולטגן דקה/.test(s.short) && !/מטגנים|צורבים|מקפיצים|מאדים|מזהיבים|אש בינונית/.test(`${s.verb} ${s.short}`)).map(s => `${at}: ${s.short}`));
    expect([...new Set(wrong)]).toEqual([]);
  });
  test('without a lid is on a medium fire, or nothing is reduced', () => {
    const lids = ways.flatMap(({ c, at }) => texts(c.recipe).filter(x => /בלי מכסה/.test(x.text) && c.all.some(e => e.key.endsWith('lid') && (e.say?.step === x.s.id || e.step?.step.id === x.s.id))).map(x => `${at}: ${x.text}`));
    expect(lids.filter(t => !/אש בינונית/.test(t))).toEqual([]);
    expect(lids.length).toBeGreaterThan(20);
  });
  test('one thing is one line: nothing is added that is there already', () => {
    const KIND = [/^עדשים/, /^גמב/, /^(גרגרי )?חומוס/, /^קורנפלור(?! ל)/, /^רסק/];
    const wrong = ways.flatMap(({ r, c, at }) => KIND.filter(k => { const n = (x: Recipe) => items(x).filter(i => k.test(i.name)).length; return n(c.recipe) > Math.max(1, n(r)); }).map(k => `${at}: ${k}`));
    expect(wrong).toEqual([]);
  });
});

describe('what is promised is in the numbers', () => {
  const numbers = (w: Way) => ({ a: portionOf(w.r), b: portionOf(w.c.recipe), work: w.c.all.every(e => e.key.startsWith('do')) });
  test('more protein, less fat, less sugar and lighter are enough to be worth it', () => {
    const wrong = of('protein', 'fat', 'sugar', 'light').flatMap(w => {
      const { a, b, work } = numbers(w);
      if (!a || !b || work) return [];
      const ok = { protein: b.protein - a.protein >= 2.99 || b.protein >= a.protein * 1.199, fat: b.fat <= a.fat * 0.951, sugar: b.sugar <= a.sugar * 0.901, light: b.kcal <= a.kcal * (w.level === 2 ? 0.901 : 0.951) }[w.id as 'protein'];
      return ok ? [] : [`${w.at}: ${JSON.stringify(a)} ${JSON.stringify(b)}`];
    });
    expect(wrong).toEqual([]);
  });
  test('"much lighter" is a quarter less', () => {
    const wrong = of('light').filter(w => { const { a, b } = numbers(w); return a && b && /קלה בהרבה/.test(w.c.out) && b.kcal > a.kcal * 0.751; }).map(w => `${w.at}: ${w.c.out}`);
    expect(wrong).toEqual([]);
  });
  /** Leaves weigh next to nothing: half as many again is seen in the pan. Between two slices of bread there is room for half. */
  test('more vegetables are vegetables on the plate, and a lot is more than a little', () => {
    const VEG = /(כרובית|כרישה|פולי|זיתים|עגבני|קישוא|גזר|גמב|כרוב|תרד|פטריות|מלפפונ|חציל|ברוקולי|בצל|סלרי|שומר|דלעת|דלורית|בטט|סלק|שעועית ירוקה|אפונה|תירס|חסה|עלי|כריש|קולרבי|אספרגוס|צנונ|פלפל)/;
    const grams = (r: Recipe) => items(r).filter(i => VEG.test(i.name) && !/קופסה|רסק|חרי[פף]|שחור|אבקת|יבש|פירורי|מיץ/.test(i.name)).reduce((n, i) => n + (gramsOf(i) ?? 0), 0);
    const wrong = of('veg').flatMap(w => { const per = (r: Recipe) => grams(r) / w.r.servings.amount, was = per(w.r), got = per(w.c.recipe) - was, leaves = items(w.r).some(i => /תרד/.test(i.name) && by(w.c.recipe).get(i.id)!.amount >= i.amount * 1.4); return w.r.servings.one.startsWith('מנה') && !leaves && got < (dishOf(w.r).kind === 'sandwich' ? 10 : 18) * w.level ? [`${w.at}: ${was.toFixed()} and ${got.toFixed()} more`] : []; });
    expect(wrong).toEqual([]);
  });
  test('ground meat that grew keeps its salt', () => {
    let seen = 0;
    const wrong = of('protein').flatMap(({ r, c, at }) => {
      const meat = (x: Recipe) => items(x).filter(i => /טחון/.test(i.name)).reduce((n, i) => n + (gramsOf(i) ?? 0), 0), salt = (x: Recipe) => items(x).filter(i => /^מלח/.test(i.name)).reduce((n, i) => n + (gramsOf(i) ?? 0), 0);
      const a = meat(r), b = meat(c.recipe);
      // In a sauce the salt is tasted at the end, and here it is inside, before anybody can taste.
      const inside = r.steps.some(s => items(r).some(i => /טחון/.test(i.name) && s.short.includes(`{${i.id}}`)) && items(r).some(i => /^מלח/.test(i.name) && s.short.includes(`{${i.id}}`)));
      if (!a || b <= a * 1.05 || !salt(r) || !inside || !['fried', 'burger', 'stew', 'pie'].includes(dishOf(r).kind)) return [];
      seen++;
      return salt(c.recipe) / b < salt(r) / a * 0.79 ? [`${at}: ${salt(r)} for ${a}, ${salt(c.recipe)} for ${b}`] : [];
    });
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThan(1);
  });
  test('as many muffin tins as there are muffins', () => {
    const TINS = ['', 'בתבנית שקעים', 'בשתי תבניות', 'בשלוש תבניות'];
    const wrong = [...of('quick'), ...several].flatMap(({ c, at }) => {
      const n = Number(c.all.find(e => e.key === 'cups' && c.marks.steps.size)?.head?.match(/\d+/)?.[0] ?? c.recipe.steps.map(s => s.short.match(/יוצאים בערך (\d+)/)?.[1]).find(Boolean) ?? 0), setup = setupFor(c.recipe, 1).setup;
      if (!n || !/שקעים/.test(setup)) return [];
      const tins = Math.ceil(n / 12 - 0.1);
      return setup.includes(TINS[tins] ?? 'בכמה תבניות') ? [] : [`${at}: ${n} in ${setup}`];
    });
    expect(wrong).toEqual([]);
  });
});

describe('what it is baked in', () => {
  const load = (r: Recipe) => items(r).filter(i => !isFrying(i) && !/^מים/.test(i.name)).reduce((n, i) => n + (gramsOf(i) ?? 0), 0);
  const inTins = (r: Recipe) => r.scaling.length > 1 && ['pie', 'tray', 'quiche', 'baked'].includes(dishOf(r).kind) && r.scaling.some(s => /תבני/.test(s.setup));
  test('a dish that grew is in the tin that is meant for so much', () => {
    let moved = 0;
    const wrong = [...ways, ...several].flatMap(({ r, c, at }) => {
      const m = c.recipe, ratio = load(m) / load(r);
      if (!inTins(r) || c.all.some(e => e.scaling) || ratio <= 1.13 || (ratio <= 1.31 && /סבבים/.test(setupFor(r, ratio).setup))) return [];
      return [0.5, 1, 1.5, 2].flatMap(s => {
        const now = setupFor(m, s), top = r.scaling.at(-1)!.upTo, due = setupFor(r, Math.min(s * ratio, top)), near = setupFor(r, Math.min(s * ratio * 0.97, top)), n = (t: string) => Number(t.match(/ב-?(\d+) תבניות/)?.[1] ?? 0);
        if (s === 1 && now.setup !== setupFor(r, 1).setup) { moved++; if (!c.out.includes(now.setup)) return [`${at}: the tin is not told`]; if (m.totalMinutes < r.totalMinutes + (/סבבים/.test(now.setup) ? 15 : 0)) return [`${at}: ${m.totalMinutes}`]; }
        return now.setup === due.setup || now.setup === near.setup || n(now.setup) >= n(due.setup) && n(due.setup) > 0 || now.time === due.time && /שלוש/.test(now.setup) ? [] : [`${at} ×${s}: ${now.setup}, and not ${due.setup}`];
      });
    });
    expect([...new Set(wrong)]).toEqual([]);
    expect(moved).toBeGreaterThan(20);
  });
  test('half the potatoes of a stew need less water', () => {
    const wrong = of('light').flatMap(({ r, c, at }) => {
      const now = by(c.recipe), p = items(r).find(i => /^תפוח(י)? אדמה/.test(i.name)), w = items(r).find(i => /^מים/.test(i.name)), n = p && now.get(p.id);
      return dishOf(r).kind === 'stew' && p && w && n && n.amount <= p.amount * 0.6 && !c.all.some(e => e.items) && now.get(w.id)!.amount >= w.amount && (gramsOf(w) ?? 0) >= 200 ? [`${at}: ${w.amount}`] : [];
    });
    expect(wrong).toEqual([]);
  });
});
