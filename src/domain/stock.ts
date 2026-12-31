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
    { id: 'leek', name: 'כרישה', words: ['כרישה', 'כרישות', 'פרסה'] },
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
    { id: 'apple', name: 'תפוח', words: ['תפוח', 'תפוחי עץ'], not: ['אדמה', 'רסק', 'חומץ', 'מיץ'] },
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
    { id: 'fish', name: 'דג לבן', words: ['דג', 'דגים', 'דניס', 'לברק', 'אמנון', 'מושט', 'בורי', 'נסיכת הנילוס', 'בקלה', 'פורל', 'קרפיון', 'לוקוס', 'הליבוט', 'מוסר', 'ברמונדי', 'הייק', 'סול', 'ברבוניות'], not: ['רוטב', 'תבלין', 'ציר', 'ביצי', 'קציצות', 'קבב', 'אצבעות', 'מלוח'] },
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
    { id: 'pasta', name: 'פסטה', words: ['פסטה', 'ספגטי', 'אטריות', 'פנה', 'איטריות', 'מקרוני', 'נודלס', 'פוזילי', 'ריגטוני', 'ספגטיני', 'לינגוויני', 'פטוצ׳יני', 'טליאטלה', 'פפרדלה', 'פרפלה', 'אורזו', 'קסרצ׳ה', 'אורקייטה'], not: ['אורז', 'רוטב', 'קמח', 'מי', 'מלח', 'שעועית', 'זכוכית', 'קדאיף'] },
    { id: 'lasagna', name: 'דפי לזניה', words: ['לזניה'] },
    { id: 'couscous', name: 'קוסקוס' },
    { id: 'bulgur', name: 'בורגול' },
    { id: 'quinoa', name: 'קינואה' },
    { id: 'ptitim', name: 'פתיתים' },
    { id: 'redlentils', name: 'עדשים כתומות' },
    { id: 'lentils', name: 'עדשים', not: ['כתומות'] },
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
    { id: 'cocoa', name: 'קקאו', not: ['חמאת'] },
    { id: 'chocolate', name: 'שוקולד', not: ['ממרח', 'השחר', 'פודינג', 'מעדן', 'ביסקוויטים', 'עוגיות'] },
    { id: 'cornflour', name: 'קורנפלור', words: ['קורנפלור', 'עמילן', 'קמח תפוחי אדמה'] },
    { id: 'coconut', name: 'קוקוס', not: ['קרם', 'חלב', 'שמן', 'סוכר', 'קמח', 'מי', 'משקה', 'יוגורט', 'שמנת', 'אמינוס', 'אגוז'] },
    { id: 'vanilla', name: 'וניל', words: ['וניל'], not: ['גלידת', 'פודינג'] },
  ] },
  { id: 'sauces', name: 'רטבים ותבלינים', items: [
    { id: 'salt', name: 'מלח', not: ['לימון', 'סלרי'], basic: true },
    { id: 'blackpepper', name: 'פלפל שחור', words: ['פלפל שחור', 'פלפל גרוס', 'פלפל טחון'], not: ['לבן', 'אנגלי', 'אדום', 'חריף', 'קאיין', 'ורוד'], basic: true },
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

/** Which item a name means; null for a name that no shelf has. */
export function stockIdOf(name: string): string | null {
  const before = known.get(name);
  if (before !== undefined) return before;
  let best: string | null = null, length = 0;
  // A teaspoon is not a pita.
  const said = name.replace(/(?<![א-ת])כפי(?:ת|ות)(?![א-ת])/g, ' ');
  for (const item of STOCK) {
    if (item.not?.some(n => mentions(name, n))) continue;
    // The longest name that fits is the most exact one.
    for (const w of item.words ?? [item.name]) if (w.length > length && mentions(said, w)) { best = item.id; length = w.length; }
  }
  // Only when nothing else fits: "טונה במים" is not water.
  if (/^(מים|מי (ברז|עדן))([\s,]|$)/.test(name) || (!best && /^(\S+ ){0,2}מים([\s,]|$)/.test(name))) best = WATER;
  known.set(name, best);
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
export function readList(text: string): string[] {
  const found = new Set<string>();
  for (const part of text.replace(/(^|\s)(מה?שבת|מה?שישי|משלשום|מאמש|מהצהריים|מה?חג)(?=\s|$|[,.;])/g, '$1מאתמול').replace(/(\d)(?=[א-ת]{2})/g, '$1 ').split(/[,;.\n/+&|•·]+|\s-\s|(?<=[א-ת])[-־](?=[א-ת])/)) {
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

/** What a list says is no longer at home: "נגמר החלב", "אין יותר ביצים". What is only not wanted is not gone. */
/** Dictation has no commas: "תפוחי אדמה ונגמר השמן". */
const GONE_NEXT = /[,;.\n]+|\s+(?=(?:ו|אבל )?(?:כבר )?(?:נגמר[הו]?|סיימ(?:תי|נו)|גמר(?:תי|נו)|אזל[הו]?|אין|חסר[הו]?)\s)/;
export const goneIn = (text: string) => text.split(GONE_NEXT).flatMap(p => { const m = p.trim().match(/^ו?(?:כבר )?(?:נגמר[הו]?|סיימ(?:תי|נו)|גמר(?:תי|נו)|אזל[הו]?|אין|חסר[הו]?)\s+(?:את\s+|לי\s+|לנו\s+|יותר\s+|בבית\s+|כבר\s+)*(.+)$/); return m ? readList(m[1]!.split(/\s+(?:אבל|ו?יש)(?=\s)/)[0]!) : []; });

/** The parts of a list that nothing was understood from, for saying so. */
export const unread = (text: string) => text.split(/[,;\n]+/).map(p => p.trim()).filter(p => /[א-ת]{2}/.test(p) && !p.split(/\s+/).some(w => NOT_HERE.test(w)) && !readList(p).length);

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
