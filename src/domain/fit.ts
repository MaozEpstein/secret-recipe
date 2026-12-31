import { isFood, understand } from './ask';
import { breaksDiet, CHOSEN_DIETS, containsOf, DIETS, type DietId } from './diet';
import { foodsIn } from './mix/choose';
import type { Recipe } from './recipe';
import { isRefused } from './search';

/** How a home eats, each with what it leaves out. It is chosen in the settings, and allergies come on top of it. */
export const EATING = [
  { id: 'all', name: 'אוכלים הכול', about: 'רק מה שמסומן למטה', without: [] },
  { id: 'vegetarian', name: 'צמחוני', about: 'בלי בשר, עוף ודגים', without: ['meat', 'fish', 'gelatin'] },
  { id: 'vegan', name: 'טבעוני', about: 'גם בלי חלב, ביצים ודבש', without: ['meat', 'fish', 'gelatin', 'milk', 'eggs', 'honey'] },
] as const satisfies ReadonlyArray<{ id: string; name: string; about: string; without: readonly DietId[] }>;
export type EatingId = (typeof EATING)[number]['id'];
export const eatingOf = (id: EatingId) => EATING.find(e => e.id === id)!;

/** What is in a recipe although somebody here does not eat it: "ביצים, חלב". Empty when all is well. */
export const inside = (recipe: Recipe, diets: readonly DietId[], foods: readonly string[] = []) => [...DIETS.filter(d => diets.includes(d.id) && containsOf(recipe).has(d.id)).map(d => d.name), ...foodsIn(recipe, foods)].join(', ');

/**
 * Whether it can be promised that a recipe is vegan. More than having nothing that is known by its name: a recipe that was written down
 * as dairy or meaty has a reason for it, also when no name tells.
 */
export const isVegan = (recipe: Recipe) => recipe.kosher === 'פרווה' && !inside(recipe, eatingOf('vegan').without);

/** Whether one ingredient is the reason. */
export const isUnfit = (name: string, diets: readonly DietId[], foods: readonly string[] = []) => breaksDiet(name, diets) || foods.some(w => isRefused(name, w));

export interface Refused { diets: DietId[]; foods: string[]; /** Kept as it was written, and found only where a recipe says it in the same words. */ strange: string[]; /** Nothing could be made of it. */ lost: string[] }

/** "עגבניות, חרדל ושום", written in the settings: what has a button is that button, and the rest is kept by its name. */
export function readRefused(text: string): Refused {
  const out: Refused = { diets: [], foods: [], strange: [], lost: [] };
  for (const piece of text.split(/[,،;.\n]+/).map(s => s.trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean)) {
    const button = CHOSEN_DIETS.find(d => d.name === piece);
    // Whoever writes chocolate means the powder in the cake as well.
    if (/^(ה?שוקולד|שוקו)$/.test(piece)) { out.diets.push('cocoa'); continue; }
    if (button) { out.diets.push(button.id); continue; }
    // Somebody may write the whole sentence here as well: "אלרגי לביצים".
    const whole = understand(piece), said = whole.diets.length || whole.without.length || whole.noKinds.length ? whole : understand(`בלי ${piece}`);
    const foods = [...said.without, ...(said.noTastes.includes('spicy') ? ['פלפל חריף'] : [])];
    const diets = [...said.diets, ...said.noKinds.map(k => (k === 'meat' ? 'meat' as const : 'milk' as const))];
    if (!foods.length && !diets.length) { out.lost.push(piece); continue; }
    out.diets.push(...diets);
    out.foods.push(...foods);
    out.strange.push(...foods.filter(w => !isFood(w)));
    if (said.text) out.lost.push(said.text);
  }
  return { diets: [...new Set(out.diets)], foods: [...new Set(out.foods)], strange: [...new Set(out.strange)], lost: out.lost };
}
