import { mentions } from './search';

/** The things a kitchen has, each once, however recipes call it: "קמח לבן" and "קמח לחם" are both flour. */
export interface StockItem {
  /** Letters and digits only: it is written into the address of an improvised recipe. */
  id: string;
  name: string;
  /** What recipes call it. Defaults to the name. */
  words?: string[];
  /** Names that contain the words above but are something else. */
  not?: string[];
  /** Counted as being at home until it is said that it is not. */
  basic?: true;
}

export interface Shelf { id: string; name: string; items: StockItem[] }

export const SHELVES: Shelf[] = [
  { id: 'vegetables', name: 'ירקות', items: [
    { id: 'onion', name: 'בצל', not: ['ירוק', 'אבקת'] },
    { id: 'garlic', name: 'שום', not: ['אבקת'] },
    { id: 'tomato', name: 'עגבניות', words: ['עגבניות', 'עגבנייה'], not: ['רסק', 'רוטב', 'מרוסקות', 'מיובשות'] },
    { id: 'cucumber', name: 'מלפפון', not: ['חמוץ'] },
    { id: 'pepper', name: 'פלפל', words: ['פלפל', 'גמבה', 'גמבות'], not: ['שחור', 'לבן', 'חריף', 'אנגלי', 'צ׳ילי'] },
    { id: 'hotpepper', name: 'פלפל חריף', words: ['פלפל חריף', 'פלפל צ׳ילי', 'ג׳לפניו'] },
    { id: 'carrot', name: 'גזר' },
    { id: 'potato', name: 'תפוחי אדמה', words: ['תפוח אדמה', 'תפוחי אדמה'], not: ['קמח'] },
    { id: 'sweetpotato', name: 'בטטה' },
    { id: 'zucchini', name: 'קישוא' },
    { id: 'eggplant', name: 'חציל' },
    { id: 'pumpkin', name: 'דלעת', not: ['גרעיני'] },
    { id: 'cabbage', name: 'כרוב', not: ['כבוש', 'חמוץ', 'ניצנים'] },
    { id: 'cauliflower', name: 'כרובית' },
    { id: 'broccoli', name: 'ברוקולי' },
    { id: 'mushrooms', name: 'פטריות', not: ['אבקת'] },
    { id: 'spinach', name: 'תרד' },
    { id: 'lettuce', name: 'חסה' },
    { id: 'peas', name: 'אפונה' },
    { id: 'corn', name: 'תירס', not: ['קמח', 'עמילן'] },
    { id: 'springonion', name: 'בצל ירוק' },
    { id: 'ginger', name: 'ג׳ינג׳ר' },
  ] },
  { id: 'herbs', name: 'עשבים ופירות', items: [
    { id: 'lemon', name: 'לימון' },
    { id: 'parsley', name: 'פטרוזיליה' },
    { id: 'coriander', name: 'כוסברה', not: ['טחונה', 'זרעי'] },
    { id: 'dill', name: 'שמיר' },
    { id: 'mint', name: 'נענע' },
    { id: 'basil', name: 'בזיליקום' },
    { id: 'apple', name: 'תפוח', not: ['אדמה', 'רסק', 'חומץ', 'מיץ'] },
    { id: 'banana', name: 'בננה' },
    { id: 'orange', name: 'תפוז' },
    { id: 'berries', name: 'פירות יער', words: ['פירות יער', 'תותים', 'אוכמניות', 'פטל'] },
  ] },
  { id: 'protein', name: 'בשר, עוף ודגים', items: [
    { id: 'chickenbreast', name: 'חזה עוף', words: ['חזה עוף', 'חזה הודו'] },
    { id: 'chickenparts', name: 'כרעיים או פרגיות', words: ['שוקי עוף', 'כרעיים', 'פרגיות', 'פרגית', 'ירכיים', 'כנפיים'] },
    { id: 'ground', name: 'בשר טחון', words: ['בשר טחון', 'הודו טחון', 'עוף טחון'] },
    { id: 'beef', name: 'בשר לבישול', words: ['בשר', 'אסאדו', 'אנטריקוט'], not: ['טחון', 'מרק'] },
    { id: 'salmon', name: 'סלמון' },
    { id: 'fish', name: 'דג לבן', words: ['דג', 'דגים', 'דניס', 'לברק', 'אמנון', 'בורי'] },
    { id: 'tuna', name: 'טונה' },
    { id: 'tofu', name: 'טופו' },
  ] },
  { id: 'dairy', name: 'ביצים וחלב', items: [
    { id: 'eggs', name: 'ביצים', words: ['ביצים', 'ביצה', 'חלמונים', 'חלמון', 'חלבונים', 'חלבון', 'ביצי'], not: ['דגים'] },
    { id: 'milk', name: 'חלב', not: ['קוקוס', 'שקדים', 'סויה', 'שוקולד', 'אורז', 'שיבולת', 'אבקת'] },
    { id: 'butter', name: 'חמאה', not: ['בוטנים', 'שקדים', 'קקאו'] },
    { id: 'whitecheese', name: 'גבינה לבנה', words: ['גבינה לבנה', 'גבינת שמנת', 'גבינת טוב טעם', 'גבינת חמד'] },
    { id: 'cottage', name: 'קוטג׳' },
    { id: 'yellowcheese', name: 'גבינה צהובה', words: ['גבינה צהובה', 'צ׳דר'] },
    { id: 'mozzarella', name: 'מוצרלה' },
    { id: 'parmesan', name: 'פרמזן' },
    { id: 'feta', name: 'בולגרית', words: ['בולגרית', 'פטה'] },
    { id: 'ricotta', name: 'ריקוטה' },
    { id: 'yogurt', name: 'יוגורט' },
    { id: 'cream', name: 'שמנת מתוקה', words: ['שמנת'], not: ['חמוצה', 'גבינת'] },
    { id: 'sourcream', name: 'שמנת חמוצה' },
  ] },
  { id: 'dry', name: 'יבשים וקופסאות', items: [
    { id: 'rice', name: 'אורז', not: ['קמח', 'חומץ', 'חלב', 'דפי', 'אטריות', 'נודלס'] },
    { id: 'pasta', name: 'פסטה', words: ['פסטה', 'ספגטי', 'אטריות', 'פנה', 'איטריות'], not: ['אורז'] },
    { id: 'lasagna', name: 'דפי לזניה', words: ['לזניה'] },
    { id: 'couscous', name: 'קוסקוס' },
    { id: 'bulgur', name: 'בורגול' },
    { id: 'ptitim', name: 'פתיתים' },
    { id: 'redlentils', name: 'עדשים כתומות' },
    { id: 'lentils', name: 'עדשים', not: ['כתומות'] },
    { id: 'chickpeas', name: 'גרגרי חומוס', words: ['גרגרי חומוס', 'חומוס'], not: ['קמח'] },
    { id: 'beans', name: 'שעועית' },
    { id: 'crushedtomatoes', name: 'עגבניות מרוסקות', words: ['עגבניות מרוסקות', 'רוטב עגבניות'] },
    { id: 'tomatopaste', name: 'רסק עגבניות' },
    { id: 'coconutmilk', name: 'קרם קוקוס', words: ['קרם קוקוס', 'חלב קוקוס'] },
    { id: 'breadcrumbs', name: 'פירורי לחם' },
    { id: 'matzomeal', name: 'קמח מצה' },
    { id: 'oats', name: 'שיבולת שועל', not: ['משקה', 'חלב'] },
    { id: 'nuts', name: 'אגוזים', words: ['אגוזים', 'אגוזי', 'פקאן'], not: ['מוסקט'] },
    { id: 'almonds', name: 'שקדים', not: ['חמאת', 'משקה', 'חלב', 'קמח'] },
    { id: 'seeds', name: 'גרעינים', words: ['גרעיני', 'גרעינים'] },
    { id: 'sesame', name: 'שומשום', not: ['שמן'] },
    { id: 'raisins', name: 'צימוקים', words: ['צימוקים', 'חמוציות'] },
  ] },
  { id: 'baking', name: 'לאפייה', items: [
    { id: 'flour', name: 'קמח', not: ['מצה', 'חומוס', 'אדמה', 'תירס', 'שקדים', 'אורז', 'גלוטן', 'קוקוס'] },
    { id: 'sugar', name: 'סוכר', not: ['חום', 'וניל', 'אבקת', 'קוקוס'] },
    { id: 'brownsugar', name: 'סוכר חום' },
    { id: 'icingsugar', name: 'אבקת סוכר' },
    { id: 'bakingpowder', name: 'אבקת אפייה' },
    { id: 'bakingsoda', name: 'סודה לשתייה' },
    { id: 'yeast', name: 'שמרים' },
    { id: 'cocoa', name: 'קקאו', not: ['חמאת'] },
    { id: 'chocolate', name: 'שוקולד' },
    { id: 'cornflour', name: 'קורנפלור', words: ['קורנפלור', 'עמילן', 'קמח תפוחי אדמה'] },
    { id: 'coconut', name: 'קוקוס', not: ['קרם', 'חלב', 'שמן', 'סוכר', 'קמח'] },
    { id: 'vanilla', name: 'וניל', words: ['וניל'] },
  ] },
  { id: 'sauces', name: 'רטבים ותבלינים', items: [
    { id: 'salt', name: 'מלח', basic: true },
    { id: 'blackpepper', name: 'פלפל שחור', basic: true },
    { id: 'oil', name: 'שמן', not: ['זית', 'שומשום'], basic: true },
    { id: 'oliveoil', name: 'שמן זית', basic: true },
    { id: 'soy', name: 'רוטב סויה', words: ['רוטב סויה', 'תמרי'] },
    { id: 'honey', name: 'דבש' },
    { id: 'silan', name: 'סילאן' },
    { id: 'tahini', name: 'טחינה' },
    { id: 'vinegar', name: 'חומץ' },
    { id: 'mustard', name: 'חרדל' },
    { id: 'mayo', name: 'מיונז' },
    { id: 'chilisauce', name: 'צ׳ילי מתוק' },
    { id: 'olives', name: 'זיתים' },
    { id: 'paprika', name: 'פפריקה' },
    { id: 'chiliflakes', name: 'צ׳ילי גרוס', words: ['צ׳ילי גרוס', 'פתיתי צ׳ילי', 'שאטה'] },
    { id: 'cumin', name: 'כמון' },
    { id: 'turmeric', name: 'כורכום' },
    { id: 'curry', name: 'קארי' },
    { id: 'cinnamon', name: 'קינמון' },
    { id: 'thyme', name: 'תימין' },
    { id: 'rosemary', name: 'רוזמרין' },
    { id: 'oregano', name: 'אורגנו' },
  ] },
];

export const STOCK: StockItem[] = SHELVES.flatMap(s => s.items);
const BY_ID = new Map(STOCK.map(i => [i.id, i]));
export const stockItem = (id: string) => BY_ID.get(id);
export const BASICS = STOCK.filter(i => i.basic).map(i => i.id);
/** Small things that a dish can be made without, if need be. */
const MINOR = new Set(SHELVES.filter(s => s.id === 'herbs' || s.id === 'sauces').flatMap(s => s.items.map(i => i.id)).concat('hotpepper', 'sesame', 'seeds', 'garlic', 'ginger', 'vanilla'));
export const isMinor = (id: string) => MINOR.has(id);

/** Nobody needs to say that there is water in the tap. */
export const WATER = 'water';

const known = new Map<string, string | null>();

/** Which item a name means; null for a name that no shelf has. */
export function stockIdOf(name: string): string | null {
  const before = known.get(name);
  if (before !== undefined) return before;
  let best: string | null = null, length = 0;
  for (const item of STOCK) {
    if (item.not?.some(n => mentions(name, n))) continue;
    // The longest name that fits is the most exact one.
    for (const w of item.words ?? [item.name]) if (w.length > length && mentions(name, w)) { best = item.id; length = w.length; }
  }
  // Only when nothing else fits: "טונה במים" is not water.
  if (!best && mentions(name, 'מים')) best = WATER;
  known.set(name, best);
  return best;
}

/** People say less than recipes do: "עוף" is enough for chicken breast. */
const SAID: Record<string, string> = { עוף: 'chickenbreast', הודו: 'chickenbreast', גבינה: 'whitecheese', ירק: 'parsley' };

/** What a typed or dictated list names: "עוף, שתי עגבניות וסוכר חום". Words that mean nothing are left out. */
export function readList(text: string): string[] {
  const found = new Set<string>();
  for (const part of text.split(/[,;.\n]+/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    for (let at = 0; at < words.length;) {
      let step = 1;
      // Longer names first: "סוכר חום" is not sugar and something brown.
      for (const n of [3, 2, 1]) {
        if (at + n > words.length) continue;
        const id = named(words.slice(at, at + n));
        if (id) { found.add(id); step = n; break; }
      }
      at += step;
    }
  }
  found.delete(WATER);
  return [...found];
}

function named(words: string[]): string | null {
  const phrase = words.join(' ');
  const id = stockIdOf(phrase);
  if (words.length === 1) return id ?? SAID[phrase] ?? SAID[phrase.replace(/^ו/, '')] ?? null;
  const item = id && stockItem(id);
  return item && (item.words ?? [item.name]).some(w => w.split(' ').length === words.length && mentions(phrase, w)) ? item.id : null;
}
