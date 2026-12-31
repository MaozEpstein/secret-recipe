import { containsOf, DIETS, type DietId } from '../domain/diet';
import type { Recipe } from '../domain/recipe';
import { foodsIn } from '../domain/mix/choose';
import { useSaid, useSaidFoods, useWithout } from '../kitchen/tonight';

/** What is in a recipe although somebody here does not eat it: "ביצים וחלב". Empty when all is well. */
export const inside = (recipe: Recipe, diets: readonly DietId[], foods: readonly string[] = []) => [...DIETS.filter(d => diets.includes(d.id) && containsOf(recipe).has(d.id)).map(d => d.name), ...foodsIn(recipe, foods)].join(', ');

/** Who said so: a mark that stays, or the search that led here. */
export const whoSaid = (recipe: Recipe, always: readonly DietId[]) => (inside(recipe, always) ? 'וסומן שמישהו לא אוכל' : 'ובחיפוש ביקשת בלי');

/** An allergy that was marked once counts for every recipe that is opened. */
export function Against({ recipe }: { recipe: Recipe }) {
  const diets = useWithout(), said = useSaid(), found = inside(recipe, diets, useSaidFoods());
  return found ? <p className="setup setup-warn" role="note">יש כאן {found}, {whoSaid(recipe, diets.filter(d => !said.includes(d)))}.</p> : null;
}
