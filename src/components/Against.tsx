import type { DietId } from '../domain/diet';
import { inside } from '../domain/fit';
import type { Recipe } from '../domain/recipe';
import { useRefused, useStanding, useStandingFoods, useWithout } from '../kitchen/tonight';
import { SmallX, useUnfitName } from './Unfit';

/** Who said so: the settings, or the search that led here. */
export const whoSaid = (recipe: Recipe, always: readonly DietId[], foods: readonly string[]) => (inside(recipe, always, foods) ? 'וזה לא מתאים להגדרות שלך' : 'ובחיפוש ביקשת בלי');

/** An allergy that was marked once counts for every recipe that is opened. */
export function Against({ recipe }: { recipe: Recipe }) {
  const found = inside(recipe, useWithout(), useRefused()), unfit = useUnfitName(), who = whoSaid(recipe, useStanding(), useStandingFoods());
  if (!found) return null;
  const touch = matchMedia('(pointer: coarse)').matches, some = recipe.parts.some(p => p.ingredients.some(i => unfit(i.name)));
  return <div className="setup setup-warn against" role="note"><SmallX /><p>יש כאן {found}, {who}.</p>{some && <p>{touch ? 'לחיצה ארוכה' : 'לחיצה כפולה'} על מצרך עם איקס מראה אם יש לו תחליף.</p>}</div>;
}
