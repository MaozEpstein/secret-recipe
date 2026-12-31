import { containsOf, DIETS, type DietId } from '../domain/diet';
import type { Recipe } from '../domain/recipe';
import { useWithout } from '../kitchen/tonight';

/** What is in a recipe although somebody here does not eat it: "ביצים וחלב". Empty when all is well. */
export const inside = (recipe: Recipe, diets: readonly DietId[]) => DIETS.filter(d => diets.includes(d.id) && containsOf(recipe).has(d.id)).map(d => d.name).join(', ');

/** An allergy that was marked once counts for every recipe that is opened. */
export function Against({ recipe }: { recipe: Recipe }) {
  const found = inside(recipe, useWithout());
  return found ? <p className="setup setup-warn" role="note">יש כאן {found}, וסומן שמישהו לא אוכל.</p> : null;
}
