import { mentions } from './search';

/** The things a kitchen has, each once, however recipes call it: "קמח לבן" and "קמח לחם" are both flour. */
const once2 = (work: (word: string, isRefused: boolean) => string | null) => { const known = new Map<string, string | null>(); return (word: string, isRefused = false) => { const key = (isRefused ? '-' : '+') + word; let found = known.get(key); if (found === undefined) known.set(key, found = work(word, isRefused)); return found; }; };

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
    { id: 'onion', name: 'בצל', words: ['בצל', 'שאלוט', 'בצלי', 'בצלצלים'], not: ['ירוק', 'אבקת', 'גבישי', 'יבש', 'פריך'] },
    { id: 'garlic', name: 'שום', not: ['אבקת', 'גבישי', 'יבש'] },
    { id: 'tomato', name: 'עגבניות', words: ['עגבניות', 'עגבנייה'], not: ['רסק', 'רכז', 'רוטב', 'מיץ', 'מחית', 'מרוסקות', 'משומרות', 'מיובשות'] },
    { id: 'cucumber', name: 'מלפפון', not: ['חמוץ'] },
    { id: 'pepper', name: 'פלפל', words: ['פלפל', 'גמבה', 'גמבות'], not: ['שחור', 'לבן', 'חריף', 'אנגלי', 'צ׳ילי', 'גרוס', 'טחון', 'קאיין', 'שאטה', 'ורוד', 'סצ׳ואן', 'צ׳ומה'] },
    { id: 'hotpepper', name: 'פלפל חריף', words: ['פלפל חריף', 'פלפל צ׳ילי', 'פלפלי צ׳ילי', 'צ׳ילי ירוק', 'צ׳ילי אדום', 'צ׳ילי טרי', 'ג׳לפניו', 'חלפיניו'], not: ['גרוס', 'טחון', 'אבקת'] },
    { id: 'carrot', name: 'גזר' },
    { id: 'potato', name: 'תפוחי אדמה', words: ['תפוח אדמה', 'תפוחי אדמה'], not: ['קמח', 'עמילן', 'תבלין'] },
    { id: 'sweetpotato', name: 'בטטה' },
    { id: 'zucchini', name: 'קישוא', words: ['קישוא', 'זוקיני'] },
    { id: 'eggplant', name: 'חציל' },
    { id: 'pumpkin', name: 'דלעת', not: ['גרעיני'] },
    { id: 'cabbage', name: 'כרוב', not: ['כבוש', 'חמוץ', 'ניצנים'] },
    { id: 'cauliflower', name: 'כרובית' },
    { id: 'broccoli', name: 'ברוקולי' },
    { id: 'mushrooms', name: 'פטריות', words: ['פטריות', 'שמפיניון', 'פורטובלו'], not: ['אבקת'] },
    { id: 'spinach', name: 'תרד' },
    { id: 'lettuce', name: 'חסה' },
    { id: 'peas', name: 'אפונה', not: ['יבשה'] },
    { id: 'corn', name: 'תירס', not: ['קמח', 'עמילן', 'שמן', 'סירופ', 'שניצל', 'טורטיות', 'פריכיות'] },
    { id: 'springonion', name: 'בצל ירוק' },
    { id: 'ginger', name: 'ג׳ינג׳ר', not: ['טחון', 'אבקת'] },
    { id: 'greenbeans', name: 'שעועית ירוקה', words: ['שעועית ירוקה'] },
    { id: 'leek', name: 'כרישה', words: ['כרישה', 'כרישות', 'כרשה', 'כרשות', 'פרסה'] },
    { id: 'fennel', name: 'שומר', words: ['שומר', 'שומרים'], not: ['זרעי', 'טחון', 'משומר', 'משומרים', 'משומרות'] },
    { id: 'beet', name: 'סלק' },
  ] },
  { id: 'herbs', name: 'עשבים ופירות', items: [
    { id: 'lemon', name: 'לימון', not: ['מלח', 'כבוש', 'כבושים'] },
    { id: 'parsley', name: 'פטרוזיליה', not: ['יבשה', 'מיובשת', 'שורש'] },
    { id: 'coriander', name: 'כוסברה', not: ['טחונה', 'זרעי', 'גרגרי', 'יבשה', 'מיובשת'] },
    { id: 'dill', name: 'שמיר', not: ['יבש', 'מיובש'] },
    { id: 'mint', name: 'נענע', not: ['יבשה', 'מיובשת'] },
    { id: 'basil', name: 'בזיליקום', not: ['יבש', 'מיובש'] },
    { id: 'apple', name: 'תפוח', words: ['תפוח', 'תפוחי עץ'], not: ['אדמה', 'קמח', 'רסק', 'חומץ', 'מיץ'] },
    { id: 'banana', name: 'בננה' },
    { id: 'orange', name: 'תפוז' },
    { id: 'berries', name: 'פירות יער', words: ['פירות יער', 'תותים', 'אוכמניות', 'פטל'] },
  ] },
  { id: 'protein', name: 'בשר, עוף ודגים', items: [
    { id: 'chickenbreast', name: 'חזה עוף', words: ['חזה עוף', 'חזה הודו'] },
    { id: 'chickenparts', name: 'כרעיים או פרגיות', words: ['שוקי עוף', 'שוקיים', 'כרעיים', 'פרגיות', 'פרגית', 'ירכיים', 'כנפיים', 'כרעי עוף'] },
    { id: 'ground', name: 'בשר טחון', words: ['בשר טחון', 'בקר טחון', 'כבש טחון', 'הודו טחון', 'עוף טחון'], not: ['מהצומח', 'צמחי', 'טבעוני'] },
    { id: 'beef', name: 'בשר לבישול', words: ['בשר', 'בקר', 'אסאדו', 'אנטריקוט', 'צלי כתף', 'סינטה', 'שייטל', 'שפונדרה', 'אוסובוקו', 'שריר', 'אונטריב', 'בריסקט'], not: ['טחון', 'מרק', 'ציר', 'כבד', 'לשון', 'טחול', 'נקניקיות', 'קציצות', 'תבלין', 'מלח', 'מהצומח', 'גבינת'] },
    { id: 'salmon', name: 'סלמון', not: ['מלח', 'תבלין', 'ביצי'] },
    { id: 'fish', name: 'דג לבן', words: ['דג', 'דגים', 'דניס', 'לברק', 'אמנון', 'מושט', 'בורי', 'נסיכת הנילוס', 'בקלה', 'פורל', 'קרפיון', 'לוקוס', 'הליבוט', 'מוסר', 'ברמונדי', 'הייק', 'סול', 'ברבוניות'], not: ['שעועית', 'רוטב', 'תבלין', 'ציר', 'ביצי', 'קציצות', 'קבב', 'אצבעות', 'מלוח'] },
    { id: 'tuna', name: 'טונה', not: ['וון'] },
    { id: 'tofu', name: 'טופו' },
  ] },
  { id: 'dairy', name: 'ביצים וחלב', items: [
    { id: 'eggs', name: 'ביצים', words: ['ביצים', 'ביצה', 'חלמונים', 'חלמון', 'חלבונים', 'חלבון', 'ביצי'], not: ['דגים', 'קינדר', 'שוקולד', 'סלמון', 'אבקת', 'אטריות', 'נודלס', 'מיונז'] },
    { id: 'milk', name: 'חלב', not: ['קוקוס', 'שקדים', 'סויה', 'שוקולד', 'אורז', 'שיבולת', 'אבקת', 'מחלב', 'מרוכז', 'ממותק', 'מאודה', 'ריבת', 'פודינג'] },
    { id: 'butter', name: 'חמאה', not: ['בוטנים', 'שקדים', 'קקאו'] },
    { id: 'whitecheese', name: 'גבינה לבנה', words: ['גבינה לבנה', 'גבינת שמנת', 'גבינת טוב טעם', 'גבינת חמד'] },
    { id: 'cottage', name: 'קוטג׳' },
    { id: 'yellowcheese', name: 'גבינה צהובה', words: ['גבינה צהובה', 'צ׳דר'] },
    { id: 'mozzarella', name: 'מוצרלה' },
    { id: 'parmesan', name: 'פרמזן' },
    { id: 'feta', name: 'בולגרית', words: ['בולגרית', 'פטה'] },
    { id: 'ricotta', name: 'ריקוטה' },
    { id: 'yogurt', name: 'יוגורט' },
    { id: 'cream', name: 'שמנת מתוקה', words: ['שמנת'], not: ['חמוצה', 'גבינת', 'קוקוס', 'סויה', 'צמחית', 'טבעונית'] },
    { id: 'sourcream', name: 'שמנת חמוצה' },
  ] },
  { id: 'dry', name: 'יבשים וקופסאות', items: [
    { id: 'rice', name: 'אורז', not: ['קמח', 'חומץ', 'חלב', 'משקה', 'דפי', 'ניירות', 'אטריות', 'נודלס', 'פריכיות', 'פצפוצי', 'תפוח', 'תבלין'] },
    { id: 'pasta', name: 'פסטה', words: ['פסטה', 'ספגטי', 'אטריות', 'פנה', 'איטריות', 'מקרוני', 'נודלס', 'פוזילי', 'ריגטוני', 'ספגטיני', 'לינגוויני', 'פטוצ׳יני', 'טליאטלה', 'פפרדלה', 'פרפלה', 'אורזו', 'קסרצ׳ה', 'אורקייטה', 'זיטי'], not: ['אורז', 'רוטב', 'קמח', 'מי', 'מלח', 'שעועית', 'זכוכית', 'קדאיף'] },
    { id: 'lasagna', name: 'דפי לזניה', words: ['לזניה'] },
    { id: 'couscous', name: 'קוסקוס', not: ['פתיתים'] },
    { id: 'bulgur', name: 'בורגול' },
    { id: 'quinoa', name: 'קינואה' },
    { id: 'ptitim', name: 'פתיתים' },
    { id: 'redlentils', name: 'עדשים כתומות', words: ['עדשים כתומות', 'עדשים אדומות'] },
    { id: 'lentils', name: 'עדשים', not: ['כתומות', 'אדומות', 'קמח'] },
    { id: 'chickpeas', name: 'גרגרי חומוס', words: ['גרגרי חומוס', 'חומוס'], not: ['קמח'] },
    { id: 'beans', name: 'שעועית', not: ['ירוקה', 'אטריות', 'קמח', 'נבטי'] },
    { id: 'crushedtomatoes', name: 'עגבניות מרוסקות', words: ['עגבניות מרוסקות', 'רוטב עגבניות', 'מחית עגבניות', 'עגבניות משומרות'] },
    { id: 'tomatopaste', name: 'רסק עגבניות', words: ['רסק עגבניות', 'רסק', 'רכז עגבניות'], not: ['תפוחים'] },
    { id: 'coconutmilk', name: 'קרם קוקוס', words: ['קרם קוקוס', 'חלב קוקוס'] },
    { id: 'bread', name: 'לחם', words: ['לחם', 'חלה', 'פיתה', 'פיתות', 'לחמנייה', 'לחמניות', 'בגט', 'טוסט', 'צ׳יאבטה', 'לאפה', 'בריוש'], not: ['פירורי', 'קמח', 'תבלין'] },
    { id: 'breadcrumbs', name: 'פירורי לחם' },
    { id: 'matzomeal', name: 'קמח מצה' },
    { id: 'cornflakes', name: 'קורנפלקס' },
    { id: 'oats', name: 'שיבולת שועל', not: ['משקה', 'חלב', 'קמח', 'סובין'] },
    { id: 'nuts', name: 'אגוזים', words: ['אגוזים', 'אגוזי', 'פקאן'], not: ['מוסקט', 'קוקוס', 'ללא', 'בלי', 'ליקר', 'שמן', 'חמאת', 'ממרח'] },
    { id: 'almonds', name: 'שקדים', not: ['חמאת', 'משקה', 'חלב', 'קמח', 'טחונים', 'אבקת', 'תמצית', 'ליקר', 'גבינת', 'יוגורט'] },
    { id: 'seeds', name: 'גרעינים', words: ['גרעיני', 'גרעינים'], not: ['ללא', 'בלי', 'תירס', 'רימון'] },
    { id: 'sesame', name: 'שומשום', words: ['שומשום', 'סומסום'], not: ['שמן', 'טחינה'] },
    { id: 'raisins', name: 'צימוקים', words: ['צימוקים', 'חמוציות'] },
  ] },
  { id: 'baking', name: 'לאפייה', items: [
    { id: 'flour', name: 'קמח', not: ['מצה', 'חומוס', 'אדמה', 'תירס', 'שקדים', 'אורז', 'גלוטן', 'קוקוס', 'טף', 'דוחן', 'סורגום', 'כוסמת', 'טפיוקה', 'שיבולת', 'עדשים', 'קינואה', 'סויה', 'בוטנים', 'פולנטה', 'ארורוט', 'מרנטת'] },
    { id: 'groundalmonds', name: 'שקדים טחונים', words: ['שקדים טחונים', 'קמח שקדים', 'אבקת שקדים'] },
    { id: 'sugar', name: 'סוכר', not: ['חום', 'דמררה', 'וניל', 'אבקת', 'קוקוס', 'ללא', 'בלי', 'תחליף', 'מסוכרים', 'סירופ', 'מי'] },
    { id: 'brownsugar', name: 'סוכר חום', words: ['סוכר חום', 'סוכר דמררה'] },
    { id: 'icingsugar', name: 'אבקת סוכר' },
    { id: 'bakingpowder', name: 'אבקת אפייה' },
    { id: 'bakingsoda', name: 'סודה לשתייה' },
    { id: 'yeast', name: 'שמרים' },
    { id: 'cocoa', name: 'קקאו', not: ['חמאת', 'פולי', 'ניבס', 'ממרח'] },
    { id: 'chocolate', name: 'שוקולד', not: ['ממרח', 'השחר', 'פודינג', 'מעדן', 'ביסקוויטים', 'עוגיות'] },
    { id: 'cornflour', name: 'קורנפלור', words: ['קורנפלור', 'עמילן', 'קמח תפוחי אדמה', 'קמח תפוח אדמה', 'קמח תפו״ח'] },
    { id: 'coconut', name: 'קוקוס', not: ['קרם', 'חלב', 'שמן', 'סוכר', 'קמח', 'מי', 'משקה', 'יוגורט', 'שמנת', 'אמינוס', 'אגוז'] },
    { id: 'vanilla', name: 'וניל', words: ['וניל'], not: ['גלידת', 'פודינג'] },
  ] },
  { id: 'sauces', name: 'רטבים ותבלינים', items: [
    { id: 'salt', name: 'מלח', not: ['לימון', 'סלרי'], basic: true },
    { id: 'blackpepper', name: 'פלפל שחור', words: ['פלפל שחור', 'פלפל גרוס', 'פלפל טחון'], not: ['לבן', 'אנגלי', 'אדום', 'חריף', 'קאיין', 'ורוד', 'שאטה'], basic: true },
    { id: 'oil', name: 'שמן', not: ['זית', 'שומשום', 'קוקוס', 'בשמן', 'בוטנים', 'אגוזים', 'כמהין', 'אבוקדו'], basic: true },
    { id: 'oliveoil', name: 'שמן זית', basic: true },
    { id: 'soy', name: 'רוטב סויה', words: ['רוטב סויה', 'סויה', 'תמרי'], not: ['משקה', 'חלב', 'שמן', 'פתיתי', 'קוביות', 'שעועית', 'פולי', 'שניצל', 'נבטי', 'לציטין', 'קמח', 'מעדן', 'נקניקיות', 'יוגורט', 'גבינת', 'שמנת', 'מג׳הול'] },
    { id: 'honey', name: 'דבש', not: ['תמרים'] },
    { id: 'silan', name: 'סילאן', words: ['סילאן', 'דבש תמרים'] },
    { id: 'tahini', name: 'טחינה' },
    { id: 'vinegar', name: 'חומץ' },
    { id: 'mustard', name: 'חרדל', not: ['זרעי', 'גרגרי', 'אבקת'] },
    { id: 'mayo', name: 'מיונז' },
    { id: 'chilisauce', name: 'צ׳ילי מתוק' },
    { id: 'olives', name: 'זיתים', words: ['זיתים', 'זיתי'] },
    { id: 'paprika', name: 'פפריקה' },
    { id: 'chiliflakes', name: 'צ׳ילי גרוס', words: ['צ׳ילי גרוס', 'פתיתי צ׳ילי', 'שבבי צ׳ילי', 'צ׳ילי יבש', 'פלפל צ׳ילי יבש', 'פלפל חריף יבש', 'שאטה'], not: ['טרי', 'טריים'] },
    { id: 'cumin', name: 'כמון' },
    { id: 'turmeric', name: 'כורכום' },
    { id: 'curry', name: 'קארי' },
    { id: 'cinnamon', name: 'קינמון' },
    { id: 'thyme', name: 'תימין', words: ['תימין', 'קורנית'] },
    { id: 'rosemary', name: 'רוזמרין' },
    { id: 'oregano', name: 'אורגנו' },
  ] },
  { id: 'leftovers', name: 'נשאר מאתמול', items: [
    { id: 'leftrice', name: 'אורז מאתמול', words: ['אורז מאתמול'] },
    { id: 'leftchicken', name: 'עוף מאתמול', words: ['עוף מאתמול', 'חזה עוף מאתמול'] },
    { id: 'leftpotato', name: 'תפוחי אדמה מאתמול', words: ['תפוחי אדמה מאתמול', 'תפוח אדמה מאתמול'] },
    { id: 'leftpasta', name: 'פסטה מאתמול', words: ['פסטה מאתמול'] },
  ] },
];

export const STOCK: StockItem[] = SHELVES.flatMap(s => s.items);
/** What a shop or a kitchen may have. What remained from yesterday is only there when somebody says so. */
export const ANYTHING: ReadonlySet<string> = new Set(STOCK.filter(i => !i.id.startsWith('left')).map(i => i.id));
/** What does not wait: this is what may have to be used up today. */
export const SPOILS: ReadonlySet<string> = new Set(SHELVES.filter(s => ['vegetables', 'herbs', 'protein', 'dairy', 'leftovers'].includes(s.id)).flatMap(s => s.items.map(i => i.id)));
const BY_ID = new Map(STOCK.map(i => [i.id, i]));
export const stockItem = (id: string) => BY_ID.get(id);
export const BASICS = STOCK.filter(i => i.basic).map(i => i.id);
/** Small things that a dish can be made without, if need be. */
const MINOR = new Set(SHELVES.filter(s => s.id === 'herbs' || s.id === 'sauces').flatMap(s => s.items.map(i => i.id)).filter(id => !['apple', 'banana', 'orange', 'berries'].includes(id)).concat('cornflour', 'hotpepper', 'sesame', 'seeds', 'garlic', 'ginger', 'vanilla'));
export const isMinor = (id: string) => MINOR.has(id);

/** Nobody needs to say that there is water in the tap. */
export const WATER = 'water';

const known = new Map<string, string | null>();

/** What may come instead of it, or is said about it: "שמן, או חמאה", "חלב או מיץ תפוזים". "בשר בקר, טחון" and "נענע, יבשה" are one name. */
const ASIDE = /\s*(?:\\|,(?!\s*(?:טחונ?|מיובשו?ת?|יבש(?=[הוי])ו?ת?|כבושו?ת?)[הים]{0,2}(?![א-ת]))|\(|\/|(?<=\S{2})\sאו\s)/;
/** Which item a name means; null for a name that no shelf has. What is written first decides, if it is known. */
export function stockIdOf(name: string): string | null {
  const before = known.get(name);
  if (before !== undefined) return before;
  // "פלפל, שחור גרוס", "עגבניות, מרוסקות": a comma in the middle of a name. Only both halves together say which one it is.
  const [first = '', next = ''] = name.split(ASIDE), kind = name.startsWith(`${first},`) && /^ (?!לא |בלי |ללא )[א-ת]+(?: [א-ת]+)?/.exec(next)?.[0], whole = kind && itemIn(first + kind);
  const id = (whole && whole !== itemIn(kind) && itemIn(first) && whole) || (first && first !== name && stockIdOf(first)) || itemIn(name);
  known.set(name, id);
  return id;
}
function itemIn(name: string): string | null {
  let best: string | null = null, length = 0;
  // A teaspoon is not a pita.
  const said = name.replace(/(?<![א-ת])כפי(?:ת|ות)(?![א-ת])/g, ' ');
  for (const item of STOCK) {
    if (item.not?.some(n => mentions(name, n))) continue;
    // The longest name that fits is the most exact one.
    for (const w of item.words ?? [item.name]) if (w.length > length && mentions(said, w)) { best = item.id; length = w.length; }
  }
  // Only when nothing else fits: "טונה במים" is not water.
  if (/^(מים|מי (ברז|עדן))([\s,]|$)/.test(name) || (!best && /^((?!או )[^\s/]+ ){0,2}מים([\s,]|$)/.test(name))) best = WATER;
  return best;
}

/** People say less than recipes do: "עוף" is enough for chicken breast. */
// Without a prototype: somebody may write "constructor".
const SAID = { __proto__: null, עוף: 'chickenbreast', הודו: 'chickenbreast', גבינה: 'whitecheese', ירק: 'parsley', המבורגר: 'ground', קינוואה: 'quinoa', זנגביל: 'ginger', זנגוויל: 'ginger' } as unknown as Record<string, string>;

/** What is something else than its words say: on no shelf, or on another one. */
const OTHER: Array<[RegExp, string | null]> = [
  [/^ו?(פלפל לבן|שמנת צמחית|סלמון מעושן|חומוס מוכן|(ממרח|סלט) חומוס|אגוז מוסקט|(כבד|כבדי|לבבות|קורקבני) (עוף|הודו)|(חלב|משקה) (סויה|שקדים|אורז|שיבולת שועל)|מלפפו(ן|נים) חמו(ץ|צים)|קמח (תירס|אורז|חומוס|כוסמת|קוקוס)|(אטריות|נודלס|דפי) אורז|שמן שומשום|שניצל תירס|אבקת (מרק|שום|בצל)( עוף)?|כרוב (כבוש|חמוץ)|מיץ תפוחים|עגבניות מיובשות)$/, null],
  // Said of what is in a box in the fridge. A cooked thing is not raw at home.
  [/^ו?(שאריות (של )?אורז|אורז (מבושל|מוכן|שנשאר|קר))$/, 'leftrice'], [/^ו?(שאריות (של )?פסטה|פסטה (מבושלת|מוכנה|שנשארה|קרה))$/, 'leftpasta'],
  [/^ו?(שאריות (של )?(חזה )?עוף|(חזה )?עוף (מבושל|מוכן|שנשאר|צלוי|קר))$/, 'leftchicken'],
  [/^ו?אורז (לבן |מלא |בסמטי |יסמין )?מאתמול$/, 'leftrice'], [/^ו?(פסטה|ספגטי|אטריות|מקרוני|פנה) מאתמול$/, 'leftpasta'], [/^ו?(חזה |שוקי |כרעי )?עוף מאתמול$/, 'leftchicken'], [/^ו?תפוחי? אדמה מאתמול$/, 'leftpotato'],
  // Cooked, and there is no shelf for it.
  [/^ו?(בשר|בשר טחון|בקר|צלי|סלמון|דג|דגים|קוסקוס|בורגול|קינואה|פתיתים|עדשים|שעועית|מרק|פרגיות|הודו|אסאדו) מאתמול$/, null],
  // Breaded, and so not what plain chicken is.
  [/^ו?שניצלי?ם? (מוכן|מוכנים|שנשארו?|מאתמול|קרים?)$/, null], [/^ו?תפוחי אדמה (מבושלים|אפויים|שנשארו?)$/, 'leftpotato'], [/^ו?פירה( (מוכן|שנשאר|מאתמול))?$/, null],
  [/^ו?עוף שלם$/, 'chickenparts'], [/^ו?טחון (בקר|הודו|עוף)$/, 'ground'], [/^ו?עדשים אדומות$/, 'redlentils'], [/^ו?(פרי|פירות) יער$/, 'berries'], [/^ו?צ[׳'’]?ילי$/, 'hotpepper'], [/^ו?(טונה|סרדינים) ב(שמן|מים)( זית)?$/, 'tuna'],
  [/^ו?סוכר וניל$/, 'vanilla'], [/^ו?חומץ תפוחים$/, 'vinegar'], [/^ו?גבינה בולגרית$/, 'feta'],
];
/** "אין לי אורז", "בלי ביצים", "אלרגית לאגוזים": not at home, or not wanted, until the end of this part of the list. */
const NOT_HERE = /^ו?(סיימ(תי|נו)|גמר(תי|נו)|אזל[הו]?|אין|חוץ|בלי|ללא|לא|נגמר[הו]?|חסר[הו]?|ש?אלרגי(ת|ים)?|ש?רגיש(ה|ים)?)$/;

/** What a typed or dictated list names: "עוף, שתי עגבניות וסוכר חום". Words that mean nothing are left out. */
export const readList = (text: string): string[] => {
  // Most of what is read is no list with news in it.
  if (!NEWS.test(text)) return readPlain(text);
  return [...new Set(partsOf(text).filter(p => p.says === 'here').flatMap(p => readPlain(p.text)))];
};
const NEWS = /נגמר|אזל|סיימ|גמר|זרק|אכלנו|אכלתי|השתמש|התקלקל|חסר|אין|להוריד|תוריד|תמחק|למחוק|לקנות|צריכ|צריך|תקנ|לא נשאר|לא נותר|לא קנ/;
function readPlain(text: string): string[] {
  const found = new Set<string>();
  for (const part of text.replace(/(^|\s)(?:מה|ל|ב)שוק(?=\s|$)/g, '$1').replace(/[א-ת][א-ת׳']{3,}/g, w => (NOT_HERE.test(w) ? w : heardAs(w) ?? w)).replace(/(^|\s)(מה?שבת|מה?שישי|משלשום|מאמש|מהצהריים|מה?חג)(?=\s|$|[,.;])/g, '$1מאתמול').replace(/(\d)(?=[א-ת]{2})/g, '$1 ').split(/[,;.\n/+&|•·]+|\s-\s|(?<=[א-ת])[-־](?=[א-ת])/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    let out = false;
    for (let at = 0; at < words.length;) {
      if (NOT_HERE.test(words[at]!)) out = true; else if (/^ו?(יש|עם|אבל)$/.test(words[at]!)) out = false;
      if (out) { at++; continue; }
      let step = 1;
      // By itself it is meat; after the name of a spice it is not.
      if (/^[ומ]?טחון$/.test(words[at]!) && (!at || /^(קילו|חצי|רבע|גרם|ג|קג|ק["״]ג|\d+|עם|יש|לי|קצת|חבילת|מכינים|עושים)$/.test(words[at - 1]!)) && !/^(בקר|הודו|עוף)$/.test(words[at + 1] ?? '')) { found.add('ground'); at++; continue; }
      // On the table they are two shakers, and not a vegetable.
      if (words[at] === 'מלח' && words[at + 1] === 'ופלפל' && !/^(חריף|אדום|ירוק|צהוב|לבן)$/.test(words[at + 2] ?? '')) { found.add('salt'); found.add('blackpepper'); at += 2; continue; }
      // Longer names first: "סוכר חום" is not sugar and something brown.
      for (const n of [3, 2, 1]) {
        if (at + n > words.length) continue;
        const other = OTHER.find(([say]) => say.test(words.slice(at, at + n).join(' ')));
        if (other) { if (other[1]) found.add(other[1]); step = n; break; }
        const id = named(words.slice(at, at + n));
        if (id) { found.add(id); step = n; break; }
      }
      at += step;
    }
  }
  found.delete(WATER);
  return [...found];
}

/** What a part of a list says about what it names, wherever in it the word stands: "נגמר החלב", "החלב נגמר", "זרקתי את התרד". */
const GONE = /^[ושכ]{0,2}(?:נגמר[הו]?|אזל[הו]?|סיימ(?:תי|נו)|גמר(?:תי|נו)|זרק(?:תי|נו)|אכלנו|אכלתי|השתמש(?:תי|נו)|התקלקל[הו]?|חסר(?:ה|ים|ות)?|אין|ת?להוריד|תורידו?|תורידי|להוריד|תמחקו?|תמחקי|למחוק)$/;
/** Not at home yet, and nobody said that it was. */
const TO_BUY = /^[ושכ]{0,2}(?:לקנות|לקנ|צריכ(?:ה|ים)|צריך|תקנה|תקני)$/;
const HERE = /^ו?(?:אבל|יש|קנינו|קניתי|הבאתי|הבאנו|נשאר[הו]?|עם)$/, NEXT = /\s+(?=(?:ו?יש|אבל|ו?קנינו|ו?קניתי|ו?הבאתי|ו?הבאנו|ו?נשאר[הו]?|ו?צריכ(?:ה|ים)|ו?צריך|לקנות)(?:\s|$))/;
interface Part { says: 'here' | 'gone' | 'neither'; text: string }
const foods = (words: string[]) => readPlain(words.filter(w => !GONE.test(w) && !NOT_HERE.test(w)).join(' '));
/** "אין חלב, ביצים ולחם": one list of what is missing, told by its last ו. "נגמר החלב, עוף וגזר" is two: the first is spoken of as known, and the others are not. */
const asOneList = (text: string) => text.replace(/\s*[,.]\s*(?=ו?(?:קניתי|קנינו|הבאתי|הבאנו) (?:חדש|אחר)\S*\s*(?:$|[,.;\n]))/g, ' ').split(/([;.\n]+)/).map(line => {
  const pieces = line.split(','), isNews = (p: string) => p.trim().split(/\s+/).some(w => GONE.test(w) || HERE.test(w) || TO_BUY.test(w));
  const first = pieces[0]!.trim().split(/\s+/), rest = first.slice(1).filter(w => foods([w]).length), last = pieces.at(-1)!.trim().split(/\s+/).at(-1)!;
  const isSame = pieces.slice(1).every(p => { const w = p.trim().split(/\s+/)[0]!; return Boolean(rest[0]?.startsWith('ה')) === w.startsWith('ה'); });
  return pieces.length > 1 && GONE.test(first[0]!) && rest.length && !pieces.slice(1).some(isNews) && /^ו[א-ת]{2}/.test(last) && foods([last]).length && isSame ? pieces.join(' ') : line;
}).join('');
/** Dictation has no commas, so a word that says something new begins a part: "קנינו גזר ונגמר הבצל". At the end of a part it belongs to what came before it. */
function partsOf(text: string): Part[] {
  // "הביצים נגמרו וגם החלב"
  return asOneList(text.replace(/(?<=(?:נגמר[הו]?|אזל[הו]?|התקלקל[הו]?))\s+ו?גם\s+(?=ה[א-ת]+\s*(?:$|[,.;\n]|ו?ה[א-ת]))/g, ', נגמר ')).split(/[,;.\n]+/).flatMap(piece => {
    const parts: string[][] = [[]];
    const all = piece.trim().split(/\s+/).filter(Boolean);
    all.forEach((w, k) => {
      const now = parts.at(-1)!, hasFood = foods(now).length > 0;
      const isLast = !foods(` ${all.slice(k + 1).join(' ')}`.split(NEXT)[0]!.split(' ')).length, hasNews = now.some(x => GONE.test(x));
      // "יש מלפפונים העגבניות נגמרו": of what is here only the last is gone.
      if (GONE.test(w) && isLast && now.length > 1 && HERE.test(now[0]!) && !hasNews && foods(now).length > 1 && !/^ו?(?:לא|כמעט)$/.test(now.at(-1)!)) { let from = now.length - 1; while (from > 1 && !foods(now.slice(from)).length) from--; if (from > 1 && foods(now.slice(from - 1)).join() !== foods(now.slice(from)).concat(foods([now[from - 1]!])).join() && foods(now.slice(from - 1)).length === 1) from--; parts.push([...now.splice(from), w]); return; }
      if (hasFood && !/^ו?(?:לא|כמעט)$/.test(now.at(-1)!) && (HERE.test(w) || TO_BUY.test(w) || (GONE.test(w) && !isLast) || (/^ו?(?:לא|כמעט)$/.test(w) && (GONE.test(all[k + 1] ?? '') || HERE.test(all[k + 1] ?? '')) && !isLast)) || (hasNews && HERE.test(w) && !/^ו?עם$/.test(w) && !isLast)) parts.push([w]); else now.push(w);
    });
    return parts.filter(p => p.length).map((p, i, all): Part => {
      const said = p.join(' '), next = all[i + 1], left = /(?:^|\s)(?:ו?לא|כמעט) נגמר/.test(said) || /(?:^|\s)נגמר\S*(?: \S+)? כמעט/.test(said);
      const not = /(?:^|\s)(?:ו?לא) (?:נשאר|נותר)/.test(said);
      // "החלב נגמר וקניתי חדש", "השתמשתי בחצי מהשמנת": there is some.
      if (next && !foods(next).length && /^ו?(?:אבל )?(?:קניתי|קנינו|הבאתי|הבאנו) (?:\S+ )?(?:חדש|עוד|אחר)/.test(next.join(' ')) || /(?:^|\s)ב?(?:חצי|רבע|שליש|קצת|חלק|מעט) (?:\S+ )?מ/.test(said) && p.some(w => GONE.test(w))) return { text: p.filter(w => !GONE.test(w)).join(' '), says: 'here' };
      return { text: p.filter(w => !GONE.test(w)).join(' ').replace(/(^|\s)(?:עוד |עדיין )?(?:לא|כמעט)(?: נשאר[הו]?| נותר[הו]?)?(?=\s|$)/g, left || not ? '$1' : '$&'), says: left ? 'here' : not || p.some(w => GONE.test(w)) && !/(?:^|\s)כי (?:נגמר|אין)/.test(said) ? 'gone' : p.some(w => TO_BUY.test(w)) || /(?:^|\s)ו?לא קנ(?:ינו|יתי)/.test(said) ? 'neither' : 'here' };
    });
  });
}

/** What a list says is no longer at home: "נגמר החלב", "אין יותר ביצים". What is only not wanted is not gone. */
export const goneIn = (text: string) => partsOf(text).filter(p => p.says === 'gone').flatMap(p => readPlain(p.text));

/** The parts of a list that nothing was understood from, for saying so. */
export const unread = (text: string) => text.split(/[,;\n]+/).map(p => p.trim()).filter(p => /[א-ת]{2}/.test(p) && !p.split(/\s+/).some(w => NOT_HERE.test(w)) && !readList(p).length);

/** Letters that sound the same, each pair both ways. */
const ALIKE = /^(?:טת|תט|כק|קכ|כח|חכ|אע|עא|הא|אה|םמ|מם|ןנ|נן|ךכ|כך|ףפ|פף|ץצ|צץ)$/;
/** How far a word is from another by the ear: a letter that sounds the same is one, and so is an א, ו or י that is heard and not always written. Any other letter is too far. */
function farByEar(a: string, b: string, most: number): number {
  let row: number[] = Array.from({ length: b.length + 1 }, (_, j) => (j ? 99 : 0));
  for (let i = 1; i <= a.length; i++) {
    const mute = /[אוי]/.test(a[i - 1]!), next = [99];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : ALIKE.test(a[i - 1]! + b[j - 1]!) ? 1 : 99), row[j]! + (mute ? 1 : 99), next[j - 1]! + (/[אוי]/.test(b[j - 1]!) ? 1 : 99)));
    row = next;
    if (Math.min(...row) > most) return 99;
  }
  return row[b.length]!;
}
/** Words of every request, which are not foods when they are written by the ear. */
const PLAIN = ['מתכון', 'מתכונים', 'משהו', 'בבקשה', 'ארוחה', 'ארוחת', 'לארוחה', 'צריך', 'צריכה', 'רוצה', 'לבשל', 'להכין', 'אפשר', 'ילדים', 'לילדים', 'אנשים', 'דקות', 'טעים', 'טעימה', 'בריא', 'קליל', 'מהיר', 'מוכן', 'לכולם', 'אוכל', 'לאכול', 'שבת', 'לשבת', 'תודה', 'שעות', 'אחרי', 'לפני', 'הכל', 'כולם', 'בוקר', 'לבוקר', 'בערב', 'לערב', 'צהריים', 'היום', 'שומן', 'פלאפל', 'לאבנה', 'חולה', 'קרוב', 'חבושים', 'מליח', 'כבשים', 'אדום', 'אדומה', 'לחים', 'שאלות', 'שימורים', 'בשימורים', 'משימורים', 'פסאטה', 'קרום', 'צלוי', 'צלויה', 'חמה', 'שווקים', 'בלאדי', 'פרוסה', 'תמר', 'תמרים'];
const isPlain = (word: string) => PLAIN.some(h => h === word || (Math.abs(h.length - word.length) < 2 && farByEar(word, h, 1) < 2));
let heardWords: Set<string> | undefined;
/** Without the letters that are only heard. */
const bones = (w: string) => w.replace(/(?<=.)[אוי]/g, '').replace(/(?<=..)ה$/, '');
/**
 * The food that a word is when it is read aloud: "אדשים", "תפוכי", "תחינה". Null for a word that is right as it is, or is like nothing.
 * What is only longer or shorter by an א, ו or י is often another word (falafel is not a pepper), so that is a guess only for what is refused.
 */
export const heardAs = once2((word, isRefused) => {
  heardWords ??= new Set([...STOCK.flatMap(i => i.words ?? [i.name]), 'כבושים', 'חמוצים', 'ירק', 'ירקות', 'פירות'].flatMap(n => n.replace(/׳/g, '').split(' ')).filter(w => w.length > 2));
  if (word.length < (isRefused ? 3 : 4) || heardWords.has(word) || stockIdOf(word) || STOCK.some(i => i.not?.includes(word))) return null;
  // "מטכון" is a recipe, and not something ground.
  if (isPlain(word)) return null;
  const like = (w: string): string | null => {
    const most = w.length > 5 ? 2 : 1;
    let best: string | null = null, far = most + 1;
    for (const h of heardWords!) if (Math.abs(h.length - w.length) <= most && (h[0] === w[0] || ALIKE.test(w[0]! + h[0]!)) && (isRefused || bones(h) !== bones(w))) { const d = farByEar(w, h, most); if (d < far) { far = d; best = h; } }
    return best;
  };
  const m = word.match(/^(ו?[הבלמ]|ו)([א-הז-טכ-ת][א-ת]{4,})$/);
  return like(word) ?? (m && !heardWords.has(m[2]!) && !stockIdOf(m[2]!) && !isPlain(m[2]!) && like(m[2]!) ? m[1]! + like(m[2]!) : null);
});

function named(words: string[]): string | null {
  const phrase = words.join(' ');
  const id = stockIdOf(phrase);
  if (words.length === 1) {
    // "ובצל", "מהאורז", "עופ".
    const word = phrase.replace(/["״“”'׳]/g, '').replace(/פ$/, 'ף');
    return id ?? [word, word.replace(/^[והבלמשכ]/, ''), word.replace(/^(ש|ו|מ)ה/, '')].map(w => SAID[w] ?? (w === word ? null : stockIdOf(w))).find(Boolean) ?? null;
  }
  const item = id && stockItem(id);
  return item && (item.words ?? [item.name]).some(w => w.split(' ').length === words.length && mentions(phrase, w)) ? item.id : null;
}
