import { ing } from '../mix/kit';
import { lookOf } from '../pantry';
import { canHalve, scaleIngredient } from '../amounts';
import type { Ingredient, Recipe, Step } from '../recipe';
import type { DirectionId } from './directions';

/** `first`: it is done before what the step tells, and so it is a small step of its own. */
interface Say { step: string; text: string; first?: true }

/** One thing that changes in a recipe, whole by itself: whoever does not want it takes it out, and the rest still works. */
export interface Edit {
  /** Letters and digits only: it is written into the address. Two directions that touch the same thing have the same key. */
  key: string;
  why: string;
  /** How much of something that is already there. */
  set?: { id: string; to: number; /** Half a cup less a little is 6 spoons. */ unit?: Ingredient['unit'] };
  /** What was not there. */
  items?: Ingredient[];
  /** The new things stand after this one. */
  near?: string;
  /** Something else in its place, in all the steps that speak of it. */
  swap?: { id: string; item: Ingredient; and?: Ingredient[]; /** When that one is not eaten either. */ or?: Ingredient };
  drop?: string;
  /** A sentence for a step that is there. */
  say?: Say;
  /** More of them, when one change is done in two places. */
  more?: Say[];
  /** A step of its own. */
  step?: { after: string; step: Step };
  /** The oven has to be hot before the food is ready for it. */
  heat?: { before: string; step: Step };
  /** The same step, told anew. */
  redo?: Step[];
  /** Other words in the steps that are there: a cake in small cups has no tin. */
  retell?: (s: Step) => Step;
  /** What it is made in, and for how long. */
  scaling?: (rules: Recipe['scaling']) => Recipe['scaling'];
  /** How many minutes the whole of it takes now. */
  minutes?: number;
  /** How many minutes it adds to the whole. */
  longer?: number;
  /** For what is not an ingredient: "להשחים את הבשר יותר". */
  head?: string;
  /** Which directions asked for it. */
  from?: DirectionId[];
}

/* ---------- amounts that a cook would measure ---------- */

const PARTS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
const near = (n: number, marks: number[]) => marks.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
const step = (n: number, by: number) => Math.round(n / by) * by;

/** 0.8 cups are ¾ of a cup: nobody has a mark for 0.8. */
export function tidy(i: Pick<Ingredient, 'unit' | 'name'>, n: number): number {
  switch (i.unit) {
    case 'gram': case 'ml': return n < 50 ? Math.max(5, step(n, 5)) : n < 200 ? step(n, 10) : n < 400 ? step(n, 25) : n < 1500 ? step(n, 50) : step(n, 100);
    case 'cup': return n < 0.22 ? Math.max(1, Math.round(n * 16)) / 16 : n < 3 ? Math.floor(n) + near(n % 1, PARTS) : step(n, 0.5);
    case 'tbsp': return n < 0.75 ? 0.5 : n < 4 ? step(n, 0.5) : Math.round(n);
    case 'tsp': return n < 0.19 ? 1 / 8 : n < 1 ? near(n, [1 / 4, 1 / 2, 3 / 4, 1]) : n < 4 ? step(n, 0.5) : n < 5.5 ? Math.round(n) : step(n, 3);
    case 'pinch': return Math.max(1, Math.round(n));
    case 'clove': return Math.max(1, Math.round(n));
    default: return canHalve(i) && n < 2.75 ? Math.max(0.5, step(n, 0.5)) : Math.max(1, Math.round(n));
  }
}
const shown = (i: Ingredient, n: number) => { const s = scaleIngredient({ ...i, amount: n }, 1); return `${s.amount} ${s.unit}`; };

/** So many times as much, in an amount that has a mark; null when it would look the same. */
export function changed(i: Ingredient, times: number): number | null {
  let to = tidy(i, i.amount * times);
  const wrong = () => (times > 1 ? to <= i.amount + 1e-9 : to >= i.amount - 1e-9) || shown(i, to) === shown(i, i.amount);
  // One carrot and a quarter is one carrot. The next whole one is meant, when it is not far.
  if (wrong()) to = tidy(i, times > 1 ? Math.max(i.amount * times, i.unit === 'piece' || i.unit === 'clove' ? i.amount + 1 : i.amount * times * 1.1) : i.unit === 'piece' || i.unit === 'clove' ? i.amount - 1 : i.amount * times * 0.9);
  return wrong() || to <= 0 ? null : to;
}

/* ---------- edits ---------- */

const keyOf = (id: string) => id.replace(/[^a-z0-9]/g, '');
export const set = (i: Ingredient | undefined, to: number | null, why: string, unit?: Ingredient['unit']): Edit | null => (i && to && ((unit && unit !== i.unit) || Math.abs(to - i.amount) > 1e-9) ? { key: `set${keyOf(i.id)}`, set: { id: i.id, to, ...(unit && { unit }) }, why } : null);
export const times = (i: Ingredient | undefined, n: number, why: string): Edit | null => (i ? set(i, changed(i, n), why) : null);

/** Two steps up or down that a cook can tell apart; the second is null when there is no such amount. */
export function two(i: Ingredient | undefined, a: number, b: number, why: string): [Edit | null, Edit | null] {
  const first = times(i, a, why);
  if (!first?.set) return [first, null];
  for (let f = b; a > 1 ? f <= b * 1.3 : f >= b * 0.7; f *= a > 1 ? 1.05 : 0.95) { const e = times(i, f, why); if (e?.set && e.set.to !== first.set.to && e.set.to > first.set.to === a > 1) return [first, e]; }
  return [first, null];
}
/** The same for lemon and vinegar. A cup that has no mark near the amount is said in spoons: six are six, and not half a cup. */
export function sourer(i: Ingredient, a: number, b: number, why: string): [Edit | null, Edit | null] {
  const exact = (e: Edit | null, f: number) => { const want = i.amount * f; return e?.set && i.unit === 'cup' && want < 1 && Math.abs(e.set.to - want) > want * 0.1 ? set(i, Math.round(want * 16), why, 'tbsp') : e; };
  const [x, y] = two(i, a, b, why);
  return [exact(x, a), exact(y, b)];
}
/** A fifth less, and never more than a quarter: what a cake can lose and still stand. In spoons, when no cup has a mark for it. */
export function gentle(i: Ingredient, why: string): Edit | null {
  const to = changed(i, 0.8);
  if (to && to >= i.amount * 0.74) return set(i, to, why);
  const spoons = Math.round(i.amount * 16 * 0.8);
  return i.unit === 'cup' && i.amount <= 0.5 && spoons / 16 >= i.amount * 0.74 ? { key: `set${keyOf(i.id)}`, set: { id: i.id, to: spoons, unit: 'tbsp' }, why } : null;
}

type Names = Partial<Pick<Ingredient, 'singular' | 'short' | 'shortSingular'>>;
/** Something new. The amount is made tidy. */
export const item = (id: string, name: string, amount: number, unit: Ingredient['unit'], names: Names = {}): Ingredient => ing(`x${id}`, name, tidy({ unit, name }, amount), unit, names);
export const add = (i: Ingredient, at: string | undefined, text: string, why: string, near?: string): Edit | null => (at ? { key: `add${keyOf(i.id)}`, items: [i], say: { step: at, text }, why, ...(near && { near }) } : null);
/** Something to do, and not something to put in. */
export const work = (key: string, head: string, at: string | undefined, text: string, why: string, first?: 'first'): Edit | null => (at ? { key: `do${key}`, head, say: { step: at, text, ...(first && { first: true }) }, why } : null);
export const swap = (i: Ingredient | undefined, to: Ingredient, why: string, and?: Ingredient[]): Edit | null => (i ? { key: `swap${keyOf(i.id)}`, swap: { id: i.id, item: { ...to, id: i.id }, ...(and && { and }) }, why } : null);
export const drop = (i: Ingredient | undefined, why: string): Edit | null => (i ? { key: `drop${keyOf(i.id)}`, drop: i.id, why } : null);
export const newStep = (key: string, after: string | undefined, s: Omit<Step, 'id'>, why: string, more: Partial<Edit> = {}): Edit | null => (after ? { key: `step${key}`, step: { after, step: { ...s, id: `x${key}` } }, why, ...more } : null);
/** So many minutes more, in the first time that a sentence tells. */
const plus = (t: string, n: number) => t.replace(/(\d+)(?:–(\d+))?(?= דק)/, (_, a, b) => `${Number(a) + n}${b ? `–${Number(b) + n}` : ''}`);
/** The step itself takes longer. "עוד 3 דקות" at its end would come after the food was taken out and cooled. Null when it does not say how long it takes. */
export const longerIn = (s: Step | undefined, n: number): Pick<Edit, 'retell' | 'scaling'> | null => {
  if (!s) return null;
  if (/\{time\}/.test(`${s.time ?? ''} ${s.short}`)) return { scaling: rules => rules.map(r => ({ ...r, time: plus(r.time, n) })) };
  const now: Step = { ...s, short: plus(s.short, n), ...(s.time && { time: plus(s.time, n) }), ...(s.detailed !== undefined && { detailed: plus(s.detailed, n) }) };
  return now.short === s.short ? null : { retell: x => (x.id === s.id ? now : x) };
};
/** It takes this much longer because of it. */
export const slower = (e: Edit | null, minutes: number): Edit | null => e && { ...e, longer: minutes };

const BOILS = 'המים מתאדים והרוטב מתרכז, אז גם הטעם מתחזק.';
/** A little and a lot of it: the time is what sets them apart. */
export const LITTLE = 'הרוטב נדבק מעט לכף.', LOT = 'כף שעוברת בסיר משאירה שביל ברוטב.';
/** More time on the fire. A step of its own, with a timer, so that nobody asks whether these are the minutes that were there already. */
export const reduce = (after: string | undefined, minutes: number, done: string, before = '', why = BOILS): Edit | null => slower(newStep('lid', after, {
  verb: 'מצמצמים', time: `${minutes} דק׳`, short: `בלי מכסה, על אש בינונית${before && `, ${before}`}.`,
  detailed: `מורידים את המכסה ומבשלים עוד ${minutes} דקות על אש בינונית${before && `, ${before}`}. מערבבים מדי פעם, כדי שלא ייתפס בתחתית.`, doneWhen: done,
}, why, { head: `לצמצם עוד ${minutes} דקות${before && `, ${before}`}` }), minutes);
/** The same time, and the end of it without a lid: for what cooks long anyway. */
export const uncovered = (at: string | undefined, minutes: number, why = BOILS, /** Rolls and meatballs break under a spoon. */ whole = false): Edit | null => work('lid', `${minutes} הדקות האחרונות בלי מכסה`, at, `ב-${minutes} הדקות האחרונות בלי מכסה, על אש בינונית. ${whole ? 'לא לערבב, רק לנענע את הסיר' : 'לערבב'} מדי פעם.`, why);
/** The step that is told first in every baked recipe, for a dish that was fried until now. */
export const preheat = (before: string, degrees: number): NonNullable<Edit['heat']> => ({ before, step: { id: 'xheat', verb: 'מחממים', time: 'מראש', short: `תנור ל-${degrees}°. לרפד תבנית בנייר אפייה.`, detailed: `תנור ל-${degrees}°. מרפדים תבנית גדולה בנייר אפייה.`, doneWhen: 'התנור הגיע לחום.' } });
export const list = (...all: Array<Edit | null | undefined | false | 0>): Edit[] => all.filter(Boolean) as Edit[];

const SPOONS: Partial<Record<Ingredient['unit'], number>> = { cup: 48, tbsp: 3, tsp: 1, pinch: 1 / 8 };
/** Half a cup and eight spoons are the same: they are compared by what is in them. */
export const muchOf = (amount: number, unit: Ingredient['unit']) => amount * (SPOONS[unit] ?? 1);

const isWater = (i: Ingredient) => /^מים/.test(i.name) && i.unit === 'cup';
/** The same thing from two directions: the stronger wish wins, and it is not done twice. When one asks for more and the other for less, the last one. */
function merge(a: Edit, b: Edit, r: Recipe): Edit | null {
  const from = [...new Set([...(a.from ?? []), ...(b.from ?? [])])];
  if (a.set && b.set) { const i = r.parts.flatMap(p => p.ingredients).find(x => x.id === a.set!.id), was = i ? muchOf(i.amount, i.unit) : 0, now = (s: NonNullable<Edit['set']>) => muchOf(s.to, s.unit ?? i?.unit ?? 'piece') - was;
    // Lentils that need more water, and a soup that was asked to be thick: each gets its part.
    if (i && isWater(i) && !a.set.unit && !b.set.unit && now(b.set) * now(a.set) < 0) { const to = tidy(i, a.set.to + b.set.to - i.amount); return Math.abs(to - i.amount) < 1e-9 ? null : { ...(to > i.amount === a.set.to > i.amount ? a : b), set: { id: i.id, to }, from }; }
    return { ...(now(b.set) * now(a.set) < 0 || Math.abs(now(b.set)) > Math.abs(now(a.set)) ? b : a), from }; }
  const much = (e: Edit) => (e.items ?? []).reduce((n, i) => n + muchOf(i.amount, i.unit), e.longer ?? 0);
  return { ...(much(b) > much(a) ? b : a), from };
}
export function together(all: Edit[], r: Recipe): Edit[] {
  const out = new Map<string, Edit>();
  for (const e of all) { const was = out.get(e.key), now = was ? merge(was, e, r) : e; if (now) out.set(e.key, now); else out.delete(e.key); }
  // More of the coconut cream, and part of it water: one amount of cream, and the water grows.
  const less = out.get('cocowater'), key = less?.set && `set${keyOf(less.set.id)}`, more = key ? out.get(key) : undefined, i = less?.items?.[0], cream = r.parts.flatMap(p => p.ingredients).find(x => x.id === less?.set?.id);
  if (key && more?.set && less?.set && i && cream) {
    out.delete(key);
    const cup = cream.unit === 'ml' ? 240 : 1, to = tidy(cream, more.set.to * less.set.to / cream.amount);
    out.set('cocowater', { ...less, set: { id: less.set.id, to }, items: [{ ...i, amount: tidy(i, (more.set.to - to) / cup) }], from: [...new Set([...(less.from ?? []), ...(more.from ?? [])])] });
  }
  return [...out.values()];
}

/* ---------- putting them into a recipe ---------- */

/** Takes a thing out of a list in a sentence: "{a}, {b} ו-{c}" without c is "{a} ו-{b}". Null when it is not in a list, and the sentence would limp. */
export function without(text: string, id: string): string | null {
  const t = `{${id}}`;
  // What is only spread on top leaves with its own words.
  for (const own of [`, ${t} מעל`, ` מפזרים ${t}.`]) if (text.includes(own) && text.split(t).length === 2) return text.replace(own, '');
  if (!text.includes(t)) return text;
  if (text.split(t).length > 2) return null;
  const last = new RegExp(`^([\\s\\S]*?)(?:, (\\{[^{}]+\\}))? ו-\\{${id}\\}([\\s\\S]*)$`), l = text.match(last);
  if (l) return l[2] ? `${l[1]} ו-${l[2]}${l[3]}` : `${l[1]}${l[3]}`;
  if (text.includes(`${t}, {`)) return text.replace(`${t}, `, '');
  // "{a} ו-{b}" without the first of them, but not "ב-{a} ו-{b}".
  if (text.includes(`${t} ו-{`)) { const before = text.slice(0, text.indexOf(t)), rest = text.slice(text.indexOf(t) + t.length + ' ו-'.length); return /\}, $/.test(before) ? `${before.slice(0, -2)} ו-${rest}` : `${before}${rest}`; }
  return null;
}

/** What is told about each thing that changed, for whoever looks at the recipe. */
export interface Marks {
  /** By ingredient: what it was, or that it is new. */
  items: Map<string, { was: Ingredient } | { was: null }>;
  /** By step: the sentences that were added, or that the whole step is new. */
  steps: Map<string, { added: string[] } | { whole: true }>;
}

const tokens = (parts: Ingredient[]) => parts.map((p, k) => (k === 0 ? '' : k === parts.length - 1 ? ' ו-' : ', ') + `{${p.id}}`).join('');

/** When in the step it is done: what goes in with the rest, what waits for the onion, what is done, and what is only for the last minutes. */
function when(text: string, puts: boolean): number {
  const last = text.match(/^ב-(\d+) הדקות/);
  return last ? 3 + (60 - Number(last[1])) / 100 : /^(ו?בסוף|בדקה האחרונה|לסיום|ו?רגע לפני)/.test(text) ? 4 : /^(כש|אחרי )/.test(text) ? 1 : puts ? 0 : 2;
}
/** What was added to one step, in the order of the cooking, and "עם הירקות גם" only once. */
function inOrder(says: Array<{ text: string; puts: boolean }>): Array<{ text: string; at: number }> {
  const out: Array<{ start: string; things: string[]; text: string; at: number }> = [];
  for (const { text, puts } of says) {
    const m = text.match(/^(.+) (\{[a-z0-9]+\})\.$/), at = when(text, puts), same = m && out.find(x => x.start === m[1] && x.at === at);
    if (same) { same.things.push(m[2]!); same.text = `${same.start} ${same.things.slice(0, -1).join(', ')} ו-${same.things.at(-1)}.`; } else out.push({ start: m?.[1] ?? '', things: m ? [m[2]!] : [], text, at });
  }
  return out.sort((a, b) => a.at - b.at);
}
/** What a step does with all that went into it. "מערבבים את הרוטב ושופכים מעל. לרוטב גם צ׳ילי" would send the cook back. */
const CLOSES = /(?:,? ו|, )(שופכים|יוצקים|מכסים|מסננים|מגישים|מניחים|מפזרים|מורחים|מרדדים|יוצרים|ממלאים|מעבירים|מביאים|מבשלים|מטגנים|מקפיצים|אופים|לשפוך|להגיש|לסנן|לגלגל)(?![א-ת])/;
/** Where something more goes in: right after the thing it goes in with. -1 when the step does not speak of that thing. */
function spot(text: string, near: string | undefined): number {
  const at = near ? text.indexOf(`{${near}`) : -1;
  if (at < 0) { const end = text.match(/(?<=\. )(?:לסגור|מכסים בשאר)[^.]*\.|[^.]*(?:להגיש|מגישים)[^.]*\.?$/); return end?.index ? end.index : -1; }
  const from = text.indexOf('}', at) + 1, stop = text.slice(from).match(/\.(?= |$)/), end = stop ? from + stop.index! : text.length, closes = text.slice(from, end).match(CLOSES);
  return closes ? from + closes.index! : stop ? end + 1 : text.length;
}
/** Puts a sentence at that place, and makes two sentences of the one that it divides. */
function insertAt(text: string, at: number, more: string): string {
  const before = text.slice(0, at).trimEnd().replace(/([^.!?:])$/, '$1.'), rest = text.slice(at), after = CLOSES.exec(rest)?.index === 0 ? rest.replace(/^,? ?ו?/, '') : rest.trimStart();
  return [before, more, after].filter(Boolean).join(' ');
}
/** At the end of a step, but before it is left to rest. */
function append(t: string, more: string): string {
  const text = t.trimEnd().replace(/([^.!?:])$/, '$1.'), rest = text.match(/^([\s\S]*\.) ([^.]*(?:לנוח|מצננים|נשאר אורז)[^.]*\.)$/);
  return rest ? `${rest[1]} ${more} ${rest[2]}` : `${text} ${more}`;
}

/** The recipe with the changes in it. Null when one of them cannot be told properly in its steps. */
export function put(r: Recipe, asked: Edit[]): { recipe: Recipe; marks: Marks } | null {
  // The sauce is reduced before vinegar or starch go into it.
  const isLid = (e: Edit) => e.key === 'steplid', edits = [...asked.filter(isLid), ...asked.filter(e => !isLid(e))];
  const marks: Marks = { items: new Map(), steps: new Map() };
  let parts = r.parts.map(p => ({ ...p, ingredients: p.ingredients.map(i => ({ ...i })) })), steps = r.steps.map(s => ({ ...s })), scaling = r.scaling, minutes = r.totalMinutes, twice = false;
  const was = new Map(r.parts.flatMap(p => p.ingredients.map(i => [i.id, i] as const)));
  const mapItem = (id: string, f: (i: Ingredient) => Ingredient[]) => { parts = parts.map(p => ({ ...p, ingredients: p.ingredients.flatMap(i => (i.id === id ? f(i) : [i])) })); };
  const there = (id: string) => parts.some(p => p.ingredients.some(i => i.id === id));
  const insert = (items: Ingredient[], beside: string | undefined) => {
    const fresh = items.filter(i => !there(i.id));
    // A kept version was adapted once already, and what came then is not added again under the same name.
    if (fresh.some(i => was.has(i.id)) || items.some(i => was.has(i.id))) twice = true;
    if (!fresh.length) return;
    fresh.forEach(i => marks.items.set(i.id, { was: null }));
    const at = beside && parts.some(p => p.ingredients.some(i => i.id === beside)) ? beside : parts.at(-1)!.ingredients.at(-1)!.id;
    mapItem(at, i => [i, ...fresh]);
  };
  // A step that is told anew comes first: the sentences of the others are added to it.
  for (const e of edits) if (e.redo) for (const s of e.redo) { steps = steps.map(x => (x.id === s.id ? { ...s } : x)); marks.steps.set(s.id, { whole: true }); }
  for (const e of edits) if (e.retell) steps = steps.map(s => { const now = e.retell!(s); if (now.short !== s.short || now.detailed !== s.detailed) marks.steps.set(s.id, { whole: true }); return now; });
  for (const e of edits) if (e.set && there(e.set.id)) { const { id, to } = e.set; mapItem(id, i => [e.set!.unit && e.set!.unit !== i.unit ? { ...i, amount: to, unit: e.set!.unit, metric: undefined, ...lookOf(i.name, e.set!.unit, to), color: i.color } : { ...i, amount: to }]); marks.items.set(id, { was: was.get(id)! }); }
  for (const e of edits) {
    if (e.scaling) scaling = e.scaling(scaling);
    if (e.minutes) minutes = Math.min(minutes === r.totalMinutes ? Infinity : minutes, e.minutes);
    if (e.swap && there(e.swap.id)) {
      const { id, item: to, and = [] } = e.swap, old = was.get(id)!;
      // Somebody else asked for more or less of it.
      mapItem(id, i => { const f = muchOf(i.amount, i.unit) / muchOf(old.amount, old.unit); return [{ ...to, amount: f === 1 ? to.amount : tidy(to, to.amount * f) }, ...and.map(a => ({ ...a, amount: f === 1 ? a.amount : tidy(a, a.amount * f) }))]; });
      marks.items.set(id, { was: old });
      and.forEach(a => marks.items.set(a.id, { was: null }));
      if (and.length) { const all = tokens([{ ...to, id }, ...and]), lone = new RegExp(`\\{${id}\\}`, 'g'); steps = steps.map(s => ({ ...s, short: s.short.replace(lone, all), ...(s.detailed && { detailed: s.detailed.replace(lone, all) }) })); }
    }
    if (e.drop && there(e.drop)) {
      const id = e.drop;
      for (const s of steps) {
        const short = without(s.short, id), detailed = s.detailed === undefined ? undefined : without(s.detailed, id);
        if (short === null || detailed === null) return null;
        s.short = short;
        if (detailed !== undefined) s.detailed = detailed;
      }
      mapItem(id, () => []);
      marks.items.set(id, { was: was.get(id)! });
      parts = parts.filter(p => p.ingredients.length);
    }
    if (e.items) insert(e.items, e.near);
    if (e.step) {
      const at = steps.findIndex(s => s.id === e.step!.after);
      if (at < 0 || r.steps.some(s => s.id === e.step!.step.id)) return null;
      // Two that follow the same step stay in the order they came.
      let k = at + 1;
      while (steps[k]?.id.startsWith('x')) k++;
      steps.splice(k, 0, { ...e.step.step });
      marks.steps.set(e.step.step.id, { whole: true });
    }
  }
  for (const e of edits) if (e.heat) {
    const at = steps.findIndex(s => s.id === e.heat!.before);
    if (at < 0) return null;
    steps.splice(at, 0, { ...e.heat.step });
    marks.steps.set(e.heat.step.id, { whole: true });
  }
  if (twice) return null;
  // Two minutes more are not worth another number at the top of the recipe.
  const longer = edits.reduce((n, e) => n + (e.longer ?? Number(e.step?.step.time?.match(/^(\d+) דק/)?.[1] ?? 0)), 0);
  if (longer >= 5) minutes += Math.round(longer / 5) * 5;
  const says = edits.flatMap(e => [...(e.say ? [e.say] : []), ...(e.more ?? [])].map(s => ({ ...s, puts: Boolean(e.items), near: e.near })));
  // A kept version was told it once already. Twenty minutes and thirty of the same are the same sentence.
  const bare = (t: string) => t.replace(/\d+/g, '#');
  if (says.some(x => r.steps.some(s => bare(s.short).includes(bare(x.text))))) return null;
  for (const id of new Set(says.map(s => s.step))) {
    const at = steps.findIndex(x => x.id === id), s = steps[at];
    if (!s) return null;
    const mine = says.filter(x => x.step === id), first = mine.filter(x => x.first).map(x => x.text), added = inOrder(mine.filter(x => !x.first));
    if (added.length) {
      // What goes in with the rest is said beside the rest, and what is done with it all after that.
      const say = (list: typeof added) => list.map(x => x.text).join(' '), puts = added.filter(x => x.at === 0 && !/^(ו?מעל|על הגבינה|ו?להגיש)/.test(x.text)), later = added.filter(x => !puts.includes(x)), at0 = mine.filter(x => x.puts && !x.first && when(x.text, true) === 0), nears = (at0.some(x => !x.text.startsWith('ובנוסף')) ? at0.filter(x => !x.text.startsWith('ובנוסף')) : at0).map(x => x.near);
      const now = (t: string) => { const k = Math.max(...nears.map(n => spot(t, n)), -1), mid = puts.length && k >= 0 ? insertAt(t, k, say(puts)) : t, rest = say(mid === t ? added : later); return rest ? append(mid, rest) : mid; };
      steps[at] = { ...s, short: now(s.short), ...(s.detailed !== undefined && { detailed: now(s.detailed) }) };
      // The screen sets the new sentences apart, in one piece or in two.
      const is = (all: string[]) => all.every(t => steps[at]!.short.includes(t) && (steps[at]!.detailed ?? t).includes(t)), told = [[say(added)], [say(puts), say(later)].filter(Boolean)].find(is);
      if (!marks.steps.has(id)) marks.steps.set(id, told ? { added: told } : { whole: true });
    }
    // What the step begins with is its command, so what is done before it cannot be written into it.
    if (first.length) { let before = `xbefore${keyOf(id)}`; while (steps.some(x => x.id === before)) before += 'b'; const text = first.join(' '); steps.splice(at, 0, { id: before, verb: 'קודם', short: text, detailed: text, doneWhen: 'אפשר להמשיך לשלב הבא.' }); marks.steps.set(before, { whole: true }); }
  }
  return { recipe: { ...r, parts, steps, scaling, totalMinutes: minutes }, marks };
}
