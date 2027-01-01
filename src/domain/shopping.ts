import { grown, isolate, scaleIngredient, toFraction } from './amounts';
import { breaksDiet, type DietId } from './diet';
import { cupWeight } from './pantry';
import type { Ingredient, Recipe } from './recipe';
import { mentions } from './search';
import { SHELVES, stockIdOf, WATER } from './stock';

/**
 * From what recipes ask for to what is bought: "בצל קצוץ" and "בצלים ברבעים" are onions, cloves are heads of garlic,
 * and the yolks and the whites of one cake are the same eggs.
 */

export const DEPARTMENTS = [
  { id: 'greens', name: 'ירקות ופירות' },
  { id: 'dairy', name: 'ביצים וחלב' },
  { id: 'meat', name: 'בשר, עוף ודגים' },
  { id: 'bread', name: 'לחם' },
  { id: 'dry', name: 'יבשים וקופסאות' },
  { id: 'baking', name: 'לאפייה' },
  { id: 'sauces', name: 'שמן, רטבים ותבלינים' },
  { id: 'drinks', name: 'יין ומשקאות' },
  { id: 'other', name: 'עוד' },
] as const;
export type DepartmentId = (typeof DEPARTMENTS)[number]['id'];

/** How a thing is bought, and so how its amounts from different recipes are added up. */
type Sold =
  /** In whole ones. `each` is the weight of one, and `piece` the weight of one as recipes count it, when that is something smaller. */
  | { as: 'count'; each: number; piece?: number; word?: readonly [one: string, many: string]; /** What a part of one is called: 4 cloves, and not a third of a head. */ parts?: { of: number; word: readonly [one: string, many: string] } }
  | { as: 'weight'; piece?: number }
  | { as: 'volume' }
  /** So little of it is used that weighing says nothing: a jar of cumin. */
  | { as: 'spoons' }
  /** Nothing is known about it: every kind of amount is kept as it is. */
  | { as: 'any' };

interface Good { key: string; name: string; one?: string; department: DepartmentId; stock: string | null; sold: Sold }

const count = (each: number, piece?: number, word?: readonly [string, string]): Sold => ({ as: 'count', each, piece, word });
const weight = (piece?: number): Sold => ({ as: 'weight', piece });
const VOLUME: Sold = { as: 'volume' }, SPOONS: Sold = { as: 'spoons' }, ANY: Sold = { as: 'any' };
const BUNCH = count(30, undefined, ['צרור', 'צרורות']);
const SACHET = count(10, undefined, ['שקית', 'שקיות']);

/** Things that the shelves at home keep together, or do not know, and that are bought apart. The first that fits wins. `stock` only where having it at home answers it. */
const SPECIAL: Array<{ words: string[]; /** Where one of the words is also said about other things. */ is?: RegExp; name: string; one?: string; department: DepartmentId; stock?: string; sold: Sold }> = [
  { words: ['לימון כבוש'], name: 'לימון כבוש', department: 'sauces', sold: SPOONS },
  { words: ['ביצי דגים'], name: 'ביצי דגים', department: 'meat', sold: weight() },
  { words: ['פודינג שוקולד'], name: 'אינסטנט פודינג שוקולד', department: 'baking', sold: count(80, undefined, ['חבילה', 'חבילות']) },
  { words: ['גלידת', 'גלידה'], name: 'גלידה', department: 'dairy', sold: ANY },
  { words: ['שאלוט'], name: 'בצלי שאלוט', department: 'greens', stock: 'onion', sold: ANY },
  { words: ['בצלי פנינה'], name: 'בצלי פנינה', department: 'greens', stock: 'onion', sold: ANY },
  { words: ['פורטובלו'], name: 'פטריות פורטובלו', department: 'greens', stock: 'mushrooms', sold: ANY },
  { words: ['מלח לימון'], name: 'מלח לימון', department: 'baking', sold: SPOONS },
  { words: ['פודינג ריבת'], name: 'אינסטנט פודינג ריבת חלב', department: 'baking', sold: count(80, undefined, ['חבילה', 'חבילות']) },
  { words: ['פודינג'], name: 'אינסטנט פודינג וניל', department: 'baking', sold: count(80, undefined, ['חבילה', 'חבילות']) },
  { words: ['סוכר וניל'], name: 'סוכר וניל', department: 'baking', stock: 'vanilla', sold: SACHET },
  { words: ['תמצית וניל', 'וניל'], name: 'תמצית וניל', department: 'baking', stock: 'vanilla', sold: SPOONS },
  { words: ['שמן שומשום'], name: 'שמן שומשום', department: 'sauces', sold: SPOONS },
  { words: ['קוקוס אמינוס'], name: 'רוטב קוקוס אמינוס', department: 'sauces', sold: SPOONS },
  { words: ['אדממה'], name: 'אדממה קלופה', department: 'dry', sold: weight() },
  { words: ['פפריקה חריפה'], name: 'פפריקה חריפה', department: 'sauces', stock: 'paprika', sold: SPOONS },
  { words: ['פפריקה מעושנת'], name: 'פפריקה מעושנת', department: 'sauces', sold: SPOONS },
  { words: ['חומץ בלסמי'], name: 'חומץ בלסמי', department: 'sauces', sold: SPOONS },
  { words: ['פלפל לבן'], name: 'פלפל לבן', department: 'sauces', sold: SPOONS },
  { words: ['חלבה'], name: 'חלבה', department: 'dry', sold: weight() },
  { words: ['פפריקה'], name: 'פפריקה מתוקה', department: 'sauces', stock: 'paprika', sold: SPOONS },
  { words: ['תרד קפוא'], name: 'תרד קפוא', department: 'greens', stock: 'spinach', sold: count(500, undefined, ['חבילה', 'חבילות']) },
  { words: ['מיץ תפוזים'], name: 'מיץ תפוזים', department: 'drinks', sold: VOLUME },
  { words: ['כרוב סגול'], name: 'כרוב סגול', department: 'greens', sold: count(1000) },
  { words: ['בצל סגול', 'בצלים סגולים'], name: 'בצלים סגולים', one: 'בצל סגול', department: 'greens', sold: count(110) },
  { words: ['עגבניות שרי'], name: 'עגבניות שרי', department: 'greens', sold: weight(12) },
  { words: ['פלפל ירוק חריף', 'פלפלים ירוקים חריפים'], name: 'פלפלים חריפים', one: 'פלפל חריף', department: 'greens', stock: 'hotpepper', sold: count(20) },
  { words: ['ג׳ינג׳ר טחון', 'אבקת ג׳ינג׳ר'], name: 'ג׳ינג׳ר טחון', department: 'sauces', sold: SPOONS },
  { words: ['תימין טרי', 'ענפי תימין', 'עלי תימין'], name: 'תימין טרי', department: 'greens', stock: 'thyme', sold: BUNCH },
  { words: ['רוזמרין טרי', 'ענף רוזמרין', 'ענפי רוזמרין'], name: 'רוזמרין טרי', department: 'greens', stock: 'rosemary', sold: BUNCH },
  { words: ['אורגנו טרי'], name: 'אורגנו טרי', department: 'greens', stock: 'oregano', sold: BUNCH },
  { words: ['שמן אבוקדו'], name: 'שמן אבוקדו', department: 'sauces', sold: VOLUME },
  { words: ['מלח סלרי'], name: 'מלח סלרי', department: 'sauces', sold: SPOONS },
  { words: ['קמח חלה'], name: 'קמח לחם', department: 'baking', stock: 'flour', sold: weight() },
  { words: ['קרם חזרת'], name: 'קרם חזרת', department: 'sauces', sold: SPOONS },
  { words: ['ליקר קפה'], name: 'ליקר קפה', department: 'drinks', sold: SPOONS },
  { words: ['פלפלים ירוקים', 'פלפל ירוק'], is: /^פלפל(ים)? ירוק/, name: 'פלפלים ירוקים', one: 'פלפל ירוק', department: 'greens', sold: count(150) },
  { words: ['שורש סלרי', 'ראש סלרי'], name: 'שורש סלרי', department: 'greens', sold: count(500) },
  { words: ['שורש פטרוזיליה', 'שורשי פטרוזיליה'], name: 'שורש פטרוזיליה', department: 'greens', sold: count(80) },
  { words: ['שאלוט'], name: 'בצלי שאלוט', department: 'greens', sold: count(30) },
  { words: ['לאבנה', 'לבנה'], is: /^(גבינת )?לא?בנה(?![א-ת])/, name: 'לאבנה', department: 'dairy', sold: weight() },
  { words: ['סלרי', 'כרפס'], name: 'סלרי', department: 'greens', sold: count(40, undefined, ['גבעול', 'גבעולים']) },
  { words: ['סלק'], name: 'סלק', department: 'greens', sold: weight(170) },
  { words: ['צנון', 'צנונים'], name: 'צנונים', one: 'צנון', department: 'greens', sold: count(115) },
  { words: ['חבוש', 'חבושים'], name: 'חבושים', one: 'חבוש', department: 'greens', sold: count(200) },
  { words: ['אבוקדו'], name: 'אבוקדו', department: 'greens', sold: count(180) },
  { words: ['חזרת'], name: 'חזרת', department: 'greens', sold: weight() },
  { words: ['קמח לחם'], name: 'קמח לחם', department: 'baking', stock: 'flour', sold: weight() },
  { words: ['קמח תירס'], name: 'קמח תירס', department: 'baking', sold: weight() },
  { words: ['קמח מלא'], is: /^קמח(?! כוסמין| שיפון)/, name: 'קמח מלא', department: 'baking', sold: weight() },
  { words: ['שמרים טריים'], name: 'שמרים טריים', department: 'baking', sold: weight() },
  { words: ['סוכרזית'], name: 'סוכרזית', department: 'baking', sold: count(1, undefined, ['טבלייה', 'טבליות']) },
  { words: ['מרגרינה'], name: 'מרגרינה', department: 'dairy', sold: weight() },
  { words: ['פרוסות חלה', 'חלה'], name: 'חלה', department: 'bread', sold: count(30, undefined, ['פרוסה', 'פרוסות']) },
  { words: ['פרוסות לחם'], name: 'לחם', department: 'bread', sold: count(30, undefined, ['פרוסה', 'פרוסות']) },
  { words: ['קפה'], name: 'נס קפה', department: 'dry', sold: SPOONS },
  { words: ['מקלות קינמון'], name: 'מקלות קינמון', department: 'sauces', sold: count(5) },
  { words: ['עלי דפנה'], name: 'עלי דפנה', department: 'sauces', sold: count(1) },
  { words: ['פלפל אנגלי'], name: 'פלפל אנגלי', department: 'sauces', sold: count(1, undefined, ['גרגיר', 'גרגירים']) },
  { words: ['חומוס יבש', 'חומוס יבשים'], name: 'גרגרי חומוס יבשים', department: 'dry', sold: weight() },
  { words: ['קופסאות טונה', 'קופסת טונה', 'טונה בשמן', 'טונה במים', 'טונה מסוננת', 'טונה משומרת'], name: 'טונה', department: 'dry', stock: 'tuna', sold: count(160, undefined, ['קופסה', 'קופסאות']) },
];

/** What the shelves keep under one name, and how it is bought. Those that are missing here are told apart by their own names. */
const BY_STOCK: Record<string, { name?: string; one?: string; sold: Sold }> = {
  onion: { name: 'בצלים', one: 'בצל', sold: count(110) },
  garlic: { name: 'שום', sold: { as: 'count', each: 60, word: ['ראש', 'ראשים'], parts: { of: 12, word: ['שן', 'שיניים'] } } },
  tomato: { name: 'עגבניות', one: 'עגבנייה', sold: count(120) },
  cucumber: { name: 'מלפפונים', one: 'מלפפון', sold: count(110) },
  pepper: { name: 'פלפלים', one: 'פלפל', sold: count(150) },
  hotpepper: { name: 'פלפלים חריפים', one: 'פלפל חריף', sold: count(20) },
  carrot: { name: 'גזרים', one: 'גזר', sold: count(90) },
  potato: { name: 'תפוחי אדמה', one: 'תפוח אדמה', sold: count(170) },
  sweetpotato: { name: 'בטטות', one: 'בטטה', sold: count(250) },
  zucchini: { name: 'קישואים', one: 'קישוא', sold: count(170) },
  eggplant: { name: 'חצילים', one: 'חציל', sold: count(350) },
  cabbage: { name: 'כרוב', sold: count(1000) },
  cauliflower: { name: 'כרובית', sold: count(700) },
  lettuce: { name: 'חסה', sold: count(400) },
  pumpkin: { sold: weight() }, broccoli: { sold: weight(350) }, peas: { sold: weight() }, corn: { sold: weight() },
  mushrooms: { sold: weight(15) },
  springonion: { sold: count(96, 12, ['צרור', 'צרורות']) },
  ginger: { name: 'שורש ג׳ינג׳ר', sold: count(50) },
  lemon: { name: 'לימונים', one: 'לימון', sold: count(45, 45) },
  parsley: { sold: BUNCH }, coriander: { sold: BUNCH }, dill: { sold: BUNCH }, mint: { sold: BUNCH }, basil: { sold: BUNCH },
  leek: { name: 'כרישות', one: 'כרישה', sold: count(150) },
  apple: { name: 'תפוחים', one: 'תפוח', sold: count(180) },
  banana: { name: 'בננות', one: 'בננה', sold: count(120) },
  orange: { name: 'תפוזים', one: 'תפוז', sold: count(180) },
  salmon: { sold: weight(180) },
  eggs: { name: 'ביצים', one: 'ביצה', sold: count(55, 55) },
  milk: { sold: VOLUME }, cream: { sold: VOLUME }, coconutmilk: { sold: VOLUME },
  butter: { sold: weight() }, cottage: { sold: weight() }, yellowcheese: { sold: weight() }, mozzarella: { sold: weight() }, parmesan: { sold: weight() }, feta: { sold: weight() },
  ricotta: { sold: weight() }, yogurt: { sold: weight() }, sourcream: { sold: weight() },
  rice: { sold: weight() }, lasagna: { sold: weight() }, couscous: { sold: weight() }, bulgur: { sold: weight() }, ptitim: { sold: weight() }, quinoa: { sold: weight() }, greenbeans: { sold: weight() }, redlentils: { sold: weight() },
  chickpeas: { name: 'גרגרי חומוס מבושלים או מקופסה', sold: weight() },
  tomatopaste: { sold: weight() }, breadcrumbs: { sold: weight() }, matzomeal: { sold: weight() }, cornflakes: { sold: weight() }, groundalmonds: { sold: weight() }, oats: { sold: weight() }, almonds: { sold: weight() }, sesame: { sold: weight() },
  flour: { sold: weight() }, sugar: { sold: weight() }, brownsugar: { sold: weight() }, icingsugar: { sold: weight() },
  bakingpowder: { sold: SACHET }, yeast: { name: 'שמרים יבשים', sold: weight() }, cocoa: { sold: weight() }, cornflour: { sold: weight() }, coconut: { sold: weight() },
  oil: { sold: VOLUME }, oliveoil: { sold: VOLUME },
  bakingsoda: { sold: SPOONS }, salt: { sold: SPOONS }, blackpepper: { sold: SPOONS }, soy: { sold: SPOONS }, honey: { sold: SPOONS }, silan: { sold: SPOONS }, tahini: { name: 'טחינה גולמית', sold: weight() },
  vinegar: { sold: SPOONS }, mustard: { sold: SPOONS }, mayo: { sold: SPOONS }, chilisauce: { name: 'רוטב צ׳ילי מתוק', sold: SPOONS }, olives: { sold: weight() }, chiliflakes: { sold: SPOONS },
  cumin: { sold: SPOONS }, turmeric: { sold: SPOONS }, curry: { sold: SPOONS }, cinnamon: { sold: SPOONS }, thyme: { sold: SPOONS }, rosemary: { sold: SPOONS }, oregano: { sold: SPOONS },
};

/** Told apart by their own names, but bought by weight all the same: walnuts and pecans, ground beef and ground turkey. */
const WEIGHED = new Set(['fish', 'ground', 'beef', 'chickenbreast', 'chickenparts', 'whitecheese', 'nuts', 'seeds', 'raisins', 'berries', 'chocolate', 'pasta', 'lentils', 'beans', 'crushedtomatoes', 'tofu', 'spinach']);

const SHELF_DEPARTMENT: Record<string, DepartmentId> = { vegetables: 'greens', herbs: 'greens', protein: 'meat', dairy: 'dairy', dry: 'dry', baking: 'baking', sauces: 'sauces' };
const DEPARTMENT_OF = new Map(SHELVES.flatMap(s => s.items.map(i => [i.id, i.id === 'bread' ? 'bread' : SHELF_DEPARTMENT[s.id]!] as const)));
/** For names that no shelf has. */
const GUESS: Array<[DepartmentId, RegExp]> = [
  // What is told by its first word, whatever stands after it.
  ['baking', /^(קמח|עמילן|תמצית|אבקת (ביצים|חלבון|חלב)|מי (ורד|זהר)|שוקולית|קורנסטר)/],
  ['sauces', /^(שמן|תבלין|גריל עוף|רוטב|חומץ|קטשופ|ציר|סירופ|ריבת|מירין|מחלב|קובי(י)?(ת|ות) מרק|אבקת (מרק|פטריות|שום|בצל)|שומר טחון|ממרח (חרדל|שוקולד|אגוז|נוטלה)|נוטלה|שוקולד השחר|זרעי (שומר|כמון|כוסברה|חרדל)|גרגרי (חרדל|כוסברה|חילבה|פלפל)|פלפל (קאיין|ורוד|סצ׳ואן|לבן|שאטה|צ׳ומה)|מלח)(\s|$)|(פטרוזיליה|כוסברה|שמיר|נענע|בזיליקום|שום|בצל).*(יבש|גבישי|פריך)/],
  ['drinks', /(?<![א-ת])יין|קוניאק|ברנדי|(^|\s)רום($|\s)|ויסקי|כוהל|וודקה|ליקר|(?<!שמרי )בירה|מיץ|סודה|קולה|(?<!חלב )משקה|^מי קוקוס|ערק|מרסלה|סאקה|אמרטו|ספרייט/],
  ['meat', /^(נקניק|פסטרמ|שניצל(?!.*תירס)|המבורגר|קבב|כבד|חזה|כתף|לחי|פילה|קציצות|קורקבנ|גרון|גרונות|עצמות|מח עצם)|סינטה|שייטל|ו?וייסבראטן|אוסו|פיקניה|ריב איי|שור($|\s)|עגל|(?<![א-ת])טלה|פולק|אצבעות דגים|דג מלוח|(^|\s)(קוד|פרידה)$|קורנביף|צ׳וריסו|מרגז|קבנוס|בייקון|סלמי|פסטרמ|רוסטביף|המבורגר|שמאלץ|הרינג|מטיאס|לקרדה|איקרה|קוויאר|סורימי|גפילטע|פלמידה|מקרל|נסיכה|ברבוני|גומבר|אינטיאס/],
  ['dairy', /^(לבנה|לאבנה|קפיר|רוויון|אשל|גיל|קצפת|קרם פרש|מסקרפונה|חלומי|צפתית|בוראטה|גהי|חמאת עי?זים|לבן|קרם לבן|גאודה|אמנטל|קשקבל|עמק|אדם|ברי|דני|פרומעז|פנטה)(\s|׳|$)|^גבינת|פקורינו|פרמי?ג׳|פדנו|גרוייר|פרובולונה|רוקפור|גורגונזולה|קממבר|פילדלפיה|פטיסייר/],
  ['bread', /^(צ׳יאבטה|ציאבטה|פוקא?צ׳ה|לאפ(ה|ות)|קרואסון|באגל|בייגל)/],
  ['meat', /^לבבות(?! (ארטישוק|דקל|חסה))/],
  ['dry', /קשיו|קאשיו|פיסטוק|בוטנים|צנובר|מקדמיה|במבה|פופקורן|סולת|סמולינה|סובין|קוו?אקר|שבולת|דוחן|אמרנט|פריקה|שעורה|(?<!קמח |גלוטן |נבט )חיטה|אפונה יבשה|פצפוצי|(לבבות|לב) (ארטישוק|דקל)|חלווה|אקווה פאבה|פולנטה|טפיוקה|(^|\s)(פול|לוביה|מש|תורמוס)($|\s)|פתי ?בר|בסקוויט|בישקוט|וופל|לוטוס|או?רא?יאו|אוראו|רביולי|ניוקי|טורטליני|קנלוני|סובה|אודון|תמר(?!ינדי|י$)|מיובש|חמוצים|מלפפו(ן|נים) חמו|קימצ׳י|נורי|אצ(ו?ת)|חמאת (בוטנים|קשיו|שקדים|אגוזים)|סרדינים|אנשובי|עלי גפן|רסק תפוחים|פתיתי סויה|קוביות סויה|דולצ׳ה|פריכיות|דפי|ניירות|קרוטונים|ערמונים/],
  ['baking', /ג׳לטין|אגר|פקטין|קסנטן|סוכרלוז|סטיביה|אריתריטול|ממתיק|קרם טרטר|צבע מאכל|מרציפן|גלוקוזה|מחמצת|שאור|משפר אפי|נבט חיטה|שמרי בירה|תמצית|מי (ורד|זהר)|קדאיף|עלי (פילו|סיגר|אגרול)|גלוטן|פודינ|פשתן|צ׳יה|לציטין|נוגט|פרלינה|קרוקנט|פסיליום/],
  ['sauces', /קימל|סומק|סומאק|גרא?ם מסאלה|חוואיג|אניס|זעפרן|כרכום|חילבה|דפנה|קצח|(^|\s)פרג($|\s)|חריסה|הריסה|טבסקו|סריראצ|עמבה|צלפים|רכז רימונים|תמרינדי|אגבה|סילן|בלסמי|וואסאבי|מיסו|פסטו|צ׳ימיצ|גומסיו|דוקה|צ׳ילי (יבש|גרוס)/],
  ['greens', /קייל|(פאק|בוק) צ׳וי|רוקט|ארוגולה|אנדיב|עולש|עירית|מרווה|טרגון|לואיזה|לימונית|מנטה|נעניעה|בזיל($|\s)|(^|\s)לוף|פראסה|כרוב ניצנים|אפונת שלג|במיה|אספרגוס|דייקון|קולרבי|צנוני|עלי בייבי|ליים|קלמנטינ|אשכולית|פומלה|דובדב|קיווי|נקטרינ|שזיפים|משמש|תאנ|רימונ|פסיפלורה|פפאיה|ליצ׳י|אפרסמון|(^|\s)שרי($|\s)|כמהין|פטריות|^שורש/],
  ['drinks', /יין|קוניאק|ברנדי|ויסקי|כוהל|וודקה|ליקר|בירה|מיץ|סודה|קולה|משקה/],
  ['baking', /קמח|סוכר|חמאת קקאו|אבקת חלב|בצק/],
  ['sauces', /אבקת|תבלין|זרעי|טחונה|בהרט|ראס אל|סחוג|אריסה|רוטב|זעתר|סומאק|הל($|\s)|ציפורן|מוסקט|קטשופ|ריבה|מייפל/],
  ['bread', /לחם|פית(ה|ות)|לחמני|חל(ה|ות)($|\s)|טורטי|בגט/],
  ['dry', /נודלס|אטריות|שקדי|גריסי|מצ(ה|ות)($|\s)|מיובשות|כבוש|דקל|עוגיות|נוטלה|קינואה/],
  ['meat', /סטייק|צלי($|\s)|צלעות|אווז|ברווז|עוף|הודו|בשר|כבד|טחול|לבבות|לשון|נקניק|קבב|כבש|שניצל|אנשובי/],
  ['dairy', /גבינ|אשל|שמנת|^לבן($|\s)|מעדן|יוגורט|(?<!מ)חלב(?!ה)/],
  ['dry', /ביסקוויט|פנקו|תמרים|קורנפלקס|גרנולה|קרקר|תה($|\s)|קינואה|כוסמת|חטיף/],
  ['greens', /ירק|פירות|סלט|אגס|ענב|אבטיח|מלון|מנגו|אננס|אפרסק|שזיף|רימון|קולורבי|שומר|לפת|ארטישוק|נבט/],
];

/** Words that say what the cook does with it, or which of its uses this is. They are left at home. */
const COOKING = /^(ו?קצוצ?(ים|ות|ה)?|קצוץ|דק(ים|ות|ה)?|מגור[דר](ים|ות|ת)?|כתוש(ים|ות|ה)?|קלופ(ים|ות|ה)|קלוף|חתוכ(ים|ות|ה)|חתוך|פרוס(ים|ות|ה)?|מומסת?|רכ(ה|ים|ות)|רך|פושר(ים|ת)?|קר(ים|ה|ות)?|חמים?|רותחים|טרופ(ים|ות|ה)|קשות|גדול(ים|ות|ה)?|בינוני(ים|ות|ת)?|קטנ(ים|ות|ה)|קטן|בשל(ים|ות|ה)?|שטוף|מטוגנ(ים|ות|ת)|מפורר(ת|ים|ות)?|מופשר(ת|ים)?|סחוט|צלוי(ים|ה)?|חצוי(ים|ות)?|נקיים|שלמ(ים|ות|ה)|שלם|עמוק|ב?קוביות|ברצועות|בפרוסות|בטבעות|ברבעים|בחתיכות|בעיגולים|בחצאי|ירח|מספר|ל(מילוי|קרם|ציפוי|קצף|קצפת|סירופ|רוטב|ציר|תערובת|בישול|טיגון|תבלינים|אפייה|תיבול|סיום|גירוד|המשך)|ל(הגשה|המלחה|הברשה|בשר|עוף|דג|טחינה|שימון|הפעלת|עיטור|קישוט)|השמרים|התבנית|\d+%?|\d+%)$/;

/** The name as it is on the shelf of a shop: "דגי דניס שלמים, נקיים" is "דגי דניס". */
export function shopName(name: string): string {
  const main = name.split(/[,:(]/)[0]!.trim();
  const words = main.split(/\s+/), kept = words.filter(w => !COOKING.test(w));
  return (kept.length ? kept : words).join(' ').replace(/^של /, '');
}

/** What is in the usual package, in grams or millilitres, so that "מיכל שמנת" joins the cream of another recipe. */
const PACKS: Record<string, number> = { cream: 250, coconutmilk: 400, sourcream: 200, yogurt: 200, cottage: 250, ricotta: 250, butter: 200, yeast: 11, flour: 1000, sugar: 1000, cornflour: 200, tomatopaste: 100 };
const PACKED = /^(מיכל|גביע|חביל|חפיס|שקי|קופס|פחית)/;

const known = new Map<string, Good | null>();

/** What to buy for a name; null for water. */
export function goodOf(name: string): Good | null {
  const before = known.get(name);
  if (before !== undefined) return before;
  const good = find(name);
  known.set(name, good);
  return good;
}

/** What somebody buys a special package to be without: bread crumbs without gluten are not the bread crumbs of the next recipe. */
const WITHOUT: DietId[] = ['gluten', 'milk', 'eggs', 'sugar', 'fish', 'nuts'];
const SPECIALLY = /(^|\s)(ללא|בלי|נטול|נטולת|טבעוני|טבעונית|טבעוניים|טבעוניות|צמחי|צמחית|תחליף|סויה|קוקוס|שקדים|שיבולת)(\s|$)/;
const isSpecial = (name: string, item: string) => SPECIALLY.test(name) && WITHOUT.some(d => breaksDiet(item, [d]) && !breaksDiet(name, [d]));

function find(name: string): Good | null {
  const main = name.split(/[,:]/)[0]!;
  const special = SPECIAL.find(s => (s.words.some(w => mentions(main, w)) && (s.is?.test(main.trim()) ?? true)) || (s.name === 'גרגרי חומוס יבשים' && /חומוס/.test(name) && /יבש/.test(name)));
  if (special) return { key: special.name, name: special.name, one: special.one, department: special.department, stock: special.stock ?? null, sold: special.sold };
  // What is left from yesterday is at home, or there is nothing to cook it from.
  if (/^(מים|מי ברז|(קוביות )?קרח)(\s|$)/.test(main.trim()) || /מאתמול/.test(name)) return null;
  const plain = shopName(name), alone = (n: string): Good => ({ key: n, name: n, department: 'sauces', stock: null, sold: SPOONS });
  // Each of these is a package of its own, and a cake does not rise from another.
  const flour = /^קמח (תופח|כוסמין|שיפון)[^/(]*?(?=$| או | עם |[/(])/.exec(plain)?.[0].trim();
  if (flour) return { key: flour, name: flour, department: 'baking', stock: null, sold: weight() };
  // A jar of dry herbs is not a bunch, and ground ginger is not a root.
  if (/(^|\s)(יבש|יבשה|מיובש|מיובשת|טחון|טחונה|גבישי|גרוס)(\s|$)/.test(main) && ['parsley', 'dill', 'mint', 'basil', 'coriander', 'garlic', 'ginger'].includes(stockIdOf(plain) ?? '')) return alone(plain);
  if (/(חומצת|מלח) לימון|קאיין|ג׳לטין|פלפל צ׳ומה/.test(main)) return alone(plain.replace(/ (מעורבב|מומס|עם) .*/, ''));
  // What is written after a comma is about it, and is not it: "סוכר, להפעלת השמרים".
  const first = stockIdOf(plain), whole = first === null || first === WATER ? stockIdOf(name) : first, stock = whole === WATER ? null : whole;
  const by = stock ? BY_STOCK[stock] : undefined;
  // A package of something is counted, whatever is inside it.
  const packed = /^(חביל|קופס|שקי|פחי|שימור)/.test(name) && by?.sold !== SACHET && !(stock && PACKS[stock]);
  const shelf = stock && SHELVES.flatMap(s => s.items).find(i => i.id === stock)?.name;
  if (stock && shelf && ((stock !== 'soy' || /ללא|בלי|נטול/.test(main)) && isSpecial(main, shelf) || (/ללא לקטוז|נטולת? לקטוז/.test(main) && breaksDiet(shelf, ['milk'])))) return { key: plain, name: plain, department: DEPARTMENT_OF.get(stock) ?? 'other', stock: null, sold: by?.sold ?? ANY };
  if (stock && by && !packed) {
    const item = by.name ?? shelf!;
    return { key: stock, name: item, one: by.one, department: DEPARTMENT_OF.get(stock)!, stock, sold: by.sold };
  }
  const own = plain;
  const department = (stock && DEPARTMENT_OF.get(stock)) || GUESS.find(([, words]) => words.test(own))?.[0] || 'other';
  return { key: own, name: own, department, stock, sold: stock && WEIGHED.has(stock) && !packed ? weight() : ANY };
}

/* ---------- adding up ---------- */

interface Sum { n: number; g: number; ml: number; tsp: number }
const NONE: Sum = { n: 0, g: 0, ml: 0, tsp: 0 };
const add = (a: Sum, b: Sum): Sum => ({ n: a.n + b.n, g: a.g + b.g, ml: a.ml + b.ml, tsp: a.tsp + b.tsp });
const size = (s: Sum) => s.n + s.g + s.ml + s.tsp;

const TSP = { cup: 48, tbsp: 3, tsp: 1, pinch: 1 / 16 } as const;
const CLOVE = 5;

function measure(i: Ingredient, scale: number, { sold, key }: Good): Sum {
  const raw = grown(i, scale);
  const spoons = i.unit === 'cup' || i.unit === 'tbsp' || i.unit === 'tsp' || i.unit === 'pinch' ? raw * TSP[i.unit] : 0;
  // A cup of something unknown weighs about as much as a cup of flour.
  const grams = i.unit === 'gram' || i.unit === 'ml' ? raw : i.unit === 'clove' ? raw * CLOVE : i.metric ? raw * i.metric.per : spoons * ((cupWeight(i.name) ?? 120) / 48);
  // The recipe asks for whole ones, so there are never fewer to take than its steps say.
  const pieces = i.unit === 'piece' ? Math.max(raw, scaleIngredient(i, scale).value) : 0;
  const pack = i.unit === 'piece' && PACKED.test(i.name) ? PACKS[key] : undefined;
  if (pack) return sold.as === 'volume' ? { ...NONE, ml: raw * pack } : { ...NONE, g: raw * pack };
  switch (sold.as) {
    case 'count': return { ...NONE, n: pieces ? pieces * ((sold.piece ?? sold.each) / sold.each) : grams / sold.each };
    case 'weight': return pieces && !i.metric ? (sold.piece ? { ...NONE, g: pieces * sold.piece } : { ...NONE, n: pieces }) : { ...NONE, g: grams };
    case 'volume': return pieces ? { ...NONE, n: pieces } : { ...NONE, ml: spoons ? spoons * 5 : grams };
    default: return spoons ? { ...NONE, tsp: spoons } : pieces ? { ...NONE, n: pieces } : i.unit === 'ml' ? (sold.as === 'spoons' ? { ...NONE, tsp: raw / 5 } : { ...NONE, ml: raw }) : { ...NONE, g: grams };
  }
}

/** Two halves of one thing: the yolk and the white, the peel and the juice. The half that needs more decides. */
const HALVES: Record<string, [RegExp, RegExp]> = { eggs: [/חלמונ/, /חלבונ/], lemon: [/גריד|קליפ/, /מיץ/] };

function inRecipe(recipe: Recipe, scale: number): Map<Good, Sum> {
  const whole = new Map<Good, Sum>(), halves = new Map<Good, [Sum, Sum]>(), goods = new Map<string, Good>();
  for (const i of recipe.parts.flatMap(p => p.ingredients)) {
    const found = goodOf(i.name);
    if (!found) continue;
    const good = goods.get(found.key) ?? found;
    goods.set(found.key, good);
    const sum = measure(i, scale, good), half = HALVES[good.key]?.findIndex(h => h.test(i.name)) ?? -1;
    if (half < 0) whole.set(good, add(whole.get(good) ?? NONE, sum));
    else { const both = halves.get(good) ?? [NONE, NONE]; both[half] = add(both[half]!, sum); halves.set(good, both); }
  }
  for (const [good, [a, b]] of halves) whole.set(good, add(whole.get(good) ?? NONE, a.n > b.n ? a : b));
  return whole;
}

/** Up to what a shop sells and a cook can read: 1,280 grams are "1.3 ק״ג". Never less than what is needed. */
function metric(n: number, [small, large]: readonly [string, string]): string {
  const step = n < 100 ? 5 : n < 1000 ? 10 : 50, up = Math.ceil(n / step - 0.02) * step;
  return up >= 1000 ? `${+(up / 1000).toFixed(2)} ${large}` : `${Math.max(step, up)} ${small}`;
}

function spoonText(tsp: number): string {
  if (tsp < 0.24) return 'קורט';
  const [n, one, many] = tsp >= 24 ? [tsp / 48, 'כוס', 'כוסות'] as const : tsp >= 3 ? [tsp / 3, 'כף', 'כפות'] as const : [tsp, 'כפית', 'כפיות'] as const;
  return `${toFraction(n)} ${n > 1.06 ? many : one}`;
}

/** Whole ones to buy, or, for one recipe's share of them, the exact part. */
function amountText(sum: Sum, sold: Sold, exact = false): string {
  const parts: string[] = [];
  if (sum.n && exact && sold.as === 'count' && sold.parts && sum.n < 0.99) {
    const n = Math.max(1, Math.round(sum.n * sold.parts.of));
    parts.push(n === 1 ? `${sold.parts.word[0]} אחת` : `${n} ${sold.parts.word[1]}`);
  } else if (sum.n) {
    const n = Math.max(1, Math.ceil(sum.n - 0.05)), word = sold.as === 'count' ? sold.word : undefined;
    const said = exact ? toFraction(sum.n) : String(n);
    parts.push(word ? `${said} ${(exact ? sum.n > 1.06 : n > 1) ? word[1] : word[0]}` : said);
  }
  if (sum.g) parts.push(metric(sum.g, ['גרם', 'ק״ג']));
  if (sum.ml) parts.push(metric(sum.ml, ['מ״ל', 'ליטר']));
  if (sum.tsp) parts.push(spoonText(sum.tsp));
  return isolate(parts.join(' + '));
}

/* ---------- the list ---------- */

export interface Want { recipe: Recipe; scale: number }
export interface Row {
  key: string;
  name: string;
  amount: string;
  /** In the units of this thing, only for telling whether more is needed than before. */
  total: number;
  department: DepartmentId;
  /** The item on the shelves at home that answers it. */
  stock: string | null;
  from: Array<{ title: string; amount: string }>;
}

/** Everything that the recipes need, each thing once. */
export function rowsOf(wants: Want[]): Row[] {
  const all = new Map<string, { good: Good; sum: Sum; from: Row['from'] }>();
  for (const { recipe, scale } of wants)
    for (const [good, sum] of inRecipe(recipe, scale)) {
      const row = all.get(good.key) ?? { good, sum: NONE, from: [] };
      row.sum = add(row.sum, sum);
      row.from.push({ title: recipe.title, amount: amountText(sum, good.sold, true) });
      all.set(good.key, row);
    }
  return [...all.values()].map(({ good, sum, from }) => {
    const amount = amountText(sum, good.sold);
    return { key: good.key, name: amount === '1' && good.one ? good.one : good.name, amount, total: size(sum), department: good.department, stock: good.stock, from };
  });
}

/** Something that was written by hand: it stays as it was written, in the department that suits it. */
export function ownRow(text: string): Pick<Row, 'department' | 'stock'> {
  const good = goodOf(text);
  return { department: good?.department ?? 'drinks', stock: good?.stock ?? null };
}

/** What was kept of the list: which recipes, what was written by hand, and what was already taken. */
export interface Kept {
  recipes: Array<{ id: string; scale: number }>;
  /** `past` is the list that a leftover came from: when that list is brought back, it already has it. */
  own: Array<{ id: string; text: string; amount?: string; past?: number }>;
  /** How much of each thing was needed when it was ticked. */
  done: Record<string, number>;
  /** Things that are on the shelves at home, and are missing all the same. */
  need: string[];
}

/** The list as it is shown: what to buy, what is probably at home, and what was taken. */
export function listOf(kept: Kept, wants: Want[], have: ReadonlySet<string>) {
  const own = kept.own.map((o): Row => ({ key: `own:${o.id}`, name: o.text, amount: o.amount ?? '', total: 1, from: [], ...ownRow(o.text) }));
  const buy: Row[] = [], home: Row[] = [], done: Row[] = [];
  for (const row of [...rowsOf(wants), ...own]) {
    // A recipe that was added after the tick may need more of it.
    if ((kept.done[row.key] ?? -1) >= row.total - 0.01) done.push(row);
    else if (row.stock && !row.key.startsWith('own:') && have.has(row.stock) && !kept.need.includes(row.key)) home.push(row);
    else buy.push(row);
  }
  return { buy, home, done };
}

export const byDepartment = <T extends { department: DepartmentId }>(rows: T[]) =>
  DEPARTMENTS.map(d => ({ ...d, rows: rows.filter(r => r.department === d.id) })).filter(d => d.rows.length);

/* ---------- lists that are over ---------- */

/** A list that was finished or emptied. `need` is what had to be bought then, so that it is asked for again and does not hide among the things at home. */
export type Past = Pick<Kept, 'recipes' | 'own' | 'need'> & { at: number };

const PASTS = 20;
const same = (p: Past) => JSON.stringify([p.recipes.map(r => `${r.id} ${r.scale}`).sort(), p.own.map(o => `${o.text} ${o.amount ?? ''}`).sort()]);

/** The newest first. The very same list is not kept twice. */
export function withPast(pasts: Past[], kept: Kept, toBuy: Row[], at: number): Past[] {
  if (!kept.recipes.length && !kept.own.length) return pasts;
  const past: Past = { at, recipes: kept.recipes, own: kept.own, need: toBuy.map(r => r.key).filter(k => !k.startsWith('own:')) };
  return [past, ...pasts.filter(p => same(p) !== same(past))].slice(0, PASTS);
}

/** An old list joins what is on the list now. What is on both is there once, as it is now. */
export function withRestored(kept: Kept, past: Past): Kept {
  const own = kept.own.filter(o => o.past !== past.at);
  return {
    recipes: [...kept.recipes, ...past.recipes.filter(r => !kept.recipes.some(k => k.id === r.id))],
    own: [...own, ...past.own.filter(o => !own.some(k => k.text === o.text && k.amount === o.amount))],
    done: kept.done,
    need: [...new Set([...kept.need, ...past.need])],
  };
}
