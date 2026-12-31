import { recipeOfId } from '../mix/mix';
import type { Recipe } from '../recipe';
import { fitted, isFit, readFit } from './adapt';

/** Every recipe that has an address: one of the book, an improvised one, or either of them as somebody asked to have it. */
export function findRecipe(recipes: readonly Recipe[], id: string): Recipe | undefined {
  const own = recipes.find(r => r.id === id);
  if (own) return own;
  const fit = readFit(id);
  if (!fit) return recipeOfId(id);
  const base = recipes.find(r => r.id === fit.base) ?? recipeOfId(fit.base);
  return base && fitted(base, fit.wanted);
}

/** An improvised dish may have an older address. The same id for all others. */
export function currentId(id: string): string {
  if (!isFit(id)) return recipeOfId(id)?.id ?? id;
  const { base } = readFit(id)!;
  return `${recipeOfId(base)?.id ?? base}${id.slice(base.length)}`;
}
