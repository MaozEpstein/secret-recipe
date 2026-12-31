import { breaksDiet, containsOf, isDairy, isMeat, type DietId } from '../diet';
import { inside, isUnfit } from '../fit';
import { timeText } from '../mix/mix';
import { isolate, scaleIngredient } from '../amounts';
import type { Ingredient, Recipe } from '../recipe';
import { DIRECTIONS, directionOf, pickedText, type DirectionId, type Level, type Picks } from './directions';
import { dishOf, type Dish } from './dish';
import { item, muchOf, put, set, together, type Edit, type Marks } from './edits';
import { forOven } from './oven';
import { FEEL, onMuffins, quick } from './feel';
import { FOOD } from './food';
import { mixRule } from './mixes';
import { notRule, WITHOUT } from './not';
import { portionOf, weightOf, type Portion } from './nutrition';
import { OWN } from './own';
import { into, TASTE, type Plan, type Rule, type Way } from './taste';
import { inBigger } from './tins';
import { typedRule } from './typed';

export interface Offer extends Way { id: DirectionId }
const ruleOf = (id: DirectionId): Rule | undefined => (WITHOUT[id] ? notRule(id) : TASTE[id] ?? FOOD[id] ?? FEEL[id]);

/** What was dairy only because of its butter is pareve now. When the recipe says more than its names do, it is believed. */
function kosherOf(after: Recipe, before: Recipe, told: boolean): Recipe['kosher'] {
  if (!told) return before.kosher;
  const names = after.parts.flatMap(p => p.ingredients.map(i => i.name));
  return names.some(isMeat) ? 'בשרי' : names.some(isDairy) ? 'חלבי' : 'פרווה';
}

/** In a typed recipe a thing may be spoken of only in plain words, and those would stay when the thing itself is gone. */
function speaks(r: Recipe, e: Edit): boolean {
  const id = e.swap?.id ?? e.drop, i = id && r.parts.flatMap(p => p.ingredients).find(x => x.id === id);
  if (!i) return true;
  const word = i.name.split(/[ ,]/)[0]!.slice(0, 4), told = r.steps.map(s => `${s.short} ${s.detailed ?? ''}`).join(' ');
  return told.includes(`{${id}`) && !(e.drop && told.replace(/\{[^}]*\}/g, '').includes(word));
}
/** Whoever does not eat eggs must not be told to dip in egg: no plain word is left of what was changed for another thing. */
function gone(made: Recipe, e: Edit, was: Ingredient | undefined): boolean {
  const word = was?.name.split(/[ ,]/)[0]!.replace(/(ים|ות|ה)$/, '');
  if (!e.swap || !word || word.length < 3 || e.swap.item.name.includes(word)) return true;
  return !new RegExp(`(?<![א-ת])[ובהלכ]{0,2}${word}(ים|ות|ה|ת)?(?![א-ת])`).test(made.steps.map(s => `${s.short} ${s.detailed ?? ''}`).join(' ').replace(/\{[^}]*\}/g, ' ').replace(/בלי ה?[א-ת]+/g, ' '));
}
const UP: readonly DirectionId[] = ['hot', 'sour', 'sweet', 'strong', 'sauce', 'protein', 'veg'], DOWN: readonly DirectionId[] = ['mild', 'fat', 'sugar'];
/** A version that was kept may have been written anew since. What is said beside a thing is said only where that thing still is, and "more" is never less than what is there now, and "less" never more. */
function holds(d: Dish, id: DirectionId, e: Edit): boolean {
  const i = e.set && d.byId(e.set.id), gone = (x: string | undefined) => Boolean(x) && !d.byId(x!);
  if (gone(e.set?.id) || gone(e.swap?.id) || gone(e.drop) || gone(e.near) || (i && d.at(i) === undefined)) return false;
  // A step that is told anew speaks of what was in the recipe then.
  const told = [...(e.redo ?? []), ...(e.step ? [e.step.step] : [])].map(s => `${s.short} ${s.detailed ?? ''}`).concat(e.say?.text ?? '', (e.more ?? []).map(s => s.text)).join(' ');
  if ([...told.matchAll(/\{([a-z0-9]+)[}:?]/g)].some(m => m[1] !== 'time' && !m[1]!.startsWith('x') && gone(m[1]))) return false;
  if (e.say && e.near && !e.near.startsWith('x') && !`${d.step(e.say.step)?.short}`.includes(`{${e.near}`)) return false;
  const more = i && !e.items ? muchOf(e.set!.to, e.set!.unit ?? i.unit) - muchOf(i.amount, i.unit) : null;
  return more === null || !(Math.abs(more) < 1e-9 || (more < 0 && UP.includes(id)) || (more > 0 && DOWN.includes(id) && !/^(מים|חלב)/.test(i!.name)));
}
/** The rules of one dish know its steps by name. Where one of them was taken out since, they have nothing to say. */
const tried = <T>(f: () => T): T | null => { try { return f(); } catch { return null; } };

/** What a level has to do to the numbers to be worth asking for: half a gram of protein on a plate is a promise and nothing more. */
const FELT: Partial<Record<DirectionId, (a: Portion, b: Portion, level: number) => boolean>> = {
  protein: (a, b) => b.protein - a.protein >= 3 || b.protein >= a.protein * 1.2,
  light: (a, b, level) => b.kcal <= a.kcal * (level ? 0.9 : 0.95),
  sugar: (a, b) => b.sugar <= a.sugar * 0.9,
  fat: (a, b) => b.fat <= a.fat * 0.95,
};
const ONLY_WORK = (l: Plan) => l.edits.every(e => e.key.startsWith('do'));
/** The levels whose numbers keep their word, told no louder than they are. */
function weighed(r: Recipe, id: DirectionId, levels: Plan[]): Plan[] {
  const felt = FELT[id], a = felt && portionOf(r);
  if (!felt || !a) return levels;
  return levels.flatMap((l, k) => {
    const b = ONLY_WORK(l) ? null : portionOf(put(r, l.edits)!.recipe);
    if (!b) return [l];
    if (!felt(a, b, k)) return [];
    // A quarter less is what may be called much lighter.
    if (id === 'light' && b.kcal > a.kcal * 0.75) return [{ ...l, out: l.out.replace('קלה בהרבה', 'קלה יותר') }];
    const quiet = id === 'fat' && k && b.fat > a.fat * 0.85;
    return [quiet ? { ...l, out: levels[0]!.out } : l];
  }).map((l, _, left) => (left.length < levels.length && id === 'protein' ? { ...l, out: levels[0]!.out } : l)); // What is left of the two is the little one.
}

const offered = new WeakMap<Recipe, Map<DirectionId, Offer>>();
/** Where this dish can be taken and still be the dish its name says. */
export function offersOf(r: Recipe): Map<DirectionId, Offer> {
  let all = offered.get(r);
  if (all) return all;
  all = new Map();
  const now = kosherOf(r, r, true) === r.kosher;
  for (const { id } of DIRECTIONS) {
    const d = dishOf(r), ruled = () => { const own = d.root in OWN ? OWN[d.root]![id] : d.typed ? typedRule(d, id) : mixRule(d, id); return (own === undefined ? ruleOf(id) : own)?.(d) ?? null; };
    const found = d.kept ? tried(ruled) : ruled();
    if (!found) continue;
    // In what is sweet nothing says how much is too much but the recipe itself, and a kept version may have been made stronger already: it goes on in small steps.
    if (d.kept && ['sweet', 'strong'].includes(id) && ['batter', 'dough', 'cookies', 'cheesecake', 'cream', 'compote', 'liqueur', 'filled'].includes(d.kind)) found.levels = found.levels.slice(0, 1);
    // What cannot be told properly in the steps is not offered at all.
    const levels = weighed(r, id, found.levels.map(l => ({ ...l, edits: l.edits.map(e => ({ ...e, from: [id] })) })).map(l => (d.typed ? { ...l, edits: l.edits.filter(e => !e.set || d.at(e.set.id)) } : l)).filter(l => l.edits.length && (!d.kept || l.edits.every(e => holds(d, id, e))) && put(r, l.edits) && (!d.typed || l.edits.every(e => speaks(r, e)))));
    const without = WITHOUT[id];
    if (without && levels[0]) { const made = put(r, levels[0].edits)!.recipe, inside = containsOf({ ...made, kosher: kosherOf(made, r, now) }); if (without.some(x => inside.has(x)) || !levels[0].edits.every(e => gone(made, e, d.byId(e.swap?.id ?? '')))) continue; }
    if (levels.length) all.set(id, { ...found, id, levels });
  }
  // Vegan that is only without milk is one row, with both of its names.
  const same = (a: DirectionId, b: DirectionId) => { const x = all!.get(a), y = all!.get(b); return Boolean(x && y && JSON.stringify(x.levels[0]!.edits.map(e => e.key)) === JSON.stringify(y.levels[0]!.edits.map(e => e.key))); };
  for (const part of ['nomilk', 'noeggs', 'vegetarian'] as const) if (same('vegan', part)) { const o = all.get(part)!; all.delete('vegan'); all.set(part, { ...o, name: `${directionOf(part).name}, ויוצא טבעוני` }); }
  offered.set(r, all);
  return all;
}

/* ---------- the changes ---------- */

export interface Wanted { picks: Picks; /** Changes that were taken out, by their keys. */ off: readonly string[] }
export interface Changes {
  /** All that was suggested, also what was taken out. */
  all: Edit[];
  recipe: Recipe;
  marks: Marks;
  /** The rows to show: not the amount of something that something else came instead of. */
  rows: Edit[];
  /** What it will be like. */
  out: string;
}

const round = (n: number) => Math.round(n);
/** "בערך 36 גרם חלבון למנה, במקום 31." Only when it is told apart in whole numbers. */
export function numbers(before: Recipe, after: Recipe, id: DirectionId): string {
  const a = portionOf(before), b = portionOf(after), one = before.servings.one.split(' ')[0];
  if (!a || !b) return '';
  const told = (x: number, y: number, what: string) => (Math.max(x, y) >= 3 && Math.abs(round(x) - round(y)) >= Math.max(1, 0.04 * x) ? `בערך ${round(y)} ${what} ל${one}, במקום ${round(x)}.` : '');
  return id === 'protein' ? told(a.protein, b.protein, 'גרם חלבון') : id === 'fat' ? told(a.fat, b.fat, 'גרם שומן') : id === 'sugar' ? told(a.sugar, b.sugar, 'גרם סוכר מוסף') : id === 'light' ? told(a.kcal, b.kcal, 'קלוריות') : '';
}

const KEY = { protein: ['protein', 'בשילוב הזה אין יותר חלבון.'], fat: ['fat', 'בשילוב הזה אין פחות שומן.'], sugar: ['sugar', 'בשילוב הזה אין פחות סוכר.'], light: ['kcal', 'בשילוב הזה המנה לא יוצאת קלה יותר.'] } as const;
/** Two directions may undo each other. Then what the one of them promises is not said. */
function broken(before: Recipe, after: Recipe, id: DirectionId): string | null {
  const k = KEY[id as keyof typeof KEY], a = k && portionOf(before), b = k && portionOf(after);
  return a && b && (id === 'protein' ? b[k[0]] < a[k[0]] * 0.995 : b[k[0]] > a[k[0]] * 1.005) ? k[1] : null;
}
/** The amounts that this direction asked for were all taken back by another one, so its sentence is not so. The water of the pasta may still make a sauce of a little oil. */
function undone(before: Recipe, after: Recipe, id: DirectionId, asked: Edit[], live: Edit[]): boolean {
  const of = (r: Recipe, x: string) => { const i = r.parts.flatMap(p => p.ingredients).find(y => y.id === x); return i ? muchOf(i.amount, i.unit) : 0; };
  const amounts = asked.filter(e => e.set || e.items || e.swap || e.drop), sets = amounts.flatMap(e => (e.set && !e.items && live.some(l => l.key === e.key) ? [e.set] : []));
  // What is only done, and not put in, still keeps the promise.
  if (!sets.length || sets.length < amounts.length || (id !== 'sauce' && asked.some(e => !amounts.includes(e) && live.some(l => l.key === e.key)))) return false;
  const lost = sets.map(s => { const was = of(before, s.id), i = before.parts.flatMap(p => p.ingredients).find(y => y.id === s.id)!; return (muchOf(s.to, s.unit ?? i.unit) - was) * (of(after, s.id) - was) < 0 ? was - of(after, s.id) : null; });
  return lost.every(n => n !== null) && !(id === 'sauce' && live.some(e => e.key === 'dopanwater') && lost.reduce<number>((a, b) => a + b!, 0) < 12);
}
/** Every sentence once, and nothing that another sentence denies. */
function outcome(told: string[]): string {
  let same = false;
  // With other changes beside it, nobody can say that nothing changed, and "the same dish" is said once.
  const texts = told.length < 2 ? told : told.map(t => t.replace(', ואותה מתיקות', '').replace(/ העוגה עצמה לא משתנה\.|,? והבצק נשאר כמו שהוא/, '').replace('כמעט לא מרגישים הבדל.', 'את השומן שירד כמעט לא מרגישים.').replace(/^אותה מנה, (גם )?|, אותה מנה(?=\.)/, s => { const again = same; same = true; return !again ? s : s.startsWith(',') ? '' : 'גם '; }));
  const all = [...new Set(texts.flatMap(t => t.split(/(?<=[.!?])\s+/)).map(t => t.trim()).filter(Boolean))], other = all.some(t => /מרקם קצת אחר|דחוס|סמיך|מתפורר/.test(t));
  return [...new Set(other ? all.map(t => t.replace(/,? (עם |ו)אותו מרקם/, '')) : all)].join(' ');
}

/* ---------- for whoever does not eat everything ---------- */

/** What an edit brings in. */
const brings = (e: Edit) => [...(e.items ?? []), ...(e.swap ? [e.swap.item, ...(e.swap.and ?? [])] : [])];
/** The changes that would put in something this home does not eat. They are left out without a word. */
export const refusedIn = (edits: Edit[], unfit: (name: string) => boolean) => edits.filter(e => brings(e).some(i => unfit(i.name))).map(e => e.key);
/** The directions that still say something without them. */
export function offersFor(r: Recipe, unfit: (name: string) => boolean): Map<DirectionId, Offer> {
  const out = new Map<DirectionId, Offer>();
  for (const [id, o] of offersOf(r)) {
    const levels = o.levels.filter(l => { const bad = refusedIn(l.edits, unfit); return WITHOUT[id] ? !bad.length : bad.length < l.edits.length; });
    if (levels.length === o.levels.length) out.set(id, o); else if (levels[0] === o.levels[0]) out.set(id, { ...o, levels });
  }
  return out;
}

/** What is asked for and is there already, and what is asked for and cannot be. */
export function restOf(r: Recipe, offers: ReadonlyMap<DirectionId, Offer>): { already: string[]; not: string[] } {
  const inside = containsOf(r), free = (id: DirectionId) => !WITHOUT[id]!.some(x => inside.has(x));
  const names = (ok: (id: DirectionId) => boolean) => DIRECTIONS.filter(d => !offers.has(d.id) && ok(d.id)).map(d => d.name as string);
  const vegan = free('vegan');
  // Whoever hears that it is vegan does not need to hear that there is no milk in it.
  const already = names(id => Boolean(WITHOUT[id]) && free(id) && !(id === 'vegetarian' ? vegan : vegan && ['nomilk', 'noeggs'].includes(id)));
  return { already, not: names(id => !(WITHOUT[id] && (free(id) || (id === 'vegan' && [...offers.values()].some(o => o.name?.includes('טבעוני')))))) };
}

const known = (r: Recipe, picks: Picks) => picks.flatMap(([id, level]) => { const o = offersOf(r).get(id); return o ? [[id, Math.min(level, o.levels.length) as Level] as const] : []; });

/** How much of the sauce is wet, in spoons. */
const wetOf = (r: Recipe) => r.parts.filter(p => p.name === 'לרוטב').flatMap(p => p.ingredients).filter(i => !/^(מלח|שום|פפריקה|כמון|כורכום|אבקת|קורנפלור|אורגנו|רוזמרין|צ׳ילי גרוס|פלפל)/.test(i.name)).reduce((n, i) => n + i.amount * ({ cup: 16, tbsp: 1, tsp: 1 / 3 }[i.unit as 'cup'] ?? 0), 0);
/** More sauce, and also less honey or less oil in it: then the sauce did not grow at all. Water makes it what was promised. */
function watered(r: Recipe, picks: Picks, all: Edit[]): Edit[] {
  const d = dishOf(r), made = picks.length > 1 && picks.some(([id]) => id === 'sauce') && ['stirfry', 'tray', 'salad'].includes(d.mix ?? '') ? put(r, all) : null, was = wetOf(r);
  if (!made || wetOf(made.recipe) >= was * 1.2 || all.some(e => /^(addxwater|setwater)$/.test(e.key))) return all;
  const why = 'חלק מהרוטב ירד בגלל הכיוון השני. המים מחזירים אותו.', water = d.byId('water'), n = Math.max(3, was * 0.3);
  const e = water ? set(water, water.amount + n, why) : into(d, d.mix === 'salad' ? 'dress' : 'sauce', item('water', 'מים לרוטב', n, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', why);
  return e ? [...all, { ...e, from: ['sauce'] }] : all;
}

/** What is poured on a cake is poured on the muffins, when it is muffins now. */
const onCups = (e: Edit): Edit => (!e.step ? e : { ...e, step: { ...e.step, step: { ...e.step.step, short: onMuffins(e.step.step.short), ...(e.step.step.detailed && { detailed: onMuffins(e.step.step.detailed) }) } } });
/** The muffins are counted by what is in them now, and not by what was in the cake. */
function counted(r: Recipe, all: Edit[], off: readonly string[]): Edit[] {
  const at = all.findIndex(e => e.key === 'cups'), rest = at < 0 ? null : put(r, all.filter((e, k) => k !== at && !off.includes(e.key))), now = rest && quick(dishOf(r), weightOf(rest.recipe))?.levels[0]?.edits.find(e => e.key === 'cups');
  // A kept version may be muffins already.
  if (at < 0) return r.steps.some(s => /שקעים של מאפינס/.test(s.short)) ? all.map(onCups) : all;
  return off.includes('cups') ? all : all.map((e, k) => (k === at ? { ...(now ?? e), from: e.from } : onCups(e)));
}

/** What the chosen directions do to a recipe together. Null when nothing is left of them. */
export function changesOf(r: Recipe, wanted: Wanted): Changes | null {
  const picks = known(r, wanted.picks), plans = picks.map(([id, level]) => offersOf(r).get(id)!.levels[level - 1]!);
  // Crumbs are not put on a pie that was asked to be without gluten.
  const without = picks.flatMap(([id]) => WITHOUT[id] ?? []), clean = (e: Edit) => !brings(e).some(i => breaksDiet(i.name, without)), other = (e: Edit): Edit => (e.swap?.or && !clean(e) ? { ...e, swap: { ...e.swap, item: e.swap.or } } : e);
  const asked = counted(r, watered(r, picks, together(plans.flatMap(p => p.edits).map(other).filter(clean), r)), wanted.off), oven = asked.some(e => e.key === 'oven') && !wanted.off.includes('oven');
  const all = oven ? forOven(dishOf(r), asked) : asked, live = all.filter(e => !wanted.off.includes(e.key));
  const done = put(r, live);
  if (!all.length || !done) return null;
  const { marks } = done, { recipe, told: tin } = inBigger(r, done.recipe);
  const kosher = kosherOf(recipe, r, kosherOf(r, r, true) === r.kosher);
  const made = { ...recipe, kosher, ...(recipe.totalMinutes !== r.totalMinutes && { totalTime: timeText(recipe.totalMinutes) }) };
  const out = outcome(picks.flatMap(([id], k) => (plans[k]!.edits.some(e => live.some(l => l.key === e.key)) ? [(plans[k]!.edits.some(e => e.set || e.items || e.swap || e.drop) && broken(r, made, id)) || undone(r, made, id, plans[k]!.edits, live) && (id === 'sauce' ? 'בשילוב הזה אין יותר רוטב.' : ' ') || `${oven && id === 'crisp' ? plans[k]!.out.replace('פריך מאוד.', 'הכי קרוב לטיגון.') : plans[k]!.out} ${numbers(r, made, id)}`] : [])));
  const slow = made.totalMinutes > r.totalMinutes ? ` ${made.totalTime} סך הכול, במקום ${r.totalTime}.` : '';
  // "אותה כמות" is not so when another direction changed the amount as well.
  const apart = (e: Edit): Edit => (e.swap && live.some(s => s.set?.id === e.swap!.id) ? { ...e, why: e.why.replace(/אותה כמות ואותו מרקם/, 'אותו מרקם').replace(' ואותה כמות', '').replace(/^אותה כמות(\. |, ו)/, '').replace(', באותה כמות', '').replace(', בחצי מהכמות', '') } : e);
  return { all: all.map(apart), rows: all.map(apart).filter(e => !(e.set && live.some(s => s.swap?.id === e.set!.id))), recipe: made, marks, out: `${out}${tin && ` ${tin}`}${slow}`.trim() };
}

/** The one direction after which nothing is left that this home does not eat. */
export function fixFor(recipe: Recipe, diets: readonly DietId[], foods: readonly string[]): DirectionId | null {
  const fit = fitOf(recipe), base = fit?.base ?? recipe, unfit = (name: string) => isUnfit(name, diets, foods);
  const found = [...offersFor(base, unfit).keys()].filter(id => WITHOUT[id]).find(id => { const c = changesOf(base, { picks: [[id, 1]], off: [] }); return c && !inside(c.recipe, diets, foods); });
  return found ?? null;
}

/* ---------- the address ---------- */

const FIT = '--fit-', OFF = '--off-';
/** The whole of it is written in the recipe's id, so that an adapted recipe can be cooked, listed and returned to like any other. */
export function fitId(r: Recipe, { picks, off }: Wanted): string {
  const live = known(r, picks), keys = new Set(changesOf(r, { picks: live, off: [] })?.all.map(e => e.key)), out = off.filter(k => keys.has(k));
  return live.length ? `${r.id}${FIT}${live.map(([id, level]) => `${id}${level}`).join('-')}${out.length ? `${OFF}${[...new Set(out)].sort().join('-')}` : ''}` : r.id;
}
export const isFit = (id: string) => id.includes(FIT);
export function readFit(id: string): { base: string; wanted: Wanted } | null {
  const at = id.indexOf(FIT);
  if (at < 0) return null;
  const [said = '', out = ''] = id.slice(at + FIT.length).split(OFF);
  const picks = said.split('-').flatMap(w => { const m = w.match(/^([a-z]+)([12])$/), d = m && DIRECTIONS.find(x => x.id === m[1]); return d ? [[d.id, Number(m![2]) as Level] as const] : []; });
  return { base: id.slice(0, at), wanted: { picks: picks.filter(([p], k) => picks.findIndex(([q]) => q === p) === k), off: out.split('-').filter(Boolean) } };
}

const adapted = new WeakMap<Recipe, Map<string, Changes & { recipe: Recipe }>>();
/** The recipe as it was asked for, by its address. The recipe itself when nothing of the address is known any more. */
export function fitted(r: Recipe, wanted: Wanted): Recipe {
  const id = fitId(r, wanted);
  if (id === r.id) return r;
  let mine = adapted.get(r);
  if (!mine) adapted.set(r, mine = new Map());
  let c = mine.get(id);
  if (!c) {
    const made = changesOf(r, wanted);
    if (!made) return r;
    c = { ...made, recipe: { ...made.recipe, id } };
    mine.set(id, c);
    marksOf.set(c.recipe, { ...c, base: r, wanted });
  }
  return c.recipe;
}
const marksOf = new WeakMap<Recipe, Changes & { base: Recipe; wanted: Wanted }>();
/** What was changed in a recipe that was adapted, and which one it was made of. */
export const fitOf = (r: Recipe) => marksOf.get(r);

/** "הרבה יותר חריף, קצת יותר רוטב" */
export const wantedText = (r: Recipe, picks: Picks) => pickedText(picks, id => { const o = offersOf(r).get(id); return o && { said: o.said, levels: o.levels.length }; });

const ONE: Record<string, string> = { כוסות: 'כוס', כפות: 'כף', כפיות: 'כפית', שיני: 'שן', קורטים: 'קורט' };
/** One spoon and two spoons are the same measure: it is not said twice. */
export const sameUnit = (a: string, b: string) => (ONE[a] ?? a) === (ONE[b] ?? b);

/** How a change is told in its row: what there will be, and what there was. */
export function told(e: Edit, r: Recipe, after: Recipe, scale: number): { head: string; tag: string } {
  const full = (i: Ingredient) => { const s = scaleIngredient(i, scale); return isolate([s.amount, s.unit, s.name].filter(Boolean).join(' ')); };
  const of = (x: Recipe, id: string) => x.parts.flatMap(p => p.ingredients).find(i => i.id === id)!;
  const plus = (items: string[]) => items.join(' ו-').replace(/ ו-(?=\u2068?[א-ת])/g, ' ו');
  if (e.head) return { head: e.head, tag: e.swap ? full(of(after, e.swap.id) ?? e.swap.item) : 'בהכנה' };
  if (e.set) {
    const was = of(r, e.set.id), now = { ...was, amount: e.set.to, ...(e.set.unit && { unit: e.set.unit, metric: undefined }) }, a = scaleIngredient(was, scale), b = scaleIngredient(now, scale);
    const had = [a.amount, sameUnit(a.unit, b.unit) ? '' : a.unit].filter(Boolean).join(' ');
    return { head: plus([now, ...(e.items ?? [])].map(full)), tag: a.amount === b.amount && a.unit === b.unit ? (e.set.to > was.amount ? 'מעט יותר' : 'מעט פחות') : `במקום ${isolate(had)}` };
  }
  if (e.swap) return { head: plus([e.swap.item, ...(e.swap.and ?? [])].map(i => full(of(after, i.id) ?? i))), tag: `במקום ${full(of(r, e.swap.id))}` };
  if (e.drop) return { head: `בלי ${of(r, e.drop).name}`, tag: 'יורד' };
  return { head: plus((e.items ?? []).map(full)), tag: 'חדש' };
}

export { directionOf };
