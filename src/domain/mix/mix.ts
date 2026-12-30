import { isDairy, isMeat } from '../diet';
import { recipeSchema, type Ingredient, type Recipe } from '../recipe';
import { isMinor, stockIdOf, WATER } from '../stock';
import { PORTIONS, type Option, type Picks, type Slot, type Template } from './kit';
import { TEMPLATES } from './templates';

export { TEMPLATES };
export type { Option, Picks, Slot, Template };
export const templateOf = (id: string) => TEMPLATES.find(t => t.id === id);

/* ---------- what goes together ---------- */

const optionOf = (t: Template, slot: string, id: string) => t.slots.find(s => s.id === slot)?.options.find(o => o.id === id);
const others = (t: Template, picks: Picks, slot: string): Option[] => Object.entries(picks).filter(([s]) => s !== slot).flatMap(([s, ids]) => ids.map(id => optionOf(t, s, id)!));

/** Why an option cannot be added to the rest; null when it can. */
export function clash(t: Template, picks: Picks, slot: string, o: Option): string | null {
  for (const x of others(t, picks, slot)) {
    if (o.kosher && x.kosher && o.kosher !== x.kosher) return `${o.kosher}, ולא הולך עם ${x.name}`;
    if (o.except?.includes(x.id) || x.except?.includes(o.id)) return `לא מתאים עם ${x.name}`;
  }
  return null;
}

export const needsOf = (o: Option) => o.needs ?? [o.id];
export const isHome = (o: Option, have: ReadonlySet<string>) => needsOf(o).every(n => have.has(n));

/* ---------- choosing ---------- */

/**
 * Fills every slot from what is at home. What must be chosen is chosen even when it is missing.
 * With `random` the order is shuffled, and optional things are left out now and then.
 */
export function choose(t: Template, have: ReadonlySet<string>, random?: () => number): Picks {
  const picks: Picks = {};
  const mixed = (list: Option[]) => (random ? list.map(o => [random(), o] as const).sort((a, b) => a[0] - b[0]).map(([, o]) => o) : list);
  for (const slot of t.slots) {
    const fits = (o: Option) => !clash(t, picks, slot.id, o);
    const home = mixed(slot.options.filter(o => isHome(o, have) && fits(o)));
    let want = slot.best ?? slot.min;
    if (random && slot.max > 1) want = Math.max(slot.min, Math.min(slot.max, want + Math.floor(random() * 3) - 1));
    else if (random && !slot.min && random() < 0.2) want = 0;
    const chosen = home.slice(0, want);
    // The nearest to being at home: a sauce that lacks one spice before one that lacks everything.
    const lacks = (o: Option) => needsOf(o).filter(n => !have.has(n)).length;
    if (chosen.length < slot.min) chosen.push(...slot.options.filter(o => !chosen.includes(o) && fits(o)).sort((a, b) => lacks(a) - lacks(b)).slice(0, slot.min - chosen.length));
    picks[slot.id] = chosen.map(o => o.id);
  }
  return picks;
}

/** A press on an option: puts it in, or takes it out. The slot always keeps what it must have. */
export function toggle(t: Template, picks: Picks, slotId: string, id: string): Picks {
  const slot = t.slots.find(s => s.id === slotId)!, now = picks[slotId] ?? [];
  if (now.includes(id)) return now.length > slot.min ? { ...picks, [slotId]: now.filter(x => x !== id) } : picks;
  const o = slot.options.find(x => x.id === id);
  if (!o || clash(t, picks, slotId, o)) return picks;
  // A full slot lets go of what was chosen first.
  return { ...picks, [slotId]: [...now, id].slice(-slot.max) };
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
  const picks: Picks = {};
  for (const slot of template.slots) {
    const chosen: string[] = [];
    for (const x of said.get(slot.id) ?? []) {
      const o = slot.options.find(y => y.id === x);
      if (o && !chosen.includes(x) && chosen.length < slot.max && !clash(template, picks, slot.id, o)) chosen.push(x);
    }
    for (const o of slot.options) if (chosen.length < slot.min && !chosen.includes(o.id) && !clash(template, picks, slot.id, o)) chosen.push(o.id);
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
  recipe = recipeSchema.parse({
    id, title: b.title, category: b.category, kosher: names.some(isMeat) ? 'בשרי' : names.some(isDairy) ? 'חלבי' : 'פרווה', tags: [], servings: b.servings ?? PORTIONS,
    totalTime: timeText(b.minutes), totalMinutes: b.minutes,
    source: { kind: 'own', label: 'אלתור', story: `אלתור לפי תבנית של ${t.name}, ביחסים מקובלים במטבח. השילוב הזה לא נוסה, אז כדאי לטעום בדרך.` },
    parts: b.parts, steps: b.steps, scaling: b.scaling,
  });
  if (made.size > 200) made.clear();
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

/* ---------- how close it is ---------- */

/** What a recipe needs and is not at home, each thing once. */
export function lacking(recipe: Recipe, have: ReadonlySet<string>): Ingredient[] {
  const seen = new Set<string>();
  return recipe.parts.flatMap(p => p.ingredients).filter(i => {
    const id = stockIdOf(i.name) ?? i.name;
    if (id === WATER || have.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
/** Missing chicken matters more than missing cumin. */
export const weight = (missing: Ingredient[]) => missing.reduce((n, i) => { const id = stockIdOf(i.name); return n + (id && isMinor(id) ? 0.4 : 1); }, 0);

export interface Suggestion { template: Template; picks: Picks; recipe: Recipe; missing: Ingredient[] }

/** Every template with its best filling, the most possible first. */
export const suggestions = (have: ReadonlySet<string>): Suggestion[] => TEMPLATES
  .map(template => { const picks = choose(template, have), recipe = mixRecipe(template, picks); return { template, picks, recipe, missing: lacking(recipe, have) }; })
  .sort((a, b) => weight(a.missing) - weight(b.missing));
