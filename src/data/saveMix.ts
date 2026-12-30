import { bookProblems, dishName } from '../domain/book';
import { newId } from '../domain/changes';
import type { Recipe } from '../domain/recipe';
import { getLibrary, saveRecipe } from './library';

/** Keeps an improvised recipe among the others. Returns its new id; null when this device has no room for it. */
export function saveMix(mix: Recipe): string | null {
  const { recipes } = getLibrary();
  const id = newId('own');
  const same = recipes.find(r => dishName(r) === mix.title && r.category === mix.category);
  const as = (label: string, dish?: string): Recipe => ({ ...mix, id, ...(same?.topic && { topic: same.topic }), ...(dish && { dish }), source: { ...mix.source, label } });
  // The same mix saved twice becomes another version of the same dish, with a name of its own.
  let recipe = as('אלתור');
  for (let n = 2; bookProblems([...recipes, recipe]).length && n < 100; n++) recipe = as(`אלתור ${n}`, same ? undefined : `${mix.title} (אלתור)`);
  return saveRecipe(id, recipe) ? id : null;
}
