import { describe, expect, test } from 'vitest';
import { typed } from '../../test/typed';
import { buildRecipe } from '../form';
import { readText } from '../import/text';
import { toImportedForm } from '../import/toForm';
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

/* Each of these was offered once, and a cook who read it found the mistake. */
describe('what a cook found', () => {
  const read = (category: Recipe['category'], title: string, ing: string, steps: string): Recipe => {
    const form = toImportedForm(readText(`${title}\n\nמצרכים:\n${ing.split(' / ').join('\n')}\n\nאופן ההכנה:\n${steps.split(' / ').map((s, k) => `${k + 1}. ${s}`).join('\n')}`)!, { kind: 'web', label: 'בדיקה' }).form;
    return buildRecipe({ ...form, category, kosher: form.kosher || 'פרווה', minutes: form.minutes || '30' }, { id: `own-${title.length}-${steps.length}`, original: null, book: [] }).recipe!;
  };
  const named = (title: string) => recipes.find(r => r.title === title)!, short = (c: Changes) => c.recipe.steps.map(s => s.short).join(' '), long = (c: Changes) => c.recipe.steps.map(s => s.detailed ?? s.short).join(' ');
  const amount = (r: Recipe, re: RegExp) => items(r).filter(i => re.test(i.name)).map(i => i.amount);

  test('no word is left of the eggs that were changed for something else', () => {
    const wrong = of('noeggs', 'vegan').flatMap(({ c, at }) => (c.rows.some(e => /^ביצ/.test(e.swap ? items(ways.find(w => w.c === c)!.r).find(i => i.id === e.swap!.id)!.name : '')) && /(?<![א-ת])[ובהל]{0,2}ביצ(ה|ים)(?![א-ת])/.test(texts(c.recipe).map(x => x.text).join(' ').replace(/\{[^}]*\}/g, '')) ? [at] : []));
    expect(wrong).toEqual([]);
    expect(offersOf(named('שניצל עוף')).has('noeggs')).toBe(true);
  });
  test('where the meat of the stuffed cabbage is gone, nobody fills with meat', () => { expect(long(change(named('כרוב ממולא'), [['vegan', 1]])!)).not.toMatch(/בשר/); });
  test('the water of the dough and of the grain is not the sauce', () => {
    const soup = read('soups', 'מרק קובה סלק', '500 גרם בשר טחון / 2 כוסות סולת / 1 כוס מים לבצק / 4 סלקים / 1 בצל / 3 כפות רסק עגבניות / 8 כוסות מים / 1/4 כוס מיץ לימון / 1 כף מלח / 3 כפות שמן', 'מטגנים את הבצל עם הבשר 10 דקות. / מערבבים סולת, מים לבצק וקצת מלח ולשים. / יוצרים כדורים, ממלאים בבשר וסוגרים. / מבשלים את הסלקים, רסק העגבניות, המים והמלח 30 דקות. / מוסיפים את הקובות ואת מיץ הלימון ומבשלים 25 דקות.');
    for (const id of ['sauce', 'thick'] as const) for (const level of [1, 2] as const) { const c = change(soup, [[id, level]]); if (c) expect(amount(c.recipe, /לבצק/), `${id}${level}`).toEqual(amount(soup, /לבצק/)); }
    const salad = read('salads', 'סלט קינואה', '1 כוס קינואה / 2 כוסות מים / 1 מלפפון / 10 עגבניות שרי / 1/4 כוס שמן זית / 1 קורט מלח', 'מבשלים קינואה במים 15 דקות ומצננים. / קוצצים את המלפפון ועגבניות השרי. / מערבבים הכול עם שמן הזית והמלח.');
    expect(dishOf(salad).kind).toBe('salad'); expect(offersOf(salad).has('sauce')).toBe(false);
  });
  test('what is ground is a spread, and what is filled with raw meat is not opened again', () => {
    const hummus = read('salads', 'חומוס ביתי', '500 גרם גרגרי חומוס יבשים / 1 כוס טחינה גולמית / 1/4 כוס מיץ לימון / 3 שיני שום / 1 כפית מלח', 'מבשלים את החומוס שעה וחצי עד שרך. / טוחנים במעבד מזון עם הטחינה, מיץ הלימון, השום והמלח.');
    expect(dishOf(hummus).kind).toBe('spread'); expect(offersOf(hummus).has('veg')).toBe(false);
    const arayes = read('meat', 'עראייס', '500 גרם בשר טלה טחון / 5 פיתות / 1 בצל מגורר / 1 כפית מלח / 3 כפות שמן זית', 'מערבבים בשר טחון עם הבצל והמלח. / חוצים את הפיתות וממלאים כל חצי בשכבה דקה של בשר. / מברישים בשמן זית וצולים במחבת פסים 4 דקות מכל צד.');
    expect(short(change(arayes, [['sour', 1]])!)).toMatch(/לסחיטה/); expect(offersOf(arayes).has('veg')).toBe(false);
  });
  test('more meat in a patty is a longer step', () => { const r = named('המבורגר ביתי'), min = (t: string) => Number(t.match(/(\d+) דקות מכל צד/)?.[1]); expect(min(short(change(r, [['protein', 1]])!))).toBe(min(r.steps.map(s => s.short).join(' ')) + 1); });
  test('no vanilla beside feta', () => { const r = read('dairy', 'פנקייק ירק מלוח', '1 כוס קמח / 2 ביצים / 3/4 כוס חלב / 2 קישואים מגוררים / 100 גרם גבינת פטה מפוררת / 1 כפית אבקת אפייה / 3 כפות שמן לטיגון', 'מערבבים בקערה קמח ואבקת אפייה. / מוסיפים ביצים וחלב וטורפים. / מוסיפים את הקישואים והגבינה. / מטגנים במחבת עם שמן 3 דקות מכל צד.'); expect(dishOf(r).kind).toBe('pancake'); expect(offersOf(r).has('strong')).toBe(false); });
  test('lentils that grow get water, in every pot', () => {
    const wrong = [...of('protein')].flatMap(({ r, c, at }) => { const was = items(r).find(i => /^עדשים(?! .*מבושל)/.test(i.name) && i.unit === 'cup'), now = was && by(c.recipe).get(was.id), wet = (x: Recipe) => items(x).filter(i => /^מים/.test(i.name) && i.unit === 'cup').reduce((n, i) => n + i.amount, 0); return was && now && now.amount > was.amount && wet(c.recipe) <= wet(r) ? [at] : []; });
    expect(wrong).toEqual([]);
  });
  test('the pepper that replaces a hot one does not lie in strips in a mixture', () => {
    const wrong = of('mild').flatMap(({ r, c, at }) => (['fried', 'breaded', 'burger', 'spread', 'pie'].includes(dishOf(r).kind) && items(c.recipe).some(i => /גמב.*ברצועות/.test(i.name) && !by(r).has(i.id)) ? [at] : []).concat(['fried', 'breaded', 'eggs', 'pie', 'salad'].includes(dishOf(r).kind) && c.rows.some(e => e.swap && /ברצועות/.test(e.swap.item.name)) ? [at] : []));
    expect(wrong).toEqual([]);
  });
  test('potatoes are squeezed before the eggs, and cut once', () => {
    const c = change(named('קייזלאך'), [['crisp', 2]])!, at = c.recipe.steps.findIndex(s => /לסחוט שוב/.test(s.short)); expect(at).toBeGreaterThanOrEqual(0); expect(at).toBeLessThan(c.recipe.steps.findIndex(s => s.short.includes('{eggs}')));
    expect(long(change(named('תפוחי אדמה בתנור'), [['crisp', 2]])!).match(/לפלחים/g)).toHaveLength(1);
  });
  test('three minutes more are not told after it was cooled', () => { for (const t of ['אייר קיכלאך (עוגיות אבלות)', 'מגולגלות תמרים']) expect(long(change(named(t), [['crisp', 1]])!), t).not.toMatch(/עוד 3 דקות/); });
  test('an hour of straining is in the time of the whole', () => { const r = named('גבינה מתובלת של יום שישי'); expect(change(r, [['thick', 2]])!.recipe.totalMinutes).toBe(r.totalMinutes + 60); });
  test('nothing lies on paper and on a rack at once', () => { expect([...ways, ...several].filter(({ c }) => c.recipe.steps.some(s => /על נייר אפייה/.test(s.short) && /על רשת שמונחת/.test(s.short))).map(w => w.at)).toEqual([]); });
  test('"the same amount" is said only of the same amount', () => {
    const wrong = [...ways, ...several].flatMap(({ r, c, at }) => c.rows.flatMap(e => { const was = e.swap && by(r).get(e.swap.id), now = was && by(c.recipe).get(was.id); return was && now && /(אותה|באותה) כמות/.test(e.why) && was.unit === now.unit && Math.abs(now.amount / was.amount - 1) > 0.05 ? [`${at}: ${e.why}`] : []; }));
    expect([...new Set(wrong)]).toEqual([]);
  });
  test('syrup meets a hot cake, and muffins are not called a cake', () => {
    const r = named('עוגת תפוזים בחושה'), c = change(r, [['quick', 1], ['moist', 2]])!; expect(short(c)).toMatch(/על המאפינס החמים/); expect(short(c)).not.toMatch(/על העוגה|לחלק בין התבניות/);
    const wrong = of('moist').flatMap(({ c, at }) => { const k = c.recipe.steps.findIndex(s => s.id === 'xsyrup'); return k > 0 && /לקרר|מקררים/.test(`${c.recipe.steps[k - 1]!.short} ${c.recipe.steps[k - 1]!.detailed ?? ''}`) ? [at] : []; }); expect(wrong).toEqual([]);
  });
  test('two directions that take the sauce back do not promise it', () => {
    const r = mixes.concat(recipes).find(x => dishOf(x).mix === 'pasta' && items(x).some(i => i.id === 'cream')); if (!r) return;
    const c = change(r, [['sauce', 1], ['fat', 2]]); if (c && by(c.recipe).get('cream')!.amount < by(r).get('cream')!.amount * 0.6) expect(c.out).not.toMatch(/הרבה רוטב/);
  });
});
