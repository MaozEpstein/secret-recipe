import { dishName } from './book';
import { inStep, isolate } from './amounts';
import { fitsLimits, NO_LIMITS, urgentIn, type Limits } from './mix/choose';
import { lacking, weight } from './mix/mix';
import { breaksDiet } from './diet';
import type { Ingredient, Recipe } from './recipe';
import { isRefused, itemsOf, mentions } from './search';
import { isMinor, stockIdOf, stockItem, WATER } from './stock';
import { substitutesFor, type Substitute } from './substitutes';

export interface Swap { from: Ingredient; to: Substitute }
export interface Idea {
  recipe: Recipe;
  /** What has to be bought. */
  missing: Ingredient[];
  /** What is missing, and something at home does its work. */
  swaps: Swap[];
  /** What must be used up and goes into it, with its amount. */
  urgent: Ingredient[];
}

/** Whether the dish is called by it. A spleen stew that lacks only the spleen is not nearly ready. */
const isNamed = (r: Recipe, i: Ingredient) => { const item = stockItem(stockIdOf(i.name) ?? ''); return (item ? item.words ?? [item.name] : [i.name.split(/[\s,]/)[0]!]).some(w => w.length > 2 && mentions(r.title, w)); };

/**
 * The recipes that can be made from what is at home, the most possible first. Of the versions of one dish only the best.
 * A recipe that uses nothing but salt and oil from home is not an idea. What must be used up today comes before what is only possible.
 */
export function ideasFrom(recipes: Recipe[], have: ReadonlySet<string>, { first = [], limits = NO_LIMITS }: { first?: readonly string[]; limits?: Limits } = {}): Idea[] {
  const all = recipes.filter(r => fitsLimits(r, limits)).flatMap((recipe): Array<Idea & { cost: number; uses: number }> => {
    const uses = [...itemsOf(recipe)].filter(id => have.has(id) && !stockItem(id)?.basic).reduce((n, id) => n + (isMinor(id) ? 0.3 : 1), 0);
    const urgent = urgentIn(recipe, first);
    if (uses < 1 && !urgent.length) return [];
    const missing: Ingredient[] = [], swaps: Swap[] = [];
    for (const i of lacking(recipe, have)) {
      const at = (name: string) => { const id = stockIdOf(name); return id === WATER || (id !== null && have.has(id)); };
      const to = substitutesFor(i, recipe, 1).find(s => !s.makesDairy && !s.parts.some(p => breaksDiet(p.name, limits.diets) || limits.foods?.some(w => isRefused(p.name, w))) && s.parts.every(p => at(p.name)));
      if (to) swaps.push({ from: i, to }); else missing.push(i);
    }
    // A recipe that lacks five things does not save a zucchini today.
    return [{ recipe, missing, swaps, urgent, cost: weight(missing) + swaps.length * 0.15 + missing.filter(i => isNamed(recipe, i)).length + 0.5 * swaps.filter(s => isNamed(recipe, s.from)).length - (missing.length <= 3 ? 2 * urgent.length : 0), uses }];
  }).sort((a, b) => a.cost - b.cost || b.uses - a.uses);

  const seen = new Set<string>();
  return all.filter(({ recipe: r }) => { const key = `${r.category}/${dishName(r)}`; return !seen.has(key) && seen.add(key); }).map(({ recipe, missing, swaps, urgent }) => ({ recipe, missing, swaps, urgent }));
}

/** What an improvised dish lacks, and what fresh tomatoes at home do in place of a can. The suggestions count on it, so the screen has to say it. */
export function lackOf(recipe: Recipe, have: ReadonlySet<string>): { missing: Ingredient[]; swaps: Swap[] } {
  const all = lacking(recipe, have), swaps = !have.has('tomato') ? [] : all.filter(i => stockIdOf(i.name) === 'crushedtomatoes')
    .flatMap(from => substitutesFor(from, recipe, 1).filter(s => s.parts.every(p => stockIdOf(p.name) === 'tomato')).slice(0, 1).map(to => ({ from, to })));
  return { missing: all.filter(i => !swaps.some(s => s.from === i)), swaps };
}

const shortName = (i: Ingredient) => { const id = stockIdOf(i.name); return (id && stockItem(id)?.name) || i.short || i.name; };
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ו${names.at(-1)}`);

/** "מתוך מה שדחוף: 4 קישואים, 1 כוס קוטג׳" */
export const urgentNote = (urgent: Ingredient[], scale = 1) => (urgent.length ? `מתוך מה שדחוף: ${urgent.map(i => isolate(inStep(i, scale).full)).join(', ')}` : '');

/** "חסר: חמאה וקמח", "יש הכול", "במקום חמאה: שמן קנולה" */
export function ideaNote(missing: Ingredient[], swaps: Swap[] = []): string {
  const names = [...new Set(missing.map(shortName))];
  const said = [
    names.length === 0 ? (swaps.length ? 'יש הכול, עם תחליף' : 'יש הכול') : names.length > 3 ? `חסרים ${names.length} מצרכים` : `חסר: ${and(names)}`,
    ...swaps.slice(0, 2).map(s => `במקום ${shortName(s.from)}: ${s.to.parts.map(p => p.name).join(' + ')}`),
  ];
  return said.join('. ');
}
