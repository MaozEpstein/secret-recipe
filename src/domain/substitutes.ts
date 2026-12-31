import type { CategoryId } from '../theme/categories';
import { cupWeight, lookOf } from './pantry';
import { isDairy, isMeat, kindOf } from './diet';
import type { Ingredient, Recipe, Unit } from './recipe';
import { mentions } from './search';

/** What replaces one unit of the original. Volumes are in cups, and are shown in whatever spoon or cup suits the amount. */
type Part = { name: string } & ({ cups: number } | { grams: number } | { count: number; unit?: Unit });

interface Rule {
  for: string[];
  /** Names that contain the words above but are something else. */
  not?: string[];
  /** Parts of a recipe where it does not work: sugar for a caramel is not honey. */
  notPart?: string[];
  /** Improvised dishes where it does not work, by their template. */
  notMix?: string[];
  /** What the amounts below replace: one cup, one gram, or one piece or clove. */
  per: 'cup' | 'gram' | 'piece';
  /** Only in these categories: an egg lifts a cake but binds a meatball. */
  in?: CategoryId[];
  /** `most`: for how many of the original it still works. Three eggs of potato are not a cake. */
  with: Array<{ parts: Part[]; note: string; most?: number }>;
}

const TBSP = 1 / 16;
const TSP = 1 / 48;
const COOKED: CategoryId[] = ['meat', 'soups', 'fish', 'sides'];
const BAKED: CategoryId[] = ['cakes', 'breads'];

const NOT_WHEAT = ['חומוס', 'תירס', 'מצה', 'שקדים', 'אורז', 'אדמה', 'גלוטן', 'קוקוס'];

/** Common kitchen ratios. The first rule that fits is the one that is used, so special names come first. */
const RULES: Rule[] = [
  // Pasteurised whites and yolks: also the safe choice where the egg is not cooked.
  { for: ['חלבונים'], per: 'piece', with: [{ parts: [{ name: 'חלבון ביצה נוזלי מפוסטר', cups: 2 * TBSP }], note: 'טוב במיוחד כשהביצה לא מבושלת. מקציפים קצת יותר זמן.' }] },
  { for: ['חלמונים'], per: 'piece', with: [{ parts: [{ name: 'חלמון ביצה נוזלי מפוסטר', cups: 1.25 * TBSP }], note: 'טוב במיוחד כשהביצה לא מבושלת.' }] },
  { for: ['סוכר וניל'], per: 'cup', with: [{ parts: [{ name: 'סוכר', cups: 1 }, { name: 'תמצית וניל', cups: 0.4 }], note: 'כפית תמצית במקום כל שקית, ועוד 2 כפיות סוכר.' }] },
  { for: ['תמצית וניל'], per: 'cup', with: [{ parts: [{ name: 'סוכר וניל', cups: 2.5 }], note: 'להפחית אותה כמות מהסוכר שבמתכון.' }] },
  { for: ['ביצים טרופות'], per: 'piece', in: BAKED, with: [
    { parts: [{ name: 'מים', cups: TBSP }, { name: 'דבש', cups: TSP }], note: 'לערבב ולהבריש. המאפה ייצא שחום, אבל פחות מבריק.' },
    { parts: [{ name: 'שמן זית', cups: TBSP }], note: 'להבריש לפני האפייה. צבע עדין, בלי ברק.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו', 'למילוי', 'לקרם'], per: 'piece', in: ['cakes'], with: [
    { most: 3, parts: [{ name: 'רסק תפוחים', cups: 1 / 4 }], note: 'העוגה תצא לחה ודחוסה יותר. מתאים כשיש עד 3 ביצים.' },
    { most: 3, parts: [{ name: 'זרעי פשתן טחונים', cups: TBSP }, { name: 'מים', cups: 3 * TBSP }], note: 'לערבב ולחכות 10 דקות, עד שמסמיך. נותן טעם קל של אגוזים.' },
    { most: 3, parts: [{ name: 'בננה בשלה מעוכה', cups: 1 / 4 }], note: 'מוסיפה מתיקות וטעם של בננה. אפשר להפחית מעט סוכר.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], per: 'piece', in: ['breads'], with: [
    { parts: [{ name: 'מים', cups: 3 * TBSP }, { name: 'שמן', cups: TBSP }], note: 'הבצק יעבוד, אבל ייצא פחות עשיר ופחות צהוב.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], per: 'piece', in: ['meat', 'dairy', 'sides', 'fish', 'soups'], with: [
    { most: 3, parts: [{ name: 'קמח חומוס', cups: 3 * TBSP }, { name: 'מים', cups: 3 * TBSP }], note: 'לערבב לבלילה חלקה. מחזיק היטב, והמרקם דחוס יותר.' },
    { most: 2, parts: [{ name: 'תפוח אדמה מגורר וסחוט', cups: 1 / 4 }], note: 'מתאים לקציצות ולקניידלך, לא לציפוי. מחזיק פחות חזק מביצה.' }] },

  { for: ['סוכר חום'], per: 'cup', with: [
    { parts: [{ name: 'סוכר לבן', cups: 1 }, { name: 'סילאן', cups: TBSP }], note: 'לערבב יחד. כמעט אותו טעם.' },
    { parts: [{ name: 'סוכר לבן', cups: 1 }], note: 'פחות לח ובלי טעם הקרמל. עוגיות ייצאו פריכות יותר.' }] },
  { for: ['אבקת סוכר'], per: 'cup', with: [
    { parts: [{ name: 'סוכר לבן, טחון דק בבלנדר', cups: 0.6 }], note: 'לטחון עד שנהיה אבקה. בציפוי ייתכן שיישאר מעט גרגירי.' }] },
  { for: ['סוכר'], not: ['וניל', 'מסוכר', 'לקצף'], notPart: ['לקצף'], per: 'cup', in: BAKED, with: [
    { parts: [{ name: 'סוכר חום', cups: 1 }], note: 'לח יותר, עם טעם קרמל וצבע כהה.' },
    { parts: [{ name: 'דבש', cups: 3 / 4 }], note: 'על כל כוס דבש מפחיתים כ-¼ כוס נוזלים, ומורידים את התנור ב-15 מעלות. מזהיב מהר.' }] },
  { for: ['סוכר'], not: ['וניל', 'מסוכר', 'לקצף'], notPart: ['קרמל', 'לקצף'], per: 'cup', with: [
    { parts: [{ name: 'דבש', cups: 3 / 4 }], note: 'מתוק יותר ועם טעם משלו. להתחיל בפחות ולטעום.' },
    { parts: [{ name: 'סילאן', cups: 3 / 4 }], note: 'טעם של תמרים וצבע כהה. להתחיל בפחות ולטעום.' }] },
  { for: ['דבש'], per: 'cup', with: [
    { parts: [{ name: 'סילאן', cups: 1 }], note: 'כהה יותר, עם טעם של תמרים.' },
    { parts: [{ name: 'מייפל', cups: 1 }], note: 'נוזלי יותר, ורוטב יסמיך לאט יותר.' }] },

  { for: ['קמח מצה'], per: 'cup', with: [{ parts: [{ name: 'פירורי לחם', cups: 1 }], note: 'המרקם רך יותר. לא מתאים לפסח.' }] },
  { for: ['פירורי לחם'], per: 'cup', with: [
    { parts: [{ name: 'קמח מצה', cups: 1 }], note: 'סופח יותר נוזלים. לתת לתערובת לנוח 10 דקות.' },
    { parts: [{ name: 'שיבולת שועל דקה', cups: 1 }], note: 'מחזיק טוב, והמרקם רך.' }] },
  { for: ['קמח לחם'], per: 'cup', with: [{ parts: [{ name: 'קמח לבן רגיל', cups: 1 }], note: 'הבצק רך ופחות אלסטי. להתחיל עם מעט פחות מים.' }] },
  { for: ['קמח'], not: NOT_WHEAT, per: 'cup', in: BAKED, with: [
    { parts: [{ name: 'קמח כוסמין לבן', cups: 1 }], note: 'מתפורר יותר. לא ללוש או לערבב הרבה.' },
    { parts: [{ name: 'קמח מלא', cups: 1 }], note: 'כבד יותר. להוסיף 1–2 כפות נוזלים לכל כוס.' }] },
  { for: ['קורנפלור', 'עמילן'], per: 'cup', with: [{ parts: [{ name: 'קמח תפוחי אדמה', cups: 1 }], note: 'אותה כמות. פריך בציפוי ושקוף ברוטב.' }] },
  { for: ['אבקת אפייה'], per: 'cup', with: [{ parts: [{ name: 'סודה לשתייה', cups: 1 / 4 }, { name: 'מיץ לימון', cups: 1 / 2 }], note: 'את הלימון מוסיפים לנוזלים, ומכניסים לתנור מיד.' }] },
  { for: ['סודה לשתייה'], per: 'cup', with: [{ parts: [{ name: 'אבקת אפייה', cups: 3 }], note: 'העוגיות יתפשטו פחות וייצאו בהירות יותר.' }] },
  { for: ['שמרים יבשים'], per: 'gram', with: [{ parts: [{ name: 'שמרים טריים', grams: 2.5 }], note: 'לפורר לתוך המים הפושרים ולערבב עד שנמסים.' }] },

  { for: ['חמאה'], not: ['בוטנים', 'קקאו', 'שקדים'], per: 'cup', in: ['sides', 'salads', 'dairy', 'soups', 'fish'], with: [
    { parts: [{ name: 'שמן זית', cups: 3 / 4 }], note: 'לתבשיל ולרוטב. טעם אחר, ובלי חלב.' },
    { parts: [{ name: 'מרגרינה', cups: 1 }], note: 'אותה כמות ומרקם דומה. טעם פחות עשיר.' }] },
  { for: ['חמאה'], not: ['בוטנים', 'קקאו', 'שקדים'], per: 'cup', with: [
    { parts: [{ name: 'שמן קנולה', cups: 3 / 4 }], note: 'פרווה. עוגיות ייצאו רכות ופחות פריכות.' },
    { parts: [{ name: 'מרגרינה', cups: 1 }], note: 'אותה כמות ומרקם דומה. טעם פחות עשיר.' }] },
  { for: ['שמן זית'], per: 'cup', with: [{ parts: [{ name: 'שמן קנולה', cups: 1 }], note: 'אותה כמות, טעם ניטרלי.' }] },
  { for: ['שמן'], not: ['טיגון', 'שומשום', 'לאפייה'], notPart: ['רוטב'], per: 'cup', in: BAKED, with: [
    { parts: [{ name: 'חמאה מומסת', cups: 1.25 }], note: 'טעם עשיר, ומתקשה יותר כשמתקרר.' },
    { parts: [{ name: 'רסק תפוחים', cups: 1 }], note: 'קל יותר, אבל דחוס. עדיף להחליף רק חצי מהשמן.' }] },

  { for: ['חלב'], not: ['קוקוס', 'שקדים', 'סויה', 'שוקולד', 'אורז', 'אבקת', 'שיבולת'], per: 'cup', with: [
    { parts: [{ name: 'משקה שיבולת שועל', cups: 1 }], note: 'פרווה, מתוק וסמיך במעט.' },
    { parts: [{ name: 'משקה סויה', cups: 1 }], note: 'פרווה. עדיף לא ממותק.' }] },
  { for: ['שמנת חמוצה'], per: 'cup', with: [{ parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'קליל וחמצמץ יותר.' }] },
  { for: ['שמנת'], not: ['גבינת'], per: 'cup', in: ['sides', 'soups', 'dairy'], with: [
    { parts: [{ name: 'חלב', cups: 3 / 4 }, { name: 'חמאה מומסת', cups: 1 / 4 }], note: 'לבישול בלבד, לא להקצפה. להמיס יחד על אש נמוכה, ולא להרתיח.' },
    { parts: [{ name: 'קרם קוקוס', cups: 1 }], note: 'פרווה, עם טעם קל של קוקוס.' }] },
  { for: ['שמנת'], not: ['גבינת'], per: 'cup', with: [{ parts: [{ name: 'קרם קוקוס', cups: 1 }], note: 'פרווה, עם טעם קל של קוקוס. להקצפה: רק קרם שמן, אחרי לילה במקרר.' }] },
  { for: ['יוגורט'], per: 'cup', with: [{ parts: [{ name: 'שמנת חמוצה', cups: 1 }], note: 'שמנה וסמיכה יותר.' }] },
  { for: ['גבינת ריקוטה', 'ריקוטה'], per: 'cup', with: [{ parts: [{ name: 'קוטג׳, מרוסק חלק', cups: 1 }], note: 'מלוח יותר. לסנן נוזלים ולהפחית מלח.' }] },
  { for: ['גבינה לבנה'], per: 'cup', with: [
    { parts: [{ name: 'ריקוטה', cups: 1 }], note: 'עדינה וגרגירית יותר.' },
    { parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'חמצמץ ורטוב יותר. לסנן אם יש נוזלים.' }] },
  { for: ['גבינה צהובה'], per: 'cup', with: [{ parts: [{ name: 'מוצרלה מגוררת', cups: 1 }], note: 'נמתחת יותר ועדינה בטעם. אפשר להוסיף קורט מלח.' }] },
  { for: ['מוצרלה'], per: 'cup', with: [{ parts: [{ name: 'גבינה צהובה מגוררת', cups: 1 }], note: 'טעם חזק ומלוח יותר, ונמתחת פחות.' }] },
  { for: ['מיונז'], per: 'cup', with: [
    { parts: [{ name: 'טחינה מוכנה', cups: 1 }], note: 'טעם אחר לגמרי, ומתאים לירקות. להוסיף מעט לימון.' },
    { parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'קל וחמצמץ.' }] },

  { for: ['מיץ לימון'], per: 'cup', with: [
    { parts: [{ name: 'מיץ ליים', cups: 1 }], note: 'אותה כמות, ריחני יותר.' },
    { parts: [{ name: 'חומץ', cups: 1 / 2 }], note: 'חד יותר ובלי ריח הלימון. לטעום לפני שמוסיפים.' }] },
  { for: ['חומץ'], per: 'cup', with: [{ parts: [{ name: 'מיץ לימון', cups: 1.5 }], note: 'רענן ופחות חד. להתחיל בחצי ולטעום.' }] },
  { for: ['מיץ תפוזים'], per: 'cup', with: [{ parts: [{ name: 'מיץ קלמנטינות', cups: 1 }], note: 'מתוק יותר. להוסיף מעט לימון.' }] },
  { for: ['לימונים, רק הגרידה', 'גרידת לימון'], per: 'piece', with: [{ parts: [{ name: 'תפוז, רק הגרידה', count: 1 / 2 }], note: 'טעם מתוק ועדין יותר.' }] },
  { for: ['לימון'], not: ['מיץ', 'גרידה', 'גרידת'], per: 'piece', in: ['fish', 'meat'], with: [{ parts: [{ name: 'ליים', count: 1.5 }], note: 'קטן וחמוץ יותר.' }] },

  { for: ['שום'], per: 'piece', with: [
    { parts: [{ name: 'קוביות שום קפוא', count: 1 }], note: 'קובייה לכל שן. להוסיף ישר מהמקפיא.' },
    { parts: [{ name: 'אבקת שום', cups: TSP / 8 }], note: 'טעם עדין. לערבב עם התבלינים ולא לטגן לבד, כי היא נשרפת.' }] },
  { for: ['בצל סגול'], per: 'piece', with: [{ parts: [{ name: 'בצל לבן', count: 1 }], note: 'חריף יותר. להשרות במים קרים 10 דקות.' }] },
  { for: ['בצל'], not: ['ירוק', 'אבקת'], per: 'piece', in: COOKED, with: [
    { parts: [{ name: 'כרישות, החלק הלבן', count: 1 }], note: 'מתוקה ועדינה. לשטוף היטב בין השכבות.' },
    { most: 1, parts: [{ name: 'אבקת בצל', cups: TBSP }], note: 'נותנת טעם בלי נפח.' }] },
  { for: ['ג׳ינג׳ר מגורר', 'ג׳ינג׳ר טרי'], per: 'cup', with: [{ parts: [{ name: 'ג׳ינג׳ר טחון', cups: 1 / 12 }], note: 'חזק בהרבה מהטרי. להתחיל בפחות.' }] },
  { for: ['פטרוזיליה'], per: 'cup', with: [{ parts: [{ name: 'כוסברה קצוצה', cups: 1 }], note: 'טעם אחר, חזק יותר. לא כולם אוהבים.' }, { parts: [{ name: 'שמיר קצוץ', cups: 1 / 2 }], note: 'טעם דומיננטי, ולכן חצי מהכמות.' }] },
  { for: ['שמיר'], per: 'cup', with: [{ parts: [{ name: 'פטרוזיליה קצוצה', cups: 1 }], note: 'עדינה יותר. מתאימה גם לדגים.' }] },
  { for: ['נענע'], per: 'cup', with: [{ parts: [{ name: 'עלי לימונית', cups: 1 }], note: 'טעם לימוני ועדין.' }] },
  { for: ['תימין', 'רוזמרין', 'אורגנו', 'בזיליקום'], not: ['יבש'], per: 'cup', with: [{ parts: [{ name: 'אותו תבלין, מיובש', cups: 1 / 3 }], note: 'שליש מהכמות. להוסיף מוקדם, כדי שיתרכך.' }] },
  { for: ['פפריקה מתוקה'], per: 'cup', with: [{ parts: [{ name: 'פפריקה מעושנת', cups: 1 / 2 }], note: 'טעם מעושן וחזק, ולכן חצי מהכמות.' }] },

  { for: ['רוטב סויה'], per: 'cup', with: [
    { parts: [{ name: 'רוטב תמרי', cups: 1 }], note: 'אותו טעם, בדרך כלל בלי גלוטן. לבדוק באריזה.' },
    { parts: [{ name: 'מים', cups: 1 }, { name: 'מלח', cups: 1 / 9 }], note: 'נותן מליחות, אבל לא את העומק ואת הצבע.' }] },
  { for: ['רסק עגבניות'], per: 'cup', with: [{ parts: [{ name: 'עגבניות מרוסקות', cups: 3 }], note: 'לבשל בלי מכסה עד שמצטמצם. להפחית נוזלים אחרים.' }] },
  { for: ['עגבניות מרוסקות', 'רוטב עגבניות'], per: 'cup', with: [
    { parts: [{ name: 'עגבניות טריות מגוררות', cups: 1 }], note: 'לבשל כ-10 דקות יותר, עד שהרוטב מסמיך.' },
    { parts: [{ name: 'רסק עגבניות', cups: 1 / 3 }, { name: 'מים', cups: 2 / 3 }], note: 'לערבב יחד. מרוכז יותר, ולכן לטעום לפני שממליחים.' }] },
  { for: ['חרדל דיז׳ון'], per: 'cup', with: [{ parts: [{ name: 'חרדל רגיל', cups: 1 }], note: 'מתוק ופחות חריף.' }] },
  { for: ['טחינה גולמית'], per: 'cup', with: [{ parts: [{ name: 'חמאת שקדים טבעית', cups: 1 }], note: 'מתוקה יותר. לא מתאים למי שאלרגי לאגוזים.' }] },

  { for: ['חזה עוף'], per: 'gram', with: [
    { parts: [{ name: 'פרגיות', grams: 1 }], note: 'עסיסיות יותר. לבשל כמה דקות יותר, עד שאין ורוד במרכז.' },
    { parts: [{ name: 'חזה הודו', grams: 1 }], note: 'מתייבש מהר. לפרוס דק ולבשל עד שאין ורוד במרכז.' },
    { parts: [{ name: 'טופו קשה', grams: 1 }], note: 'בלי בשר. לסחוט היטב, לייבש, ולטגן עד שמזהיב.' }] },
  { for: ['בשר בקר טחון', 'בשר טחון'], per: 'gram', with: [
    { parts: [{ name: 'הודו טחון', grams: 1 }], note: 'רזה יותר. להוסיף כף שמן לכל חצי קילו, ולבשל עד שאין ורוד במרכז.' },
    { parts: [{ name: 'עוף טחון', grams: 1 }], note: 'רך ודביק יותר. לעבוד בידיים רטובות, ולבשל עד שאין ורוד במרכז.' }] },
  { for: ['שוקי עוף'], per: 'piece', with: [{ parts: [{ name: 'ירכיים', count: 1 }], note: 'גדולות יותר. לבשל עוד 5–10 דקות, עד שאין ורוד ליד העצם.' }] },
  { for: ['סלמון'], per: 'piece', with: [{ parts: [{ name: 'נתחי פורל', count: 1 }], note: 'דק יותר ומוכן מהר. לבדוק כמה דקות קודם.' }] },
  { for: ['דניס'], per: 'piece', with: [{ parts: [{ name: 'לברק שלם', count: 1 }], note: 'אותו גודל ואותו זמן.' }] },

  { for: ['גרגרי חומוס'], not: ['יבשים', 'יבש'], per: 'cup', with: [{ parts: [{ name: 'שעועית לבנה מבושלת', cups: 1 }], note: 'רכה וקרמית יותר.' }] },
  { for: ['עדשים כתומות'], per: 'cup', with: [{ parts: [{ name: 'עדשים ירוקות', cups: 1 }], note: 'לבשל 15–20 דקות יותר. הן לא מתפרקות, ולכן כדאי לטחון חלק מהמרק.' }] },
  { for: ['קוסקוס'], per: 'cup', with: [{ parts: [{ name: 'בורגול דק', cups: 1 }], note: 'לתת לו לספוג מים רותחים 15–20 דקות.' }] },
  { for: ['דלעת'], per: 'cup', with: [{ parts: [{ name: 'קוביות בטטה', cups: 1 }], note: 'מתוקה יותר, ומתרככת לאט יותר.' }] },
  { for: ['קישואים'], not: ['מגוררים', 'מגורר'], per: 'piece', with: [{ parts: [{ name: 'קוביות דלעת', cups: 1 }], note: 'מתוקה יותר. להוסיף מוקדם, כי היא מתרככת לאט.' }] },
  { for: ['כרוב סגול'], per: 'cup', with: [{ parts: [{ name: 'כרוב לבן קצוץ דק', cups: 1 }], note: 'רך ועדין יותר, ולא צובע.' }] },
  { for: ['מלפפון'], not: ['חמוץ'], per: 'piece', with: [{ parts: [{ name: 'קולרבי קטן', count: 1 }], note: 'פריך ומתקתק. לקלף היטב.' }] },
  { for: ['עגבניות שרי'], per: 'cup', with: [{ parts: [{ name: 'עגבניות בקוביות', cups: 1 }], note: 'מימיות יותר. להוציא את הגרעינים.' }] },

  { for: ['שקדים'], per: 'cup', with: [
    { parts: [{ name: 'אגוזי לוז קצוצים', cups: 1 }], note: 'נקלים באותו זמן.' },
    { parts: [{ name: 'גרעיני חמנייה', cups: 1 }], note: 'למי שלא אוכל אגוזים. נשרפים מהר, לערבב כל הזמן.' }] },
  { for: ['גרעיני חמנייה'], per: 'cup', with: [{ parts: [{ name: 'גרעיני דלעת', cups: 1 }], note: 'גדולים ופריכים יותר.' }] },
  { for: ['שוקולד צ׳יפס'], per: 'cup', with: [{ parts: [{ name: 'שוקולד מריר קצוץ', cups: 1 }], note: 'נמס יותר, ומשאיר כיסים של שוקולד.' }] },
  { for: ['שוקולד מריר'], per: 'cup', with: [{ parts: [{ name: 'שוקולד חלב קצוץ', cups: 1 }], note: 'מתוק יותר. להפחית מעט סוכר.' }] },
  { for: ['קקאו'], per: 'cup', with: [{ parts: [{ name: 'שוקולד מריר קצוץ', cups: 1 }], note: 'להמיס בנוזל החם ולהפחית מעט סוכר. עשיר יותר.' }] },

  // What the recipes of the family's book use.
  { for: ['קמח תירס'], per: 'cup', with: [{ parts: [{ name: 'פולנטה מהירה', cups: 1 }], note: 'מתבשלת מהר. לבדוק אחרי 3–4 דקות.' }] },
  { for: ['קמח'], not: NOT_WHEAT, per: 'cup', in: ['dairy', 'soups'], with: [{ parts: [{ name: 'קמח כוסמין לבן', cups: 1 }], note: 'הבצק רך יותר ונקרע בקלות. לא ללוש הרבה.' }] },
  { for: ['קמח'], not: NOT_WHEAT, notMix: ['patties'], per: 'cup', in: ['meat'], with: [{ parts: [{ name: 'קורנפלור', cups: 1 / 2 }], note: 'להסמכת רוטב. להמיס קודם במעט מים קרים.' }] },
  { for: ['אטריות'], per: 'gram', with: [{ parts: [{ name: 'ספגטי דק, שבור', grams: 1 }], note: 'לבשל 2–3 דקות יותר ולבדוק שהוא רך.' }] },
  { for: ['אורז'], not: ['אטריות', 'חומץ', 'קמח', 'מאתמול', 'מבושל'], per: 'cup', in: ['meat', 'sides'], with: [{ parts: [{ name: 'בורגול דק', cups: 1 }], note: 'מתרכך מהר יותר. לא מתאים למי שלא אוכל גלוטן.' }] },
  { for: ['חלה', 'לחם'], not: ['קמח', 'פירורי'], per: 'piece', in: ['meat', 'sides'], with: [{ parts: [{ name: 'פירורי לחם', cups: 1 / 3 }], note: 'שליש כוס לכל פרוסה. להוסיף כף מים, כי הם יבשים.' }] },
  { for: ['ביסקוויטים'], per: 'gram', with: [{ parts: [{ name: 'בישקוטים', grams: 1 }], note: 'סופגים מהר מאוד. טבילה של שנייה מספיקה.' }] },
  { for: ['מרגרינה'], per: 'cup', with: [{ parts: [{ name: 'שמן קוקוס מוצק', cups: 0.8 }], note: 'פרווה. מתקשה היטב בקירור, עם טעם קל של קוקוס.' }] },
  { for: ['שמן'], not: ['זית', 'שומשום', 'חמניות'], per: 'cup', with: [{ parts: [{ name: 'שמן חמניות', cups: 1 }], note: 'אותה כמות, וטעם ניטרלי. מתאים גם לטיגון.' }] },
  { for: ['שום כבוש', 'לימון כבוש'], per: 'cup', with: [{ parts: [{ name: 'חמוצים קצוצים', cups: 1 }], note: 'חמוצים ומלוחים, בלי הריח של הלימון.' }] },
  { for: ['גבינת טוב טעם', 'גבינת חמד'], per: 'cup', with: [{ parts: [{ name: 'גבינה לבנה 9%, מסוננת', cups: 1 }], note: 'פחות מתוקה ורטובה יותר. לסנן היטב ולהוסיף מעט סוכר.' }] },
  { for: ['אשל'], per: 'cup', with: [{ parts: [{ name: 'יוגורט', cups: 1 }], note: 'כמעט אותו דבר.' }] },
  { for: ['גבינה מלוחה'], per: 'gram', with: [{ parts: [{ name: 'גבינה בולגרית', grams: 1 }], note: 'אותה מליחות. עדינה יותר ב-5% שומן.' }] },
  { for: ['יין מתוק'], per: 'cup', with: [{ parts: [{ name: 'מיץ ענבים', cups: 1 }], note: 'בלי אלכוהול. מתוק יותר.' }] },
  { for: ['יין לבן'], per: 'cup', with: [{ parts: [{ name: 'מים', cups: 1 }, { name: 'מיץ לימון', cups: 1 / 8 }], note: 'בלי אלכוהול. נותן חמיצות, אבל פחות עומק.' }] },
  { for: ['קוניאק', 'ברנדי'], per: 'cup', with: [{ parts: [{ name: 'רום', cups: 1 }], note: 'מתוק יותר בריח.' }] },
  { for: ['רום'], per: 'cup', with: [{ parts: [{ name: 'ברנדי', cups: 1 }], note: 'עדין יותר.' }] },
  { for: ['אגוזי מלך'], per: 'cup', with: [{ parts: [{ name: 'פקאן קצוץ', cups: 1 }], note: 'מתוק ורך יותר.' }] },
  { for: ['פקאן'], per: 'cup', with: [{ parts: [{ name: 'אגוזי מלך קצוצים', cups: 1 }], note: 'מרירים מעט.' }] },
  { for: ['צימוקים'], per: 'cup', with: [{ parts: [{ name: 'חמוציות מיובשות', cups: 1 }], note: 'חמצמצות יותר.' }] },
  { for: ['תפוחים'], not: ['אדמה'], per: 'piece', with: [{ parts: [{ name: 'אגסים קשים', count: 1 }], note: 'מתוקים ורכים יותר. לבחור אגסים לא בשלים.' }] },
  { for: ['חבושים'], per: 'piece', with: [{ parts: [{ name: 'אגסים קשים', count: 1 }], note: 'מתרככים מהר. לבדוק אחרי חצי שעה.' }] },
  { for: ['תפוזים, רק הגרידה'], per: 'piece', with: [{ parts: [{ name: 'לימונים, רק הגרידה', count: 1.5 }], note: 'חמוץ וריחני יותר.' }] },
  { for: ['תפוחי אדמה'], not: ['קמח', 'מאתמול', 'מבושלים'], per: 'piece', with: [{ parts: [{ name: 'בטטות', count: 1 }], note: 'מתוקה יותר ומתרככת מהר.' }] },
  { for: ['גזרים'], not: ['מגוררים', 'מגורר'], per: 'piece', in: ['soups', 'meat'], with: [{ parts: [{ name: 'קוביות דלעת', cups: 3 / 4 }], note: 'מתרככת מהר יותר. להוסיף מאוחר יותר.' }] },
  { for: ['חצילים'], per: 'piece', with: [{ parts: [{ name: 'קישואים', count: 2 }], note: 'מימיים יותר. לסנן היטב ולהוסיף תיבול.' }] },
  { for: ['צנונים'], per: 'piece', with: [{ parts: [{ name: 'קולרבי', count: 1 }], note: 'פריך כמוהו, ובלי החריפות.' }] },
  { for: ['ברוקולי'], per: 'gram', with: [{ parts: [{ name: 'כרובית', grams: 1 }], note: 'אותו זמן בישול, וטעם עדין יותר.' }] },
  { for: ['כרוב'], per: 'cup', in: ['salads'], with: [{ parts: [{ name: 'כרוב סיני קצוץ', cups: 1 }], note: 'רך ומימי יותר. לערבב רק לפני ההגשה.' }] },
  { for: ['גמבות'], per: 'piece', with: [{ parts: [{ name: 'פלפל צהוב', count: 1 }], note: 'מתוק כמוהן.' }] },
  { for: ['פלפלים ירוקים'], per: 'piece', with: [{ parts: [{ name: 'גמבות', count: 1 }], note: 'מתוקות יותר.' }] },
  { for: ['עגבניות'], notMix: ['tray', 'salad', 'stirfry'], per: 'piece', in: ['meat', 'soups'], with: [{ parts: [{ name: 'עגבניות מרוסקות', cups: 1 / 2 }], note: 'חצי כוס לכל עגבנייה. לבשל קצת יותר, עד שמסמיך.' }] },
  { for: ['בצל'], not: ['ירוק', 'אבקת', 'סגול'], per: 'piece', with: [{ parts: [{ name: 'בצל סגול', count: 1 }], note: 'עדין ומתקתק יותר, וצובע מעט.' }] },
  { for: ['בצל ירוק'], per: 'piece', with: [{ parts: [{ name: 'עירית קצוצה', cups: TBSP }], note: 'כף לכל גבעול. עדינה יותר.' }] },
  { for: ['זיתים'], per: 'cup', with: [{ parts: [{ name: 'צלפים', cups: 1 / 3 }], note: 'מלוחים וחמוצים מאוד. לשטוף, ולא להוסיף מלח לפני שטועמים.' }] },
  { for: ['כוסברה'], per: 'cup', with: [{ parts: [{ name: 'פטרוזיליה קצוצה', cups: 1 }], note: 'למי שלא אוהב כוסברה.' }] },
  { for: ['כמון'], per: 'cup', with: [{ parts: [{ name: 'כוסברה טחונה', cups: 1 }], note: 'עדינה ולימונית יותר.' }] },
  { for: ['כורכום'], per: 'cup', with: [{ parts: [{ name: 'קארי', cups: 1 }], note: 'צובע כמוהו, ומוסיף עוד תבלינים.' }] },
  { for: ['פפריקה'], not: ['חריפה'], per: 'cup', with: [{ parts: [{ name: 'פפריקה מעושנת', cups: 1 / 2 }], note: 'טעם מעושן וחזק, ולכן חצי מהכמות.' }] },
  { for: ['פלפל שחור'], per: 'cup', with: [{ parts: [{ name: 'פלפל לבן', cups: 3 / 4 }], note: 'חד יותר, ולא רואים אותו.' }] },
  { for: ['אריסה'], per: 'cup', with: [{ parts: [{ name: 'סחוג', cups: 2 / 3 }], note: 'חריף יותר, עם כוסברה.' }] },
  { for: ['סחוג'], per: 'cup', with: [{ parts: [{ name: 'אריסה', cups: 1 }], note: 'עדינה ומעושנת יותר.' }] },
  { for: ['קרפיון טחון'], per: 'gram', with: [{ parts: [{ name: 'בורי טחון', grams: 1 }], note: 'פחות עצמות, וטעם עדין יותר.' }] },
  { for: ['בקלה'], per: 'gram', with: [{ parts: [{ name: 'אמנון טחון', grams: 1 }], note: 'רטוב יותר. לסחוט מעט לפני שמערבבים.' }] },
  { for: ['קופסאות טונה'], per: 'piece', in: ['fish'], with: [{ parts: [{ name: 'פילטים של אמנון', count: 1 }], note: 'כמו חריימי עם דג טרי: לבשל 12–15 דקות, עד שהדג לבן ואטום.' }] },
  { for: ['קופסאות טונה'], per: 'piece', with: [{ parts: [{ name: 'קופסאות סרדינים', count: 1 }], note: 'טעם חזק יותר. לסנן היטב.' }] },
  { for: ['פרגיות'], per: 'gram', with: [{ parts: [{ name: 'חזה עוף', grams: 1 }], note: 'מתייבש מהר. לבשל עד שאין ורוד במרכז, ולא יותר.' }] },
  { for: ['בשר בקר'], not: ['טחון'], per: 'gram', with: [{ parts: [{ name: 'שריר בקר', grams: 1 }], note: 'צריך עוד כשעה בישול, ויוצא רך מאוד.' }] },
];

/** The amount of an ingredient in the measure that a rule counts in; null when it cannot be told. */
function measure(i: Ingredient, scale: number, per: Rule['per']): number | null {
  const n = i.amount * scale;
  const cups = i.unit === 'cup' ? n : i.unit === 'tbsp' ? n * TBSP : i.unit === 'tsp' ? n * TSP : i.unit === 'ml' ? n / 240 : null;
  const weight = cupWeight(i.name);
  if (per === 'piece') return i.unit === 'piece' || i.unit === 'clove' ? Math.max(1, Math.round(n)) : null;
  if (per === 'cup') return cups ?? (i.unit === 'gram' && weight ? n / weight : null);
  if (i.unit === 'gram') return n;
  return cups !== null && weight ? cups * weight : null;
}

/** A volume in the measure a cook would reach for: ¾ of a cup, 2 tablespoons, half a teaspoon. */
function volume(cups: number): { amount: number; unit: Unit } {
  if (cups >= 0.245) return { amount: cups, unit: 'cup' };
  if (cups >= TBSP * 0.95) return { amount: cups * 16, unit: 'tbsp' };
  return { amount: Math.max(0.125, cups * 48), unit: 'tsp' };
}

export interface Substitute {
  parts: Ingredient[];
  note: string;
  /** It would make a pareve recipe dairy. */
  makesDairy: boolean;
}

const asIngredient = (name: string, amount: number, unit: Unit, k: number): Ingredient => ({ id: `sub-${k}`, name, amount, unit, ...lookOf(name, unit, amount) });

type For = Pick<Recipe, 'category' | 'kosher'> & Partial<Pick<Recipe, 'parts' | 'id'>>;

/** What can be used in place of an ingredient, with amounts for this scale. Empty when nothing is known to work. */
export function substitutesFor(i: Ingredient, recipe: For, scale: number): Substitute[] {
  const { meat, dairy } = kindOf(recipe);
  // Milk never comes into a dish with meat, nor meat into a dish with milk, wherever the suggestion is from.
  return known(i, recipe, scale)
    .filter(s => !(s.parts[0]?.name.startsWith('תפוח אדמה מגורר') && recipe.parts?.some(p => p.ingredients.some(x => mentions(x.name, 'תפוחי אדמה')))))
    .filter(s => !(meat && s.parts.some(p => isDairy(p.name))) && !(dairy && s.parts.some(p => isMeat(p.name))))
    .map(s => ({ ...s, makesDairy: !dairy && s.parts.some(p => isDairy(p.name)) }));
}

function known(i: Ingredient, recipe: For, scale: number): Array<Omit<Substitute, 'makesDairy'>> {
  if (i.substitutes?.length) return i.substitutes.map((s, k) => ({ parts: [asIngredient(s.name, s.amount * scale, s.unit, k)], note: s.note }));
  const part = recipe.parts?.find(p => p.ingredients.some(x => x.id === i.id))?.name ?? '';
  for (const rule of RULES) {
    if (rule.notPart?.some(w => part.includes(w)) || rule.notMix?.some(t => recipe.id?.startsWith(`mix-${t}--`))) continue;
    if (rule.in && !rule.in.includes(recipe.category)) continue;
    if (!rule.for.some(n => mentions(i.name, n)) || rule.not?.some(n => mentions(i.name, n))) continue;
    const n = measure(i, scale, rule.per);
    if (n === null) continue;
    // Counted as the recipe is written: twice the pan has twice the eggs, and is no harder to replace.
    const fits = rule.with.filter(s => s.most === undefined || i.amount <= s.most);
    if (!fits.length) continue;
    return fits.map(s => ({
      parts: s.parts.map((p, k) => {
        if ('cups' in p) { const v = volume(p.cups * n); return asIngredient(p.name, v.amount, v.unit, k); }
        return 'grams' in p ? asIngredient(p.name, p.grams * n, 'gram', k) : asIngredient(p.name, p.count * n, p.unit ?? 'piece', k);
      }),
      note: s.note,
    }));
  }
  return [];
}
