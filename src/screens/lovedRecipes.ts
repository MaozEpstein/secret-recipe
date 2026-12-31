import { fitOf, wantedText } from '../domain/adapt/adapt';
import { findRecipe } from '../domain/adapt/find';
import { isMix } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';

/** The recipes with a heart that are still here, and for those that are not in the book, what they are. */
export function lovedRecipes(all: Recipe[], ids: ReadonlySet<string>): { recipes: Recipe[]; about: ReadonlyMap<string, string> } {
  const about = new Map<string, string>(), own = new Set(all.map(r => r.id));
  const recipes = [...ids].flatMap(id => {
    const recipe = findRecipe(all, id);
    if (!recipe || own.has(recipe.id)) return recipe ?? [];
    const fit = fitOf(recipe);
    about.set(recipe.id, fit ? `מותאם: ${wantedText(fit.base, fit.wanted.picks)}` : isMix(recipe.id) ? 'אלתור' : '');
    // It is not a version in the book, so it does not stand among the versions of its dish.
    return { ...recipe, dish: `${recipe.title} (${about.size})` };
  });
  return { recipes, about };
}
