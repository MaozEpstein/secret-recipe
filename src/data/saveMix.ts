import { bookProblems, dishName } from '../domain/book';
import { wasCooked } from '../kitchen/cooked';
import { inOrder, newId } from '../domain/changes';
import { rootOf, type Recipe } from '../domain/recipe';
import { getLibrary, saveRecipe } from './library';

/** In one order, because what was saved was put in order. */
const contents = (r: Recipe) => { const { parts, steps } = inOrder(r); return JSON.stringify([parts, steps]); };

/** Keeps an improvised recipe among the others. Returns its new id, or the id it already has here; null when this device has no room for it. */
export function saveMix(mix: Recipe): string | null {
  const { recipes } = getLibrary(), made = contents(mix);
  const kept = recipes.find(r => r.id.startsWith('own-') && r.title === mix.title && contents(r) === made);
  if (kept) return kept.id;
  const id = newId('own');
  const same = recipes.find(r => dishName(r) === mix.title && r.category === mix.category);
  const as = (label: string, dish?: string): Recipe => ({ ...mix, id, root: rootOf(mix), ...(same?.topic && { topic: same.topic }), ...(dish && { dish }), source: { ...mix.source, label, ...(mix.source.story && wasCooked(mix.id) && { story: mix.source.story.replace('השילוב הזה לא נוסה, אז כדאי', 'השילוב הזה כבר הוכן במטבח. כדאי') }) } });
  // The same mix saved twice becomes another version of the same dish, with a name of its own.
  // A dairy one beside a meat one is told apart by its name, because that is what one looks for.
  const label = `אלתור ${mix.kosher}`, before = bookProblems(recipes).length;
  let recipe = as(label);
  for (let n = 2; bookProblems([...recipes, recipe]).length > before && n < 100; n++) recipe = as(`${label} ${n}`, same ? undefined : `${mix.title} (אלתור)`);
  return saveRecipe(id, recipe) ? id : null;
}
