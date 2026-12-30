import { dishName } from './book';
import { lacking, weight } from './mix/mix';
import type { Ingredient, Recipe } from './recipe';
import { itemsOf } from './search';
import { isMinor, stockIdOf, stockItem, WATER } from './stock';
import { substitutesFor, type Substitute } from './substitutes';

export interface Swap { from: Ingredient; to: Substitute }
export interface Idea {
  recipe: Recipe;
  /** What has to be bought. */
  missing: Ingredient[];
  /** What is missing, and something at home does its work. */
  swaps: Swap[];
}

/**
 * The recipes that can be made from what is at home, the most possible first. Of the versions of one dish only the best.
 * A recipe that uses nothing but salt and oil from home is not an idea.
 */
export function ideasFrom(recipes: Recipe[], have: ReadonlySet<string>): Idea[] {
  const all = recipes.flatMap((recipe): Array<Idea & { cost: number; uses: number }> => {
    const uses = [...itemsOf(recipe)].filter(id => have.has(id) && !stockItem(id)?.basic).reduce((n, id) => n + (isMinor(id) ? 0.3 : 1), 0);
    if (uses < 1) return [];
    const missing: Ingredient[] = [], swaps: Swap[] = [];
    for (const i of lacking(recipe, have)) {
      const at = (name: string) => { const id = stockIdOf(name); return id === WATER || (id !== null && have.has(id)); };
      const to = substitutesFor(i, recipe, 1).find(s => !s.makesDairy && s.parts.every(p => at(p.name)));
      if (to) swaps.push({ from: i, to }); else missing.push(i);
    }
    return [{ recipe, missing, swaps, cost: weight(missing) + swaps.length * 0.15, uses }];
  }).sort((a, b) => a.cost - b.cost || b.uses - a.uses);

  const seen = new Set<string>();
  return all.filter(({ recipe: r }) => { const key = `${r.category}/${dishName(r)}`; return !seen.has(key) && seen.add(key); }).map(({ recipe, missing, swaps }) => ({ recipe, missing, swaps }));
}

const shortName = (i: Ingredient) => { const id = stockIdOf(i.name); return (id && stockItem(id)?.name) || i.short || i.name; };
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ו${names.at(-1)}`);

/** "חסר: חמאה וקמח", "יש הכול", "במקום חמאה: שמן קנולה" */
export function ideaNote(missing: Ingredient[], swaps: Swap[] = []): string {
  const names = [...new Set(missing.map(shortName))];
  const said = [
    names.length === 0 ? (swaps.length ? 'יש הכול, עם תחליף' : 'יש הכול') : names.length > 3 ? `חסרים ${names.length} מצרכים` : `חסר: ${and(names)}`,
    ...swaps.slice(0, 2).map(s => `במקום ${shortName(s.from)}: ${s.to.parts.map(p => p.name).join(' + ')}`),
  ];
  return said.join('. ');
}
