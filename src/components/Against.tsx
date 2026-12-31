import { directionOf, fixFor } from '../domain/adapt/adapt';
import type { DirectionId } from '../domain/adapt/directions';
import type { DietId } from '../domain/diet';
import { inside } from '../domain/fit';
import type { Recipe } from '../domain/recipe';
import { useRefused, useStanding, useStandingFoods, useWithout } from '../kitchen/tonight';
import { SmallX, useUnfitName } from './Unfit';

/** Who said so: the settings, or the search that led here. */
export const whoSaid = (recipe: Recipe, always: readonly DietId[], foods: readonly string[]) => (inside(recipe, always, foods) ? 'וזה לא מתאים להגדרות שלך' : 'ובחיפוש ביקשת בלי');

/** An allergy that was marked once counts for every recipe that is opened. */
export function Against({ recipe, onFit }: { recipe: Recipe; /** Shows what would make it suit. */ onFit?: (id: DirectionId) => void }) {
  const diets = useWithout(), foods = useRefused(), found = inside(recipe, diets, foods), unfit = useUnfitName(), who = whoSaid(recipe, useStanding(), useStandingFoods());
  if (!found) return null;
  const touch = matchMedia('(pointer: coarse)').matches, some = recipe.parts.some(p => p.ingredients.some(i => unfit(i.name)));
  const fix = onFit && fixFor(recipe, diets, foods);
  return <div className="setup setup-warn against" role="note"><SmallX /><p>יש כאן {found}, {who}.</p>{fix ? <button type="button" aria-haspopup="dialog" onClick={() => onFit(fix)}>להתאים: {directionOf(fix).name}</button> : some && <p>{touch ? 'לחיצה ארוכה' : 'לחיצה כפולה'} על מצרך עם איקס מראה אם יש לו תחליף.</p>}</div>;
}
