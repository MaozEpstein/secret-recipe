import { grown, isolate, scaleIngredient, toFraction } from './amounts';
import { breaksDiet, type DietId } from './diet';
import { cupWeight } from './pantry';
import { manyOf } from './plural';
import type { Ingredient, Recipe } from './recipe';
import { mentions } from './search';
import { SHELVES, stockIdOf, stockItem, WATER } from './stock';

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

interface Good { key: string; name: string; one?: string; department: DepartmentId; stock: string | null; sold: Sold; /** Which of its kinds this name asks for. It is said on the list when nobody asks for another: "אורז בסמטי". */ kind?: string; kindOne?: string }

const count = (each: number, piece?: number, word?: readonly [string, string]): Sold => ({ as: 'count', each, piece, word });
const weight = (piece?: number): Sold => ({ as: 'weight', piece });
const VOLUME: Sold = { as: 'volume' }, SPOONS: Sold = { as: 'spoons' }, ANY: Sold = { as: 'any' };
/** The leaves of one bunch from the supermarket, without the stems. */
const BUNCH = count(60, undefined, ['צרור', 'צרורות']), SMALL_BUNCH = count(20, undefined, ['צרור', 'צרורות']), LARGE_BUNCH = count(200, undefined, ['צרור', 'צרורות']);
const isBunch = (s: Sold) => s.as === 'count' && s.word?.[0] === 'צרור';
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
  { words: ['תרד קפוא'], name: 'תרד קפוא', department: 'greens', stock: 'spinach', sold: count(800, undefined, ['חבילה', 'חבילות']) },
  { words: ['מיץ תפוזים'], name: 'מיץ תפוזים', department: 'drinks', sold: VOLUME },
  { words: ['כרוב סגול'], name: 'כרוב סגול', department: 'greens', sold: count(1000) },
  { words: ['בצל סגול', 'בצלים סגולים'], name: 'בצלים סגולים', one: 'בצל סגול', department: 'greens', sold: count(110) },
  { words: ['עגבניות שרי'], name: 'עגבניות שרי', department: 'greens', sold: weight(12) },
  { words: ['פלפל ירוק חריף', 'פלפלים ירוקים חריפים'], name: 'פלפלים חריפים', one: 'פלפל חריף', department: 'greens', stock: 'hotpepper', sold: count(20) },
  { words: ['ג׳ינג׳ר טחון', 'אבקת ג׳ינג׳ר'], name: 'ג׳ינג׳ר טחון', department: 'sauces', sold: SPOONS },
  { words: ['תימין טרי', 'ענפי תימין', 'עלי תימין'], name: 'תימין טרי', department: 'greens', stock: 'thyme', sold: SMALL_BUNCH },
  { words: ['רוזמרין טרי', 'ענף רוזמרין', 'ענפי רוזמרין'], name: 'רוזמרין טרי', department: 'greens', stock: 'rosemary', sold: SMALL_BUNCH },
  { words: ['אורגנו טרי'], name: 'אורגנו טרי', department: 'greens', stock: 'oregano', sold: SMALL_BUNCH },
  { words: ['שמן אבוקדו'], name: 'שמן אבוקדו', department: 'sauces', sold: VOLUME },
  { words: ['מלח סלרי'], name: 'מלח סלרי', department: 'sauces', sold: SPOONS },
  { words: ['קמח חלה'], name: 'קמח לחם', department: 'baking', stock: 'flour', sold: weight() },
  { words: ['קרם חזרת'], name: 'קרם חזרת', department: 'sauces', sold: SPOONS },
  { words: ['ליקר קפה'], name: 'ליקר קפה', department: 'drinks', sold: SPOONS },
  { words: ['פלפלים ירוקים', 'פלפל ירוק'], is: /^פלפל(ים)? ירוק/, name: 'פלפלים ירוקים', one: 'פלפל ירוק', department: 'greens', sold: count(150) },
  { words: ['שורש סלרי', 'שורשי סלרי', 'ראש סלרי'], name: 'שורש סלרי', department: 'greens', sold: count(500) },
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
  { words: ['פרוסות חלה', 'חלה'], is: /^(?!תערובת)/, name: 'חלה', department: 'bread', sold: count(30, undefined, ['פרוסה', 'פרוסות']) },
  { words: ['פרוסות לחם'], name: 'לחם', department: 'bread', sold: count(30, undefined, ['פרוסה', 'פרוסות']) },
  { words: ['קפה'], name: 'נס קפה', department: 'dry', sold: SPOONS },
  { words: ['מקלות קינמון'], name: 'מקלות קינמון', department: 'sauces', sold: count(5) },
  { words: ['עלי דפנה', 'עלה דפנה'], name: 'עלי דפנה', department: 'sauces', sold: count(1) },
  { words: ['פלפל אנגלי'], name: 'פלפל אנגלי', department: 'sauces', sold: count(0.08, undefined, ['גרגיר', 'גרגירים']) },
  { words: ['חומוס יבש', 'חומוס יבשים'], name: 'גרגרי חומוס יבשים', department: 'dry', sold: weight() },
  { words: ['קופסאות טונה', 'קופסת טונה', 'טונה בשמן', 'טונה במים', 'טונה מסוננת', 'טונה משומרת'], name: 'טונה', department: 'dry', stock: 'tuna', sold: count(160, undefined, ['קופסה', 'קופסאות']) },
];

/** Names that only look like a thing that the shelves know, and one product that has several names. Tried before everything else, on what stands before the comma. */
const TOLD: Array<[RegExp, Omit<Good, 'key' | 'stock'> & { stock?: string; /** A bunch, leaves and stems of it are fresh. */ fresh?: true }]> = [
  // Fresh herbs that are also sold dry.
  [/ת(?:י)?מין|טימין|קורנית/, { name: 'תימין טרי', department: 'greens', stock: 'thyme', sold: SMALL_BUNCH, fresh: true }],
  [/רוזמרין/, { name: 'רוזמרין טרי', department: 'greens', stock: 'rosemary', sold: SMALL_BUNCH, fresh: true }],
  [/אורגנו/, { name: 'אורגנו טרי', department: 'greens', stock: 'oregano', sold: SMALL_BUNCH, fresh: true }],
  [/זעתר/, { name: 'זעתר טרי', department: 'greens', sold: SMALL_BUNCH, fresh: true }],
  [/^מרווה(?!.*יבש)/, { name: 'מרווה', department: 'greens', sold: SMALL_BUNCH }],
  [/^טרגון(?!.*יבש)/, { name: 'טרגון', department: 'greens', sold: SMALL_BUNCH }],
  [/^עירית(?!.*יבש)/, { name: 'עירית', department: 'greens', sold: SMALL_BUNCH }],
  [/^(רוקט|ארוגולה|אורוגולה)/, { name: 'רוקט', department: 'greens', sold: count(100, undefined, ['צרור', 'צרורות']) }],
  [/^מנגולד/, { name: 'מנגולד', department: 'greens', sold: LARGE_BUNCH }],
  [/^תרד(?!.*קפוא)/, { name: 'תרד', department: 'greens', stock: 'spinach', sold: weight() }],
  [/^(נענע|מרווה|פטרוזיליה|כוסברה) (יבשה|מיובשת)/, { name: '$1 יבשה', department: 'sauces', sold: SPOONS }],
  [/^(שמיר|בזיליקום|טרגון) (יבש|מיובש)/, { name: '$1 יבש', department: 'sauces', sold: SPOONS }],
  // Jams, liqueurs and pastes are not the fruit that they are made of.
  [/^((?:ריבת|קונפיטורת|מרמלדת) [^(]+)/, { name: '$1', department: 'sauces', sold: ANY }],
  [/^((?:ליקר|סיידר|יין אורז)(?! קפה)[^(]*)/, { name: '$1', department: 'drinks', sold: VOLUME }],
  [/^((?:עוגת|עוגיות|עוגה) ?[^(]*)/, { name: '$1', department: 'dry', sold: ANY }],
  [/^((?:מחית|משחת|רסק) קארי[^(]*)/, { name: '$1', department: 'sauces', sold: SPOONS }],
  [/^((?:מחית|ממרח|משחת|טפנד) (?:כמהין|זיתים|קוקוס|תות|פטל|צ׳יפוטלה|שום|עגבניות מיובשות)[^(]*)/, { name: '$1', department: 'sauces', sold: ANY }],
  [/^(תערובת (?:קמחים|לחם|ל(?:לחם|חלה|עוגה)|קסם|אפייה)[^(]*)/, { name: '$1', department: 'baking', sold: weight() }],
  [/^(?:נוזל|חלב) קוקוס/, { name: 'קרם קוקוס', department: 'dry', stock: 'coconutmilk', sold: VOLUME, kind: 'חלב קוקוס' }],
  // Flours that are not plain flour.
  [/^(קמח (?:שמרים|פיצה|פוקצ׳ה|פסטה|דורום|טמפורה|תפוחי אדמה|עדשים))/, { name: '$1', department: 'baking', sold: weight() }],
  // Another rice is another dish.
  [/^אורז.*(ריזוטו|ארבוריו|קרנרולי|עגול)/, { name: 'אורז עגול', department: 'dry', sold: weight() }],
  [/^אורז.*סושי/, { name: 'אורז לסושי', department: 'dry', sold: weight() }],
  [/^אורז.*מלא/, { name: 'אורז מלא', department: 'dry', sold: weight() }],
  [/^אורז (אדום|שחור|בר)(\s|$)/, { name: 'אורז $1', department: 'dry', sold: weight() }],
  [/^חומץ אורז/, { name: 'חומץ אורז', department: 'sauces', sold: SPOONS }],
  [/^חומץ (?:בן )?יין/, { name: 'חומץ בן יין', department: 'sauces', stock: 'vinegar', sold: SPOONS }],
  [/^חומץ תפוחים/, { name: 'חומץ תפוחים', department: 'sauces', stock: 'vinegar', sold: SPOONS }],
  [/^חומץ (?:שרי|הדרים)/, { name: '$&', department: 'sauces', sold: SPOONS }],
  [/^צלפים/, { name: 'צלפים', department: 'sauces', sold: SPOONS }],
  [/^שמן צ׳ילי/, { name: 'שמן צ׳ילי', department: 'sauces', sold: SPOONS }],
  [/^(?:תרסיס|ספריי) שמן/, { name: 'תרסיס שמן', department: 'sauces', sold: ANY }],
  [/^סוכר דקלים/, { name: 'סוכר דקלים', department: 'baking', sold: weight() }],
  // A jar of it, and not the seeds or the root.
  [/^(?:גרגירי|גרגרי) פלפל שחור(?!.*טחון)/, { name: 'גרגרי פלפל שחור', department: 'sauces', stock: 'blackpepper', sold: SPOONS }],
  [/^(?:זרעי|גרגרי) כמון(?!.*טחון)/, { name: 'זרעי כמון', department: 'sauces', stock: 'cumin', sold: SPOONS }],
  [/כוסברה.*טחו[נן]/, { name: 'כוסברה טחונה', department: 'sauces', sold: SPOONS }],
  [/^(?:זרעי|גרגירי|גרגרי) כוסברה/, { name: 'זרעי כוסברה', department: 'sauces', sold: SPOONS }],
  [/פלפל אנגלי.*טחון/, { name: 'פלפל אנגלי טחון', department: 'sauces', sold: SPOONS }],
  [/^אגוזי? מוסקט/, { name: 'אגוז מוסקט', department: 'sauces', sold: SPOONS }],
  [/^(?:תרמיל|תרמילי) הל/, { name: 'תרמילי הל', one: 'תרמיל הל', department: 'sauces', sold: ANY }],
  [/^הל( טחון)?$/, { name: 'הל טחון', department: 'sauces', sold: SPOONS }],
  [/^(?:מסמר|מסמרי|ניצני) ציפורן|^ציפורן$/, { name: 'ציפורן', department: 'sauces', sold: SPOONS }],
  [/^(?:כוכב|כוכבי) אניס/, { name: 'כוכבי אניס', one: 'כוכב אניס', department: 'sauces', sold: count(2) }],
  [/(?:מקל|מקלות|תרמיל|תרמילי)(?: של)? וניל/, { name: 'מקלות וניל', one: 'מקל וניל', department: 'baking', stock: 'vanilla', sold: count(5) }],
  [/^שורש(?:י)? כורכום|כורכום טרי/, { name: 'שורש כורכום', department: 'greens', sold: count(50) }],
  [/חומצת לימון/, { name: 'מלח לימון', department: 'baking', sold: SPOONS }],
  [/^דפי ג׳לטין|^עלי ג׳לטין/, { name: 'דפי ג׳לטין', department: 'baking', sold: ANY }],
  [/^(?:אבקת )?ג׳לטין/, { name: 'ג׳לטין', department: 'baking', sold: SPOONS }],
  [/תמר(?:ה)?ינדי/, { name: 'תמרינדי', department: 'sauces', sold: SPOONS }],
  [/^(?:סירופ )?מייפל/, { name: 'סירופ מייפל', department: 'sauces', sold: SPOONS }],
  [/^(?:גבינת )?מסקרפונה/, { name: 'גבינת מסקרפונה', department: 'dairy', sold: weight() }],
  [/^(?:פירורי )?פנקו/, { name: 'פנקו', department: 'dry', sold: weight() }],
  [/^רוטב דגים|^נאם פלא/, { name: 'רוטב דגים', department: 'sauces', sold: SPOONS }],
  [/^(?:חמאה מזוקקת|גהי)/, { name: 'חמאה מזוקקת (גהי)', department: 'dairy', sold: weight() }],
  [/^דבש ענבים/, { name: 'דבש ענבים', department: 'sauces', sold: SPOONS }],
  [/^ראס אל.?חנות/, { name: 'ראס אל-חנות', department: 'sauces', sold: SPOONS }],
  [/^שמנת (?:מתוקה )?לבישול/, { name: 'שמנת לבישול', department: 'dairy', stock: 'cream', sold: VOLUME }],
  [/^(?:כדורי |כדור |בייבי )+מוצרלה|^(?:גבינת )?מוצרלה.*(?:טרי|בייבי|באפלו|בופאלה)/, { name: 'מוצרלה טרייה', department: 'dairy', stock: 'mozzarella', sold: weight() }],
  [/סלמון מעושן/, { name: 'סלמון מעושן', department: 'meat', sold: weight() }],
  // The same meat, however it is cut.
  [/^(?:חזה )?עוף טחון/, { name: 'עוף טחון', department: 'meat', stock: 'ground', sold: weight() }],
  [/^(?:בשר )?בקר טחון/, { name: 'בשר טחון', department: 'meat', stock: 'ground', sold: weight(), kind: 'בשר בקר טחון' }],
  [/^כבדי? עוף/, { name: 'כבדי עוף', department: 'meat', sold: weight() }],
  [/^(?:נתחי |סטייקי |קוביות |חתיכות )?פרגי(?:ת|ות)/, { name: 'פרגיות', department: 'meat', stock: 'chickenparts', sold: weight() }],
  // Dried is on another shelf than fresh.
  [/^(פטריות(?: [א-ת׳]+)? )(?:יבשות|מיובשות)/, { name: '$1מיובשות', department: 'dry', sold: weight() }],
  [/^(אוכמניות|תותים|פטל|דובדבנים) מיובש(?:ים|ות)?/, { name: '$&', department: 'dry', sold: weight() }],
  [/^אפונה (צהובה|יבשה)/, { name: 'אפונה $1', department: 'dry', sold: weight() }],
  [/^אפונת גינה/, { name: 'אפונה', department: 'greens', stock: 'peas', sold: weight() }],
  [/^(?:שקדים.*(?:פרוסים|שבבים)|(?:שבבי|פרוסות|פתיתי) שקדים)/, { name: 'שקדים פרוסים', department: 'dry', sold: weight() }],
  [/^צימוקים/, { name: 'צימוקים', department: 'dry', stock: 'raisins', sold: weight() }],
  [/^חמוציות(?! טריות)/, { name: 'חמוציות', department: 'dry', stock: 'raisins', sold: weight() }],
  [/^שום (ירוק|שחור)/, { name: 'שום $1', department: 'greens', sold: ANY }],
  [/^(?:(?:מיץ|קליפת|גרידת) ליים|ליים|לימון ליים)/, { name: 'ליים', department: 'greens', sold: count(30, 30) }],
  [/^(?:פקעת |פקעות )?שומר(?:ים)?$/, { name: 'שומר', department: 'greens', stock: 'fennel', sold: count(220) }],
  // A sweet wine is not for a stew; every other one is.
  [/^יין (לבן|אדום)(?!.*(?:מתוק|קינוח|חצי|מבעבע))/, { name: 'יין $1', department: 'drinks', sold: VOLUME }],
  [/^מרק (עוף|ירקות|בקר|בשר)$/, { name: 'ציר $1', department: 'sauces', sold: ANY }],
  [/^(ציר [א-ת]+) או /, { name: '$1', department: 'sauces', sold: ANY }],
  [/^(?:שימורי |שימורים של )עגבניות(?! מרוסקות)|^עגבניות (?:משומרות|מקולפות)/, { name: 'עגבניות משומרות', department: 'dry', sold: weight() }],
  [/^(?:גליל )?גבינת עיזים(?! קשה)/, { name: 'גבינת עיזים', department: 'dairy', sold: weight() }],
];

/** Kinds of one product that stand for each other. The name on the list is the kind, when all the recipes mean the same one. */
const KINDS: Record<string, Array<[RegExp, name: string, one?: string]>> = {
  rice: [[/(בסמטי|יסמין|פרסי)/, 'אורז $1']],
  mustard: [[/דיז׳ון/, 'חרדל דיז׳ון'], [/גרגרים/, 'חרדל גרגרים']],
  salt: [[/גס/, 'מלח גס'], [/(?<![א-ת])(ים|אטלנטי|מאלדון)(?![א-ת])/, 'מלח ים']],
  oil: [[/(קנולה|חמניות|תירס|סויה|זרעי ענבים)/, 'שמן $1']],
  feta: [[/פטה/, 'גבינת פטה']],
  yogurt: [[/(עיזים|כבשים)/, 'יוגורט $1']],
  soy: [[/(?:רוטב )?סויה.*(מתוק|כהה|בהיר)/, 'רוטב סויה $1']],
  olives: [[/קלמטה/, 'זיתי קלמטה'], [/(ירוקים|שחורים)/, 'זיתים $1']],
  mushrooms: [[/(שמפיניון|שיטאקי|שימג׳י|יער)/, 'פטריות $1']],
  bulgur: [[/(דק|גס)(\s|$)/, 'בורגול $1']],
  brownsugar: [[/דמררה/, 'סוכר דמררה'], [/כהה/, 'סוכר חום כהה'], [/בהיר/, 'סוכר חום בהיר']],
  coconut: [[/שבבי|פתיתי/, 'שבבי קוקוס']],
  apple: [[/גרני סמית|ירוק/, 'תפוחים ירוקים', 'תפוח ירוק']],
  pepper: [[/אדו(ם|מים|מה|מות)/, 'פלפלים אדומים', 'פלפל אדום'], [/צהו(ב|בים|בה|בות)/, 'פלפלים צהובים', 'פלפל צהוב'], [/כתו(ם|מים|מה|מות)/, 'פלפלים כתומים', 'פלפל כתום']],
  'חומץ בן יין': [[/(לבן|אדום)/, 'חומץ בן יין $1']],
  'יין לבן': [[/יבש/, 'יין לבן יבש']], 'יין אדום': [[/יבש/, 'יין אדום יבש']],
  צימוקים: [[/בהירים/, 'צימוקים בהירים']],
};
function kindOf(key: string, name: string): Pick<Good, 'kind' | 'kindOne'> {
  for (const [re, kind, one] of KINDS[key] ?? []) { const m = re.exec(name); if (m) return { kind: kind.replace('$1', m[1] ?? ''), ...(one && { kindOne: one }) }; }
  return {};
}

/** What is said after the comma and makes it another product: "שקדים, טחונים" are ground almonds, and "שמרים, טריים" are not dry yeast. */
const ANOTHER: Array<[what: RegExp, said: RegExp]> = [
  [/^(שקדים|ג׳ינג׳ר|בשר|בקר|חזה|עוף|הודו|כבש|טלה|עגל|כוסברה|זרעי|גרגרי|גרגירי|פלפל אנגלי|הל|ציפורן)(?![א-ת])/, /(?<![א-ת])טחו(ן|נים|נה|נות)(?![א-ת])/],
  [/^(שקדים)(?![א-ת])/, /(?<![א-ת])פרוסים(?![א-ת])/],
  [/^(עלי )?(פטרוזיליה|כוסברה|שמיר|נענע|בזיליקום|מרווה|טרגון|אורגנו|תימין|טימין|רוזמרין|ג׳ינג׳ר|פלפל צ׳ילי|פלפל חריף|אפונה|פטריות|אוכמניות|יין)(?![א-ת])/, /(?<![א-ת])מ?יוב?(ש|שה|שת|שים|שות)(?![א-ת])|(?<![א-ת])יבש(ה|ים|ות)?(?![א-ת])/],
  [/^(שמרים|תימין|טימין|אורגנו|רוזמרין|זעתר|מוצרלה|גבינת מוצרלה)(?![א-ת])/, /(?<![א-ת])טרי(ה|ים|ות|יה)?(?![א-ת])/],
  [/^סוכר$/, /^(חום|דמררה)/], [/^צ׳ילי$/, /^(טרי|אדום|ירוק)(?![א-ת])/], [/^שוקולד$/, /^(מריר|לבן|חלב)(?![א-ת])/], [/^(סלמון|פילה סלמון|פפריקה)$/, /^מעושנת?/], [/^לימו(ן|נים)$/, /^כבוש/],
];
function told(name: string): string {
  const main = name.split(/[,:]/)[0]!.trim(), said = name.slice(main.length).replace(/^\s*[,:]\s*/, '').split(/(?<![א-ת])(?:או|אפשר|עם)(?![א-ת])/)[0]!;
  const word = said && ANOTHER.find(([what, how]) => what.test(main) && how.test(said))?.[1].exec(said)?.[0];
  return word ? `${main} ${word}` : main;
}

/** Ways to take a thing and packages that it comes in. They say how much of it there is, and not what it is. */
const HOLDS = /^(?:כ?מה )?(צרור(?:ות)?|חופ(?:ן|ני|נים)|ענ(?:ף|פי|פים)|גבעולי?ם?|טיפ(?:ה|ת|ות)|בקבוקי?ם?|פחי(?:ת|ות)|קופס(?:ה|ת|א|אות)|חביל(?:ה|ת|ות)|שקי(?:ת|ות)|מארזי?|סלסי?ל(?:ה|ת|ות)|גביעי?ם?|מיכלי?ם?|מכלי?ם?|צנצנ(?:ת|ות)|ראשי?|כיכר(?:ות)?|ס״מ|על(?:י|ה|ים))(?: (?:קטן|קטנה|קטנות|קטנים|גדול|גדולה|גדולות|גדולים|של|עבה|נדיב|נדיבה))* (?=[א-ת])/;
/** Leaves that are bought with their stems. Of the others, "עלי" is a part of the name: bay leaves, filo leaves. */
const LEAVES = /^(נענע|בזיליקום|פטרוזיליה|כוסברה|שמיר|מרווה|זעתר|טרגון|תרד|רוקט|ארוגולה|מנגולד|אורגנו|תימין|טימין|רוזמרין|שומר|עירית)(?![א-ת])/;
function held(main: string): { holds: string[]; core: string } {
  const holds: string[] = [];
  let core = main.replace(/^(?:\d+\/\d+|[½¼¾])\s+/, '').replace(/^עלים (?:קצוצים )?מ-?(?:\d+ )?/, () => { holds.push('עלי'); return ''; });
  for (;;) {
    const m = HOLDS.exec(core);
    if (!m) break;
    const rest = core.slice(m[0].length), word = m[1]!;
    // The head of a celery is its root, that of a fish is for soup, and a stem of it is how celery is counted.
    if ((/^על/.test(word) && !LEAVES.test(rest)) || (/^(ראש|גבעול)/.test(word) && /^(סלרי|כרפס|דג|לוקוס|סלמון|כבש)/.test(rest))) break;
    holds.push(word); core = rest;
  }
  return { holds, core };
}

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
  ['baking', /^(קמח|עמילן|ברס(?![א-ת])|מי סוכר|נשיקות|מרנג|פרחי מאכל|פחזניות|דובדבני אמרנה|תערובת (קמח|אפייה)|תמצית|אבקת (ביצים|חלבון|חלב)|מי (ורד|זהר)|שוקולית|קורנסטר)/],
  ['sauces', /^(שמן|תבלין|תערובת|פלפלצ׳ומה|גולדן סירופ|גרגרי ערער|מחית (צ׳יפוטלה|כמהין)|צ׳ילי(?! (אדום|ירוק|טרי))|יוזו|וו?אסאבי|גריל עוף|רוטב|חומץ|קטשופ|ציר|סירופ|ריבת|מירין|מחלב|קובי(י)?(ת|ות) מרק|אבקת (מרק|פטריות|שום|בצל)|שומר טחון|ממרח (חרדל|שוקולד|אגוז|נוטלה)|נוטלה|שוקולד השחר|זרעי (שומר|כמון|כוסברה|חרדל)|גרגרי (חרדל|כוסברה|חילבה|פלפל)|פלפל (קאיין|ורוד|סצ׳ואן|לבן|שאטה|צ׳ומה)|מלח)(\s|$)|(פטרוזיליה|כוסברה|שמיר|נענע|בזיליקום|שום|בצל).*(יבש|גבישי|פריך)/],
  ['drinks', /(?<![א-ת])יין|שמפניה|פרוסקו|קאווה|טקילה|קלבדוס|לימונצ׳לו|מרטיני|ורמוט|קוואנטרו|(^|\s)(אוזו|פסטיס|ג׳ין|פטרון)($|\s)|קוניאק|ברנדי|(^|\s)רום($|\s)|ויסקי|כוהל|וודקה|ליקר|(?<!שמרי )בירה|מיץ|סודה|קולה|(?<!חלב )משקה|^מי קוקוס|ערק|מרסלה|סאקה|אמרטו|ספרייט/],
  ['meat', /^(סרגוס|מולים|שרימפס|קלמרי|טוביקו|נתח(ים של פילה)? |נקניק|פסטרמ|שניצל(?!.*תירס)|המבורגר|קבב|כבד|חזה|כתף|לחי|פילה|קציצות|קורקבנ|גרון|גרונות|עצמות|מח עצם)|סינטה|שייטל|ו?וייסבראטן|אוסו|פיקניה|ריב איי|שור($|\s)|עגל|(?<![א-ת])טלה|פולק|אצבעות דגים|דג מלוח|(^|\s)(קוד|פרידה)$|קורנביף|צ׳וריסו|מרגז|קבנוס|בייקון|סלמי|פסטרמ|רוסטביף|המבורגר|שמאלץ|הרינג|מטיאס|לקרדה|איקרה|קוויאר|סורימי|גפילטע|פלמידה|מקרל|נסיכה|ברבוני|גומבר|אינטיאס/],
  ['dairy', /^(יוגורמה|ג׳יבנה|חלב (סויה|שקדים|אורז|שיבולת|קשיו)|לבנה|לאבנה|קפיר|רוויון|אשל|גיל|קצפת|קרם פרש|מסקרפונה|חלומי|צפתית|בוראטה|גהי|חמאת עי?זים|לבן|קרם לבן|גאודה|אמנטל|קשקבל|עמק|אדם|ברי|דני|פרומעז|פנטה)(\s|׳|$)|^גבינת|פקורינו|פרמי?ג׳|פדנו|גרוייר|פרובולונה|רוקפור|גורגונזולה|קממבר|פילדלפיה|פטיסייר/],
  ['bread', /^(צ׳יאבטה|ציאבטה|פוקא?צ׳ה|לאפ(ה|ות)|קרואסון|באגל|בייגל)/],
  ['meat', /^לבבות(?! (ארטישוק|דקל|חסה))/],
  ['dry', /אספרסו|גוג׳י|קשיו|קאשיו|פיסטוק|בוטנים|צנובר|מקדמיה|במבה|פופקורן|סולת|סמולינה|סובין|קוו?אקר|שבולת|דוחן|אמרנט|פריקה|שעורה|(?<!קמח |גלוטן |נבט )חיטה|אפונה יבשה|פצפוצי|(לבבות|לב) (ארטישוק|דקל)|חלווה|אקווה פאבה|פולנטה|טפיוקה|(^|\s)(פול|לוביה|מש|תורמוס)($|\s)|פתי ?בר|בסקוויט|בישקוט|וופל|לוטוס|או?רא?יאו|אוראו|רביולי|ניוקי|טורטליני|קנלוני|סובה|אודון|תמר(?!ינדי|הינדי|י$)|מיובש|חמוצים|מלפפו(ן|נים) חמו|קימצ׳י|נורי|אצ(ו?ת)|חמאת (בוטנים|קשיו|שקדים|אגוזים)|סרדינים|אנשובי|עלי גפן|רסק תפוחים|פתיתי סויה|קוביות סויה|דולצ׳ה|פריכיות|דפי|ניירות|קרוטונים|ערמונים/],
  ['baking', /ג׳לטין|אגר|פקטין|קסנטן|סוכרלוז|סטיביה|אריתריטול|ממתיק|קרם טרטר|צבע מאכל|מרציפן|גלוקוזה|מחמצת|שאור|משפר אפי|נבט חיטה|שמרי בירה|תמצית|מי (ורד|זהר)|קדאיף|עלי (פילו|סיגר|אגרול)|גלוטן|פודינ|פשתן|צ׳יה|לציטין|נוגט|פרלינה|קרוקנט|פסיליום/],
  ['sauces', /קימל|סומק|סומאק|גא?רא?ם מסאלה|חו+[אי]+ג|אניס|זעפרן|כרכום|חילבה|דפנה|קצח|(^|\s)פרג($|\s)|חריסה|הריסה|טבסקו|סריראצ|עמבה|צלפים|רכז רימונים|תמרינדי|אגבה|סילן|בלסמי|וואסאבי|מיסו|פסטו|צ׳ימיצ|גומסיו|דוקה|צ׳ילי (יבש|גרוס)/],
  ['greens', /למון גראס|באק צ׳וי|עלי (רשאד|מלוחיי?ה|חוביזה|מיזונה)|ריג׳לה|עשבי (תיבול|תבלין)|ברוקומיני|שסק|(^|\s)רוזטה|קייל|(פאק|בוק) צ׳וי|רוקט|ארוגולה|אנדיב|עולש|עירית|מרווה|טרגון|לואיזה|לימונית|מנטה|נעניעה|בזיל($|\s)|(^|\s)לוף|פראסה|כרוב ניצנים|אפונת שלג|במיה|אספרגוס|דייקון|קולרבי|צנוני|עלי בייבי|ליים|קלמנטינ|אשכולית|פומלה|דובדב|קיווי|נקטרינ|שזיפים|משמש|תאנ|רימונ|פסיפלורה|פפאיה|ליצ׳י|אפרסמון|(^|\s)שרי($|\s)|כמהין|פטריות|^שורש/],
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
const COOKING = /^(ו?קצוצ?(ים|ות|ה)?|קצוץ|דק(ים|ות|ה)?|מגור[דר](ים|ות|ת)?|כתוש(ים|ות|ה)?|קלופ(ים|ות|ה)|קלוף|חתוכ(ים|ות|ה)|חתוך|פרוס(ים|ות|ה)?|מומסת?|רכ(ה|ים|ות)|רך|פושר(ים|ת)?|קר(ים|ה|ות)?|חמים?|רותחים|טרופ(ים|ות|ה)|קשות|גדול(ים|ות|ה)?|בינוני(ים|ות|ת)?|קטנ(ים|ות|ה)|קטן|בשל(ים|ות|ה)?|שטוף|מטוגנ(ים|ות|ת)|מפורר(ת|ים|ות)?|מופשר(ת|ים)?|קלוי(ים|ות|ה)?|סחוט|צלוי(ים|ה)?|חצוי(ים|ות)?|נקיים|שלמ(ים|ות|ה)|שלם|עמוק|ב?קוביות|ברצועות|בפרוסות|בטבעות|ברבעים|בחתיכות|בעיגולים|בחצאי|ירח|מספר|ל(מילוי|קרם|ציפוי|קצף|קצפת|סירופ|רוטב|ציר|תערובת|בישול|טיגון|תבלינים|אפייה|תיבול|סיום|גירוד|המשך)|ל(הגשה|המלחה|הברשה|בשר|עוף|דג|טחינה|שימון|הפעלת|עיטור|קישוט)|השמרים|התבנית|\d+%?|\d+%)$/;

/** The name as it is on the shelf of a shop: "דגי דניס שלמים, נקיים" is "דגי דניס". */
export function shopName(name: string): string {
  const main = name.split(/[,:(]/)[0]!.trim();
  const words = main.split(/\s+/), kept = words.filter(w => !COOKING.test(w));
  return (kept.length ? kept : words).join(' ').replace(/^של /, '');
}

/** What is in the usual package, in grams or millilitres, so that "מיכל שמנת" joins the cream of another recipe. */
const PACKS: Record<string, number> = { cream: 250, coconutmilk: 400, sourcream: 200, yogurt: 200, cottage: 250, ricotta: 250, butter: 200, yeast: 11, flour: 1000, sugar: 1000, cornflour: 200, tomatopaste: 100,
  'שמנת לבישול': 250, 'גבינת מסקרפונה': 250, 'גבינה לבנה': 250, 'גבינת שמנת': 250, crushedtomatoes: 400, chickpeas: 240, beans: 240, corn: 250, pasta: 500, lasagna: 500, rice: 1000, mushrooms: 250, icingsugar: 200, 'עלי תרד': 200, 'שמרים טריים': 50, chocolate: 100 };
/** Wine is in large bottles. */
const BOTTLE = 750;
const PACKED = /^(מיכל|מכל|גביע|חביל|חפיס|שקי|קופס|פחי|סלס|מארז|צנצנ)/;
const PACK_WORDS: Array<[RegExp, readonly [one: string, many: string]]> = [[/^קופס/, ['קופסה', 'קופסאות']], [/^פחי/, ['פחית', 'פחיות']], [/^(חביל|מארז|חפיס)/, ['חבילה', 'חבילות']], [/^שקי/, ['שקית', 'שקיות']], [/^סלס/, ['סלסלה', 'סלסלות']], [/^גביע/, ['גביע', 'גביעים']], [/^(מיכל|מכל)/, ['מיכל', 'מיכלים']], [/^צנצנ/, ['צנצנת', 'צנצנות']], [/^בקבוק/, ['בקבוק', 'בקבוקים']], [/^כיכר/, ['כיכר', 'כיכרות']], [/^חופ/, ['חופן', 'חופנים']], [/^צרור/, ['צרור', 'צרורות']]];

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

/** What the whole name is searched for when what stands before the comma is not a food: "מיץ, מלימון אחד". */
const NO_FOOD = /^(מיץ|קליפה|קליפות|גרידה|עלים|פרחים|פלחים|גרגרים|גרגירים|שיניים|נתחים|קוביות|פרוסות|רצועות)$/;

/** Names that were changed after lists with them were kept on phones: a tick is found by its key. */
const TICKED: Record<string, string> = { תרד: 'עלי תרד', 'יין לבן': 'יין לבן יבש', 'כבדי עוף': 'כבד עוף' };

const isWater = (main: string) => /^(מים|מי (ברז|קרח|עדן|בישול|הבישול|השטיפה|ה?פסטה)|(קוביות )?קרח)(\s|$)/.test(main);

function find(name: string): Good | null {
  // How much protein there is in a yoghurt does not make it an egg.
  const clean = name.replace(/\s*(?:עם )?\d+ ?גרם חלבון/g, ''), said = told(clean), { holds, core } = held(said);
  // What is left from yesterday is at home, or there is nothing to cook it from. Only bread is bought to be a day old.
  if (isWater(core) || /מאתמול/.test(/^(לחם|חלה|באגט|בגט|פית|לחמני)/.test(core) ? said : clean)) return null;
  const good = named(clean, said, holds, core);
  return { ...good, key: TICKED[good.key] ?? good.key, ...(!good.kind && kindOf(good.key, core)) };
}

function named(name: string, main: string, holds: string[], core: string): Good {
  const fresh = (holds.length > 0 || /טרי|קצוץ|קצוצים|עלים/.test(name)) && !/יבש|טחון/.test(name);
  for (const [re, { fresh: only, stock = null, ...good }] of TOLD) {
    const m = (!only || fresh) && re.exec(core);
    if (!m) continue;
    const say = good.name.replace(/\$([&1])/, (_, k: string) => m[k === '&' ? 0 : 1] ?? '').trim(), known = stock && BY_STOCK[stock] && say === stockItem(stock)?.name;
    return { ...good, key: known ? stock! : say, name: say, stock };
  }
  const special = SPECIAL.find(s => (s.words.some(w => mentions(main, w)) && (s.is?.test(core) ?? true)) || (s.name === 'גרגרי חומוס יבשים' && /חומוס/.test(name) && /יבש|מושר|הושר|ענק/.test(name)));
  if (special) return { key: special.name, name: special.name, one: special.one, department: special.department, stock: special.stock ?? null, sold: special.sold };
  const plain = shopName(holds.length ? core : main), alone = (n: string): Good => ({ key: n, name: n, department: 'sauces', stock: null, sold: SPOONS });
  // Each of these is a package of its own, and a cake does not rise from another.
  const flour = /^קמח (תופח|כוסמין|שיפון)[^/(]*?(?=$| או | עם |[/(])/.exec(plain)?.[0].trim();
  if (flour) return { key: flour, name: flour, department: 'baking', stock: null, sold: weight() };
  // A jar of dry herbs is not a bunch, and ground ginger is not a root.
  if (/(^|\s)(יבש|יבשה|מיובש|מיובשת|טחון|טחונה|גבישי|גרוס)(\s|$)/.test(main) && ['parsley', 'dill', 'mint', 'basil', 'coriander', 'garlic', 'ginger'].includes(stockIdOf(plain) ?? '')) return alone(plain);
  if (/קאיין|פלפל צ׳ומה/.test(main)) return alone(plain.replace(/ (מעורבב|מומס|עם) .*/, ''));
  // What is written after a comma is about it, and is not it: "סוכר, להפעלת השמרים", "בצק עלים, חמאה".
  const first = stockIdOf(plain), guess = (n: string) => GUESS.find(([, words]) => words.test(n))?.[0];
  const whole = (first === null || first === WATER) && (NO_FOOD.test(plain) || !guess(plain)) ? stockIdOf(name.split(/(?<![א-ת])(?:או|אפשר|עם|כמו|למשל)(?![א-ת])/)[0]!) : first, stock = whole === WATER ? null : whole;
  const by = stock ? BY_STOCK[stock] : undefined;
  const shelf = stock && stockItem(stock)?.name;
  if (stock && shelf && ((stock !== 'soy' || /ללא|בלי|נטול/.test(main)) && isSpecial(main, shelf) || (/ללא לקטוז|נטולת? לקטוז/.test(main) && breaksDiet(shelf, ['milk'])))) return { key: plain, name: plain, department: DEPARTMENT_OF.get(stock) ?? 'other', stock: null, sold: by?.sold ?? ANY };
  // "שקית מרק בצל", "קופסת סרדינים בשמן זית", "חבילת וופלים בטעם לימון": a package of something else, that only has it in its name.
  const head = plain.split(' ').filter(w => !/^(?:אחד|אחת|קרטון)$/.test(w)), two = head.slice(0, 2).join(' '), isMade = /^(?:מרק|סלט|ממרח|מעדן|רוטב|פסטו|קרמבו|תיבול|וופל|וופלים|קרקר|ביסקוויטים|טורטיות|סרדינים|משקה)$/.test(head[0]!) && !(stock && (stockItem(stock)?.words ?? [stockItem(stock)?.name ?? '']).includes(two)), isIn = holds.some(h => PACKED.test(h) || /^בקבוק/.test(h)) && stock !== null && head.length > 1 && (isMade || ![1, 2].some(n => stockIdOf(head.slice(0, n).join(' ')) === stock)) && !/^(?:פילה|דפי|גבינת|גבינה|אגוזי|פירורי|גרגרי|גרגירי|פרחי|עלי|אבקת|שימורי|שימורים|נתחי|קוביות|חזה|פלחי|רצועות|מיקס|בייבי)$/.test(head[0]!);
  if (isIn || (holds.some(h => /^בקבוק/.test(h)) && /^מיץ /.test(plain))) return { key: plain, name: plain, department: guess(plain.split(' ')[0]!) ?? 'other', stock: null, sold: ANY };
  if (stock && by) return { key: stock, name: by.name ?? shelf!, one: by.one, department: DEPARTMENT_OF.get(stock)!, stock, sold: by.sold };
  const department = (stock && DEPARTMENT_OF.get(stock)) || guess(plain) || 'other';
  // Fresh or not, it is the same box of berries.
  const own = department === 'greens' ? plain.replace(/ טרי(ים|ות|ה|יה)?$/, '') : plain;
  const many = /^(פיתה|לחמנייה|לחמניה|מלפפון חמוץ)/.test(own) ? manyOf(own) : ONES[own] ?? own;
  // What is measured in cups at home is weighed in a shop. Spreads stay in spoons.
  const weighed = (stock && WEIGHED.has(stock)) || (['dry', 'dairy', 'baking'].includes(department) && cupWeight(own) !== null && !/^(ממרח|חמאת|מחית|תמצית|מי )/.test(own));
  return { key: many, name: many, ...(many !== own && { one: own }), department, stock, sold: weighed ? weight() : ANY };
}
/** One of something that has a line of its own. */
const ONES: Record<string, string> = { צנונית: 'צנוניות', טורטייה: 'טורטיות', טורטיה: 'טורטיות' };

/* ---------- adding up ---------- */

interface Sum { n: number; g: number; ml: number; tsp: number; /** Packages that nobody knows the size of, by what they are called. */ packs?: Record<string, number> }
const NONE: Sum = { n: 0, g: 0, ml: 0, tsp: 0 };
const add = (a: Sum, b: Sum): Sum => ({ n: a.n + b.n, g: a.g + b.g, ml: a.ml + b.ml, tsp: a.tsp + b.tsp, ...((a.packs || b.packs) && { packs: Object.fromEntries([...Object.keys(a.packs ?? {}), ...Object.keys(b.packs ?? {})].map(k => [k, (a.packs?.[k] ?? 0) + (b.packs?.[k] ?? 0)])) }) });
const size = (s: Sum) => s.n + s.g + s.ml + s.tsp + Object.values(s.packs ?? {}).reduce((n, k) => n + k, 0);

const TSP = { cup: 48, tbsp: 3, tsp: 1, pinch: 1 / 16 } as const;
const CLOVE = 5;

/** How many grams a handful is, and how many pieces of a bunch a stem, a leaf and a handful are. */
const HANDFUL = 30, OF_BUNCH: Array<[RegExp, number]> = [[/^(ענ|גבעול)/, 1 / 12], [/^על/, 1 / 80], [/^חופ/, 1 / 4]];
/** Vegetables that are also tied together. */
const TIED: Record<string, number> = { carrot: 5, סלק: 3, 'עלי תרד': 2 };
/** "מגוררת מ-2 לימונים": one ingredient, and more than one fruit. */
const FRUITS: Record<string, number> = { חצי: 0.5, רבע: 0.25, שני: 2, שתי: 2, שלושה: 3, שלוש: 3, ארבעה: 4 };
function fruitsIn(name: string): number {
  const m = /(?<![א-ת])מ-?\s?(1\/2|1\/4|\d+|חצי|רבע|שני|שתי|שלושה|שלוש|ארבעה) (?:לימו|ליים|תפוז)/.exec(name)?.[1];
  return m === undefined ? 1 : FRUITS[m] ?? (m === '1/2' ? 0.5 : m === '1/4' ? 0.25 : Number(m));
}

function measure(i: Ingredient, scale: number, { sold, key }: Good): Sum {
  const raw = grown(i, scale), { holds } = held(told(i.name)), hold = holds[0];
  const spoons = i.unit === 'cup' || i.unit === 'tbsp' || i.unit === 'tsp' || i.unit === 'pinch' ? raw * TSP[i.unit] : 0;
  // A cup of something unknown weighs about as much as a cup of flour.
  const grams = i.unit === 'gram' || i.unit === 'ml' ? raw : i.unit === 'clove' ? raw * CLOVE : i.metric ? raw * i.metric.per : spoons * ((cupWeight(i.name) ?? 120) / 48);
  // Grain swells in the pot to about two and a half times its weight.
  const dry = i.unit === 'cup' && /^(אורז|קינואה|בורגול|קוסקוס)[^,]*,? מבושל/.test(i.name) ? grams * 0.4 : grams;
  // The recipe asks for whole ones, so there are never fewer to take than its steps say.
  const pieces = i.unit === 'piece' ? Math.max(raw, scaleIngredient(i, scale).value) : 0;
  if (pieces && hold && !i.metric) {
    const part = isBunch(sold) && /^(ענ|גבעול|על|חופ|צרור)/.test(hold) ? raw * holds.reduce((n, h) => Math.max(n, OF_BUNCH.find(([re]) => re.test(h))?.[1] ?? (/^צרור/.test(h) ? 1 : 0)), 0) : 0;
    if (part) return { ...NONE, n: part };
    if (/^צרור/.test(hold) && key === 'springonion') return { ...NONE, n: raw };
    if (/^צרור/.test(hold) && TIED[key]) return sold.as === 'weight' ? { ...NONE, g: raw * TIED[key]! * (sold.piece ?? 100) } : { ...NONE, n: raw * TIED[key]! };
    if (/^טיפ/.test(hold)) return { ...NONE, tsp: raw * (raw < 2 ? 1 / 8 : 1 / 60) };
    if (/^ס״מ/.test(hold)) return sold.as === 'count' ? { ...NONE, n: (raw * 6) / sold.each } : { ...NONE, g: raw * 6 };
    if (/^חופ/.test(hold) && sold.as === 'count') return { ...NONE, n: (raw * HANDFUL) / sold.each };
    if (/^חופ/.test(hold) && (sold.as === 'weight' || sold.as === 'spoons')) return sold.as === 'weight' ? { ...NONE, g: raw * HANDFUL } : { ...NONE, tsp: raw * 6 };
    if (/^בקבוק/.test(hold) && /^יין/.test(key)) return { ...NONE, ml: raw * BOTTLE };
    const size = PACKED.test(hold) ? PACKS[key] ?? (key.startsWith('שוקולד') ? PACKS.chocolate : /^שעועית (לבנה|אדומה|שחורה|מנומרת)/.test(key) ? PACKS.beans : stockIdOf(key) === 'pasta' ? PACKS.pasta : undefined) : undefined;
    if (size) return sold.as === 'volume' ? { ...NONE, ml: raw * size } : sold.as === 'count' ? { ...NONE, n: (raw * size) / sold.each } : { ...NONE, g: raw * size };
    const word = PACK_WORDS.find(([re]) => re.test(hold))?.[1][0];
    if (word && !(sold.as === 'count' && sold.word && /^(קופס|חביל|שקי|פחי)/.test(hold))) return { ...NONE, packs: { [word]: pieces } };
  }
  // A whole challah is not a slice, and a clove of garlic is not a head.
  if (pieces && (key === 'חלה' || key === 'לחם') && !/פרוס/.test(i.name)) return { ...NONE, packs: { כיכר: pieces } };
  if (pieces && key === 'garlic' && /^(שן|שיני) /.test(i.name)) return { ...NONE, n: pieces / 12 };
  // What is left in the can without the oil.
  if (!pieces && key === 'טונה' && /מסונ/.test(i.name)) return { ...NONE, n: grams / 112 };
  switch (sold.as) {
    case 'count': return { ...NONE, n: pieces ? (pieces * (HALVES[key] ? fruitsIn(i.name) : 1) * (sold.piece ?? sold.each)) / sold.each : grams / sold.each };
    case 'weight': return pieces && !i.metric ? (sold.piece ? { ...NONE, g: pieces * sold.piece } : { ...NONE, n: pieces }) : { ...NONE, g: dry };
    case 'volume': return pieces ? { ...NONE, n: pieces } : { ...NONE, ml: spoons ? spoons * 5 : grams };
    default: return spoons ? { ...NONE, tsp: spoons } : pieces ? { ...NONE, n: pieces } : i.unit === 'ml' ? (sold.as === 'spoons' ? { ...NONE, tsp: raw / 5 } : { ...NONE, ml: raw }) : { ...NONE, g: grams };
  }
}

/** Two halves of one thing: the yolk and the white, the peel and the juice. The half that needs more decides. */
const HALVES: Record<string, [RegExp, RegExp]> = { eggs: [/חלמונ|חלמון/, /חלבונ|חלבון/], lemon: [/גריד|קליפ/, /מיץ/], ליים: [/גריד|קליפ/, /מיץ/], orange: [/גריד|קליפ/, /מיץ/] };

/** The one kind that is meant each time, if it is always the same. */
type Meant = { kind?: string; one?: string } | 'several';
const sameKind = (a: Meant | undefined, b: Meant): Meant => (a === undefined ? b : a === 'several' || b === 'several' || a.kind !== b.kind ? 'several' : a);

function inRecipe(recipe: Recipe, scale: number, kinds: Map<string, Meant>): Map<Good, Sum> {
  const whole = new Map<Good, Sum>(), halves = new Map<Good, [Sum, Sum]>(), goods = new Map<string, Good>();
  for (const i of recipe.parts.flatMap(p => p.ingredients)) {
    const found = goodOf(i.name);
    if (!found) continue;
    const good = goods.get(found.key) ?? found;
    goods.set(found.key, good);
    kinds.set(found.key, sameKind(kinds.get(found.key), { kind: found.kind, one: found.kindOne }));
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
function amountText(sum: Sum, { sold, name }: Pick<Good, 'sold' | 'name'>, exact = false): string {
  const parts: string[] = [], cup = sum.g && sum.tsp && sold.as === 'spoons' ? cupWeight(name) : null;
  // Salt by weight in one recipe and by the spoon in the other is one amount of salt.
  if (cup) sum = sum.g >= 100 ? { ...sum, g: sum.g + (sum.tsp * cup) / 48, tsp: 0 } : { ...sum, g: 0, tsp: sum.tsp + (sum.g * 48) / cup };
  if (sum.n && exact && sold.as === 'count' && sold.parts && sum.n < 0.99) {
    const n = Math.max(1, Math.round(sum.n * sold.parts.of));
    parts.push(n === 1 ? `${sold.parts.word[0]} אחת` : `${n} ${sold.parts.word[1]}`);
  } else if (sum.n) {
    const n = Math.max(1, Math.ceil(sum.n - 0.05)), word = sold.as === 'count' ? sold.word : undefined;
    const said = exact ? toFraction(sum.n) : String(n);
    parts.push(word ? `${said} ${(exact ? sum.n > 1.06 : n > 1) ? word[1] : word[0]}` : said);
  }
  for (const [word, n] of Object.entries(sum.packs ?? {})) { const words = PACK_WORDS.find(([, w]) => w[0] === word)![1], whole = exact ? n : Math.ceil(n - 0.05); parts.push(`${exact ? toFraction(n) : whole} ${whole > 1.06 ? words[1] : word}`); }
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
  const all = new Map<string, { good: Good; sum: Sum; from: Row['from'] }>(), kinds = new Map<string, Meant>();
  for (const { recipe, scale } of wants)
    for (const [good, sum] of inRecipe(recipe, scale, kinds)) {
      const row = all.get(good.key) ?? { good, sum: NONE, from: [] };
      row.sum = add(row.sum, sum);
      row.from.push({ title: recipe.title, amount: amountText(sum, good, true) });
      all.set(good.key, row);
    }
  return [...all.values()].map(({ good, sum, from }) => {
    const amount = amountText(sum, good), meant = kinds.get(good.key), { kind, one = kind } = meant && meant !== 'several' ? meant : {};
    return { key: good.key, name: (amount === '1' ? one ?? good.one : kind) ?? good.name, amount, total: size(sum), department: good.department, stock: good.stock, from };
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

/** More than a kitchen has without thinking of it: oil for a deep pot, a kilo of salt for a fish. In the units of `total`. */
const PLENTY: Record<string, number> = { oil: 750, oliveoil: 500, salt: 48, blackpepper: 12 };

/** The list as it is shown: what to buy, what is probably at home, and what was taken. */
export function listOf(kept: Kept, wants: Want[], have: ReadonlySet<string>) {
  const own = kept.own.map((o): Row => ({ key: `own:${o.id}`, name: o.text, amount: o.amount ?? '', total: 1, from: [], ...ownRow(o.text) }));
  const buy: Row[] = [], home: Row[] = [], done: Row[] = [];
  for (const row of [...rowsOf(wants), ...own]) {
    // A recipe that was added after the tick may need more of it.
    if ((kept.done[row.key] ?? -1) >= row.total - 0.01) done.push(row);
    else if (row.stock && !row.key.startsWith('own:') && have.has(row.stock) && !kept.need.includes(row.key) && row.total <= (PLENTY[row.key] ?? Infinity)) home.push(row);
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
