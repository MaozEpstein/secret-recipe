import { saveFit } from '../data/saveFit';
import { renameOpened } from '../data/history';
import { isFit } from '../domain/adapt/adapt';
import type { Recipe } from '../domain/recipe';
import { carryPlace, carryState } from '../screens/useRecipeState';
import { renameDish } from './rename';
import { renameRecipe } from './shopping';
import { renameTimers } from './timers';

/** The same dish at another address: for how many, what is on the counter and what is on the shopping list go with it. */
function carry(from: string, to: string, scale: number) {
  carryState(from, to, scale);
  carryPlace(from, to);
  renameRecipe(from, to);
  renameTimers(from, to);
}
/** From the recipe itself the phone's back button leads back to it. From one try to the next nothing is kept in between. */
export function goToFit(recipe: Recipe, id: string, scale: number) {
  if (id === recipe.id) return;
  carry(recipe.id, id, scale);
  if (isFit(recipe.id)) { if (isFit(id)) renameOpened(recipe.id, id); location.replace(`#/${id}`); } else location.hash = `#/${id}`;
}
export function keepFit(recipe: Recipe, scale: number): boolean {
  const id = saveFit(recipe);
  if (!id) return false;
  carry(recipe.id, id, scale);
  renameDish(recipe.id, id);
  location.replace(`#/${id}`);
  return true;
}
