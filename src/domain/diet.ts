import type { Recipe } from './recipe';
import { once } from './once';
import { mentions } from './search';

/** What people leave out, each with the ingredients that contain it. Read from names only: a label on a package may say more. */
export const DIETS = [
  { id: 'gluten', name: 'גלוטן', has: ['קמח', 'פסטה', 'ספגטי', 'אטריות', 'לזניה', 'קוסקוס', 'בורגול', 'פתיתים', 'סולת', 'פירורי לחם', 'לחם', 'רוטב סויה', 'שעורה', 'גריסים', 'קניידלך', 'ביסקוויטים', 'חלה', 'שיבולת שועל', 'פיתה', 'פיתות', 'שמרי בירה', 'אבקת מרק', 'מצה', 'מצות', 'לחמניות', 'לחמנייה', 'בצק', 'טורטיות', 'טורטייה', 'בגט', 'פנקו', 'קרקרים', 'קורנפלקס', 'שקדי מרק', 'קרוטונים', 'בישקוטים', 'בייגלה', 'עוגיות', 'פנה', 'נודלס', 'איטריות', 'טריאקי', 'בירה', 'גריסי', 'כוסמין', 'שיפון', 'חיטה', 'מקרוני', 'פוזילי', 'טוסט', 'רביולי', 'ניוקי', 'פריקה', 'סייטן', 'ג׳חנון', 'מלאווח', 'פוקצ׳ה', 'לאפה', 'קרואסון', 'קובנה', 'שניצל', 'פילו', 'בורקס', 'פתיבר', 'וופלים', 'ופלים', 'ראמן', 'סמבוסק', 'מלוואח'], not: ['קמח תירס', 'קמח אורז', 'קמח שקדים', 'קמח חומוס', 'קמח תפוחי אדמה', 'קמח טפיוקה', 'קמח קוקוס', 'קמח כוסמת', 'גריסי כוסמת', 'גריסי תירס', 'ללא גלוטן', 'בלי גלוטן', 'תמרי', 'אטריות אורז', 'איטריות אורז', 'נודלס אורז', 'דפי אורז', 'טורטיות תירס', 'בצק שקדים', 'שניצל תירס ללא גלוטן'] },
  { id: 'milk', name: 'חלב', has: ['חלב', 'חמאה', 'גבינה', 'גבינת', 'שמנת', 'יוגורט', 'קוטג׳', 'ריקוטה', 'מוצרלה', 'פרמזן', 'צ׳דר', 'בולגרית', 'פטה', 'לאבנה', 'מסקרפונה', 'שוקולד חלב', 'שוקולד לבן', 'אשל', 'קשקבל', 'גאודה', 'גהי', 'נוטלה', 'פסטו', 'חלומי', 'קפיר', 'רוקפור', 'קממבר', 'מנצ׳גו', 'גורגונזולה', 'גלידה', 'גלידת', 'צפתית', 'בוראטה', 'בריי', 'טל העמק'], not: ['חלב קוקוס', 'חלב שקדים', 'חלב סויה', 'חלב אורז', 'חלב שיבולת שועל', 'חמאת בוטנים', 'חמאת שקדים', 'חמאת קקאו', 'חמאת קשיו', 'קרם קוקוס', 'טבעוני', 'טבעונית', 'צמחי', 'צמחית', 'תחליף'] },
  { id: 'eggs', name: 'ביצים', has: ['ביצים', 'ביצה', 'חלמונים', 'חלמון', 'חלבונים', 'חלבון', 'ביצי', 'מיונז', 'חלה', 'מרנג', 'איולי', 'אטריות', 'איטריות', 'קניידלך', 'שניצל', 'ביצת', 'חביתה', 'בישקוטים'], not: ['ביצי דגים', 'במקום ביצה', 'אטריות אורז', 'איטריות אורז', 'בלי ביצים', 'ללא ביצים', 'טבעוני', 'תחליף'] },
  { id: 'nuts', name: 'אגוזים', has: ['אגוזים', 'אגוזי', 'שקדים', 'פקאן', 'קשיו', 'פיסטוק', 'בוטנים', 'לוז', 'נוטלה', 'מרציפן', 'נוגט', 'פרלין', 'פסטו', 'צנוברים', 'מקדמיה', 'גרנולה', 'במבה'], not: ['אגוז מוסקט', 'שקדי מרק'] },
  // Whoever is allergic to them only may eat the rest. The button for nuts has them as well, to be safe.
  { id: 'peanuts', name: 'בוטנים', has: ['בוטנים', 'בוטן', 'במבה'], not: [] },
  { id: 'soy', name: 'סויה', has: ['סויה', 'טופו', 'תמרי', 'טריאקי', 'מיסו', 'אדממה', 'טמפה'], not: ['ללא סויה', 'בלי סויה'] },
  { id: 'sesame', name: 'שומשום', has: ['שומשום', 'טחינה', 'חלבה', 'זעתר', 'חומוס מוכן', 'סלט חומוס', 'ממרח חומוס', 'סומסום'], not: [] },
  // White chocolate has the butter of it.
  { id: 'cocoa', name: 'קקאו', has: ['קקאו', 'שוקולד', 'שוקו', 'נוטלה', 'נוגט', 'פרלין', 'מוקה', 'בראוניז', 'אוראו'], not: ['ללא קקאו', 'בלי קקאו'] },
  { id: 'fish', name: 'דגים', has: ['דג', 'דגים', 'דגי', 'טונה', 'סלמון', 'דניס', 'לברק', 'אמנון', 'מושט', 'בורי', 'נסיכת הנילוס', 'בקלה', 'פורל', 'קרפיון', 'אנשובי', 'סרדינים', 'הרינג', 'לקרדה', 'מקרל', 'מטיאס', 'איקרה', 'מוסר ים', 'הליבוט', 'לוקוס', 'מרלוזה', 'ווסטרשייר', 'ווסטר'], not: ['צמחי', 'טבעוני', 'תחליף'] },
  { id: 'meat', name: 'בשר ועוף', has: [], not: [] },
  // Said in a search, and not among the buttons: what is kosher for Passover is not told from names.
  { id: 'chametz', name: 'חמץ', spoken: true, has: [], not: ['קמח מצה', 'מצה', 'מצות', 'קמח מצות'] },
  { id: 'legumes', name: 'קטניות', spoken: true, has: ['חומוס', 'עדשים', 'שעועית', 'אפונה', 'פול', 'סויה', 'טופו', 'אדממה', 'טמפה', 'מיסו', 'לוביה', 'מש', 'בוטנים', 'חמאת בוטנים', 'תמרי', 'טריאקי', 'פלאפל', 'תורמוס', 'קטניות', 'חילבה'], not: ['ללא סויה', 'בלי סויה'] },
  { id: 'honey', name: 'דבש', spoken: true, has: ['דבש'], not: ['דבש תמרים'] },
  // In sweets it is from fish or from cattle, unless it says otherwise.
  { id: 'gelatin', name: 'ג׳לטין', spoken: true, has: ['ג׳לטין', 'ג׳לי', 'מרשמלו', 'קולגן'], not: ['צמחי', 'צמחית', 'טבעוני', 'אגר'] },
  { id: 'sugar', name: 'סוכר', has: ['סוכר', 'דבש', 'סילאן', 'מייפל', 'ריבה', 'שוקולד', 'צ׳ילי מתוק', 'חלבה', 'נוטלה'], not: ['ללא סוכר', 'בלי סוכר'] },
] as const;
export type DietId = (typeof DIETS)[number]['id'];
/** Those that have a button. */
export const CHOSEN_DIETS = DIETS.filter(d => !('spoken' in d));

const names = (name: string, has: readonly string[], not: readonly string[]) =>
  // "חלב או חלב קוקוס" is milk for whoever takes the first of them.
  // A teaspoon is not a pita, although it is spelled like "as a pita".
  name.replace(/(^|\s)כפי(ת|ות)(?=\s|$)/g, ' ').split(/\s+או\s+|\//).some(n => has.some(w => mentions(n, w)) && !not.some(w => mentions(n, w)));
/** The drink; in any other name לבן is only a colour. */
const LEBEN = /^(לבן(\s+\d+%?)?|(קצפת|פירה|לבנה)(\s.*)?)$/;
const has = (name: string, d: (typeof DIETS)[number]) => (d.id === 'milk' ? isDairy(name) : d.id === 'meat' ? isMeat(name) : d.id === 'chametz' ? names(name, GLUTEN.has, [...GLUTEN.not, ...d.not]) : names(name, d.has, d.not));
const GLUTEN = DIETS.find(d => d.id === 'gluten')!;
const MILK = DIETS.find(d => d.id === 'milk')!;
/** Words that only look like it. They are taken out, and do not decide for the whole name: "נתח בקר לצלייה" is meat, and "גבינה מחלב כבשים" is milk. */
const NOT_MEAT = /(?<![א-ת])(?:בצלי(?= שאלוט)|לצליי?ה|תבלין (?:ל|של |גריל )?-?(?!ו)[א-ת]+(?: עוף)?|מ?חלב (?:כבשים|כבשה|בקר)|(?:גבינה|גבינת|פטה|בולגרית|לאבנה|יוגורט) (?:(?!ו|בשר)[א-ת]+ )?(?:כבשים|כבשה|בקר))(?![א-ת])/g;
const NOT_MILK = /^מחלב(?= טחון|,|$)[^/]*|(?<![א-ת])יוגורט (?:סויה|קוקוס|שקדים)(?![א-ת])/g;
/** Told from the name, so that it does not depend on anybody remembering to mark it. */
export const isDairy = once(raw => { const name = raw.replace(NOT_MILK, ' '); return names(name, MILK.has, MILK.not) || LEBEN.test(name); });
export const isMeat = once(name => names(name.replace(NOT_MEAT, ' '),
  ['עוף', 'הודו', 'פרגית', 'פרגיות', 'בשר', 'בקר', 'כבש', 'טלה', 'עגל', 'שוקיים', 'כרעיים', 'כנפיים', 'ירכיים', 'אסאדו', 'אנטריקוט', 'אנטרקוט', 'נקניקיות', 'נקניק', 'סלמי', 'פסטרמה', 'כבד', 'טחול', 'לבבות', 'לשון', 'קבב', 'המבורגר', 'מח עצם', 'אווז', 'ברווז', 'סטייק', 'שניצל', 'שווארמה', 'קורקבנים', 'צלעות', 'צלי', 'רוסטביף', 'מרגז', 'כתף', 'שריר', 'שפונדרה', 'שייטל', 'אוסובוקו', 'צוואר'],
  ['צמחי', 'טבעוני', 'פרווה', 'תחליף', 'סויה', 'טופו', 'שמנת', 'ארטישוק', 'דקל', 'דג', 'דגים', 'טונה', 'סלמון', 'תירס', 'חציל', 'כרובית', 'טל העמק']));

/** What a dish is by its ingredients or by what is written on it, whichever is stricter. */
export function kindOf(recipe: Pick<Recipe, 'kosher'> & Partial<Pick<Recipe, 'parts'>>): { meat: boolean; dairy: boolean } {
  const all = recipe.parts?.flatMap(p => p.ingredients.map(i => i.name)) ?? [];
  return { meat: recipe.kosher === 'בשרי' || all.some(isMeat), dairy: recipe.kosher === 'חלבי' || all.some(isDairy) };
}

/** Whether an ingredient by this name breaks one of the diets. */
export const breaksDiet = (name: string, diets: readonly DietId[]) => DIETS.some(d => diets.includes(d.id) && has(name, d));

const cache = new WeakMap<Recipe, Set<DietId>>();

/** Which of them a recipe contains. */
export function containsOf(recipe: Recipe): Set<DietId> {
  let found = cache.get(recipe);
  if (!found) {
    const all = recipe.parts.flatMap(p => p.ingredients.map(i => i.name));
    found = new Set(DIETS.filter(d => all.some(n => has(n, d))).map(d => d.id));
    // What the recipe says about itself is stronger than the names.
    if (recipe.kosher === 'חלבי') found.add('milk');
    if (recipe.kosher === 'בשרי') found.add('meat');
    cache.set(recipe, found);
  }
  return found;
}
