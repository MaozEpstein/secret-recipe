import { cupWeight } from '../pantry';
import type { Ingredient, Recipe } from '../recipe';

/** For 100 grams: calories, protein, fat, and the sugar that was put into it. Rounded from the usual tables; they serve for comparing a dish with itself. */
type Values = readonly [kcal: number, protein: number, fat: number, sugar: number];
type Row = readonly [names: RegExp, values: Values, /** Grams of one piece. */ piece?: number, /** Grams of one cup, where the pantry does not know. */ cup?: number];

/** The first that fits wins, so special names come first. */
const TABLE: readonly Row[] = [
  // What the meat is boiled in is poured away, and its oil with it.
  [/^שמן לבישול$/, [0, 0, 0, 0], 1, 220],
  [/^מים|^(ה)?מים |דפנה|^מקל(ות)? |סוכרזית|סודה לשתייה|אבקת אפייה|^מלח/, [0, 0, 0, 0], 1, 240],
  // A sweet sauce, and not the spice it is called after.
  [/רוטב צ׳ילי|צ׳ילי מתוק/, [220, 0, 0, 48], 1, 280],
  [/פלפל (אנגלי|שחור|לבן)|גרגירי פלפל|צ׳ילי|שמיר|פטרוזיליה|כוסברה|בזיליקום|נענע|עשבי/, [30, 2, 0, 0], 1],
  [/שומר/, [31, 1, 0, 0], 220],
  [/חסה/, [17, 1, 0, 0], 400],
  [/תרד|מנגולד|עלי בייבי|רוקט/, [20, 2, 0, 0], 120],
  [/אבוקדו/, [160, 2, 15, 0], 150],
  [/אבקת מרק/, [220, 8, 8, 0]],
  [/אבקת סוכר/, [389, 0, 0, 98]],
  [/סוכר וניל/, [390, 0, 0, 97]],
  [/תמצית וניל/, [50, 0, 0, 0], 1, 220],
  [/פקאן מסוכר/, [620, 7, 50, 30], 2, 110],
  [/^סוכר|סוכר חום/, [390, 0, 0, 100]],
  [/דבש|סילאן|מייפל/, [310, 0, 0, 78]],
  [/פודינג/, [370, 0, 0, 65]],
  [/ממרח תמרים/, [290, 2, 0, 0]],
  [/תמרים|צימוקים|חמוציות/, [300, 3, 0, 0]],
  [/שוקולד/, [540, 6, 34, 46]],
  [/קקאו/, [230, 20, 13, 1]],
  [/קפה/, [240, 12, 0, 0]],
  [/רסק תפוחים/, [45, 0, 0, 0], 1, 240],
  [/קמח מצה|פירורי לחם|קרוטונים/, [370, 11, 3, 0]],
  [/קמח חומוס/, [380, 22, 6, 0], 1, 100],
  [/קמח שקדים|שקדים טחונים/, [600, 21, 52, 0], 1, 100],
  [/קורנפלקס/, [370, 7, 1, 8]],
  [/קורנפלור|עמילן|קמח תפוחי אדמה/, [360, 0, 0, 0]],
  [/קמח תירס/, [360, 8, 3, 0]],
  [/קמח/, [355, 10, 1, 0]],
  [/ביסקוויטים/, [440, 7, 13, 20]],
  [/שמרים/, [320, 40, 7, 0]],
  // What was cooked yesterday is two thirds water.
  [/(אורז|קינואה|קוסקוס|בורגול).*(מבושל|מאתמול)/, [125, 3, 0, 0], 1, 160],
  [/(פסטה|אטריות|ספגטי).*(מבושל|מאתמול)/, [158, 6, 1, 0], 1, 110],
  [/(עוף|הודו).*(מבושל|מאתמול)/, [180, 28, 7, 0]],
  [/אטריות|פסטה|ספגטי|לזניה/, [360, 12, 2, 0]],
  [/אורז|קוסקוס|בורגול|פתיתים|קינואה/, [360, 8, 1, 0]],
  [/חלה|לחם/, [265, 9, 3, 2], 35],
  [/אגוז|פקאן|שקדים|קשיו|בוטנים|צנוברים|^גרעיני|שומשום|זרעי/, [620, 18, 54, 0]],
  [/טחינה/, [600, 20, 53, 0]],
  [/מיונז קל/, [280, 1, 27, 3]],
  [/מיונז/, [690, 1, 75, 1]],
  [/שמן|^שומן/, [884, 0, 100, 0], 1, 220],
  [/חמאה|מרגרינה/, [720, 1, 80, 0]],
  [/קרם קוקוס|חלב קוקוס/, [200, 2, 20, 0], 1, 230],
  [/משקה (סויה|שיבולת|שקדים|אורז)/, [45, 2, 2, 0], 1, 240],
  [/שיבולת שועל/, [380, 13, 7, 0], 1, 90],
  [/קוקוס טחון/, [660, 7, 65, 0], 1, 80],
  [/חלבונ/, [52, 11, 0, 0], 33],
  [/חלמונ/, [322, 16, 27, 0], 18],
  [/ביצי דגים/, [140, 22, 6, 0]],
  [/^ביצ(ה|ים)/, [145, 12.5, 10, 0], 52],
  [/שמנת מתוקה/, [345, 2, 37, 0], 1, 240],
  [/שמנת חמוצה 9/, [115, 3, 9, 0]],
  [/שמנת חמוצה/, [165, 3, 15, 0]],
  [/יוגורט/, [65, 6, 3, 0], 1, 245],
  [/גבינה לבנה|אשל/, [90, 9, 5, 0]],
  [/קוטג׳|ריקוטה/, [110, 11, 5, 0], 1, 230],
  [/טוב טעם|חמד/, [130, 13, 7, 0], 1, 230],
  [/גבינת שמנת/, [240, 6, 23, 0], 1, 235],
  [/בולגרית|מלוחה|פטה|צפתית/, [240, 16, 18, 0]],
  [/מוצרלה|גבינה צהובה|פרמזן|צ׳דר|קשקבל/, [340, 25, 27, 0]],
  [/^חלב/, [58, 3.3, 3, 0], 1, 240],
  [/טופו/, [130, 14, 8, 0]],
  [/עדשים כתומות/, [350, 24, 2, 0], 1, 190],
  [/חומוס יבש|עדשים(?! מבוש| ירוקות מבוש)/, [360, 21, 5, 0], 1, 190],
  [/חומוס|שעועית לבנה|שעועית אדומה|אדממה|עדשים/, [150, 9, 3, 0], 1, 160],
  [/קופס(ת|אות) (טונה|סרדינים)|טונה מסוננת/, [140, 25, 4, 0], 110],
  [/לשון/, [230, 16, 18, 0], 1000],
  [/כבד/, [135, 21, 4, 0]],
  [/טחול|לבבות|קורקבנים/, [130, 18, 6, 0]],
  [/חזה (עוף|הודו)/, [110, 23, 2, 0]],
  [/פרגיות|ירכי/, [165, 19, 10, 0]],
  [/^שוקי.*בלי עור/, [116, 19.5, 4, 0], 95],
  [/שוקי|כרעי|כנפ/, [190, 18, 13, 0], 110],
  [/(עוף|הודו) טחון/, [150, 19, 8, 0]],
  [/בשר (בקר )?טחון|כבש/, [230, 18, 17, 0]],
  [/^בשר|בקר|^צלי/, [180, 20, 11, 0]],
  [/סלמון/, [200, 20, 13, 0], 160],
  [/עצמות/, [0, 0, 0, 0]],
  [/^דג|פיל[הט]|אמנון|קרפיון|בקלה|דניס|בורי/, [110, 19, 4, 0], 150],
  [/בטט/, [86, 2, 0, 0], 250],
  [/תפוח(י)? אדמה/, [80, 2, 0, 0], 170],
  [/תפוח/, [52, 0, 0, 0], 160],
  [/פירות יער|תותים|אוכמניות|פטל/, [50, 1, 0, 0]],
  [/בננ/, [89, 1, 0, 0], 118],
  [/חבוש|אגס/, [57, 0, 0, 0], 200],
  [/מיץ תפוזים/, [45, 1, 0, 0], 1, 240],
  [/תפוז.*גרידה|לימונ.*גרידה|גריד/, [0, 0, 0, 0], 4],
  [/זיתים/, [145, 1, 15, 0]],
  [/כרוב.*שלם/, [25, 1, 0, 0], 1200],
  [/כרובית|ברוקולי/, [28, 3, 0, 0], 600],
  [/כרוב/, [25, 1, 0, 0], 1000],
  [/דלעת|שעועית ירוקה|במיה/, [30, 1, 0, 0]],
  [/בצל ירוק/, [30, 2, 0, 0], 15],
  [/בצל|כריש/, [40, 1, 0, 0], 130],
  [/שום/, [140, 6, 0, 0], 4],
  [/גזר/, [41, 1, 0, 0], 90],
  [/קישוא/, [17, 1, 0, 0], 180],
  [/חציל/, [25, 1, 0, 0], 350],
  [/פלפל(ים)? חריפ|פלפל חריף/, [40, 2, 0, 0], 20],
  [/גמב|^פלפל(ים)?( ירוק| אדומ| אדום| צהוב| ב| $|$)/, [28, 1, 0, 0], 160],
  [/רסק עגבניות/, [82, 4, 0, 0]],
  [/עגבניות מרוסקות|רוטב עגבניות/, [32, 1.5, 0, 0], 1, 245],
  [/עגבני.*שרי/, [18, 1, 0, 0], 15],
  [/עגבני/, [18, 1, 0, 0], 120],
  [/מלפפו/, [15, 1, 0, 0], 110],
  [/צנו/, [18, 1, 0, 0], 100],
  [/סלרי|כרפס/, [16, 1, 0, 0], 50],
  [/סלק/, [44, 2, 0, 0], 170],
  [/פטריות/, [22, 3, 0, 0], 18, 80],
  [/אפונה|תירס/, [85, 4, 1, 0]],
  [/לימונים|לימון$/, [25, 1, 0, 0], 90],
  [/אלכוהול|כוהל/, [650, 0, 0, 0], 1, 190],
  [/קוניאק|רום|ברנדי/, [235, 0, 0, 0], 1, 225],
  [/יין מתוק/, [150, 0, 0, 14], 1, 240],
  [/יין/, [80, 0, 0, 0], 1, 235],
  [/רוטב סויה|אמינוס|תמרי/, [60, 8, 0, 0], 1, 250],
  [/חומץ|לימון|חרדל|אריסה|סחוג|חזרת/, [40, 1, 0, 0], 60, 240],
];
const seen = new Map<string, Row | null>();
export const rowOf = (name: string) => { let row = seen.get(name); if (row === undefined) seen.set(name, row = TABLE.find(([names]) => names.test(name)) ?? null); return row; };

const CUPS = { cup: 1, tbsp: 1 / 16, tsp: 1 / 48, pinch: 1 / 768 } as const;
/** How much of it there is, in grams; null when nobody knows what one of it weighs. */
export function gramsOf(i: Ingredient): number | null {
  if (i.unit === 'gram' || i.unit === 'ml') return i.amount;
  const row = rowOf(i.name);
  if (i.unit === 'clove') return i.amount * 4;
  if (i.unit === 'piece') return row?.[2] !== undefined ? i.amount * row[2] : null;
  const cup = cupWeight(i.name) ?? row?.[3] ?? (i.metric?.unit === 'מ״ל' ? 240 : i.metric && i.unit === 'cup' ? i.metric.per : null);
  return cup === null ? null : i.amount * CUPS[i.unit] * cup;
}

/** Oil that food is fried in. Only a part of it is eaten. */
export const isFrying = (i: Ingredient) => /שמן.*(טיגון|לאפייה)/.test(i.name);
/** Of what was fried, about a tenth is oil. */
const ABSORBED = 0.09;

export interface Portion { kcal: number; protein: number; fat: number; sugar: number }
/** What one portion has, about; null when too much of the recipe is not known. */
export function portionOf(r: Recipe): Portion | null {
  let known = 0, unknown = 0, solid = 0;
  const sum = { kcal: 0, protein: 0, fat: 0, sugar: 0 };
  const put = (v: Values, grams: number) => { sum.kcal += (v[0] * grams) / 100; sum.protein += (v[1] * grams) / 100; sum.fat += (v[2] * grams) / 100; sum.sugar += (v[3] * grams) / 100; };
  const all = r.parts.flatMap(p => p.ingredients), fry = all.filter(isFrying);
  // A dough that is made for three cakes at once: one of them is eaten here.
  const share = new Map(r.parts.flatMap(p => { const n = Number(p.name.match(/מספיק ל-(\d)/)?.[1] ?? 1); return p.ingredients.map(i => [i, n] as const); }));
  for (const i of all) {
    if (fry.includes(i)) continue;
    const whole = gramsOf(i), grams = whole && whole / share.get(i)!, row = rowOf(i.name);
    // A spice nobody weighed changes nothing.
    if (grams === null || !row) { if ((grams ?? 0) > 20 || i.unit === 'piece' || (grams === null && (i.unit === 'cup' || i.unit === 'tbsp'))) unknown += 1; continue; }
    known += grams;
    if (!/^מים/.test(i.name)) solid += grams;
    put(row[1], grams);
  }
  if (!known || unknown > 0) return null;
  for (const i of fry) { const grams = gramsOf(i); if (grams) put([884, 0, 100, 0], Math.min(grams, solid * ABSORBED)); }
  const n = r.servings.amount;
  return { kcal: sum.kcal / n, protein: sum.protein / n, fat: sum.fat / n, sugar: sum.sugar / n };
}

/** The whole of it without what it is fried in, for knowing how much of a spice it can take. */
export const weightOf = (r: Recipe) => r.parts.flatMap(p => p.ingredients).filter(i => !isFrying(i)).reduce((n, i) => n + (gramsOf(i) ?? 0), 0);
