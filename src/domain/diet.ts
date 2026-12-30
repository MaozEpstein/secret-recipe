import type { Recipe } from './recipe';
import { mentions } from './search';

/** What people leave out, each with the ingredients that contain it. Read from names only: a label on a package may say more. */
export const DIETS = [
  { id: 'gluten', name: 'גלוטן', has: ['קמח', 'פסטה', 'ספגטי', 'אטריות', 'לזניה', 'קוסקוס', 'בורגול', 'פתיתים', 'סולת', 'פירורי לחם', 'לחם', 'רוטב סויה', 'שעורה', 'גריסים', 'קניידלך', 'ביסקוויטים', 'חלה', 'שיבולת שועל', 'פיתה', 'פיתות', 'שמרי בירה'], not: ['קמח תירס', 'קמח אורז', 'קמח שקדים', 'קמח חומוס', 'קמח תפוחי אדמה', 'קמח טפיוקה', 'ללא גלוטן'] },
  { id: 'milk', name: 'חלב', has: ['חלב', 'חמאה', 'גבינה', 'גבינת', 'שמנת', 'יוגורט', 'קוטג׳', 'ריקוטה', 'מוצרלה', 'פרמזן', 'צ׳דר', 'בולגרית', 'פטה', 'לאבנה', 'מסקרפונה', 'שוקולד חלב'], not: ['חלב קוקוס', 'חלב שקדים', 'חלב סויה', 'חמאת בוטנים', 'חמאת שקדים'] },
  { id: 'eggs', name: 'ביצים', has: ['ביצים', 'ביצה', 'חלמונים', 'חלמון', 'חלבונים', 'חלבון', 'מיונז'], not: [] },
  { id: 'nuts', name: 'אגוזים', has: ['אגוזים', 'אגוזי', 'שקדים', 'פקאן', 'קשיו', 'פיסטוק', 'בוטנים', 'לוז', 'נוטלה'], not: ['אגוז מוסקט'] },
  { id: 'sugar', name: 'סוכר', has: ['סוכר', 'דבש', 'סילאן', 'מייפל', 'ריבה', 'שוקולד', 'צ׳ילי מתוק'], not: [] },
] as const;
export type DietId = (typeof DIETS)[number]['id'];

const names = (name: string, has: readonly string[], not: readonly string[]) => has.some(w => mentions(name, w)) && !not.some(w => mentions(name, w));
const MILK = DIETS.find(d => d.id === 'milk')!;
/** Told from the name, so that it does not depend on anybody remembering to mark it. */
export const isDairy = (name: string) => names(name, MILK.has, MILK.not);
export const isMeat = (name: string) => names(name,
  ['עוף', 'הודו', 'פרגית', 'פרגיות', 'בשר', 'בקר', 'כבש', 'טלה', 'עגל', 'שוקיים', 'כרעיים', 'כנפיים', 'ירכיים', 'אסאדו', 'אנטריקוט', 'אנטרקוט', 'נקניקיות', 'נקניק', 'סלמי', 'פסטרמה', 'כבד', 'טחול', 'לבבות', 'לשון', 'קבב', 'המבורגר', 'מח עצם', 'שומן אווז'],
  ['צמחי', 'טבעוני', 'פרווה', 'תחליף', 'סויה', 'טופו']);

/** What a dish is by its ingredients or by what is written on it, whichever is stricter. */
export function kindOf(recipe: Pick<Recipe, 'kosher'> & Partial<Pick<Recipe, 'parts'>>): { meat: boolean; dairy: boolean } {
  const all = recipe.parts?.flatMap(p => p.ingredients.map(i => i.name)) ?? [];
  return { meat: recipe.kosher === 'בשרי' || all.some(isMeat), dairy: recipe.kosher === 'חלבי' || all.some(isDairy) };
}

/** Whether an ingredient by this name breaks one of the diets. */
export const breaksDiet = (name: string, diets: readonly DietId[]) => DIETS.some(d => diets.includes(d.id) && names(name, d.has, d.not));

const cache = new WeakMap<Recipe, Set<DietId>>();

/** Which of them a recipe contains. */
export function containsOf(recipe: Recipe): Set<DietId> {
  let found = cache.get(recipe);
  if (!found) {
    const all = recipe.parts.flatMap(p => p.ingredients.map(i => i.name));
    found = new Set(DIETS.filter(d => all.some(n => names(n, d.has, d.not))).map(d => d.id));
    // What the recipe says about itself is stronger than the names.
    if (recipe.kosher === 'חלבי') found.add('milk');
    cache.set(recipe, found);
  }
  return found;
}
