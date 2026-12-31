import { describe, expect, test } from 'vitest';
import { scaleIngredient } from '../amounts';
import { containsOf, isDairy, isMeat } from '../diet';
import { choose, diceOf } from '../mix/choose';
import { mixRecipe, TEMPLATES } from '../mix/mix';
import { recipeSchema, type Recipe } from '../recipe';
import { listOf } from '../shopping';
import { stockItem, SHELVES } from '../stock';
import { referencedIds, renderStepText } from '../stepText';
import { changesOf, fitId, fitOf, fitted, offersFor, offersOf, readFit, restOf, told, wantedText } from './adapt';
import { DIRECTIONS, press, type DirectionId, type Level, type Picks } from './directions';
import { findRecipe } from './find';
import { typed } from '../../test/typed';
import { dishOf } from './dish';
import { WITHOUT } from './not';
import { portionOf } from './nutrition';
import { heatOf, sugarOf } from './dose';
import { spoonsOf } from './taste';

const files = import.meta.glob('../../data/recipes/*.json', { eager: true, import: 'default' }) as Record<string, Recipe>;
const samples = import.meta.glob('../../test/recipes/*.json', { eager: true, import: 'default' }) as Record<string, Recipe>;
const all = new Set(SHELVES.flatMap(s => s.items.map(i => i.id)));
/** Each kind of improvised dish six times, each time from other things. */
const mixes = TEMPLATES.flatMap(t => [0, 1, 2, 3, 4, 5].map(k => mixRecipe(t, k ? choose(t, all, diceOf(t.id, k)) : choose(t, all)))).filter((r, k, a) => a.findIndex(x => x.id === r.id) === k);
const recipes = [...Object.values(files), ...Object.values(samples), ...mixes];
/** Every way in which every recipe can be taken, one direction at a time. */
const ways = recipes.flatMap(r => [...offersOf(r)].flatMap(([id, o]) => o.levels.map((_, k) => ({ r, id, level: (k + 1) as Level, offer: o }))));
const items = (r: Recipe) => r.parts.flatMap(p => p.ingredients);
const make = (r: Recipe, picks: Picks, off: string[] = []) => fitted(r, { picks, off });
const by = (r: Recipe) => new Map(items(r).map(i => [i.id, i]));

describe('every direction of every recipe', () => {
  test('there is much to choose from, and each direction is found somewhere', () => {
    expect(ways.length).toBeGreaterThan(500);
    expect(DIRECTIONS.filter(d => !ways.some(w => w.id === d.id)).map(d => d.id)).toEqual([]);
    expect(mixes.length).toBeGreaterThan(TEMPLATES.length * 4);
  });

  test('is a proper recipe, whose steps speak of all that is in it', () => {
    const wrong: string[] = [];
    for (const { r, id, level } of ways) {
      const made = make(r, [[id, level]]), at = `${r.id} ${id}${level}`, parsed = recipeSchema.safeParse(made);
      if (!parsed.success) wrong.push(`${at}: ${parsed.error.issues[0]!.message}`);
      const said = new Set(made.steps.flatMap(s => referencedIds(s.short))), told = new Set(made.steps.flatMap(s => referencedIds(s.detailed ?? s.short)));
      for (const i of items(made)) if (i.id.startsWith('x') && (!said.has(i.id) || !told.has(i.id))) wrong.push(`${at}: ${i.name} is in no step`);
      if (new Set(made.steps.map(s => s.id)).size !== made.steps.length) wrong.push(`${at}: two steps are one`);
    }
    expect(wrong).toEqual([]);
  });

  test('puts no milk beside meat, and the recipe says what it is', () => {
    const wrong: string[] = [];
    for (const { r, id, level } of ways) {
      const made = make(r, [[id, level]]), names = items(made).map(i => i.name), was = items(r).map(i => i.name);
      if (names.some(isMeat) && names.some(isDairy)) wrong.push(`${r.id} ${id}${level}: meat and milk`);
      if (r.kosher === 'פרווה' && !was.some(isDairy) && names.some(isDairy) && id !== 'creamy' && id !== 'protein') wrong.push(`${r.id} ${id}${level}: became dairy`);
      if (names.some(isDairy) && made.kosher !== 'חלבי') wrong.push(`${r.id} ${id}${level}: has milk and is ${made.kosher}`);
    }
    expect(wrong).toEqual([]);
  });

  test('does what its name says, and a lot does more than a little', () => {
    const wrong: string[] = [], key = { protein: 'protein', fat: 'fat', sugar: 'sugar', light: 'kcal' } as const;
    for (const { r, id, level, offer } of ways) {
      const made = make(r, [[id, level]]), at = `${r.id} ${id}${level}`, out = WITHOUT[id];
      if (out && out.some(d => containsOf(made).has(d))) wrong.push(`${at}: it is still in there`);
      if (id in key) {
        const k = key[id as keyof typeof key], a = portionOf(r), b = portionOf(made);
        if (a && b && !offer.levels[level - 1]!.edits.every(e => e.key.startsWith('do')) && (id === 'protein' ? b[k] <= a[k] : b[k] >= a[k])) wrong.push(`${at}: ${k} from ${a[k].toFixed(1)} to ${b[k].toFixed(1)}`);
        if (a && b && level === 2) { const c = portionOf(make(r, [[id, 1]]))!; if (id === 'protein' ? b[k] <= c[k] : b[k] >= c[k]) wrong.push(`${at}: no more than a little`); }
      }
      if (level === 2 && JSON.stringify(offer.levels[0]!.edits.map(e => [e.key, e.set, e.items, e.head])) === JSON.stringify(offer.levels[1]!.edits.map(e => [e.key, e.set, e.items, e.head]))) wrong.push(`${at}: the same as a little`);
      if (id === 'quick' && made.totalMinutes >= r.totalMinutes) wrong.push(`${at}: ${made.totalMinutes} minutes`);
    }
    expect(wrong).toEqual([]);
  });

  /** Asked by the user: "קצת" and "הרבה" had the same ten minutes, and only the water was another. */
  test('a sauce that is reduced a lot is reduced for longer, and the recipe takes as long as it says', () => {
    const wrong: string[] = [], lid = (o: (typeof ways)[number]['offer'], k: number) => o.levels[k]?.edits.find(e => e.key.endsWith('lid')), n = (t?: string) => Number(t?.match(/\d+/)?.[0] ?? 0);
    let seen = 0;
    for (const r of [...recipes, ...typed]) for (const [id, o] of offersOf(r)) {
      const a = lid(o, 0), b = lid(o, 1), at = `${r.title} ${id}`;
      if (a && b) { seen++; if (n(b.head) <= n(a.head)) wrong.push(`${at}: ${a.head} / ${b.head}`); }
      for (const k of [0, 1]) { const e = lid(o, k), made = o.levels[k] && make(r, [[id, (k + 1) as Level]]); if (e?.longer && made!.totalMinutes < r.totalMinutes + e.longer) wrong.push(`${at}: ${made!.totalTime} with ${e.longer} minutes more`); }
    }
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThan(12);
    const fish = files['../../data/recipes/moroccan-fish.json']!, c = (l: Level) => changesOf(fish, { picks: [['thick', l]], off: [] })!;
    expect([c(1).recipe.totalMinutes, c(2).recipe.totalMinutes]).toEqual([55, 60]);
    expect(c(2).out).toContain('שעה סך הכול, במקום 50 דקות');
    expect(c(2).recipe.steps.map(s => s.id).slice(-4)).toEqual(['sauce', 'xlid', 'fish', 'finish']);
    expect(c(2).recipe.steps.find(s => s.id === 'xlid')!.time).toBe('10 דק׳');
  });

  /** Asked by the user: three spoons of lemon in a whole pot of fish and sauce are not felt. */
  test('a lot of sourness is tasted also in a big pot', () => {
    const wrong: string[] = [], acid = (r: Recipe) => items(r).filter(i => /^(מיץ לימון|חומץ)/.test(i.name)).reduce((s, i) => s + spoonsOf(i), 0);
    let seen = 0;
    for (const r of [...recipes, ...typed]) {
      const o = offersOf(r).get('sour'), d = dishOf(r);
      if (!o || o.levels.length < 2 || !['stew', 'pan', 'soup', 'rice', 'pasta', 'tray', 'eggs'].includes(d.kind)) continue;
      seen++;
      const was = acid(r), [a, b] = [1, 2].map(l => acid(make(r, [['sour', l as Level]]))) as [number, number], more = (b - was) / d.grams * 1000;
      if (b - was < 2 || (more < 1.25 && b < was * 1.9) || more > 4.1 || a <= was || b - was < (a - was) * 1.3) wrong.push(`${r.title}: ${was} → ${a.toFixed(1)}, ${b.toFixed(1)} (${more.toFixed(2)})`);
    }
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThan(35);
    const made = make(files['../../data/recipes/moroccan-fish.json']!, [['sour', 2]]);
    expect(acid(made)).toBeGreaterThanOrEqual(5);
    expect(made.steps.at(-1)!.short).toContain('{xlemonend}');
  });

  /** Asked by the user: what is added has to be tasted, and not to be lost in the mass. The floors are from docs/doses.md, and not from the code. */
  test('heat, sweetness and strength are felt in every dish, however big it is', () => {
    const wrong: string[] = [], heat = (r: Recipe) => items(r).reduce((s, i) => s + (/חריפ|צ׳ילי|חריף/.test(i.name) ? heatOf(i) : 0), 0), sugar = (r: Recipe) => items(r).reduce((s, i) => s + (/^(סוכר|דבש|סילאן)/.test(i.name) ? sugarOf(i) : 0), 0);
    const seen = { hot: 0, sweet: 0, strong: 0 };
    for (const r of [...recipes, ...typed]) {
      const d = dishOf(r), kg = d.grams / 1000, of = offersOf(r), wet = ['stew', 'pan', 'soup', 'rice', 'pasta', 'tray', 'eggs'].includes(d.kind);
      const both = (id: DirectionId) => (of.get(id)?.levels ?? []).map((_, k) => make(r, [[id, (k + 1) as Level]]));
      if (wet || ['fried', 'burger', 'breaded', 'spread'].includes(d.kind)) {
        const [a, b] = both('hot').map(m => heat(m) / kg);
        if (a && !items(r).some(i => /חזרת/.test(i.name))) { seen.hot++; if (a < 0.4 || (b && (b < 0.95 || b < a * 1.25 || b > 6))) wrong.push(`${r.title} hot: ${a.toFixed(2)}, ${b?.toFixed(2)}`); }
      }
      if (['stew', 'pan', 'tray'].includes(d.kind)) { const was = sugar(r) / kg, [a, b] = both('sweet').map(m => sugar(m) / kg); if (a) { seen.sweet++; if (a - was < 5 || (b && b < 24) || a > 60) wrong.push(`${r.title} sweet: ${was.toFixed(0)} → ${a.toFixed(0)}, ${b?.toFixed(0)}`); } }
      if (wet) {
        const was = by(r), cloves = (x: Recipe) => items(x).filter(i => /^שום|^שיני שום/.test(i.name)).reduce((s, i) => s + i.amount, 0);
        both('strong').forEach((m, k) => { seen.strong++; const grew = Math.max(...items(m).map(i => { const w = was.get(i.id); return w && w.unit === i.unit && /^(פפריקה|כמון|אבקת קארי|אורגנו|תימין|כורכום|בהרט|שום|ג׳ינג׳ר)/.test(i.name) ? i.amount / w.amount : 0; })), added = (cloves(m) - cloves(r)) / kg; if (grew < [1.4, 1.7][k]! && added < [1.4, 2.5][k]!) wrong.push(`${r.title} strong${k + 1}: ×${grew.toFixed(1)}, ${added.toFixed(1)} cloves more`); });
      }
    }
    expect(wrong).toEqual([]);
    expect(Math.min(seen.hot / 4, seen.sweet, seen.strong / 6)).toBeGreaterThan(8);
  });

  test('keeps to amounts that a kitchen knows', () => {
    const wrong: string[] = [];
    for (const { r, id, level } of ways) {
      const made = make(r, [[id, level]]), was = by(r), n = r.servings.amount;
      for (const i of items(made)) {
        const before = was.get(i.id), at = `${r.id} ${id}${level}: ${i.name} ${i.amount} ${i.unit}`;
        if (i.unit === 'clove' && i.amount > Math.max(20, (before?.amount ?? 0) * 1.6)) wrong.push(at);
        if (before && before.name === i.name && before.unit === i.unit && i.unit !== 'clove' && ((i.amount / before.amount > 3.01 && !(/לימון/.test(i.name) && i.unit === 'tbsp' && i.amount <= n * 1.8)) || i.amount / before.amount < 0.24)) wrong.push(`${at}, was ${before.amount}`);
        if (/^(צ׳ילי|פפריקה חריפה)/.test(i.name) && i.unit === 'tsp' && i.amount > Math.max(1, n) && !before) wrong.push(at);
        if (/^מלח/.test(i.name) && before && i.amount > before.amount * 1.61) wrong.push(`${at}, was ${before.amount}`);
        if (!before && i.unit === 'cup' && i.amount > 4) wrong.push(at);
        if (!before && /לימון|חומץ/.test(i.name) && i.unit === 'tbsp' && i.amount > n * 1.8) wrong.push(at);
        for (const s of [0.5, 1, 2, 3]) { const a = scaleIngredient(i, s); if (!a.amount || /NaN|undefined/.test(a.amount + a.unit)) wrong.push(`${at} ×${s}`); }
      }
    }
    expect(wrong).toEqual([]);
  });

  test('is told in words: a title, a reason and how it comes out', () => {
    const wrong: string[] = [];
    for (const { r, id, level } of ways) {
      const c = changesOf(r, { picks: [[id, level]], off: [] })!, at = `${r.id} ${id}${level}`;
      if (!c.out) wrong.push(`${at}: nothing about the outcome`);
      if (new Set(c.all.map(e => e.key)).size !== c.all.length) wrong.push(`${at}: two changes with one name`);
      for (const e of c.all) {
        if (!/^[a-z0-9]+$/.test(e.key)) wrong.push(`${at}: ${e.key}`);
        for (const s of [0.5, 1, 3]) { const { head, tag } = told(e, r, c.recipe, s); if (!head || !tag || /undefined|NaN|\{|\}/.test(head + tag)) wrong.push(`${at} ×${s}: ${head} | ${tag}`); }
        if (!/[.!?״]$/.test(e.why)) wrong.push(`${at}: "${e.why}"`);
        if (/—|–/.test(e.why + c.out)) wrong.push(`${at}: a dash`);
      }
      for (const s of c.recipe.steps) for (const t of [s.short, s.detailed ?? '']) for (const k of [0.5, 1, 2]) { const text = renderStepText(t, c.recipe, k).map(x => x.text).join(''); if (/[{}]|undefined|  |\.\.|\. \.| ,|,,/.test(text)) wrong.push(`${at}: "${text}"`); }
    }
    expect(wrong).toEqual([]);
  });

  test('each change can be taken out by itself', () => {
    const wrong: string[] = [];
    for (const { r, id, level } of ways) {
      const c = changesOf(r, { picks: [[id, level]], off: [] })!;
      for (const e of c.all) { const made = make(r, [[id, level]], [e.key]); if (!recipeSchema.safeParse(made).success) wrong.push(`${r.id} ${id}${level} without ${e.key}`); if (c.all.length > 1 && !fitOf(made)) wrong.push(`${r.id} ${id}${level} without ${e.key}: nothing is left`); }
    }
    expect(wrong).toEqual([]);
  });

  test('what it brings can be bought', () => {
    const unknown = new Set<string>();
    const rows = (recipe: Recipe) => listOf({ recipes: [], own: [], done: {}, need: [] }, [{ recipe, scale: 1 }], new Set()).buy.filter(x => x.department === 'other').map(x => x.name);
    for (const { r, id, level } of ways) { const was = new Set(rows(r)); for (const n of rows(make(r, [[id, level]]))) if (!was.has(n)) unknown.add(n); }
    expect([...unknown]).toEqual([]);
    expect(stockItem('chickpeas')).toBeTruthy();
  });
});

describe('as a cook would do it', () => {
  /** What was added to each step, by the step. */
  const said = ways.map(w => { const c = changesOf(w.r, { picks: [[w.id, w.level]], off: [] })!; return { ...w, c, at: `${w.r.id} ${w.id}${w.level}`, says: c.all.flatMap(e => (e.say ? [{ step: e.say.step, text: e.say.text, items: e.items ?? [] }] : [])) }; });
  const verb = (r: Recipe, id: string) => r.steps.find(s => s.id === id)!.verb;
  test('no taste is boiled away with the pasta or the rice, and nothing burns in a long roast', () => {
    const wrong = said.flatMap(({ r, at, says }) => says.filter(s => s.items.length && ((/^mix-pasta/.test(r.id) && ['pasta', 'water'].includes(s.step)) || (/^mix-(stirfry|stew|salad)/.test(r.id) && s.step === 'grain') || (/^mix-tray/.test(r.id) && ['head', 'heat', 'roast'].includes(s.step)))).map(s => `${at}: ${s.text}`));
    expect(wrong).toEqual([]);
  });
  test('nothing is cooked on after eggs or fish are done', () => {
    const wrong = said.flatMap(({ r, at, c }) => { const last = r.steps.find(s => (s.id === 'fish' && s.time === '{time}') || (s.id === 'eggs' && s.time === '{time}'))?.id; return last && /^mix/.test(r.id) ? c.all.filter(e => e.step && /לבשל עוד [2-9]/.test(e.step.step.short) && r.steps.findIndex(s => s.id === e.step!.after) >= r.steps.findIndex(s => s.id === last)).map(e => `${at}: ${e.step!.step.short}`) : []; });
    expect(wrong).toEqual([]);
  });
  test('no blender goes into a pot with bones', () => {
    const wrong = said.filter(({ r, says }) => items(r).some(i => /^(שוק|כרע|כנפ)/.test(i.name)) && says.some(s => /בלנדר/.test(s.text) && !/להוציא את העוף/.test(s.text))).map(w => w.at);
    expect(wrong).toEqual([]);
  });
  test('garlic is in the pan for a minute only', () => {
    const wrong = said.flatMap(({ r, at, says }) => says.filter(s => s.items.some(i => i.id === 'xgarlic') && verb(r, s.step) === 'מטגנים' && !/דקה|מתובל/.test(s.text)).map(s => `${at}: ${s.text}`));
    expect(wrong).toEqual([]);
  });
  test('soy never grows until the dish is only salty', () => {
    const wrong = said.flatMap(({ c, r, at }) => items(c.recipe).filter(i => /סויה/.test(i.name)).filter(i => { const was = by(r).get(i.id); return was && was.unit === i.unit && i.amount > Math.max(was.amount * 1.35, was.amount + 0.5); }).map(i => `${at}: ${i.amount}`));
    expect(wrong).toEqual([]);
  });
  test('what comes out is told once, and in no more than a few sentences', () => {
    const wrong = said.flatMap(({ at, c }) => { const all = c.out.split(/(?<=[.!?])\s+/); return new Set(all).size !== all.length || all.length > 5 ? [`${at}: ${c.out}`] : []; });
    expect(wrong).toEqual([]);
  });
  test('two that undo each other promise nothing that is not so', () => {
    const r = files['../../data/recipes/savta-beef-goulash.json']!, c = changesOf(r, { picks: [['light', 1], ['protein', 2]], off: [] })!, a = portionOf(r)!, b = portionOf(c.recipe)!;
    expect(/לא יוצאת קלה/.test(c.out)).toBe(b.kcal > a.kcal * 1.005);
  });
  test('a sentence that comes first is first, also beside others', () => {
    const r = files['../../data/recipes/savta-olive-eggplant.json']!, c = changesOf(r, { picks: [['fat', 1]], off: [] })!;
    expect(c.recipe.steps[0]).toMatchObject({ verb: 'קודם', short: expect.stringMatching(/^להמליח/) });
    expect(c.marks.steps.get(c.recipe.steps[0]!.id)).toEqual({ whole: true });
  });
  test('cups and spoons of the same thing are told apart by what is in them', () => {
    const r = files['../../data/recipes/savta-asian-cabbage.json']!, c = changesOf(r, { picks: [['sour', 2], ['sauce', 1]], off: [] })!;
    expect(items(c.recipe).find(i => i.id === 'vinegar')).toMatchObject({ amount: 6, unit: 'tbsp' });
  });
});

describe('several at once', () => {
  const pairs = recipes.flatMap(r => { const ids = [...offersOf(r).keys()]; return ids.flatMap((a, i) => ids.slice(i + 1).map(b => ({ r, a, b }))); });
  test('any two that do not contradict make a proper recipe', () => {
    const wrong: string[] = [];
    for (const { r, a, b } of pairs) for (const level of [1, 2] as const) {
      const picks = press(press([], a, level).picks, b, level).picks, made = make(r, picks), at = `${r.id} ${a}+${b} ${level}`, parsed = recipeSchema.safeParse(made);
      if (!parsed.success) wrong.push(`${at}: ${parsed.error.issues[0]!.message}`);
      const names = items(made).map(i => i.name);
      if (names.some(isMeat) && names.some(isDairy)) wrong.push(`${at}: meat and milk`);
      for (const [id] of picks) if (WITHOUT[id]?.some(d => containsOf(made).has(d))) wrong.push(`${at}: ${id} is broken`);
      for (const s of made.steps) if (/[{}]| {2}|\.\./.test(renderStepText(s.short, made, 1).map(x => x.text).join(''))) wrong.push(`${at}: ${s.short}`);
    }
    expect(wrong).toEqual([]);
  });
  test('nothing is said twice: one amount for each thing, and one opening in each step', () => {
    const wrong = new Set<string>();
    for (const { r, a, b } of pairs) for (const level of [1, 2] as const) {
      const c = changesOf(r, { picks: press(press([], a, level).picks, b, level).picks, off: [] })!, at = `${r.id} ${a}+${b} ${level}`, sets = c.rows.flatMap(e => (e.set ? [e.set.id] : []));
      if (new Set(sets).size !== sets.length) wrong.add(`${at}: ${sets.join()}`);
      for (const s of c.recipe.steps) { const opens = s.short.match(/(?:עם הירקות|לרוטב|לתערובת|עם הבצל|לבלילה|עם התבלינים) גם/g) ?? []; if (new Set(opens).size !== opens.length) wrong.add(`${at}: ${s.short}`); if (/(^|\. )קודם /.test(s.short) && !/(^|\. )קודם /.test(r.steps.find(x => x.id === s.id)?.short ?? '')) wrong.add(`${at}: ${s.short}`); }
    }
    expect([...wrong]).toEqual([]);
  });
  test('who asks for more sauce gets more, also with less oil or less sugar in it', () => {
    const wet = (r: Recipe) => r.parts.filter(p => p.name === 'לרוטב').flatMap(p => p.ingredients).filter(i => ['cup', 'tbsp'].includes(i.unit) && !/^(מלח|קורנפלור|פפריקה)/.test(i.name)).reduce((n, i) => n + i.amount * (i.unit === 'cup' ? 16 : 1), 0), wrong: string[] = [];
    for (const { r, a, b } of pairs) if (/^mix-(tray|stirfry|salad)/.test(r.id) && [a, b].includes('sauce') && wet(r) >= 3) for (const level of [1, 2] as const) { const picks = press(press([], a, level).picks, b, level).picks; if (picks.some(([p]) => p === 'sauce')) { const was = wet(r), now = wet(make(r, picks)); if (now < was * 1.15) wrong.push(`${r.id} ${a}+${b} ${level}: ${was} to ${now}`); } }
    expect(wrong).toEqual([]);
  });
  test('all of them together, for every recipe', () => {
    for (const r of recipes) { let picks: Picks = []; for (const id of offersOf(r).keys()) picks = press(picks, id, 2).picks; if (picks.length) expect(recipeSchema.safeParse(make(r, picks)).error?.issues ?? [], r.id).toEqual([]); }
  });
});

describe('the address', () => {
  test('leads back to the same recipe', () => {
    for (const { r, id, level } of ways) { const made = make(r, [[id, level]]); expect(findRecipe(recipes, made.id)?.id).toBe(made.id); expect(readFit(made.id)).toEqual({ base: r.id, wanted: { picks: [[id, level]], off: [] } }); expect(made.id).toMatch(/^[a-z0-9]+(-+[a-z0-9]+)*$/); }
  });
  test('an improvised dish is found again without the book', () => {
    const r = mixes[0]!, id = [...offersOf(r).keys()][0]!, made = make(r, [[id, 1]]);
    expect(findRecipe([], made.id)).toBe(made);
  });
  test('what nobody knows is left out, and nothing breaks', () => {
    const r = files['../../data/recipes/savta-beef-goulash.json']!, base = r.id;
    for (const bad of ['--fit-', '--fit-nothing2', '--fit-hot3', '--fit---off-x', '--fit-vegan1', '--fit-sweet2']) expect(findRecipe(recipes, base + bad), bad).toBe(r);
    expect(findRecipe(recipes, `${base}--fit-hot2-hot1-what1--off-nothing`)?.id).toBe(`${base}--fit-hot2`);
    expect(findRecipe(recipes, 'no-such-recipe--fit-hot1')).toBeUndefined();
  });
  test('taking everything out is the recipe itself', () => {
    const r = files['../../data/recipes/savta-beef-goulash.json']!, keys = changesOf(r, { picks: [['hot', 2]], off: [] })!.all.map(e => e.key);
    const made = make(r, [['hot', 2]], keys);
    expect(items(made)).toEqual(items(r));
    expect(fitId(r, { picks: [], off: [] })).toBe(r.id);
  });
});

describe('what is offered', () => {
  const r = (id: string) => files[`../../data/recipes/${id}.json`]!;
  const has = (id: string) => [...offersOf(r(id)).keys()];
  test('only what the dish can be', () => {
    expect(has('savta-beef-goulash')).not.toEqual(expect.arrayContaining(['vegan']));
    expect(has('savta-beef-goulash')).not.toContain('sweet');
    for (const [id, rec] of Object.entries(files)) if (rec.category === 'cakes' && !/compote/.test(rec.id)) for (const d of ['hot', 'sauce', 'veg', 'thick'] as DirectionId[]) expect(has(rec.id), id).not.toContain(d);
  });
  test('a home that does not eat something is not offered it', () => {
    for (const x of recipes) for (const diet of ['סויה', 'שום', 'חומוס', 'שמנת', 'קמח']) for (const [id, o] of offersFor(x, n => n.includes(diet))) for (const l of o.levels) expect(l.edits.some(e => [...(e.items ?? []), ...(e.swap ? [e.swap.item] : [])].every(i => i.name.includes(diet)) && Boolean(e.items || e.swap)) && l.edits.length === 1, `${x.id} ${id} ${diet}`).toBe(false);
  });
  test('what is there already is said, and not called impossible', () => {
    const rest = restOf(r('savta-beef-goulash'), offersOf(r('savta-beef-goulash')));
    expect(rest.already).toContain('בלי גלוטן');
    expect(rest.not).toContain('טבעוני');
    expect(rest.not).not.toContain('בלי גלוטן');
  });
  test('it reads as one says it', () => {
    expect(wantedText(r('savta-beef-goulash'), [['hot', 2], ['sauce', 1]])).toBe('הרבה יותר חריף, קצת יותר רוטב');
  });
  test('opposites: the last one stays', () => {
    expect(press([['hot', 2]], 'mild', 1)).toEqual({ picks: [['mild', 1]], left: ['hot'], why: 'opposite' });
    expect(press([['fat', 1]], 'light', 2).why).toBe('within');
    expect(press([['hot', 2]], 'hot', 2).picks).toEqual([]);
    expect(press([['hot', 2], ['sour', 1]], 'hot', 1).picks).toEqual([['hot', 1], ['sour', 1]]);
  });
});
