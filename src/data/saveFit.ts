import { directionOf, fitOf, wantedText } from '../domain/adapt/adapt';
import type { DirectionId } from '../domain/adapt/directions';
import { bookProblems, dishName } from '../domain/book';
import { wasCooked } from '../kitchen/cooked';
import { inOrder, newId } from '../domain/changes';
import { rootOf, type Recipe } from '../domain/recipe';
import { getLibrary, saveRecipe } from './library';
import { saveMix } from './saveMix';

/** The names of versions stand beside each other, so they are short. */
const SHORT: Partial<Record<DirectionId, string>> = { strong: 'טעם חזק יותר', sauce: 'יותר רוטב' };
const contents = (r: Recipe) => { const { parts, steps } = inOrder(r); return JSON.stringify([parts, steps]); };

/** Keeps an adapted recipe as another version of its dish. Returns its id, or null when this device has no room for it. */
export function saveFit(recipe: Recipe): string | null {
  const fit = fitOf(recipe)!, { recipes } = getLibrary(), base = fit.base;
  // An improvised dish that is not in the book has nothing to stand beside.
  if (!recipes.some(r => r.id === base.id)) return saveMix(recipe);
  const made = contents(recipe), kept = recipes.find(r => r.id.startsWith('own-') && dishName(r) === dishName(base) && contents(r) === made);
  if (kept) return kept.id;
  const id = newId('own'), first = fit.wanted.picks[0]![0], more = fit.wanted.picks.length > 1, name = SHORT[first] ?? directionOf(first).name;
  const { isSample: _, notes: __, ...rest } = recipe;
  const as = (label: string): Recipe => ({ ...rest, id, dish: dishName(base), root: rootOf(base), source: { kind: 'own', label, story: `המתכון של ${base.source.label}, אחרי התאמה: ${wantedText(base, fit.wanted.picks)}. השינויים לפי יחסים מקובלים, ${wasCooked(recipe.id) ? 'וכבר הוכנו במטבח' : 'ועוד לא נוסו'}.` } });
  const label = more ? `${name} ועוד` : name, before = bookProblems(recipes).length;
  let version = as(label);
  for (let n = 2; bookProblems([...recipes, version]).length > before && n < 100; n++) version = as(`${name} ${n}`);
  return saveRecipe(id, version) ? id : null;
}
