import { breaksDiet, containsOf, type DietId } from '../diet';
import type { Ingredient, Recipe } from '../recipe';
import { isRefused } from '../search';
import { isMinor, SPOILS, stockIdOf, stockItem } from '../stock';
import { isOneVessel, needsWay, waysOf, type WayId } from '../ways';
import type { Option, Picks, Slot, Template } from './kit';
import { VEGETABLES } from './kit';
import { clash, filled, isHome, lacking, mixId, mixRecipe, needsOf, readMix, toggle, uses, weight } from './mix';
import { fitOf, pairsIn } from './pairs';
import { TEMPLATES } from './templates';

/* How the app fills a template by itself: from what is at home, so that it goes well together, and not the same every evening. */

/** 0 to 1. Told what it is for, it can give the same answer all evening; Math.random does not listen. */
export type Dice = (...what: string[]) => number;

/** The same seed, the same number. Adding a carrot at home moves only what the carrot takes the place of. */
export const diceOf = (...seed: Array<string | number>): Dice => {
  const start = mixed(2166136261, seed.join('/'));
  return (...what) => rolled(what.length ? mixed(start, `/${what.join('/')}`) : start);
};
const mixed = (h: number, text: string) => { for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };
const rolled = (h: number) => {
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Dinner after midnight still belongs to the evening before. */
export const eveningOf = (at: number) => { const d = new Date(at - 4 * 3_600_000); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000; };

/* ---------- what limits the choice ---------- */

export interface Limits {
  /** What somebody at the table does not eat. */
  diets: readonly DietId[];
  /** Other things that were refused by name: "אלרגי לעגבניות". */
  foods?: readonly string[];
  minutes?: number;
  noWays?: readonly WayId[];
  /** A pot or a pan, and not both. */
  oneVessel?: boolean;
  /** No heat at all. */
  cold?: boolean;
}
export const NO_LIMITS: Limits = { diets: [] };
export const isLimited = (l: Limits) => Boolean(l.diets.length || l.foods?.length || l.minutes || l.noWays?.length || l.oneVessel || l.cold);
/** What was refused by name and is in the recipe. */
export const foodsIn = (r: Recipe, foods: readonly string[] = []) => foods.filter(w => r.parts.some(p => p.ingredients.some(i => isRefused(i.name, w))));
export const fitsLimits = (r: Recipe, l: Limits) => !l.diets.some(d => containsOf(r).has(d)) && !foodsIn(r, l.foods).length && r.totalMinutes <= (l.minutes ?? Infinity)
  && !l.noWays?.some(w => needsWay(r, w)) && !(l.oneVessel && !isOneVessel(r)) && !(l.cold && !waysOf(r).has('cold'));
/** How much of it is only salt and pepper. */
export const plainOf = (t: Template, p: Picks) => t.slots.reduce((n, s) => n + s.options.filter(o => o.plain === true && p[s.id]?.includes(o.id)).length, 0);
/** Which of the diets an option breaks by itself. */
export const breaks = (o: Option, diets: readonly DietId[]) => diets.filter(d => needsOf(o).some(n => breaksDiet(stockItem(n)?.name ?? n, [d])));
/** Whether nobody refused what is in an option. */
const allows = new WeakMap<object, (o: Option) => boolean>();
export const allowed = (limits: Partial<Limits> = {}): ((o: Option) => boolean) => {
  const before = allows.get(limits), { diets = [], foods = [] } = limits;
  if (before) return before;
  if (!diets.length && !foods.length) return () => true;
  const known = new Map<Option, boolean>();
  const may = (o: Option) => {
    let ok = known.get(o);
    if (ok === undefined) known.set(o, ok = !breaks(o, diets).length && !foods.some(w => needsOf(o).some(n => isRefused(stockItem(n)?.name ?? n, w))));
    return ok;
  };
  allows.set(limits, may);
  return may;
};

/* ---------- one filling ---------- */

export interface Wish {
  /** What has to be used up, the most urgent first. */
  first?: readonly string[];
  limits?: Limits;
  /** What was asked for by name: it stays, and the rest is chosen around it. */
  keep?: Picks;
  /** Any other reason to leave an option out. */
  allow?: (o: Option) => boolean;
}

/** Groups that are never left empty when something for them is at home: a dish without its main thing is a side dish. */
const HEART = new Set(['main', 'body', 'add']);
/** What the pot starts with: always in when it is at home, and named last. */
const START: Record<string, string> = { soup: 'onion', ricepot: 'onion', stew: 'onion', eggpan: 'onion', ptitim: 'onion' };

/** Good to have, and nobody's dinner. A pancake may be either. */
const isTreat = (t: Template, p: Picks) => t.id === 'cake' || t.id === 'almondcake' || Boolean(p.style?.includes('sweet'));

const cost = (ids: Iterable<string>, have: ReadonlySet<string>) => [...new Set(ids)].filter(n => !have.has(n)).reduce((n, id) => n + (isMinor(id) ? 0.4 : 1), 0);
const chosenOf = (t: Template, p: Picks): Option[] => t.slots.flatMap(s => s.options.filter(o => p[s.id]?.includes(o.id)));
/** What the choice lacks at home, without building the recipe. What every filling of the template needs is not counted. */
const lacks = (t: Template, p: Picks, have: ReadonlySet<string>) => cost(chosenOf(t, p).flatMap(needsOf), have);

/** Finds a place for as many as possible of the things that must be used first. What was said first wins when two cannot go together. */
function placed(t: Template, have: ReadonlySet<string>, first: readonly string[], allow: (o: Option) => boolean): Picks {
  let best: Picks = {}, most = 0;
  const walk = (at: number, picks: Picks, score: number) => {
    if (at === first.length) { if (score > most) { best = picks; most = score; } return; }
    for (const slot of t.slots) for (const o of slot.options) {
      const now = picks[slot.id] ?? [];
      if (!needsOf(o).includes(first[at]!) || !allow(o)) continue;
      if (now.includes(o.id)) walk(at + 1, picks, score + 2);
      else if (now.length < slot.max && !clash(t, picks, slot.id, o)) walk(at + 1, { ...picks, [slot.id]: [...now, o.id] }, score + 2 - cost(needsOf(o), have));
    }
    walk(at + 1, picks, score);
  };
  walk(0, {}, 0);
  return best;
}

/** First the one thing that must be there: with only lemon at home, the vegetables are chosen to suit lemon. */
const must = (s: Slot) => Number(s.max === 1 && s.min === 1);
const turns = new Map<Template, Slot[]>();
const inTurn = (t: Template) => { let all = turns.get(t); if (!all) turns.set(t, all = [...t.slots].sort((a, b) => must(b) - must(a))); return all; };

/** One throw. Each thing is drawn by lot, and what goes well with the rest has more lots. */
function lot(t: Template, have: ReadonlySet<string>, kept: Picks, dice: Dice, allow: (o: Option) => boolean, beside = false): Picks {
  const picks: Picks = Object.fromEntries(t.slots.map(s => [s.id, kept[s.id] ?? []]));
  for (const slot of inTurn(t)) {
    const free = (o: Option) => allow(o) && !picks[slot.id]!.includes(o.id) && !clash(t, picks, slot.id, o);
    const home = slot.options.filter(o => isHome(o, have) && free(o));
    let want = slot.best ?? slot.min;
    const start = slot.id === 'veg' ? home.find(o => o.id === START[t.id]) : undefined;
    // Beside what must be used up only what the dish cannot do without: half a pot of carrots leaves the zucchini in the fridge.
    if (picks[slot.id]!.length && !beside) want = Math.max(slot.min, picks[slot.id]!.length);
    else if (want && slot.max > 1) want = Math.max(slot.min, 1, Math.min(slot.max, want + Math.floor(dice(slot.id, 'many') * 3) - 1));
    else if (want && !slot.min && !HEART.has(slot.id) && dice(slot.id, 'none') < 0.2) want = 0;
    const room = start ? Math.max(want, 2) - 1 : want;
    const take = (list: Option[]) => {
      const lots = list.map(o => { const { good, odd, shy } = fitOf(t, picks, slot.id, o.id); return { o, odd: odd.length + shy.length, lots: Math.min(4, 2 ** good.length) }; });
      const least = Math.min(...lots.map(x => x.odd));
      const best = lots.filter(x => x.odd === least).map(x => [dice(slot.id, x.o.id) ** (1 / x.lots), x] as const).sort((a, b) => b[0] - a[0])[0]?.[1];
      // What does not go well with the rest is taken only where something must be chosen.
      if (!best || (best.odd && picks[slot.id]!.length >= slot.min)) return false;
      picks[slot.id] = [...picks[slot.id]!, best.o.id];
      return true;
    };
    while (picks[slot.id]!.length < room) {
      const now = home.filter(o => o !== start && free(o)), good = now.filter(o => !o.plain && !odd(t, picks, slot.id, o));
      if (now.length ? !take(good.length ? good : now) : true) break;
    }
    if (start && picks[slot.id]!.length < slot.max && free(start)) picks[slot.id] = [...picks[slot.id]!, start.id];
    // The nearest to being at home: a sauce that lacks one spice before one that lacks chicken.
    while (picks[slot.id]!.length < slot.min) {
      const all = slot.options.filter(o => !o.left && free(o)), least = Math.min(...all.map(o => cost(needsOf(o), have)));
      if (!all.length || !take(all.filter(o => cost(needsOf(o), have) === least))) break;
    }
  }
  return picks;
}
const odd = (t: Template, picks: Picks, slot: string, o: Option) => { const fit = fitOf(t, picks, slot, o.id); return fit.odd.length + fit.shy.length > 0; };

/** How good a filling is, whatever was eaten yesterday. What is missing weighs the most, and an odd pair is never bought by good ones. */
function worth(t: Template, p: Picks, have: ReadonlySet<string>): number {
  let good = 0;
  for (const s in p) for (const id of p[s]!) good += Math.min(2, fitOf(t, p, s, id).good.length);
  const over = t.slots.reduce((n, s) => n + Math.max(0, p[s.id]!.length - (s.best ?? s.min)), 0);
  return -10 * lacks(t, p, have) - 4 * (pairsIn(t, p, 'odd').length + pairsIn(t, p, 'shy').length) + 0.25 * good - 0.5 * over - 2 * plainOf(t, p);
}

/** How much a group says about the dish. What is not here is a detail: flour or breadcrumbs, nuts or seeds. */
const SAYS: Record<string, number> = { main: 3, base: 3, style: 3, sauce: 3, taste: 3, body: 3, veg: 3, add: 3, coat: 1, grain: 1, way: 1, creamy: 1, cheese: 1, texture: 1 };
const DETAIL = 0.3;
/** How different two fillings are, from 0. From 3 on it is another dish. */
export const far = (t: Template, a: Picks, b: Picks) => t.slots.reduce((n, s) => {
  if (s.id === 'hot') return n;
  const x = a[s.id] ?? [], y = b[s.id] ?? [], all = new Set([...x, ...y]).size;
  return n + (all ? (SAYS[s.id] ?? DETAIL) * (1 - x.filter(o => y.includes(o)).length / all) : 0);
}, 0);

/** The fillings of this template that were seen, the last one first. Hot or not, it is the same dish. */
const seenOf = (t: Template, past: readonly string[]) => past.filter(id => id === `mix-${t.id}` || id.startsWith(`mix-${t.id}--`)).slice(0, 20).map(id => ({ ...readMix(id)!.picks, hot: [] })).map(picks => ({ id: mixId(t, picks), picks }));

interface Search { throws: number; dice: (k: number) => Dice; past?: readonly string[]; fits?: (p: Picks, id: string) => boolean }
/** Several throws, the best first: at home, that go well, and unlike what was made lately. */
function throwsOf(t: Template, have: ReadonlySet<string>, wish: Wish, { throws, dice, past = [], fits = () => true }: Search): Picks[] {
  const mayHave = allowed(wish.limits), allow = (o: Option) => mayHave(o) && (wish.allow?.(o) ?? true);
  const kept = wish.keep ?? (wish.first?.length ? placed(t, have, wish.first, allow) : {}), beside = Boolean(wish.keep);
  const seen = seenOf(t, past), tried = new Map<string, readonly [Picks, number]>();
  for (let k = 0; k < throws; k++) {
    const p = lot(t, have, kept, dice(k), allow, beside), id = mixId(t, p);
    if (tried.has(id) || t.slots.some(s => p[s.id]!.length < s.min) || !fits(p, id)) continue;
    const again = seen.findIndex(s => s.id === id);
    // The last four count, the nearest in time the most. An exact repeat is the last resort, and the oldest one first.
    const like = seen.slice(0, 4).reduce((n, s, i) => Math.max(n, (6 - Math.min(6, far(t, p, s.picks))) / (i + 1)), 0);
    tried.set(id, [p, worth(t, p, have) - (again < 0 ? 0 : 60 - again) - like]);
  }
  return [...tried.values()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
}

/** The best filling of what is at home, always the same one; or, with `random`, one throw. Null when the limits leave none. */
export function choose(t: Template, have: ReadonlySet<string>, random?: Dice, wish: Wish = {}): Picks {
  return throwsOf(t, have, wish, random ? { throws: 1, dice: () => random } : { throws: 24, dice: k => diceOf(t.id, k) })[0] ?? readMix(`mix-${t.id}`)!.picks;
}

/** Some fillings, the best first, and always the same ones. */
export const fillings = (t: Template, have: ReadonlySet<string>, wish: Wish, throws: number, seed: number) => throwsOf(t, have, wish, { throws, dice: k => diceOf(t.id, seed, k) });

/** Told without making the whole recipe. */
const inTime = (t: Template, limits: Partial<Limits> = {}) => (p: Picks) => limits.minutes === undefined || t.build(p).minutes <= limits.minutes;
/** Only a salad is made without a fire. */
const COLD = new Set(['salad']);

/** The same choice, changed as little as possible until it fits the limits; null when nothing at home makes it fit. */
export function within(t: Template, picks: Picks, have: ReadonlySet<string>, fits: (r: Recipe) => boolean, wish: Wish = {}, keep: ReadonlyArray<readonly [string, string]> = []): Picks | null {
  if (fits(mixRecipe(t, picks))) return picks;
  const soon = inTime(t, wish.limits);
  const mayHave = allowed(wish.limits), free = t.slots.filter(s => s.id !== 'hot' && !keep.some(([slot]) => slot === s.id));
  let edge = [picks];
  for (let depth = 0; depth < 2; depth++) {
    const next = new Map(edge.flatMap(p => free.flatMap(s => [
      ...(!s.min && p[s.id]!.length ? [{ ...p, [s.id]: [] }] : []),
      ...s.options.filter(o => s.max === 1 && !p[s.id]!.includes(o.id) && isHome(o, have) && mayHave(o) && (wish.allow?.(o) ?? true)).map(o => toggle(t, p, s.id, o.id)),
    ])).map(p => [mixId(t, p), p] as const));
    const good = [...next.values()].filter(p => soon(p) && fits(mixRecipe(t, p)));
    if (good.length) return good.map(p => [p, worth(t, p, have)] as const).sort((a, b) => b[1] - a[1])[0]![0];
    edge = [...next.values()].slice(0, 40);
  }
  return null;
}

/** The same dish for somebody who does not eat one of its things, changed as little as possible. Null when the dish is made of it. */
export function mended(t: Template, picks: Picks, have: ReadonlySet<string>, diets: readonly DietId[], foods: readonly string[] = []): Picks | null {
  const limits = { diets, foods }, fits = (r: Recipe) => fitsLimits(r, limits), allow = allowed(limits);
  if (fits(mixRecipe(t, picks))) return picks;
  const rest: Picks = Object.fromEntries(t.slots.map(s => [s.id, (picks[s.id] ?? []).filter(id => allow(s.options.find(o => o.id === id)!))]));
  const whole = filled(t, rest, have, allow);
  return whole && within(t, whole, have, fits, { limits });
}

export interface RealSwap { name: string; home: boolean; recipe: Recipe }
/** What can stand in an improvised dish in place of one of its ingredients: another option of the same group, and with it a whole recipe with its own amounts and steps. */
export function swapsFor(id: string, ingredient: string, have: ReadonlySet<string> | null, diets: readonly DietId[] = [], most = 4, foods: readonly string[] = []): RealSwap[] {
  const mix = readMix(id), want = stockIdOf(ingredient);
  if (!mix || !want) return [];
  const { template: t, picks } = mix, mayHave = allowed({ diets, foods });
  for (const slot of t.slots) {
    const now = slot.options.find(o => picks[slot.id]!.includes(o.id) && needsOf(o).includes(want));
    if (!now) continue;
    const rest = { ...picks, [slot.id]: picks[slot.id]!.filter(x => x !== now.id) };
    const all = slot.options.filter(o => o !== now && !needsOf(o).includes(want) && !picks[slot.id]!.includes(o.id) && mayHave(o) && !clash(t, rest, slot.id, o) && (!o.left || have?.has(needsOf(o)[0]!)))
      .map(o => { const { good, odd: bad, shy } = fitOf(t, rest, slot.id, o.id); return { o, home: Boolean(have && isHome(o, have)), recipe: mixRecipe(t, { ...picks, [slot.id]: picks[slot.id]!.map(x => (x === now.id ? o.id : x)) }), fit: good.length - 3 * (bad.length + shy.length) - (o.plain ? 2 : 0) }; })
      // The one that is missing may be needed elsewhere in the dish as well.
      .filter(x => !x.recipe.parts.some(p => p.ingredients.some(i => stockIdOf(i.name) === want)))
      .sort((a, b) => Number(b.home) - Number(a.home) || b.fit - a.fit);
    // When something at home will do, what is not at home is not an answer.
    return (all.some(x => x.home) ? all.filter(x => x.home) : all).slice(0, most).map(({ o, home, recipe }) => ({ name: o.name, home, recipe }));
  }
  return [];
}

/* ---------- the ideas ---------- */

export interface Suggestion { template: Template; picks: Picks; recipe: Recipe; missing: Ingredient[]; /** What must be used first and goes into it, with its amount. */ urgent: Ingredient[] }

export const urgentIn = (r: Recipe, first: readonly string[]): Ingredient[] => first.flatMap(id => r.parts.flatMap(p => p.ingredients).filter(i => stockIdOf(i.name) === id).slice(0, 1));
const suggestion = (template: Template, picks: Picks, have: ReadonlySet<string>, first: readonly string[]): Suggestion => { const recipe = mixRecipe(template, picks); return { template, picks, recipe, missing: lacking(recipe, have), urgent: urgentIn(recipe, first) }; };

export interface Evening { /** The day, for turning the ideas over. Without it nothing turns. */ evening?: number; /** Dishes that were seen before today, so that nothing moves during the evening. */ past?: readonly string[] }

/** What fresh tomatoes at home do as well as a can, grated and cooked ten minutes longer. So with little time they do not. */
const withFresh = (have: ReadonlySet<string>, limits: Limits = NO_LIMITS): ReadonlySet<string> => (have.has('tomato') && !have.has('crushedtomatoes') && limits.minutes === undefined ? new Set([...have, 'crushedtomatoes']) : have);

/** The best of these. It may lack what no group says, the paprika of a shakshuka, and then one of the next that is all at home comes before it. A thing that weighs more is what every dish of the kind needs. */
function ready(t: Template, all: Picks[], have: ReadonlySet<string>, first: readonly string[], past: readonly string[]): Suggestion {
  const top = suggestion(t, all[0]!, have, first);
  if (!top.missing.length || weight(top.missing) >= 1) return top;
  return all.slice(1, 6).filter(p => !past.includes(mixId(t, p))).map(p => suggestion(t, p, have, first)).find(s => !s.missing.length && s.urgent.length >= top.urgent.length) ?? top;
}

function idea(t: Template, have: ReadonlySet<string>, wish: Wish, { evening, past = [] }: Evening): Suggestion | null {
  const limits = wish.limits ?? NO_LIMITS, first = wish.first ?? [];
  if (limits.cold && !COLD.has(t.id)) return null;
  const all = throwsOf(t, have, wish, { throws: 14, dice: k => (evening === undefined ? diceOf(t.id, k) : diceOf(evening, t.id, k)), past });
  if (!isLimited(limits)) return ready(t, all, have, first, past);
  const fits = (r: Recipe) => fitsLimits(r, limits), soon = inTime(t, limits);
  const found = all.find(p => soon(p) && fits(mixRecipe(t, p))) ?? (all[0] ? within(t, all[0], have, fits, wish) : null);
  return found && suggestion(t, found, have, first);
}

const UNIT: Record<string, number> = { gram: 1, ml: 1, cup: 240, tbsp: 15, tsp: 5, clove: 5 };
/** Roughly how much of it is used up, only for telling which dish uses more. */
const grams = (i: Ingredient) => i.amount * (VEGETABLES[i.id]?.weighs ?? UNIT[i.unit] ?? 60);

/** Raw meat and fish wait a day or two in the fridge, and what was cooked yesterday three or four. An onion, a potato or an egg waits for weeks, and so many of them are no reason. */
const SOON = new Set(['chickenbreast', 'chickenparts', 'ground', 'beef', 'salmon', 'fish', 'leftrice', 'leftchicken', 'leftpotato', 'leftpasta']), LATE = new Set(['onion', 'garlic', 'potato', 'sweetpotato', 'pumpkin', 'carrot', 'cabbage', 'beet', 'eggs', 'butter', 'yellowcheese', 'parmesan', 'tuna']);
const spoils = (id: string) => (SOON.has(id) ? 0.6 : LATE.has(id) ? 0.05 : 0.15);

/** Eggs with salt and pepper in a wok are scrambled eggs, which the egg pan offers anyway, and an onion by itself is hardly a dish. Last among its equals. */
const isDull = (t: Template, p: Picks) => plainOf(t, p) > 0 && ((t.id === 'stirfry' && p.main?.[0] === 'eggs' && p.grain?.[0] !== 'leftrice') || (['tray', 'stirfry', 'soup'].includes(t.id) && p.veg?.join() === 'onion' && !p.main?.length && !p.body?.some(b => b !== 'rice' && b !== 'ptitim')));
/** What a dish tastes of and what it is made of, for not offering chicken in lemon four times in one evening. */
const ALIKE: Record<string, string> = { chickenparts: 'chicken', chickenbreast: 'chicken', leftchicken: 'chicken' };
function heartOf({ template: t, picks: p }: Suggestion): [taste: string | undefined, main: string | undefined] {
  const id = p.taste?.[0] ?? p.sauce?.[0], o = t.slots.find(s => s.id === (p.taste ? 'taste' : 'sauce'))?.options.find(x => x.id === id), main = p.main?.[0] ?? p.base?.[0] ?? p.body?.[0];
  return [o && !o.plain ? needsOf(o)[0] : undefined, main && (ALIKE[main] ?? main)];
}

const MANY = 3;
/** Every template that is possible, with a filling for this evening, the most possible first. */
export function suggestions(home: ReadonlySet<string>, when: Evening = {}, wish: Wish = {}): Suggestion[] {
  const have = withFresh(home, wish.limits);
  const dice = diceOf(when.evening ?? 0), lately = (when.past ?? []).slice(0, 3);
  // What can be made now, then what at least uses something from home, and only then what does not.
  const group = (s: Suggestion) => { const used = uses(s.recipe, have); return !used ? 2 : s.missing.length ? 1 : 0; };
  // Something that has to be used up is worth two things that have to be bought.
  const price = (s: Suggestion) => weight(s.missing) - 2 * s.urgent.length - Math.min(2, uses(s.recipe, have)) * 0.2;
  // Cake is not dinner, a dish without its main thing is a side dish, and what was made lately can wait.
  const limits = wish.limits ?? NO_LIMITS, all = TEMPLATES.flatMap(t => idea(t, have, wish, when) ?? []);
  // With strict limits only one or two templates are left: then each may give another dish or two.
  if (isLimited(limits) && all.length && all.length < MANY) for (const { template: t } of [...all]) {
    const more = throwsOf(t, have, wish, { throws: 24, dice: k => diceOf('more', when.evening ?? 0, t.id, k), past: when.past }).filter(p => inTime(t, limits)(p) && fitsLimits(mixRecipe(t, p), limits));
    for (const p of more) if (all.length < MANY && all.every(s => s.template !== t || far(t, p, s.picks) >= 3)) all.push(suggestion(t, p, have, wish.first ?? []));
  }
  // The other templates pay for a sauce of salt and pepper, and eggs have no sauce to pay for. When they all pay, eggs would win every evening.
  const poor = when.evening !== undefined && all.every(s => s.template.id === 'eggpan' || s.missing.length > 0 || plainOf(s.template, s.picks) > 0);
  const turn = ({ template: t, picks, recipe, urgent, missing }: Suggestion) => (isTreat(t, picks) ? 4 : 0) + (isDull(t, picks) ? 3 : 0) + (poor && t.id === 'eggpan' ? 1.5 : 0) + 1.5 * plainOf(t, picks) + (t.slots.some(s => HEART.has(s.id) && !picks[s.id]!.length) ? 1 : 0) + (lately.some(id => id.startsWith(`mix-${t.id}-`)) ? 1.5 : 0) + dice(t.id)
    // Of two that use up the same, the one that can be made without going to the shop.
    + (urgent.length ? 2 * Math.min(1, weight(missing)) : 0)
    - urgent.reduce((n, i) => n + grams(i), 0) / 1000 - [...new Set(recipe.parts.flatMap(p => p.ingredients.map(i => stockIdOf(i.name))))].reduce((n, id) => n + (id && SPOILS.has(id) && have.has(id) && !isMinor(id) ? spoils(id) : 0), 0);
  const rest = all.map(s => ({ s, group: s.urgent.length ? 0 : group(s), price: Math.round(price(s)), turn: turn(s), heart: heartOf(s) })).sort((a, b) => a.group - b.group || a.price - b.price || a.turn - b.turn), out: typeof rest = [];
  // Among equals, the next one is not another of what was just offered.
  while (rest.length) {
    const equal = rest.filter(x => x.group === rest[0]!.group && x.price === rest[0]!.price), top = out.slice(0, 5);
    const cost = (x: (typeof rest)[number]) => x.turn + 0.6 * top.filter(y => x.heart[0] && y.heart[0] === x.heart[0]).length + 0.4 * top.filter(y => x.heart[1] && y.heart[1] === x.heart[1]).length;
    const next = equal.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    out.push(next); rest.splice(rest.indexOf(next), 1);
  }
  return out.map(x => x.s);
}

/** When no dish takes everything that has to be used up: the second dish, that takes the most of what the first one leaves. `left` is what no improvised dish can take. */
export function couple(list: Suggestion[], have: ReadonlySet<string>, when: Evening, wish: Wish): { list: Suggestion[]; second: Suggestion | null; left: string[] } {
  const first = wish.first ?? [], top = list[0], rest = first.filter(id => !top || !urgentIn(top.recipe, [id]).length);
  const without = (all: Suggestion[]) => first.filter(id => !all.some(s => urgentIn(s.recipe, [id]).length));
  if (!top || !rest.length) return { list, second: null, left: rest };
  // What has to be used up is not left for the end of the screen.
  if (!top.urgent.length) { const user = list.find(s => s.urgent.length); return { list: user ? [top, user, ...list.filter(s => s !== top && s !== user)] : list, second: null, left: without(list) }; }
  const second = suggestions(have, when, { ...wish, first: rest }).find(s => s.template !== top.template && s.urgent.length > 0 && weight(s.missing) <= 2) ?? null;
  const all = second ? [top, second, ...list.slice(1).filter(s => s.template !== second.template)] : list;
  return { list: all, second, left: without(all) };
}

/* ---------- surprises ---------- */

/** Another dish from the same template: not one of the last ones, and different in something that matters. Null when home has no other. */
export function surprise(t: Template, now: Picks, have: ReadonlySet<string>, past: readonly string[], wish: Wish = {}, random: Dice = Math.random): Picks | null {
  const id = mixId(t, now), title = mixRecipe(t, now).title, hot = now.hot ?? [], limits = wish.limits ?? NO_LIMITS;
  // Never something that is missing in place of something that is at home.
  const list = throwsOf(t, have, wish, { throws: 40, dice: () => random, past, fits: (p, x) => x !== id && far(t, p, now) >= 1 && lacks(t, p, have) <= Math.max(0, lacks(t, now, have)) }).map(p => ({ ...p, ...(hot.length && { hot }) }))
    .filter(p => !isLimited(limits) || fitsLimits(mixRecipe(t, p), limits));
  const real = list.filter(p => far(t, p, now) >= 3);
  return real.slice(0, 8).find(p => mixRecipe(t, p).title !== title) ?? real[0] ?? list[0] ?? null;
}

/** 0 for a dish, 1 for vegetables with salt and pepper and no main thing, 2 for what is dull. */
const weakness = ({ template: t, picks: p }: Suggestion) => (isDull(t, p) ? 2 : Number(plainOf(t, p) > 0 && t.slots.some(s => HEART.has(s.id) && !p[s.id]!.length)));

/** "תפתיעו אותי": a whole evening. Of what is nearly all at home, not a template of the last two evenings, and never a cake or a sweet pancake. Null when the limits leave nothing. */
export function surpriseEvening(home: ReadonlySet<string>, past: readonly string[], wish: Wish = {}, random: Dice = Math.random): Suggestion | null {
  const have = withFresh(home, wish.limits);
  const all = TEMPLATES.filter(t => !isTreat(t, {}) && !(wish.limits?.cold && !COLD.has(t.id))).flatMap(t => {
    const list = throwsOf(t, have, wish, { throws: 20, dice: () => random, past, fits: p => !isTreat(t, p) }), limits = wish.limits ?? NO_LIMITS;
    if (!isLimited(limits)) return list.length ? [ready(t, list, have, wish.first ?? [], past)] : [];
    const p = list.find(x => inTime(t, limits)(x) && fitsLimits(mixRecipe(t, x), limits)) ?? (list[0] && within(t, list[0], have, r => fitsLimits(r, limits), wish));
    return p ? [suggestion(t, p, have, wish.first ?? [])] : [];
  });
  if (!all.length) return null;
  const nearest = (list: Suggestion[], more = 0.4) => { const least = Math.min(...list.map(s => weight(s.missing))); return list.filter(s => weight(s.missing) <= least + more); };
  // With two dishes at home a third may lack one thing, but not be made of nothing that is here: white rice, missing rice.
  const near = nearest(all), some = near.length > 2 ? near : nearest(all, 1).filter(s => near.includes(s) || uses(s.recipe, have) > 0);
  // Salt and pepper on vegetables is no surprise, and an onion by itself even less, as long as there is something better.
  const pool = [1, 2].map(most => some.filter(s => weakness(s) < most)).find(list => list.length > 1) ?? some;
  // What has to be used up comes before a surprise that leaves it in the fridge, and first what needs no shopping.
  const use = all.filter(s => s.urgent.length), using = use.length ? nearest(use).filter(s => weight(s.missing) <= Math.max(1, Math.min(...all.map(x => weight(x.missing))))) : [];
  const fresh = (using.length ? using : pool).filter(s => !past.slice(0, 2).some(id => id.startsWith(`mix-${s.template.id}-`))), from = fresh.length ? fresh : using.length ? using : pool;
  return from[Math.floor(random() * from.length)]!;
}

/* ---------- what to say about it ---------- */

/** The groups whose names read well after "עם", the most telling first. */
const TELLING = ['sauce', 'taste', 'main', 'base', 'add', 'body', 'creamy', 'liquid', 'grain', 'cheese', 'veg'];
const nameOf = (t: Template, key: string) => { const [slot, id] = key.split('.') as [string, string], o = t.slots.find(s => s.id === slot)?.options.find(x => x.id === id); return TELLING.includes(slot) && o ? o.name.split(',')[0]! : null; };

/** With what an option goes especially well among the chosen, for a word beside it. Onion goes with everything, so it says nothing. */
export function goesWith(t: Template, picks: Picks, slot: Slot, o: Option): string | null {
  const rest = slot.max === 1 ? { ...picks, [slot.id]: [] } : picks, { good, odd: bad, shy } = fitOf(t, rest, slot.id, o.id);
  if (bad.length || shy.length) return null;
  return good.filter(g => g !== 'veg.onion').sort((a, b) => TELLING.indexOf(a.split('.')[0]!) - TELLING.indexOf(b.split('.')[0]!)).map(g => nameOf(t, g)).find(n => n && n.length <= 14) ?? null;
}
/** Up to three options that are not chosen and would go well with what is, at most one in each group. */
export function hints(t: Template, picks: Picks, have: ReadonlySet<string> | null, wish: Wish = {}, most = 3): Array<{ slot: string; id: string; name: string; text: string }> {
  const mayHave = allowed(wish.limits);
  return t.slots.filter(s => TELLING.includes(s.id) || s.id === 'herb').flatMap(slot => {
    const now = picks[slot.id] ?? [], single = slot.max === 1;
    if (!single && now.length >= slot.max) return [];
    // In a group for one thing, only what sits better than what is there.
    const sits = single && now[0] ? fitOf(t, picks, slot.id, now[0]).good.length : 0;
    return slot.options.filter(o => o.id !== 'onion' && !o.plain && !now.includes(o.id) && (have ? isHome(o, have) : !o.left) && mayHave(o) && !clash(t, picks, slot.id, o)).flatMap(o => {
      const name = goesWith(t, picks, slot, o), n = fitOf(t, single ? { ...picks, [slot.id]: [] } : picks, slot.id, o.id).good.length - sits;
      return name && n > 0 ? [{ slot: slot.id, id: o.id, name: o.name, text: `הולך טוב עם ${name}`, n }] : [];
    }).sort((a, b) => b.n - a.n).slice(0, 1);
  }).sort((a, b) => b.n - a.n).slice(0, most).map(({ n: _, ...hint }) => hint);
}

/** One calm line when two chosen things are rarely cooked together; null when there is nothing to say. */
export function unusual(t: Template, picks: Picks): string | null {
  for (const [a, b] of pairsIn(t, picks, 'odd')) { const x = nameOf(t, a), y = nameOf(t, b); if (x && y) return `פחות מקובל יחד: ${x} עם ${y}. אפשר, רק כדאי לטעום בדרך.`; }
  return null;
}
