import { useCallback } from 'react';
import { inside, isUnfit } from '../domain/fit';
import type { Recipe } from '../domain/recipe';
import { useRefused, useStanding, useStandingFoods, useWithout } from '../kitchen/tonight';

/** Why a recipe does not suit what was chosen in the settings; empty when it does. What a search refused is not counted: it is over with the search. */
export function useUnfit(): (recipe: Recipe) => string {
  const diets = useStanding(), foods = useStandingFoods();
  return useCallback(recipe => (diets.length || foods.length ? inside(recipe, diets, foods) : ''), [diets, foods]);
}

/** The same for one ingredient of an open recipe, where the search that led here counts as well. */
export function useUnfitName(): (name: string) => boolean {
  const diets = useWithout(), foods = useRefused();
  return useCallback(name => (diets.length > 0 || foods.length > 0) && isUnfit(name, diets, foods), [diets, foods]);
}

/** Drawn over the picture of a dish, in two strokes of a brush. The words beside it say why. */
export const BigX = () => <svg className="big-x" viewBox="0 0 60 60" aria-hidden="true"><path className="big-x-edge" d="M12 11C22 20 38 38 49 49M48 11C38 22 22 38 12 49" /><path d="M12 11C22 20 38 38 49 49M48 11C38 22 22 38 12 49" /></svg>;

/** Beside a name. */
export const SmallX = () => <svg className="small-x" viewBox="0 0 22 22" role="img" aria-label="לא מתאים"><circle cx="11" cy="11" r="11" /><path d="M7 7l8 8M15 7l-8 8" /></svg>;
