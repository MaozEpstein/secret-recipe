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

/** A small leaf for what is vegan. Drawn, because an emoji looks different on every phone. */
export const Leaf = () => <svg className="leaf" viewBox="0 0 24 24" role="img" aria-label="טבעוני"><path className="leaf-body" d="M20.5 3.5C10 3 3.8 7.8 4.3 14.8c.2 2.200 1 3.900 2.200 4.900C14 21.200 21.2 15.5 20.5 3.5z" /><path className="leaf-vein" d="M3 22C6.500 16 10.500 12 15.800 8.300M9.600 13.200l-.3-4.200M12.300 15.300l-4.500.3" /></svg>;

/** Beside a name. */
export const SmallX = () => <svg className="small-x" viewBox="0 0 22 22" role="img" aria-label="לא מתאים"><circle cx="11" cy="11" r="11" /><path d="M7 7l8 8M15 7l-8 8" /></svg>;
