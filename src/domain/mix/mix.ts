import { isDairy, isMeat } from '../diet';
import { recipeSchema, type Ingredient, type Recipe } from '../recipe';
import { isMinor, stockIdOf, stockItem, WATER } from '../stock';
import { PORTIONS, type Option, type Picks, type Slot, type Template } from './kit';
import { whyNot } from './pairs';
import { TEMPLATES } from './templates';

export { TEMPLATES };
export type { Option, Picks, Slot, Template };
export const templateOf = (id: string) => TEMPLATES.find(t => t.id === id);

/* ---------- what goes together ---------- */

const optionsOf = new WeakMap<Template, Map<string, Map<string, Option>>>();
const optionOf = (t: Template, slot: string, id: string) => {
  let all = optionsOf.get(t);
  if (!all) optionsOf.set(t, all = new Map(t.slots.map(s => [s.id, new Map(s.options.map(o => [o.id, o]))])));
  return all.get(slot)?.get(id);
};

/** Why an option cannot be added to the rest; null when it can. */
export function clash(t: Template, picks: Picks, slot: string, o: Option): string | null {
  for (const at in picks) if (at !== slot) for (const other of picks[at]!) {
    const x = optionOf(t, at, other)!, why = whyNot(t, slot, o.id, at, other);
    if (why) return why;
    if (o.kosher && x.kosher && o.kosher !== x.kosher) return `${o.kosher}, ולא הולך עם ${x.name}`;
    if (o.except?.includes(x.id) || x.except?.includes(o.id)) return `לא מתאים עם ${x.name}`;
  }
  const three = threes.get(t) === false ? null : trio(t, { ...picks, [slot]: [o.id] }, slot);
  return three && `לא מתאים יחד עם ${three.map(([s, id]) => optionOf(t, s, id)!.name).join(' ועם ')}`;
}

/** Three that do not work together, though each two of them do. Told are those that are not in the group that was asked about, the easiest to change first. */
const threes = new WeakMap<Template, boolean>();
function trio(t: Template, picks: Picks, but: string): Array<readonly [slot: string, id: string]> | null {
  let any = threes.get(t);
  if (any === undefined) threes.set(t, any = t.slots.some(s => s.options.some(o => o.never)));
  if (!any) return null;
  const all = t.slots.flatMap(s => (picks[s.id] ?? []).map(id => [s.id, id] as const));
  for (const [s, id] of all) for (const set of optionOf(t, s, id)?.never ?? []) {
    const there = set.map(x => all.find(([, y]) => y === x));
    const found = [[s, id] as const, ...there];
    if (there.every(Boolean) && found.some(x => x![0] === but)) return found.filter(x => x![0] !== but) as Array<readonly [string, string]>;
  }
  return null;
}

export const needsOf = (o: Option) => o.needs ?? [o.id];
export const isHome = (o: Option, have: ReadonlySet<string>) => needsOf(o).every(n => have.has(n));

/** A press on an option: puts it in, or takes it out. The slot always keeps what it must have. */
export function toggle(t: Template, picks: Picks, slotId: string, id: string): Picks {
  const slot = t.slots.find(s => s.id === slotId)!, now = picks[slotId] ?? [];
  if (now.includes(id)) return now.length > slot.min ? { ...picks, [slotId]: now.filter(x => x !== id) } : picks;
  const o = slot.options.find(x => x.id === id);
  if (!o || clash(t, picks, slotId, o)) return picks;
  // A full slot lets go of what was chosen first.
  return { ...picks, [slotId]: [...now, id].slice(-slot.max) };
}

/**
 * A press on an option that does not go with the rest: it comes in, and what it cannot stay with leaves.
 * Where something must be chosen, another thing takes its place. The same picks when there is no way.
 */
export function swapIn(t: Template, picks: Picks, slotId: string, id: string, have: ReadonlySet<string>, allow?: (o: Option) => boolean): Picks {
  const slot = t.slots.find(s => s.id === slotId)!, now = picks[slotId] ?? [], alone: Picks = { [slotId]: [id] };
  // Two of one group may exclude each other as well.
  const next: Picks = { ...picks, [slotId]: [...now.filter(x => !slot.options.find(o => o.id === x)?.except?.includes(id)), id].slice(-slot.max) };
  for (const s of t.slots) if (s !== slot) next[s.id] = (next[s.id] ?? []).filter(x => !clash(t, alone, s.id, s.options.find(o => o.id === x)!));
  const three = trio(t, next, slotId);
  if (three) next[three[0]![0]] = [];
  const whole = filled(t, next, have, allow);
  if (whole) return whole;
  // Sweet or savoury: the group that must have something changes sides, and takes what is optional with it.
  const heart = filled({ ...t, slots: t.slots.filter(s => s.min || s === slot) }, alone, have, allow);
  if (!heart) return picks;
  const kept: Picks = {};
  for (const s of t.slots) kept[s.id] = heart[s.id]?.length ? heart[s.id]! : (next[s.id] ?? []).filter(x => !clash(t, heart, s.id, s.options.find(o => o.id === x)!));
  // What was chosen stays wherever it can: the flour and the milk have nothing to do with it.
  for (const s of t.slots) if (s !== slot && s.min && next[s.id]?.length && next[s.id]!.every(x => !clash(t, { ...kept, [s.id]: [] }, s.id, s.options.find(o => o.id === x)!))) kept[s.id] = next[s.id]!;
  return filled(t, kept, have, allow) ?? picks;
}

/** The same picks, with something wherever something must be chosen: from home if there is, and not only salt and pepper. Null when nothing goes. */
export function filled(t: Template, picks: Picks, have: ReadonlySet<string>, allow: (o: Option) => boolean = () => true): Picks | null {
  const next = { ...picks };
  for (const s of t.slots) while ((next[s.id] ?? []).length < s.min) {
    const now = next[s.id] ?? [], fits = s.options.filter(o => !o.left && allow(o) && !now.includes(o.id) && !clash(t, next, s.id, o));
    const o = fits.find(x => isHome(x, have) && !x.plain) ?? fits.find(x => isHome(x, have)) ?? fits[0];
    if (!o) return null;
    next[s.id] = [...now, o.id];
  }
  return next;
}

/** The names of what an option would push out, for saying so before it is pressed. */
export function pushedOut(t: Template, picks: Picks, slotId: string, o: Option): string[] {
  const alone: Picks = { [slotId]: [o.id] };
  const out = t.slots.filter(s => s.id !== slotId).flatMap(s => s.options.filter(x => picks[s.id]?.includes(x.id) && clash(t, alone, s.id, x)).map(x => x.name)), three = out.length ? null : trio(t, { ...picks, [slotId]: [o.id] }, slotId);
  return three ? [optionOf(t, ...three[0]!)!.name] : out;
}
export const namesOf = (t: Template, picks: Picks) => new Map(t.slots.flatMap(s => s.options.filter(o => picks[s.id]?.includes(o.id)).map(o => [`${s.id}.${o.id}`, o.name] as const)));
/** What changed between two choices: "יצא: שמנת. נכנס: בשר טחון." */
export function changeText(t: Template, before: Picks, after: Picks): string {
  const a = namesOf(t, before), b = namesOf(t, after), out = [...a].filter(([k]) => !b.has(k)).map(([, n]) => n), come = [...b].filter(([k]) => !a.has(k)).map(([, n]) => n);
  return [out.length && `יצא: ${out.join(', ')}.`, come.length && `נכנס: ${come.join(', ')}.`].filter(Boolean).join(' ');
}

/* ---------- the address ---------- */

const PREFIX = 'mix-';
/** The whole choice is the recipe's id, so an improvised recipe has an address like any other. */
export const mixId = (t: Template, picks: Picks) => [`${PREFIX}${t.id}`, ...t.slots.filter(s => picks[s.id]?.length).map(s => [s.id, ...picks[s.id]!].join('-'))].join('--');
export const isMix = (id: string) => id.startsWith(PREFIX);

/** Reads an address. What it does not know is left out, and what must be there is filled in. */
export function readMix(id: string): { template: Template; picks: Picks } | null {
  if (!isMix(id)) return null;
  const [head, ...rest] = id.slice(PREFIX.length).split('--');
  const template = templateOf(head!);
  if (!template) return null;
  const said = new Map(rest.map(r => { const [slot, ...ids] = r.split('-'); return [slot!, ids] as const; }));
  const picks: Picks = {}, asked: Picks = Object.fromEntries(template.slots.map(s => [s.id, (said.get(s.id) ?? []).filter(x => s.options.some(o => o.id === x))]));
  for (const slot of template.slots) {
    const chosen: string[] = [];
    for (const x of said.get(slot.id) ?? []) {
      const o = slot.options.find(y => y.id === x);
      if (o && !chosen.includes(x) && chosen.length < slot.max && !clash(template, picks, slot.id, o)) chosen.push(x);
    }
    // What was left out of the address is filled in with something usual, that goes with the rest of it.
    const late = (o: Option) => Number(Boolean(o.left ?? o.plain)) + 2 * Number(Boolean(clash(template, asked, slot.id, o)));
    for (const o of [...slot.options].sort((a, b) => late(a) - late(b))) if (chosen.length < slot.min && !chosen.includes(o.id) && !clash(template, picks, slot.id, o)) chosen.push(o.id);
    picks[slot.id] = chosen;
  }
  return { template, picks };
}

/* ---------- the recipe ---------- */

const made = new Map<string, Recipe>();

/** A recipe like any other, so that it can be scaled, cooked, timed and saved like any other. */
export function mixRecipe(t: Template, picks: Picks): Recipe {
  const id = mixId(t, picks);
  let recipe = made.get(id);
  if (recipe) return recipe;
  const b = t.build(picks);
  const names = b.parts.flatMap(p => p.ingredients.map(i => i.name));
  recipe = {
    id, title: b.title, category: b.category, kosher: names.some(isMeat) ? 'בשרי' : names.some(isDairy) ? 'חלבי' : 'פרווה', tags: [], servings: b.servings ?? PORTIONS,
    totalTime: timeText(b.minutes), totalMinutes: b.minutes,
    source: { kind: 'own', label: 'אלתור', story: `אלתור לפי תבנית של ${t.name}, ביחסים מקובלים במטבח. השילוב הזה לא נוסה, אז כדאי לטעום בדרך, אבל לא תערובת עם בשר, דג, ביצים או קמח שעוד לא התבשלו.` },
    parts: b.parts, steps: b.steps, scaling: b.scaling,
  };
  // The tests try them all. On a phone hundreds are made for one screen, and this would be most of the work.
  if (import.meta.env?.MODE === 'test') recipeSchema.parse(recipe);
  if (made.size > 4000) made.clear();
  made.set(id, recipe);
  return recipe;
}

export function recipeOfId(id: string): Recipe | undefined {
  const mix = readMix(id);
  return mix ? mixRecipe(mix.template, mix.picks) : undefined;
}

export const timeText = (minutes: number) => {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (!h) return `${m} דקות`;
  const hours = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
  return m === 0 ? hours : m === 15 ? `${hours} ורבע` : m === 30 ? `${hours} וחצי` : `${hours} ו-${m} דקות`;
};

/** What one of several dishes by the same name has and the others do not: "עם דבש". */
export function apart(r: Recipe, others: Recipe[]): string {
  const names = (x: Recipe) => x.parts.flatMap(p => p.ingredients.map(i => i.short ?? i.name)), theirs = new Set(others.flatMap(names));
  const own = [...new Set(names(r))].filter(n => !theirs.has(n)).slice(0, 2);
  return own.length ? `עם ${own.join(' ו')}` : '';
}

/* ---------- how close it is ---------- */

/** Whether something was chosen by name, and is not only what the pan is greased with. */
const asksFor = (id: string, need: string) => { const mix = readMix(id); return Boolean(mix?.template.slots.some(s => s.options.some(o => mix.picks[s.id]!.includes(o.id) && needsOf(o).includes(need)))); };

/** What a recipe needs and is not at home, each thing once. */
export function lacking(recipe: Recipe, have: ReadonlySet<string>): Ingredient[] {
  const seen = new Set<string>();
  return recipe.parts.flatMap(p => p.ingredients).filter(i => {
    const id = stockIdOf(i.name) ?? i.name;
    if (id === WATER || have.has(id) || seen.has(id) || /לא חובה|אופציונלי|optional/.test(i.name)) return false;
    // To fry an onion any oil will do. Only in a sauce that is made of olive oil it is missed.
    if (id === 'oliveoil' && have.has('oil') && isMix(recipe.id) && i.id !== 'sauceoil' && !asksFor(recipe.id, id)) return false;
    seen.add(id);
    return true;
  });
}
/** Missing chicken matters more than missing cumin. */
export const weight = (missing: Ingredient[]) => missing.reduce((n, i) => { const id = stockIdOf(i.name); return n + (id && isMinor(id) ? 0.4 : 1); }, 0);

/** Of two that are as possible, the one that takes more of what was marked: the beef before the potatoes alone. */
export const uses = (r: Recipe, have: ReadonlySet<string>) => new Set(r.parts.flatMap(p => p.ingredients.map(i => stockIdOf(i.name))).filter(id => id && have.has(id) && !isMinor(id) && !stockItem(id)?.basic)).size;
