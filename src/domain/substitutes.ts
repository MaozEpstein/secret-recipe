import type { CategoryId } from '../theme/categories';
import { cupWeight, lookOf } from './pantry';
import { breaksDiet, isDairy, isMeat, kindOf } from './diet';
import { rootOf, type Ingredient, type Recipe, type Unit } from './recipe';
import { mentions } from './search';
import { stockIdOf, stockItem } from './stock';

/** What replaces one unit of the original. Volumes are in cups, and are shown in whatever spoon or cup suits the amount. */
type Part = { name: string; /** How one of it is called. */ one?: string } & ({ cups: number } | { grams: number } | { count: number; unit?: Unit });

/** Where the ingredient stands: the same egg lifts a batter, thickens a cream, and coats a schnitzel. */
interface Place {
  name: string;
  /** The name of its part of the recipe, what is beside it there, and what is in the whole of it. */
  part: string;
  near: string[];
  all: string[];
  mix: string | undefined;
  category: CategoryId;
  cups: number | null;
  dairy: boolean;
  /** It is beaten by itself, and the air in it is what lifts the cake. */
  beaten: boolean;
}
interface Rule {
  for: string[];
  /** Names that contain the words above but are something else. */
  not?: string[];
  /** Parts of a recipe where it does not work: sugar for a caramel is not honey. */
  notPart?: string[];
  /** Improvised dishes where it does not work, by their template. */
  notMix?: string[];
  /** Any other condition. */
  when?: (p: Place) => boolean;
  /** What the amounts below replace: one cup, one gram, or one piece or clove. */
  per: 'cup' | 'gram' | 'piece';
  /** Only in these categories: an egg lifts a cake but binds a meatball. */
  in?: CategoryId[];
  /** `most`: for how many of the original it still works. Three eggs of potato are not a cake. An empty list: nothing does its work. */
  with: Array<{ parts: Part[]; note: string; most?: number; when?: (p: Place) => boolean }>;
}

const TBSP = 1 / 16;
const TSP = 1 / 48;
const COOKED: CategoryId[] = ['meat', 'soups', 'fish', 'sides'];
const BAKED: CategoryId[] = ['cakes', 'breads'];

const NOT_WHEAT = ['חומוס', 'תירס', 'מצה', 'שקדים', 'אורז', 'אדמה', 'גלוטן', 'קוקוס', 'כוסמת', 'טפיוקה', 'תופח', 'סולת', 'שיפון', 'כוסמין', 'מלא'];
/** Made of plants and called after an animal: what replaces the real one does not replace it. */
const PLANT = ['מהצומח', 'צמחי', 'צמחית', 'טבעוני', 'טבעונית', 'סויה', 'קוקוס', 'שיבולת'];
const DRY = ['יבש', 'יבשה', 'יבשים', 'מיובש', 'מיובשת', 'טחון', 'טחונה'];
/** A cream sets by its fat and its eggs, and does not bake. */
const isCream = (p: Place) => /קרם|מילוי|ציפוי|קצפת|קצף|סירופ/.test(p.part) || /(למילוי|לקרם|לציפוי|לקצפת)/.test(p.name);
/** Whites hold only plain sugar. */
const whipped = (p: Place) => p.near.some(n => /^חלבונ/.test(n));
const isCoat = (p: Place) => p.mix === 'schnitzel' || /ציפוי|לציפוי/.test(`${p.part} ${p.name}`);
const isGround = (p: Place) => !p.near.length || p.near.some(n => /טחון|טחונים|קמח מצה|מגורר/.test(n));
/** A dough that rises by itself, whatever the recipe is filed under. */
const rises = (p: Place) => p.near.some(n => /^שמרים/.test(n));
/** Only flour lets an egg be left out of what is baked. */
const hasFlour = (p: Place) => !p.all.length || p.all.some(n => /^קמח(?! שקדים)/.test(n));

/** Common kitchen ratios. The first rule that fits is the one that is used, so special names come first. */
const RULES: Rule[] = [
  // Pasteurised whites and yolks: also the safe choice where the egg is not cooked.
  { for: ['חלבונים'], per: 'piece', with: [{ parts: [{ name: 'חלבון ביצה נוזלי מפוסטר', cups: 2 * TBSP }], note: 'טוב כשהביצה לא מבושלת. נקצף לאט, בערך פי שניים זמן, עם רבע כפית מיץ לימון לכל חלבון. לא כל מותג נקצף: בודקים באריזה.' }] },
  { for: ['חלמונים'], per: 'piece', with: [{ parts: [{ name: 'חלמון ביצה נוזלי מפוסטר', cups: 1.25 * TBSP }], note: 'טוב במיוחד כשהביצה לא מבושלת.' }] },
  { for: ['סוכר וניל'], per: 'cup', with: [{ parts: [{ name: 'סוכר', cups: 1 }, { name: 'תמצית וניל', cups: 0.4 }], note: 'כפית תמצית במקום כל שקית, ועוד 2 כפיות סוכר.' }] },
  { for: ['תמצית וניל'], per: 'cup', with: [{ parts: [{ name: 'סוכר וניל', cups: 2.5 }], note: 'להפחית אותה כמות מהסוכר שבמתכון.' }] },
  { for: ['ביצים טרופות'], per: 'piece', in: BAKED, with: [
    { parts: [{ name: 'מים', cups: TBSP }, { name: 'דבש', cups: TSP }], note: 'לערבב ולהבריש. המאפה ייצא שחום, אבל פחות מבריק.' },
    { parts: [{ name: 'שמן זית', cups: TBSP }], note: 'להבריש לפני האפייה. צבע עדין, בלי ברק.' }] },
  { for: ['ביצה להברשה', 'ביצה למריחה', 'ביצים להברשה', 'חלמון להברשה'], per: 'piece', with: [{ parts: [{ name: 'שמן זית', cups: TBSP }], note: 'להבריש לפני האפייה. צבע עדין, בלי ברק.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], when: isCream, per: 'piece', in: ['cakes'], with: [{ parts: [{ name: 'ביצה נוזלית מפוסטרת', cups: 3 * TBSP }], note: 'טוב במיוחד כשהביצה לא מבושלת. מקציפים קצת יותר זמן.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], when: p => !isCream(p) && !rises(p) && hasFlour(p) && !p.beaten, per: 'piece', in: ['cakes'], with: [
    { most: 3, parts: [{ name: 'זרעי פשתן טחונים', cups: TBSP }, { name: 'מים', cups: 3 * TBSP }], note: 'לערבב ולחכות 10 דקות, עד שמסמיך. נותן טעם קל של אגוזים.' },
    { most: 3, parts: [{ name: 'רסק תפוחים', cups: 1 / 4 }], note: 'יוצא לח ודחוס יותר. חצי כפית סודה לשתייה בקמח עוזרת לו לתפוח.' },
    { most: 3, parts: [{ name: 'בננה בשלה מעוכה', cups: 1 / 4 }], note: 'מוסיפה מתיקות וטעם של בננה. חצי כפית סודה לשתייה בקמח עוזרת לתפוח.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], when: p => (p.category === 'breads' && hasFlour(p)) || rises(p), per: 'piece', in: BAKED, with: [
    { parts: [{ name: 'מים', cups: 3 * TBSP }, { name: 'שמן', cups: TBSP }], note: 'הבצק יעבוד, אבל ייצא פחות עשיר ופחות צהוב.' }] },
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], when: p => p.mix !== 'soup' && !(/מרק/.test(p.part) && !isGround(p)), per: 'piece', in: ['meat', 'dairy', 'sides', 'fish'], with: [
    { most: 3, parts: [{ name: 'קמח חומוס', cups: 3 * TBSP }, { name: 'מים', cups: 3 * TBSP }], note: 'לערבב לבלילה חלקה. מחזיק היטב, והמרקם דחוס יותר.' },
    { most: 2, when: p => isGround(p) && !isCoat(p) && !['pancake', 'pashtida', 'toast', 'eggpan'].includes(p.mix ?? ''), parts: [{ name: 'תפוח אדמה מגורר וסחוט', cups: 1 / 4 }], note: 'מתאים לקציצות. מחזיק פחות חזק מביצה.' }] },
  // In a pot of soup an egg thickens; in what is shaped for it, it binds.
  { for: ['ביצים'], not: ['קשות', 'מבושלות', 'שליו'], when: isGround, per: 'piece', in: ['soups'], with: [
    { most: 3, parts: [{ name: 'קמח חומוס', cups: 3 * TBSP }, { name: 'מים', cups: 3 * TBSP }], note: 'לערבב לבלילה חלקה. מחזיק היטב, והמרקם דחוס יותר.' },
    { most: 2, parts: [{ name: 'תפוח אדמה מגורר וסחוט', cups: 1 / 4 }], note: 'מתאים לקציצות ולקניידלך. מחזיק פחות חזק מביצה.' }] },

  { for: ['סוכר חום'], per: 'cup', with: [
    { parts: [{ name: 'סוכר לבן', cups: 1 }, { name: 'סילאן', cups: TBSP }], note: 'לערבב יחד. כמעט אותו טעם.' },
    { parts: [{ name: 'סוכר לבן', cups: 1 }], note: 'פחות לח ובלי טעם הקרמל. עוגיות ייצאו פריכות יותר.' }] },
  { for: ['אבקת סוכר'], per: 'cup', with: [
    { parts: [{ name: 'סוכר לבן, טחון דק בבלנדר', cups: 0.6 }], note: 'לטחון עד שנהיה אבקה. בציפוי ייתכן שיישאר מעט גרגירי.' }] },
  { for: ['סוכר'], not: ['וניל', 'מסוכר', 'לקצף'], notPart: ['לקצף'], when: p => !isCream(p) && !whipped(p), per: 'cup', in: BAKED, with: [
    { parts: [{ name: 'סוכר חום', cups: 1 }], note: 'לח יותר, עם טעם קרמל וצבע כהה.' },
    { parts: [{ name: 'דבש', cups: 3 / 4 }], note: 'על כל כוס דבש: ¼ כוס נוזלים פחות, ואם אין נוזלים, 3–4 כפות קמח יותר. תנור נמוך ב-15 מעלות.' }] },
  { for: ['סוכר'], not: ['וניל', 'מסוכר', 'לקצף'], notPart: ['קרמל', 'לקצף'], when: p => !whipped(p), per: 'cup', with: [
    { parts: [{ name: 'דבש', cups: 3 / 4 }], note: 'מתוק יותר ועם טעם משלו. להתחיל בפחות ולטעום.' },
    { parts: [{ name: 'סילאן', cups: 3 / 4 }], note: 'טעם של תמרים וצבע כהה. להתחיל בפחות ולטעום.' }] },
  { for: ['דבש'], per: 'cup', with: [
    { parts: [{ name: 'סילאן', cups: 1 }], note: 'כהה יותר, עם טעם של תמרים.' },
    { parts: [{ name: 'מייפל', cups: 1 }], note: 'נוזלי יותר, ורוטב יסמיך לאט יותר.' },
    { parts: [{ name: 'סוכר', cups: 1.25 }, { name: 'מים', cups: 1 / 4 }], note: 'לערבב עד שהסוכר נמס. מתוק באותה מידה, בלי הטעם של הדבש.' }] },
  { for: ['סילאן'], per: 'cup', with: [{ parts: [{ name: 'דבש', cups: 1 }], note: 'מתוק מעט יותר, ובהיר.' }] },

  { for: ['קמח מצה'], per: 'cup', with: [{ parts: [{ name: 'פירורי לחם', cups: 1 }], note: 'המרקם רך יותר. לא מתאים לפסח.' }] },
  { for: ['פירורי לחם'], per: 'cup', with: [
    { parts: [{ name: 'קמח מצה', cups: 1 }], note: 'סופח יותר נוזלים. לתת לתערובת לנוח 10 דקות.' },
    { parts: [{ name: 'שיבולת שועל דקה', cups: 1 }], note: 'מחזיק טוב, והמרקם רך.' }] },
  { for: ['קמח לחם'], per: 'cup', with: [{ parts: [{ name: 'קמח לבן רגיל', cups: 1 }], note: 'הבצק רך ופחות אלסטי. להתחיל עם מעט פחות מים.' }] },
  { for: ['קמח תופח'], per: 'cup', with: [{ parts: [{ name: 'קמח לבן', cups: 1 }, { name: 'אבקת אפייה', cups: 1.5 * TSP }, { name: 'מלח', cups: 0.25 * TSP }], note: 'לנפות יחד. אבקת אפייה שכתובה במתכון נשארת.' }] },
  { for: ['קמח מלא', 'קמח כוסמין'], per: 'cup', with: [{ parts: [{ name: 'קמח לבן', cups: 1 }], note: 'קליל יותר. להפחית 1–2 כפות נוזלים לכל כוס.' }] },
  { for: ['קמח'], not: NOT_WHEAT, when: isCoat, per: 'cup', in: ['meat', 'fish', 'sides', 'dairy'], with: [{ parts: [{ name: 'קורנפלור', cups: 1 }], note: 'ציפוי דק ופריך. לנער את העודף.' }] },
  { for: ['קמח'], not: NOT_WHEAT, when: p => isCream(p) && (p.cups ?? 1) <= 1, per: 'cup', in: ['cakes'], with: [{ parts: [{ name: 'קורנפלור', cups: 1 / 2 }], note: 'מסמיך חזק יותר, ולכן חצי מהכמות.' }] },
  { for: ['קמח'], not: NOT_WHEAT, per: 'cup', in: BAKED, with: [
    { parts: [{ name: 'קמח כוסמין לבן', cups: 1 }], note: 'מתפורר יותר. להתחיל עם מעט פחות נוזלים, ולא ללוש הרבה. יש בו גלוטן.' },
    { parts: [{ name: 'קמח מלא', cups: 1 }], note: 'כבד יותר. להוסיף 1–2 כפות נוזלים לכל כוס.' }] },
  { for: ['קורנפלור', 'עמילן'], per: 'cup', with: [
    { parts: [{ name: 'קמח תפוחי אדמה', cups: 1 }], note: 'אותה כמות. פריך בציפוי ושקוף ברוטב.' },
    { when: p => !isCoat(p) && (p.cups ?? 1) <= 1 / 4 && !p.all.some(n => /^אבקת אפייה|^שמרים/.test(n)) && !['patties', 'pashtida', 'schnitzel', 'cake'].includes(p.mix ?? ''), parts: [{ name: 'קמח לבן', cups: 2 }], note: 'לבשל עוד 3 דקות, עד שנעלם טעם הקמח. יש בו גלוטן.' }] },
  { for: ['אבקת אפייה'], per: 'cup', with: [{ parts: [{ name: 'סודה לשתייה', cups: 1 / 4 }, { name: 'מיץ לימון', cups: 1 / 2 }], note: 'את הלימון מוסיפים לנוזלים, ומכניסים לתנור מיד.' }] },
  // It softens the skins of the chickpeas, and nothing with an acid in it does that.
  { for: ['סודה לשתייה'], per: 'cup', in: ['spreads', 'soups', 'salads'], when: p => p.all.some(n => /חומוס|שעועית|עדשים|^פול/.test(n)), with: [] },
  { for: ['סודה לשתייה'], per: 'cup', in: ['cakes'], with: [{ parts: [{ name: 'אבקת אפייה', cups: 3 }], note: 'פי שלושה. עוגיות יתפשטו פחות וייצאו בהירות יותר.' }] },
  { for: ['סודה לשתייה'], per: 'cup', with: [{ parts: [{ name: 'אבקת אפייה', cups: 3 }], note: 'פי שלושה. להפחית מעט מלח.' }] },
  { for: ['שמרים יבשים'], per: 'gram', with: [{ parts: [{ name: 'שמרים טריים', grams: 2.5 }], note: 'לפורר לתוך המים הפושרים ולערבב עד שנמסים.' }] },
  { for: ['שמרים טריים', 'שמרים'], not: ['יבשים', 'יבש', 'תזונתיים', 'בצק', 'בירה'], per: 'gram', with: [{ parts: [{ name: 'שמרים יבשים', grams: 0.4 }], note: 'קובייה של 50 גרם היא 2 כפות יבשים. מערבבים אותם עם הקמח.' }] },

  { for: ['חמאה'], not: ['בוטנים', 'קקאו', 'שקדים'], per: 'cup', in: ['sides', 'salads', 'dairy', 'soups', 'fish'], with: [
    { parts: [{ name: 'שמן זית', cups: 3 / 4 }], note: 'לתבשיל ולרוטב. טעם אחר, ובלי חלב.' },
    { parts: [{ name: 'מרגרינה', cups: 1 }], note: 'אותה כמות ומרקם דומה. טעם פחות עשיר.' }] },
  { for: ['חמאה'], not: ['בוטנים', 'קקאו', 'שקדים'], per: 'cup', with: [
    // Oil does not hold crumbs together, and does not set in an icing.
    { when: p => !isCream(p) && !p.near.some(n => /ביסקוויט|^אבקת סוכר/.test(n)), parts: [{ name: 'שמן קנולה', cups: 3 / 4 }], note: 'פרווה. עוגיות ייצאו רכות ופחות פריכות.' },
    { parts: [{ name: 'מרגרינה', cups: 1 }], note: 'אותה כמות ומרקם דומה. טעם פחות עשיר.' }] },
  { for: ['שמן זית'], per: 'cup', with: [{ parts: [{ name: 'שמן קנולה', cups: 1 }], note: 'אותה כמות, טעם ניטרלי.' }] },
  { for: ['שמן'], not: ['טיגון', 'שומשום', 'לאפייה', 'למחבת', 'למשיחה', 'להברשה', 'לצריבה', 'לשימון'], notPart: ['רוטב'], when: p => !isCream(p), per: 'cup', in: ['cakes'], with: [
    { parts: [{ name: 'חמאה מומסת', cups: 1.25 }], note: 'טעם עשיר, ומתקשה יותר כשמתקרר.' },
    { when: p => hasFlour(p) && !rises(p), parts: [{ name: 'שמן', cups: 1 / 2 }, { name: 'רסק תפוחים', cups: 1 / 2 }], note: 'קל יותר ולח. חצי מהשמן נשאר, כי בלעדיו העוגה יוצאת דחוסה.' }] },
  // Bread that was pareve stays so: it is eaten with everything.
  { for: ['שמן'], not: ['טיגון', 'שומשום', 'לאפייה', 'זית', 'למחבת'], notPart: ['רוטב'], per: 'cup', in: ['breads'], with: [
    { when: p => p.dairy, parts: [{ name: 'חמאה מומסת', cups: 1.25 }], note: 'טעם עשיר, ובצק רך יותר.' },
    { parts: [{ name: 'שמן זית', cups: 1 }], note: 'אותה כמות, וטעם מורגש יותר.' }] },

  { for: ['חלב מרוכז', 'חלב ממותק'], per: 'cup', with: [{ parts: [{ name: 'קרם קוקוס מרוכז וממותק', cups: 1 }], note: 'פרווה, עם טעם של קוקוס.' }] },
  { for: ['חלב'], not: ['קוקוס', 'שקדים', 'סויה', 'שוקולד', 'אורז', 'אבקת', 'שיבולת', 'מאודה', 'חמוץ', 'מרוכז', 'מחלב'], when: p => p.near.some(n => /פודינג/.test(n)), per: 'cup', with: [
    { parts: [{ name: 'משקה סויה', cups: 2 / 3 }], note: 'פרווה. עם פודינג אינסטנט הוא מתייצב לאט, ולכן רק שני שלישים מהכמות.' }] },
  { for: ['חלב'], not: ['קוקוס', 'שקדים', 'סויה', 'שוקולד', 'אורז', 'אבקת', 'שיבולת', 'מאודה', 'חמוץ', 'מרוכז', 'מחלב'], per: 'cup', with: [
    { parts: [{ name: 'משקה שיבולת שועל', cups: 1 }], note: 'פרווה, מתוק וסמיך במעט.' },
    { parts: [{ name: 'משקה סויה', cups: 1 }], note: 'פרווה. עדיף לא ממותק.' },
    { parts: [{ name: 'שמנת מתוקה', cups: 1 / 2 }, { name: 'מים', cups: 1 / 2 }], note: 'חצי וחצי. עשיר מעט יותר מחלב.' }] },
  { for: ['רוויון', 'לבן', 'חלב חמוץ'], not: ['קמח', 'סוכר', 'יין', 'פלפל', 'שוקולד', 'אורז', 'כרוב', 'בצל', 'לחם', 'דג', 'גבינה', 'שעועית', 'תירס'], when: p => /^(רוויון|לבן($|,|\s\d)|חלב חמוץ)/.test(p.name), per: 'cup', with: [{ parts: [{ name: 'חלב', cups: 15 / 16 }, { name: 'מיץ לימון', cups: TBSP }], note: 'לערבב ולחכות 5 דקות.' }] },
  { for: ['שמנת חמוצה'], when: p => p.mix === 'soup' || p.all.some(n => /^(ציר|מים|ביצ|גבינ)/.test(n)), per: 'cup', with: [{ parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'קליל וחמצמץ יותר. בבישול: כף קורנפלור לכל כוס, ולא להרתיח.' }] },
  { for: ['שמנת חמוצה'], per: 'cup', with: [{ parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'קליל וחמצמץ יותר.' }] },
  { for: ['שמנת'], not: ['גבינת'], per: 'cup', in: ['sides', 'soups', 'dairy'], with: [
    { parts: [{ name: 'חלב', cups: 3 / 4 }, { name: 'חמאה מומסת', cups: 1 / 4 }], note: 'לבישול בלבד, לא להקצפה. להמיס יחד על אש נמוכה, ולא להרתיח.' },
    { parts: [{ name: 'קרם קוקוס', cups: 1 }], note: 'פרווה, עם טעם קל של קוקוס.' }] },
  { for: ['שמנת'], not: ['גבינת'], per: 'cup', with: [{ parts: [{ name: 'קרם קוקוס', cups: 1 }], note: 'פרווה, עם טעם קל של קוקוס. להקצפה: רק קרם שמן, אחרי לילה במקרר.' }] },
  { for: ['יוגורט'], per: 'cup', with: [{ parts: [{ name: 'שמנת חמוצה', cups: 1 }], note: 'שמנה וסמיכה יותר.' }] },
  { for: ['גבינת ריקוטה', 'ריקוטה'], per: 'cup', with: [{ parts: [{ name: 'קוטג׳, מרוסק חלק', cups: 1 }], note: 'מלוח יותר. לסנן נוזלים ולהפחית מלח.' }] },
  { for: ['קוטג׳'], per: 'cup', with: [{ parts: [{ name: 'גבינה לבנה', cups: 1 }], note: 'חלקה ומלוחה פחות.' }, { parts: [{ name: 'ריקוטה', cups: 1 }], note: 'עדינה ומתוקה מעט יותר. להוסיף קורט מלח.' }] },
  { for: ['גבינת שמנת'], when: p => !isCream(p), per: 'cup', with: [{ parts: [{ name: 'גבינה לבנה 9%, מסוננת', cups: 1 }], note: 'רכה וחמצמצה יותר. לסנן שעה במקרר.' }] },
  { for: ['גבינה לבנה'], per: 'cup', in: ['cakes'], with: [
    { parts: [{ name: 'קוטג׳, מרוסק חלק', cups: 1 }], note: 'לרסק היטב, עד שאין גושים. מלוח מעט יותר.' },
    { parts: [{ name: 'ריקוטה', cups: 1 }], note: 'עדינה וגרגירית יותר.' },
    { parts: [{ name: 'יוגורט סמיך, מסונן לילה', cups: 1 }], note: 'חמצמץ יותר. לא מסונן, המילוי לא מתייצב.' }] },
  { for: ['גבינה לבנה'], per: 'cup', with: [
    { parts: [{ name: 'ריקוטה', cups: 1 }], note: 'עדינה וגרגירית יותר.' },
    { parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'חמצמץ ורטוב יותר. לסנן אם יש נוזלים.' }] },
  { for: ['גבינה צהובה'], per: 'cup', with: [{ parts: [{ name: 'מוצרלה מגוררת', cups: 1 }], note: 'נמתחת יותר ועדינה בטעם. אפשר להוסיף קורט מלח.' }] },
  { for: ['פרמזן'], per: 'cup', with: [{ parts: [{ name: 'גבינה קשה אחרת, מגוררת דק', cups: 1 }], note: 'קשקבל, גרנה או פקורינו. לטעום לפני שממליחים.' }] },
  { for: ['פטה', 'צפתית'], per: 'gram', with: [{ parts: [{ name: 'גבינה בולגרית', grams: 1 }], note: 'אותו משקל. לטעום לפני שממליחים.' }] },
  { for: ['בולגרית'], per: 'gram', with: [{ parts: [{ name: 'גבינת פטה', grams: 1 }], note: 'מלוחה מעט יותר. לטעום לפני שממליחים.' }] },
  { for: ['מוצרלה'], per: 'cup', with: [{ parts: [{ name: 'גבינה צהובה מגוררת', cups: 1 }], note: 'טעם חזק ומלוח יותר, ונמתחת פחות.' }] },
  { for: ['מיונז'], per: 'cup', with: [
    { parts: [{ name: 'טחינה מוכנה', cups: 1 }], note: 'טעם אחר לגמרי, ומתאים לירקות. להוסיף מעט לימון.' },
    { parts: [{ name: 'יוגורט סמיך', cups: 1 }], note: 'קל וחמצמץ.' }] },

  { for: ['מיץ לימון'], per: 'cup', with: [
    { parts: [{ name: 'מיץ ליים', cups: 1 }], note: 'אותה כמות, ריחני יותר.' },
    { when: p => !/cake|pancake/.test(p.mix ?? '') && !p.all.some(n => /^(סוכר|אבקת סוכר)$/.test(n) && p.all.some(m => /^(ביצ|חלבונ|חלמונ|שקדים)/.test(m))), parts: [{ name: 'חומץ', cups: 1 / 2 }], note: 'חד יותר ובלי ריח הלימון. לטעום לפני שמוסיפים.' }] },
  { for: ['חומץ'], per: 'cup', with: [{ parts: [{ name: 'מיץ לימון', cups: 1.5 }], note: 'רענן ופחות חד. להתחיל בחצי ולטעום.' }] },
  { for: ['מיץ תפוזים'], per: 'cup', with: [{ parts: [{ name: 'מיץ קלמנטינות', cups: 1 }], note: 'מתוק יותר. להוסיף מעט לימון.' }] },
  { for: ['לימונים, רק הגרידה', 'גרידת לימון'], per: 'piece', with: [{ parts: [{ name: 'תפוז, רק הגרידה', count: 1 / 2 }], note: 'טעם מתוק ועדין יותר.' }] },
  { for: ['לימונים'], not: ['גרידה', 'גרידת', 'כבוש', 'כבושים'], per: 'piece', with: [
    { parts: [{ name: 'ליים', count: 1.5 }], note: 'קטן וחמוץ יותר.' },
    { when: p => !/פרוס|פלח|רבע/.test(p.name), parts: [{ name: 'מיץ לימון מבקבוק', cups: 3 * TBSP }], note: 'רק למיץ, לא לפרוסות ולא לקליפה.' }] },

  { for: ['ראש שום', 'ראשי שום'], per: 'piece', with: [{ parts: [{ name: 'קוביות שום קפוא', count: 10 }], note: 'בראש אחד יש בערך 10 שיניים.' }] },
  { for: ['שום'], not: ['אבקת', 'כבוש'], per: 'piece', with: [
    { parts: [{ name: 'קוביות שום קפוא', one: 'קובייה אחת של שום קפוא', count: 1 }], note: 'קובייה לכל שן. להוסיף ישר מהמקפיא.' },
    { parts: [{ name: 'אבקת שום', cups: TSP / 8 }], note: 'טעם עדין. לערבב עם התבלינים ולא לטגן לבד, כי היא נשרפת.' }] },
  { for: ['בצל סגול'], per: 'piece', with: [{ parts: [{ name: 'בצלים לבנים', one: 'בצל לבן', count: 1 }], note: 'חריף יותר. להשרות במים קרים 10 דקות.' }] },
  { for: ['בצל'], not: ['ירוק', 'אבקת'], per: 'piece', in: COOKED, with: [
    { parts: [{ name: 'בצלים סגולים', one: 'בצל סגול', count: 1 }], note: 'מתוק מעט יותר, וצובע מעט.' },
    { parts: [{ name: 'כרישות, החלק הלבן', one: 'כרישה, החלק הלבן', count: 1 }], note: 'מתוקה ועדינה. לשטוף היטב בין השכבות.' },
    { most: 1, parts: [{ name: 'אבקת בצל', cups: TBSP }], note: 'נותנת טעם בלי נפח.' }] },
  { for: ['ג׳ינג׳ר מגורר', 'ג׳ינג׳ר טרי'], per: 'cup', with: [{ parts: [{ name: 'ג׳ינג׳ר טחון', cups: 1 / 12 }], note: 'חזק בהרבה מהטרי. להתחיל בפחות.' }] },
  { for: ['פטרוזיליה'], not: [...DRY, 'שורש'], per: 'cup', with: [{ parts: [{ name: 'כוסברה קצוצה', cups: 1 }], note: 'טעם אחר, חזק יותר. לא כולם אוהבים.' }, { parts: [{ name: 'שמיר קצוץ', cups: 1 / 2 }], note: 'טעם דומיננטי, ולכן חצי מהכמות.' }] },
  { for: ['שמיר'], not: DRY, per: 'cup', with: [{ parts: [{ name: 'פטרוזיליה קצוצה', cups: 1 }], note: 'עדינה יותר. מתאימה גם לדגים.' }] },
  { for: ['נענע'], not: DRY, per: 'cup', with: [{ parts: [{ name: 'עלי לימונית', cups: 1 }], note: 'טעם לימוני ועדין.' }] },
  { for: ['תימין יבש', 'רוזמרין יבש', 'אורגנו יבש', 'בזיליקום יבש', 'אורגנו מיובש', 'תימין מיובש'], per: 'cup', with: [{ parts: [{ name: 'אותו תבלין, טרי וקצוץ', cups: 3 }], note: 'פי שלושה. להוסיף לקראת הסוף, כדי שהריח יישאר.' }] },
  // Dry leaves stay dry in a salad.
  { for: ['בזיליקום'], not: DRY, per: 'cup', in: ['salads'], with: [{ parts: [{ name: 'פטרוזיליה קצוצה', cups: 1 }], note: 'טעם אחר, עדין ורענן.' }, { parts: [{ name: 'נענע קצוצה', cups: 1 / 2 }], note: 'טעם חזק, ולכן חצי מהכמות.' }] },
  { for: ['תימין', 'רוזמרין', 'אורגנו', 'בזיליקום'], not: DRY, per: 'cup', with: [{ parts: [{ name: 'אותו תבלין, מיובש', cups: 1 / 3 }], note: 'שליש מהכמות. להוסיף מוקדם, כדי שיתרכך.' }] },
  { for: ['פפריקה מתוקה'], not: ['מעושנת'], per: 'cup', with: [{ parts: [{ name: 'פפריקה מעושנת', cups: 1 / 2 }], note: 'טעם מעושן וחזק, ולכן חצי מהכמות.' }] },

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
    { parts: [{ name: 'פרגיות', grams: 1 }], note: 'עסיסיות יותר. לבשל כמה דקות יותר, עד שאין ורוד במרכז (74°).' },
    { parts: [{ name: 'חזה הודו', grams: 1 }], note: 'מתייבש מהר. לפרוס דק ולבשל עד שאין ורוד במרכז (74°).' },
    { parts: [{ name: 'טופו קשה', grams: 1 }], note: 'בלי בשר. לסחוט היטב, לייבש, ולטגן עד שמזהיב.' }] },
  { for: ['בשר בקר טחון', 'בשר טחון'], per: 'gram', with: [
    { parts: [{ name: 'הודו טחון', grams: 1 }], note: 'רזה יותר. להוסיף כף שמן לכל חצי קילו, ולבשל עד שאין ורוד במרכז (74°).' },
    { parts: [{ name: 'עוף טחון', grams: 1 }], note: 'רך ודביק יותר. לעבוד בידיים רטובות, ולבשל עד שאין ורוד במרכז (74°).' }] },
  { for: ['פילה דג', 'דג לבן'], not: ['טחון'], per: 'gram', with: [{ parts: [{ name: 'פילה של דג אחר, באותו עובי', grams: 1 }], note: 'הזמן הוא לפי העובי: עד שהדג אטום ומתפרק במזלג.' }] },
  { for: ['שוקי עוף'], per: 'piece', with: [{ parts: [{ name: 'ירכיים', one: 'ירך', count: 1 }], note: 'גדולות יותר. לבשל עוד 5–10 דקות, עד שאין ורוד ליד העצם (74°).' }] },
  { for: ['סלמון'], per: 'piece', with: [{ parts: [{ name: 'נתחי פורל', one: 'נתח פורל', count: 1 }], note: 'דק יותר ומוכן מהר. לבדוק כמה דקות קודם.' }] },
  { for: ['דניס'], per: 'piece', with: [{ parts: [{ name: 'לברק שלם', count: 1 }], note: 'אותו גודל ואותו זמן.' }] },

  { for: ['גרגרי חומוס'], not: ['יבשים', 'יבש'], per: 'cup', with: [{ parts: [{ name: 'שעועית לבנה מבושלת', cups: 1 }], note: 'רכה וקרמית יותר.' }] },
  { for: ['עדשים כתומות'], per: 'cup', with: [{ parts: [{ name: 'עדשים ירוקות', cups: 1 }], note: 'לבשל 15–20 דקות יותר. הן לא מתפרקות, ולכן כדאי לטחון חלק מהמרק.' }] },
  { for: ['קוסקוס'], per: 'cup', with: [{ parts: [{ name: 'בורגול דק', cups: 1 }], note: 'לתת לו לספוג מים רותחים 15–20 דקות.' }] },
  { for: ['דלעת'], not: ['גרעיני', 'שמן'], per: 'cup', with: [{ parts: [{ name: 'קוביות בטטה', cups: 1 }], note: 'מתוקה יותר, ומתרככת לאט יותר.' }] },
  { for: ['קישואים'], not: ['מגוררים', 'מגורר'], per: 'piece', with: [{ parts: [{ name: 'קוביות דלעת', cups: 1 }], note: 'מתוקה יותר. להוסיף מוקדם, כי היא מתרככת לאט.' }] },
  { for: ['כרוב סגול'], per: 'cup', with: [{ parts: [{ name: 'כרוב לבן קצוץ דק', cups: 1 }], note: 'רך ועדין יותר, ולא צובע.' }] },
  { for: ['מלפפון'], not: ['חמוץ', 'כבושים', 'כבוש', 'חמוצים', 'במלח'], per: 'piece', with: [{ parts: [{ name: 'קולרבי קטנים', one: 'קולרבי קטן', count: 1 }], note: 'פריך ומתקתק. לקלף היטב.' }] },
  { for: ['עגבניות שרי'], per: 'cup', with: [{ parts: [{ name: 'עגבניות בקוביות', cups: 1 }], note: 'מימיות יותר. להוציא את הגרעינים.' }] },

  // Ground, they are the flour of the cake: pieces do not hold it.
  { for: ['שקדים טחונים', 'קמח שקדים'], per: 'cup', with: [{ parts: [{ name: 'אגוזי לוז טחונים', cups: 1 }], note: 'טעם חזק יותר. טוחנים בלחיצות קצרות, שלא יהפכו לממרח.' }] },
  { for: ['שקדים'], not: ['חלב', 'משקה', 'ממרח'], per: 'cup', with: [
    { parts: [{ name: 'אגוזי לוז קצוצים', cups: 1 }], note: 'נקלים באותו זמן.' },
    { parts: [{ name: 'גרעיני חמנייה', cups: 1 }], note: 'למי שלא אוכל אגוזים. נשרפים מהר, לערבב כל הזמן.' }] },
  { for: ['גרעיני חמנייה'], per: 'cup', with: [{ parts: [{ name: 'גרעיני דלעת', cups: 1 }], note: 'גדולים ופריכים יותר.' }] },
  { for: ['שוקולד צ׳יפס'], per: 'cup', with: [{ parts: [{ name: 'שוקולד מריר קצוץ', cups: 1 }], note: 'נמס יותר, ומשאיר כיסים של שוקולד.' }] },
  { for: ['שוקולד מריר'], per: 'cup', with: [{ parts: [{ name: 'שוקולד חלב קצוץ', cups: 1 }], note: 'מתוק יותר, ומתייצב רך יותר. להפחית מעט סוכר.' }] },
  { for: ['קקאו'], not: ['חמאת', 'פולי', 'ניבס', 'ממרח'], per: 'cup', with: [{ parts: [{ name: 'שוקולד מריר קצוץ', cups: 1.5 }], note: 'להמיס בנוזל החם. על כל 3 כפות קקאו: כף סוכר וכף שומן פחות.' }] },

  // What the recipes of the family's book use.
  { for: ['קמח תירס'], per: 'cup', with: [{ parts: [{ name: 'פולנטה מהירה', cups: 1 }], note: 'מתבשלת מהר. לבדוק אחרי 3–4 דקות.' }] },
  { for: ['קמח'], not: NOT_WHEAT, when: p => (p.cups ?? 0) >= 1, per: 'cup', in: ['dairy', 'soups', 'meat', 'sides', 'fish'], with: [{ parts: [{ name: 'קמח כוסמין לבן', cups: 1 }], note: 'הבצק רך יותר ונקרע בקלות. לא ללוש הרבה. יש בו גלוטן.' }] },
  { for: ['קמח'], not: NOT_WHEAT, notMix: ['patties', 'schnitzel', 'pancake', 'pashtida'], when: p => (p.cups ?? 1) <= 1 / 4 && !p.near.some(n => /טחון|^תפוחי אדמה/.test(n)), per: 'cup', in: ['meat', 'fish', 'soups', 'sides', 'dairy'], with: [{ parts: [{ name: 'קורנפלור', cups: 1 / 2 }], note: 'להסמכת רוטב. להמיס קודם במעט מים קרים.' }] },
  { for: ['אטריות'], not: ['אורז', 'זכוכית', 'שעועית'], per: 'gram', with: [{ parts: [{ name: 'ספגטי דק, שבור', grams: 1 }], note: 'לבשל 2–3 דקות יותר ולבדוק שהוא רך.' }] },
  { for: ['פסטה', 'ספגטי', 'פנה', 'פטוצ׳יני'], not: ['אורז', 'גלוטן', 'מאתמול'], per: 'gram', with: [{ parts: [{ name: 'פסטה בצורה אחרת', grams: 1 }], note: 'לבדוק לפי הזמן שכתוב על האריזה.' }] },
  { for: ['פתיתים'], per: 'cup', with: [{ parts: [{ name: 'פסטה קטנה', cups: 1 }], note: 'מים וזמן לפי האריזה. יש בה גלוטן.' }] },
  { for: ['בורגול'], per: 'cup', with: [{ parts: [{ name: 'קינואה', cups: 1 }], note: 'בלי גלוטן. לשטוף היטב, ולבשל 15 דקות.' }, { parts: [{ name: 'קוסקוס', cups: 1 }], note: 'מוכן בכמה דקות במים רותחים. יש בו גלוטן.' }] },
  { for: ['קינואה'], per: 'cup', with: [{ parts: [{ name: 'בורגול', cups: 1 }], note: 'מים וזמן לפי האריזה. יש בו גלוטן.' }] },
  { for: ['אורז'], not: ['אטריות', 'חומץ', 'קמח', 'מאתמול', 'מבושל', 'חלב', 'משקה', 'דפי', 'ניירות'], per: 'cup', in: ['meat', 'sides'], with: [{ parts: [{ name: 'בורגול גס', cups: 1 }], note: 'מוכן אחרי 12–15 דקות. יש בו גלוטן.' }] },
  // Bread that is soaked into a mixture, and not the bread that holds the filling.
  { for: ['חלה', 'לחם'], not: ['קמח', 'פירורי'], notMix: ['toast'], when: p => p.near.some(n => /טחון/.test(n)), per: 'piece', in: ['meat', 'sides', 'fish'], with: [{ parts: [{ name: 'פירורי לחם', cups: 1 / 3 }], note: 'שליש כוס לכל פרוסה. להוסיף כף מים, כי הם יבשים.' }] },
  { for: ['ביסקוויטים'], per: 'gram', with: [{ parts: [{ name: 'בישקוטים', grams: 1 }], note: 'יש בהם ביצים. סופגים מהר מאוד, וטבילה של שנייה מספיקה.' }] },
  { for: ['מרגרינה'], per: 'cup', with: [
    { when: p => p.dairy || !p.all.some(n => /^שמרים/.test(n)), parts: [{ name: 'חמאה', cups: 1 }], note: 'אותה כמות, וטעם עשיר יותר.' },
    { when: p => !isCream(p), parts: [{ name: 'שמן קנולה', cups: 3 / 4 }], note: 'שלושה רבעים מהכמות. בצק פריך ייצא רך יותר.' },
    { parts: [{ name: 'שמן קוקוס מוצק', cups: 0.8 }], note: 'פרווה. מתקשה היטב בקירור, עם טעם קל של קוקוס.' }] },
  { for: ['שמן'], not: ['זית', 'שומשום', 'חמניות'], per: 'cup', with: [{ parts: [{ name: 'שמן חמניות', cups: 1 }], note: 'אותה כמות, וטעם ניטרלי. מתאים גם לטיגון.' }] },
  { for: ['שום כבוש', 'לימון כבוש'], per: 'cup', with: [{ parts: [{ name: 'חמוצים קצוצים', cups: 1 }], note: 'חמוצים ומלוחים, בלי הריח של הלימון.' }] },
  { for: ['גבינת טוב טעם', 'גבינת חמד'], per: 'gram', with: [{ parts: [{ name: 'גבינה לבנה 9%, מסוננת', grams: 1 }], note: 'פחות מתוקה ורטובה יותר. לסנן היטב ולהוסיף מעט סוכר.' }] },
  { for: ['אשל'], per: 'cup', with: [{ parts: [{ name: 'יוגורט', cups: 1 }], note: 'כמעט אותו דבר.' }] },
  { for: ['גבינה מלוחה'], per: 'gram', with: [{ parts: [{ name: 'גבינה בולגרית', grams: 1 }], note: 'אותה מליחות. עדינה יותר ב-5% שומן.' }] },
  { for: ['יין מתוק'], per: 'cup', with: [{ parts: [{ name: 'מיץ ענבים', cups: 1 }], note: 'בלי אלכוהול. מתוק יותר.' }] },
  { for: ['יין לבן'], per: 'cup', with: [{ parts: [{ name: 'מים', cups: 1 }, { name: 'מיץ לימון', cups: 1 / 8 }], note: 'בלי אלכוהול. נותן חמיצות, אבל פחות עומק.' }] },
  { for: ['קוניאק', 'ברנדי'], per: 'cup', with: [{ parts: [{ name: 'רום', cups: 1 }], note: 'מתוק יותר בריח.' }] },
  { for: ['רום'], per: 'cup', with: [{ parts: [{ name: 'ברנדי', cups: 1 }], note: 'עדין יותר.' }] },
  { for: ['אגוזי מלך'], per: 'cup', with: [{ parts: [{ name: 'פקאן קצוץ', cups: 1 }], note: 'מתוק ורך יותר.' }] },
  { for: ['פקאן'], per: 'cup', with: [{ parts: [{ name: 'אגוזי מלך קצוצים', cups: 1 }], note: 'מרירים מעט.' }] },
  { for: ['צימוקים'], per: 'cup', with: [{ parts: [{ name: 'חמוציות מיובשות', cups: 1 }], note: 'חמצמצות יותר.' }] },
  { for: ['תפוחים'], not: ['אדמה', 'רסק', 'חומץ', 'מיץ', 'חמאת', 'אורז'], per: 'piece', with: [{ parts: [{ name: 'אגסים קשים', one: 'אגס קשה', count: 1 }], note: 'מתוקים ורכים יותר. לבחור אגסים לא בשלים.' }] },
  { for: ['חבושים'], per: 'piece', with: [{ parts: [{ name: 'אגסים קשים', one: 'אגס קשה', count: 1 }], note: 'מתרככים מהר. לבדוק אחרי חצי שעה.' }] },
  { for: ['תפוזים, רק הגרידה'], per: 'piece', with: [{ parts: [{ name: 'לימונים, רק הגרידה', count: 1.5 }], note: 'חמוץ וריחני יותר.' }] },
  { for: ['תפוחי אדמה', 'תפוח אדמה'], not: ['קמח', 'מאתמול', 'מבושלים'], per: 'piece', with: [{ parts: [{ name: 'בטטות', count: 1 }], note: 'מתוקה יותר ומתרככת מהר.' }] },
  { for: ['גזרים'], not: ['מגוררים', 'מגורר'], per: 'piece', in: ['soups', 'meat'], with: [{ parts: [{ name: 'קוביות דלעת', cups: 3 / 4 }], note: 'מתרככת מהר יותר. להוסיף מאוחר יותר.' }] },
  { for: ['חצילים'], per: 'piece', with: [{ parts: [{ name: 'קישואים', count: 2 }], note: 'מימיים יותר. לסנן היטב ולהוסיף תיבול.' }] },
  { for: ['צנונים'], per: 'piece', with: [{ parts: [{ name: 'קולרבי', count: 1 }], note: 'פריך כמוהו, ובלי החריפות.' }] },
  { for: ['בטטות'], per: 'piece', with: [{ parts: [{ name: 'תפוחי אדמה', count: 1.5 }], note: 'פחות מתוקים, ומתרככים באותו זמן בערך.' }] },
  { for: ['כרישות', 'כרישה'], per: 'piece', with: [{ parts: [{ name: 'בצל', count: 1 }], note: 'חריף יותר כשהוא חי, ומתוק אחרי בישול.' }] },
  { for: ['תרד'], per: 'cup', with: [{ parts: [{ name: 'עלי מנגולד קצוצים', cups: 1 }], note: 'צריכים עוד 2–3 דקות.' }] },
  { for: ['אפונה', 'שעועית ירוקה'], not: ['קפואה', 'יבשה'], per: 'cup', with: [{ parts: [{ name: 'אותו ירק, קפוא', cups: 1 }], note: 'לא להפשיר. להוסיף לקראת הסוף.' }] },
  { for: ['כרובית'], per: 'cup', with: [{ parts: [{ name: 'פרחי ברוקולי', cups: 1 }], note: 'מוכן כמה דקות קודם.' }] },
  { for: ['ברוקולי'], per: 'gram', with: [{ parts: [{ name: 'כרובית', grams: 1 }], note: 'אותו זמן בישול, וטעם עדין יותר.' }] },
  { for: ['כרוב'], per: 'cup', in: ['salads'], with: [{ parts: [{ name: 'כרוב סיני קצוץ', cups: 1 }], note: 'רך ומימי יותר. לערבב רק לפני ההגשה.' }] },
  { for: ['גמבות'], per: 'piece', with: [{ parts: [{ name: 'פלפל צהוב', count: 1 }], note: 'מתוק כמוהן.' }] },
  { for: ['פלפל חריף', 'פלפלים חריפים'], not: ['יבש', 'גרוס'], per: 'piece', with: [{ parts: [{ name: 'צ׳ילי גרוס', cups: TSP / 4 }], note: 'רבע כפית לכל פלפל. להתחיל בפחות ולטעום.' }] },
  { for: ['פלפלים ירוקים'], not: ['חריפים', 'חריף', 'צ׳ילי'], per: 'piece', with: [{ parts: [{ name: 'גמבות', count: 1 }], note: 'מתוקות יותר.' }] },
  { for: ['עגבניות'], not: ['פרוסות', 'מיובשות', 'שרי'], notMix: ['tray', 'salad', 'stirfry', 'toast'], per: 'piece', in: ['meat', 'soups'], with: [{ parts: [{ name: 'עגבניות מרוסקות', cups: 1 / 2 }], note: 'חצי כוס לכל עגבנייה. לבשל קצת יותר, עד שמסמיך.' }] },
  { for: ['בצל'], not: ['ירוק', 'אבקת', 'סגול'], per: 'piece', with: [{ parts: [{ name: 'בצלים סגולים', one: 'בצל סגול', count: 1 }], note: 'עדין ומתקתק יותר, וצובע מעט.' }] },
  { for: ['בצל ירוק'], per: 'piece', with: [{ parts: [{ name: 'עירית קצוצה', cups: TBSP }], note: 'כף לכל גבעול. עדינה יותר.' }] },
  { for: ['זיתים'], per: 'cup', with: [{ parts: [{ name: 'צלפים', cups: 1 / 3 }], note: 'מלוחים וחמוצים מאוד. לשטוף, ולא להוסיף מלח לפני שטועמים.' }] },
  { for: ['כוסברה טחונה', 'זרעי כוסברה', 'גרגרי כוסברה'], per: 'cup', with: [{ parts: [{ name: 'כמון', cups: 1 / 2 }], note: 'חזק יותר, ולכן חצי מהכמות.' }] },
  { for: ['כוסברה'], not: ['טחונה', 'זרעי', 'גרגרי'], per: 'cup', with: [{ parts: [{ name: 'פטרוזיליה קצוצה', cups: 1 }], note: 'למי שלא אוהב כוסברה.' }] },
  { for: ['כמון'], per: 'cup', with: [{ parts: [{ name: 'כוסברה טחונה', cups: 1 }], note: 'עדינה ולימונית יותר.' }] },
  { for: ['כורכום'], per: 'cup', with: [{ parts: [{ name: 'קארי', cups: 1 }], note: 'צובע כמוהו, ומוסיף עוד תבלינים.' }] },
  { for: ['פלפל אנגלי'], per: 'cup', with: [{ parts: [{ name: 'קינמון', cups: 1 / 2 }, { name: 'ציפורן טחונה', cups: 1 / 4 }], note: 'הציפורן חזקה מאוד. להתחיל בפחות.' }] },
  { for: ['חרדל'], not: ['גרגירי', 'זרעי', 'אבקת'], per: 'cup', with: [{ parts: [{ name: 'אבקת חרדל', cups: 1 / 3 }, { name: 'מים', cups: 2 / 3 }], note: 'לערבב ולחכות 10 דקות. חריף יותר.' }] },
  { for: ['קטשופ'], per: 'cup', with: [{ parts: [{ name: 'רסק עגבניות', cups: 1 / 2 }, { name: 'סוכר', cups: 1 / 4 }, { name: 'חומץ', cups: 2 * TBSP }, { name: 'מים', cups: 1 / 4 }], note: 'לערבב היטב, ולטעום.' }] },
  { for: ['פפריקה'], not: ['חריפה', 'מעושנת'], per: 'cup', with: [{ parts: [{ name: 'פפריקה מעושנת', cups: 1 / 2 }], note: 'טעם מעושן וחזק, ולכן חצי מהכמות.' }] },
  { for: ['פלפל שחור'], per: 'cup', with: [{ parts: [{ name: 'פלפל לבן', cups: 3 / 4 }], note: 'חד יותר, ולא רואים אותו.' }] },
  { for: ['אריסה'], per: 'cup', with: [{ parts: [{ name: 'סחוג', cups: 2 / 3 }], note: 'חריף יותר, עם כוסברה.' }] },
  { for: ['סחוג'], per: 'cup', with: [{ parts: [{ name: 'אריסה', cups: 1 }], note: 'עדינה ומעושנת יותר.' }] },
  { for: ['קרפיון טחון'], per: 'gram', with: [{ parts: [{ name: 'בורי טחון', grams: 1 }], note: 'פחות עצמות, וטעם עדין יותר.' }] },
  { for: ['בקלה'], per: 'gram', with: [{ parts: [{ name: 'אמנון טחון', grams: 1 }], note: 'רטוב יותר. לסחוט מעט לפני שמערבבים.' }] },
  { for: ['קופסאות טונה'], per: 'piece', in: ['fish'], with: [{ parts: [{ name: 'פילטים של אמנון', one: 'פילה אמנון', count: 1 }], note: 'כמו חריימי עם דג טרי: לבשל 12–15 דקות, עד שהדג לבן ואטום.' }] },
  { for: ['קופסאות טונה'], per: 'piece', with: [{ parts: [{ name: 'קופסאות סרדינים', one: 'קופסת סרדינים', count: 1 }], note: 'טעם חזק יותר. לסנן היטב.' }] },
  { for: ['פרגיות'], per: 'gram', with: [{ parts: [{ name: 'חזה עוף', grams: 1 }], note: 'מתייבש מהר. לבשל עד שאין ורוד במרכז (74°), ולא יותר.' }] },
  { for: ['בשר בקר'], not: ['טחון'], per: 'gram', with: [{ parts: [{ name: 'שריר בקר', grams: 1 }], note: 'צריך עוד כשעה בישול, ויוצא רך מאוד.' }] },
];

/** The amount of an ingredient in the measure that a rule counts in; null when it cannot be told. */
function measure(i: Ingredient, scale: number, per: Rule['per']): number | null {
  const n = i.amount * scale;
  const cups = i.unit === 'cup' ? n : i.unit === 'tbsp' ? n * TBSP : i.unit === 'tsp' ? n * TSP : i.unit === 'ml' ? n / 240 : null;
  const weight = cupWeight(i.name);
  // An egg is whole; half an onion is an amount like any other.
  if (per === 'piece') return i.unit !== 'piece' && i.unit !== 'clove' ? null : i.unit === 'clove' || mentions(i.name, 'ביצים') ? Math.max(1, Math.round(n)) : Math.max(0.5, Math.round(n * 2) / 2);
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

type For = Pick<Recipe, 'category' | 'kosher'> & Partial<Pick<Recipe, 'parts' | 'steps' | 'id' | 'root'>>;

/** What can be used in place of an ingredient, with amounts for this scale. Empty when nothing is known to work. */
export function substitutesFor(i: Ingredient, recipe: For, scale: number): Substitute[] {
  const { meat, dairy } = kindOf(recipe), fish = Boolean(recipe.parts?.some(p => p.ingredients.some(x => breaksDiet(x.name, ['fish']))));
  // Many do not eat fish with milk, so it is not for the app to put them together.
  // Milk never comes into a dish with meat, nor meat into a dish with milk, wherever the suggestion is from.
  return known(i, recipe, scale)
    .filter(s => !(s.parts[0]?.name.startsWith('תפוח אדמה מגורר') && recipe.parts?.some(p => p.ingredients.some(x => mentions(x.name, 'תפוחי אדמה')))))
    .filter(s => !s.parts.some(p => spoils(i.name, p.name)))
    .filter(s => !((meat || (fish && !dairy)) && s.parts.some(p => isDairy(p.name))) && !(dairy && s.parts.some(p => isMeat(p.name))))
    .map(s => ({ ...s, makesDairy: !dairy && s.parts.some(p => isDairy(p.name)), ...(already(s.parts[0]!, i, recipe) && { note: `כבר יש במתכון, פשוט מוסיפים ממנו. ${s.note}`, last: true }) }))
    .sort((a, b) => Number('last' in a) - Number('last' in b));
}

/** What somebody took care to buy without gluten or without milk is not replaced by a thing that has it. */
const spoils = (from: string, to: string) => (/קמח|פירורי|לחם|גלוטן/.test(from) && !breaksDiet(from, ['gluten']) && breaksDiet(to, ['gluten']))
  || (/תחליף|פרוו?ה|טבעוני|צמחי|^מחלב|^(חלב|יוגורט|שמנת|גבינת) (שקדים|סויה|קוקוס|קשיו|אורז|שיבולת)/.test(from) && !isDairy(from) && isDairy(to));
/** Whether what is offered is in the dish as it is: pumpkin for the courgette of a dish with pumpkin. */
function already(to: Ingredient, from: Ingredient, recipe: For): boolean {
  const id = stockIdOf(to.name);
  return Boolean(id) && !stockItem(id!)?.basic && id !== 'water' && id !== stockIdOf(from.name) && Boolean(recipe.parts?.some(p => p.ingredients.some(x => x.id !== from.id && stockIdOf(x.name) === id)));
}

/** "מקציפים ביצים וסוכר עד שהתערובת בהירה". Butter and sugar that are beaten are another thing: there the eggs only join. */
const isBeaten = (id: string, recipe: For) => Boolean(recipe.steps?.some(s => { const all = `${s.verb} ${s.detailed ?? s.short}`; return all.split(/[.!?]\s*/).some(t => t.includes(`{${id}`) && /קציפ|קצף|קצפ|תפיחה|בהיר/.test(t) && !/חמאה|מרגרינה/.test(t.replace(/\{[^}]*\}/g, m => recipe.parts?.flatMap(p => p.ingredients).find(x => m.startsWith(`{${x.id}`))?.name ?? ''))); }));

function known(i: Ingredient, recipe: For, scale: number): Array<Omit<Substitute, 'makesDairy'>> {
  if (i.substitutes?.length) return i.substitutes.map((s, k) => ({ parts: [asIngredient(s.name, s.amount * scale, s.unit, k)], note: s.note }));
  const own = recipe.parts?.find(p => p.ingredients.some(x => x.id === i.id)), part = own?.name ?? '';
  // A mix that was saved under a name of its own is still that mix.
  const mix = /^mix-([a-z]+)--/.exec(recipe.id ? rootOf({ id: recipe.id, root: recipe.root }) : '')?.[1];
  const place: Place = { name: i.name, part, near: own?.ingredients.map(x => x.name) ?? [], all: recipe.parts?.flatMap(p => p.ingredients.map(x => x.name)) ?? [], mix, category: recipe.category, cups: measure(i, 1, 'cup'), dairy: kindOf(recipe).dairy, beaten: isBeaten(i.id, recipe) };
  const plant = PLANT.filter(w => mentions(i.name, w));
  // What is said after its name is about it, and is not it: "מלח, ועוד למי הפסטה", "6 ביצים + ביצה להברשה".
  const main = i.name.split(/[,(+]|\sאו\s/)[0]!.trim() || i.name;
  if (/^(מים|מחמצת|אינסטנט(?! פודינג וניל))(\s|$)/.test(main)) return [];
  const says = (n: string) => mentions(n.includes(',') || /להברשה|למריחה/.test(n) ? i.name : main, n);
  for (const rule of RULES) {
    // The oil of a tin of tuna, or of a paprika, is not oil that is poured.
    if ((rule.for as readonly string[]).includes('שמן') && !/(^|\s)שמן/.test(i.name)) continue;
    if (rule.notPart?.some(w => part.includes(w)) || rule.notMix?.some(t => t === mix)) continue;
    if (rule.in && !rule.in.includes(recipe.category)) continue;
    if (plant.length && !rule.for.some(f => plant.some(w => f.includes(w)))) continue;
    // Flour of lentils is not lentils, salt for the salmon is not salmon, and eggs that are divided are still whole eggs.
    if (/^(קמח|מלח)(\s|$)/.test(main) && !rule.for.some(n => n.startsWith(main.split(' ')[0]!))) continue;
    if (/^ביצ/.test(main) && rule.for.some(n => /^(חלבונ|חלמונים)/.test(n))) continue;
    if (!rule.for.some(says) || rule.not?.some(n => mentions(i.name, n))) continue;
    if (rule.when && !rule.when(place)) continue;
    if (!rule.with.length) return [];
    const n = measure({ ...i, name: main }, scale, rule.per);
    if (n === null) continue;
    // Counted as the recipe is written: twice the pan has twice the eggs, and is no harder to replace.
    const fits = rule.with.filter(s => (s.most === undefined || i.amount <= s.most) && (!s.when || s.when(place)));
    if (!fits.length) continue;
    return fits.map(s => ({
      parts: s.parts.map((p, k) => {
        // What was weighed is weighed again.
        const heavy = 'cups' in p && i.unit === 'gram' && p.cups >= 1 / 8 ? cupWeight(p.name) : null;
        if ('cups' in p && heavy) { const g = p.cups * n * heavy, by = g >= 100 ? 10 : g >= 10 ? 5 : 0.5; return asIngredient(p.name, Math.max(by, Math.round(g / by) * by), 'gram', k); }
        if ('cups' in p) { const v = volume(p.cups * n); return asIngredient(p.name, v.amount, v.unit, k); }
        // And what was measured in cups is measured in cups.
        const light = 'grams' in p && i.unit === 'cup' ? cupWeight(p.name) : null;
        if ('grams' in p) return light ? asIngredient(p.name, Math.max(0.25, Math.round(((p.grams * n) / light) * 4) / 4), 'cup', k) : asIngredient(p.name, p.grams * n, 'gram', k);
        return { ...asIngredient(p.name, p.count * n, p.unit ?? 'piece', k), ...(p.one && { singular: p.one }) };
      }),
      note: s.note,
    }));
  }
  return [];
}
