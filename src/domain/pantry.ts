import type { Ingredient, Unit, VesselKind } from './recipe';
import { mentions } from './search';

/** How an ingredient is drawn and weighed, known by its name. The first match wins, so special names come first. */
interface Known {
  names: string[];
  color: string;
  /** Weight of one cup in grams; `ml` for a liquid. */
  cup?: number | 'ml';
  /** Drawn like this when it is counted. */
  vessel?: VesselKind;
  singular?: string;
}

const KNOWN: Known[] = [
  { names: ['אבקת סוכר'], color: '#EAD7F0', cup: 120 },
  { names: ['סוכר חום', 'סוכר דמררה'], color: '#C98B4A', cup: 200 },
  { names: ['סוכר וניל'], color: '#F3E9D2', cup: 190 },
  { names: ['סוכרזית'], color: '#EEF2F6' },
  // The sugar is only its coat, or is not there at all.
  { names: ['פקאן מסוכר', 'אגוזים מסוכרים'], color: '#CBA06B', cup: 110 },
  { names: ['רסק תפוחים', 'מחית תפוחים'], color: '#E9CF7A', cup: 'ml' },
  { names: ['פודינג'], color: '#F7DFA0', cup: 160 },
  { names: ['אבקת מרק'], color: '#E8B04A', cup: 160 },
  { names: ['חלב מרוכז', 'חלב ממותק', 'ריבת חלב'], color: '#F3E3C0', cup: 306 },
  { names: ['חלב שקדים', 'חלב אורז', 'חלב סויה', 'חלב שיבולת', 'משקה'], color: '#FBF6EA', cup: 'ml' },
  { names: ['אבקת שום', 'שום גבישי'], color: '#F4E8CF', cup: 150 },
  { names: ['אבקת בצל', 'בצל גבישי'], color: '#EAD9C0', cup: 115 },
  { names: ['אבקת צ׳ילי', 'צ׳ילי יבש', 'שבבי צ׳ילי', 'פלפל קאיין', 'פלפל לבן'], color: '#C8321E', cup: 110 },
  { names: ['פטרוזיליה יבשה', 'כוסברה יבשה', 'שמיר יבש', 'נענע יבשה', 'בזיליקום יבש'], color: '#6FB64F', cup: 40 },
  { names: ['סולת', 'פולנטה', 'גריסים', 'גריסי'], color: '#F0DCA8', cup: 170 },
  { names: ['פנקו'], color: '#F3E3C0', cup: 60 },
  { names: ['עלי לזניה', 'דפי לזניה'], color: '#F7D488' },
  { names: ['סוכרלוז', 'סטיביה', 'תחליף סוכר', 'אריתריטול'], color: '#EEF2F6' },
  { names: ['סוכר'], color: '#D9E4F2', cup: 200 },
  { names: ['אבקת אפייה', 'סודה לשתייה'], color: '#D5DEE8', cup: 240 },
  { names: ['קמח שיבולת שועל', 'קמח קוקוס'], color: '#E6D2A8', cup: 110 },
  { names: ['קמח מצה'], color: '#EBCB90', cup: 120 },
  { names: ['קורנפלור', 'עמילן'], color: '#F3EFE2', cup: 128 },
  { names: ['שקדים טחונים', 'קמח שקדים', 'אגוזי לוז טחונים', 'אגוזים טחונים'], color: '#E9D2A8', cup: 100 },
  { names: ['קורנפלקס כתוש'], color: '#F2A93B', cup: 60 },
  { names: ['קורנפלקס'], color: '#F2A93B', cup: 30 },
  { names: ['קמח תירס'], color: '#F7D04A', cup: 150 },
  { names: ['קמח חומוס'], color: '#F0D79A', cup: 90 },
  { names: ['קמח'], color: '#F6D9A0', cup: 140 },
  { names: ['פירורי לחם'], color: '#E3B56B', cup: 120 },
  { names: ['שמרים'], color: '#CDA66C', cup: 160 },
  { names: ['פלפל אנגלי'], color: '#6B4A32' },
  { names: ['פלפל שחור'], color: '#4A4038', cup: 110 },
  { names: ['מלח'], color: '#D5DEE8', cup: 288 },
  { names: ['פפריקה חריפה'], color: '#B8321A', cup: 120 },
  { names: ['פפריקה'], color: '#D4552A', cup: 120 },
  { names: ['כורכום'], color: '#F2B01E', cup: 144 },
  { names: ['קארי'], color: '#E0A21B', cup: 100 },
  { names: ['כמון', 'קינמון', 'בהרט', 'ראס אל חנות'], color: '#A9793B', cup: 120 },
  { names: ['שמן זית'], color: '#D9B52C', cup: 'ml' },
  { names: ['שמן'], color: '#F4B728', cup: 'ml' },
  { names: ['חומץ'], color: '#E8D9B0', cup: 'ml' },
  { names: ['רוטב סויה', 'סויה'], color: '#5A2E17', cup: 'ml' },
  { names: ['צ׳ילי גרוס', 'פתיתי צ׳ילי', 'שאטה'], color: '#C8321E', cup: 100 },
  { names: ['פלפל חריף'], color: '#4FA04A', vessel: 'pepper', singular: 'פלפל חריף' },
  { names: ['צ׳ילי', 'חריף'], color: '#E4572E', cup: 'ml' },
  { names: ['רסק עגבניות'], color: '#C22A1E', cup: 256 },
  { names: ['רוטב עגבניות', 'עגבניות מרוסקות'], color: '#E8412F', cup: 'ml' },
  { names: ['עגבניות שרי'], color: '#EF4A35', cup: 150, vessel: 'tomato', singular: 'עגבניית שרי' },
  { names: ['עגבנייה', 'עגבניה', 'עגבניות'], color: '#F04A36', vessel: 'tomato', singular: 'עגבנייה' },
  { names: ['מיץ לימון'], color: '#FFE23F', cup: 'ml' },
  { names: ['לימון', 'לימונים'], color: '#FFD21F', vessel: 'lemon', singular: 'לימון' },
  { names: ['מיץ תפוזים'], color: '#FFA62B', cup: 'ml' },
  { names: ['תפוז', 'תפוזים'], color: '#FFA62B', vessel: 'tomato', singular: 'תפוז' },
  { names: ['תפוח אדמה', 'תפוחי אדמה'], color: '#E3BE78', vessel: 'lemon', singular: 'תפוח אדמה' },
  { names: ['תפוח', 'תפוחים'], color: '#E5574A', vessel: 'tomato', singular: 'תפוח' },
  { names: ['בננה', 'בננות'], color: '#FFE08A', cup: 225, vessel: 'cucumber', singular: 'בננה' },
  { names: ['בטטה', 'בטטות'], color: '#F08A3C', cup: 130, vessel: 'lemon', singular: 'בטטה' },
  { names: ['חלמון', 'חלמונים'], color: '#FFC23C', vessel: 'egg', singular: 'חלמון' },
  { names: ['חלבון', 'חלבונים'], color: '#FBF3DF', vessel: 'egg', singular: 'חלבון' },
  { names: ['שעועית ירוקה'], color: '#6FB64F', cup: 110 },
  { names: ['ביצי דגים'], color: '#F2A07A' },
  { names: ['ביצה', 'ביצים'], color: '#FFBE86', vessel: 'egg', singular: 'ביצה' },
  { names: ['בצל סגול', 'בצלים סגולים'], color: '#C77BB4', cup: 130, vessel: 'onion', singular: 'בצל סגול' },
  { names: ['בצל ירוק'], color: '#6FB64F', cup: 60, vessel: 'cucumber' },
  { names: ['בצל', 'בצלים', 'שאלוט'], color: '#E9B7D3', cup: 130, vessel: 'onion', singular: 'בצל' },
  { names: ['שום'], color: '#F4E8CF', vessel: 'clove' },
  { names: ['גזר', 'גזרים'], color: '#FF8A2B', cup: 120, vessel: 'carrot', singular: 'גזר' },
  { names: ['מלפפון', 'מלפפונים'], color: '#5FB548', cup: 130, vessel: 'cucumber', singular: 'מלפפון' },
  { names: ['קישוא', 'קישואים'], color: '#79BE58', cup: 125, vessel: 'cucumber', singular: 'קישוא' },
  { names: ['חציל', 'חצילים'], color: '#5B3A78', vessel: 'cucumber', singular: 'חציל' },
  { names: ['גמבה', 'גמבות'], color: '#E8412F', vessel: 'pepper', singular: 'גמבה' },
  { names: ['פלפל', 'פלפלים'], color: '#E8412F', vessel: 'pepper', singular: 'פלפל' },
  { names: ['סלק'], color: '#A3204A', cup: 170, vessel: 'tomato', singular: 'סלק' },
  { names: ['צנון', 'צנונים', 'צנוניות'], color: '#D9486E', cup: 115, vessel: 'tomato', singular: 'צנון' },
  { names: ['סלרי', 'כרפס'], color: '#8FCB6B', cup: 100, vessel: 'cucumber' },
  { names: ['חזרת'], color: '#F4EFDF', cup: 240 },
  { names: ['חבוש', 'חבושים'], color: '#E9C24A', vessel: 'lemon', singular: 'חבוש' },
  { names: ['ברוקולי'], color: '#4FA04A', cup: 90 },
  { names: ['כרובית'], color: '#F6EFDC', cup: 100 },
  { names: ['אפונה'], color: '#7CC24A', cup: 145 },
  { names: ['תירס'], color: '#FFD23F', cup: 160 },
  { names: ['זיתים'], color: '#7C8A3A', cup: 135 },
  { names: ['טופו'], color: '#F7EBD0' },
  { names: ['פירות יער', 'תותים', 'אוכמניות', 'פטל'], color: '#B8336A', cup: 150 },
  { names: ['כרוב סגול'], color: '#8E4BA8', cup: 70 },
  { names: ['חסה'], color: '#A9D68A', cup: 50 },
  { names: ['כרוב קצוץ דק', 'כרוב מגורר'], color: '#A9D68A', cup: 70 },
  { names: ['כרוב'], color: '#A9D68A', cup: 80 },
  // Ground or dry, a leaf is a powder.
  { names: ['כוסברה טחונה'], color: '#A9793B', cup: 86 },
  { names: ['רוזמרין יבש'], color: '#6FB64F', cup: 55 },
  { names: ['אורגנו', 'תימין יבש'], color: '#6FB64F', cup: 48 },
  { names: ['פטרוזיליה', 'כוסברה', 'שמיר', 'נענע', 'בזיליקום', 'תימין', 'רוזמרין', 'עלי'], color: '#6FB64F', cup: 28 },
  { names: ['תרד'], color: '#4B9A4A', cup: 30 },
  { names: ['פטריות', 'שמפיניון', 'פורטובלו'], color: '#CBB591', cup: 80 },
  { names: ['דלעת'], color: '#F79A2E', cup: 120 },
  { names: ['אורז מבושל', 'קינואה מבושלת', 'קוסקוס מבושל', 'בורגול מבושל'], color: '#FBF6EA', cup: 160 },
  { names: ['פסטה מבושלת'], color: '#F7D488', cup: 110 },
  { names: ['אורז'], color: '#FBF6EA', cup: 190 },
  { names: ['קינואה'], color: '#F0DCA8', cup: 170 },
  { names: ['בורגול'], color: '#F6D488', cup: 145 },
  { names: ['קוסקוס', 'פתיתים'], color: '#F6D488', cup: 180 },
  { names: ['פסטה', 'לזניה', 'אטריות', 'ספגטי'], color: '#F7D488', cup: 100 },
  { names: ['עדשים'], color: '#F58A3C', cup: 190 },
  { names: ['חומוס', 'שעועית'], color: '#E8C383', cup: 160 },
  { names: ['משקה'], color: '#FBF6EA', cup: 'ml' },
  { names: ['שיבולת שועל', 'גרנולה'], color: '#D9B98A', cup: 90 },
  { names: ['מוצרלה'], color: '#FFE9A8', cup: 110 },
  { names: ['גבינה צהובה', 'גבינה קשה', 'פרמזן', 'צ׳דר'], color: '#FFC93C', cup: 100 },
  { names: ['בולגרית', 'פטה'], color: '#FFFDF4', cup: 150 },
  { names: ['גבינה', 'ריקוטה', 'יוגורט', 'שמנת חמוצה', 'קוטג׳', 'אשל'], color: '#FFFDF4', cup: 250 },
  { names: ['קרם קוקוס', 'חלב קוקוס'], color: '#FFFDF4', cup: 'ml' },
  { names: ['קוקוס'], color: '#FBF6EA', cup: 80 },
  { names: ['שוקולד'], color: '#5B3218', cup: 170 },
  { names: ['חלב', 'שמנת'], color: '#FFFFFF', cup: 'ml' },
  { names: ['חמאה', 'מרגרינה'], color: '#FFE08A', cup: 227 },
  { names: ['מיונז'], color: '#FFF6D6', cup: 230 },
  { names: ['טחינה', 'חמאת בוטנים', 'חמאת קשיו', 'חמאת שקדים', 'ממרח פיסטוק', 'ממרח אגוזי לוז'], color: '#D9BE8C', cup: 240 },
  { names: ['חרדל'], color: '#D9A520', cup: 250 },
  { names: ['קטשופ'], color: '#C22A1E', cup: 270 },
  { names: ['דבש', 'סילאן', 'מייפל'], color: '#F0A92B', cup: 336 },
  { names: ['ריבה'], color: '#C2334D', cup: 320 },
  { names: ['קקאו'], color: '#6B3E22', cup: 110 },
  { names: ['קפה'], color: '#4A2614', cup: 80 },
  { names: ['וניל'], color: '#8A5A2B', cup: 'ml' },
  { names: ['שומשום'], color: '#EBD3A0', cup: 144 },
  { names: ['שקדים פרוסים', 'פרוסות שקדים'], color: '#CBA06B', cup: 95 },
  { names: ['אגוזים', 'אגוזי', 'שקדים', 'פקאן', 'בוטנים', 'גרעיני', 'צנוברים', 'קשיו', 'קאשיו', 'פיסטוק'], color: '#CBA06B', cup: 120 },
  { names: ['צימוקים', 'תמרים', 'חמוציות'], color: '#7A2E3A', cup: 150 },
  { names: ['ג׳ינג׳ר'], color: '#E9CF8B', cup: 96 },
  { names: ['שוקי עוף', 'שוקיים', 'כנפיים', 'כרעיים'], color: '#E9A566', vessel: 'drumstick', singular: 'שוק עוף' },
  { names: ['עוף', 'הודו', 'פרגית', 'פרגיות'], color: '#F7B79C' },
  { names: ['כבד', 'טחול', 'לבבות', 'לשון'], color: '#9C4A3C' },
  { names: ['קופסאות טונה', 'קופסת טונה'], color: '#F2A07A' },
  { names: ['סלמון'], color: '#FF8D6B', vessel: 'fish' },
  { names: ['דג', 'דגים', 'דניס', 'טונה', 'בורי', 'אמנון'], color: '#F2A07A', vessel: 'fish' },
  { names: ['בשר', 'בקר', 'כבש', 'אנטריקוט', 'אסאדו', 'נקניקיות'], color: '#E5574A' },
  { names: ['ביסקוויטים'], color: '#E3B56B', cup: 100 },
  { names: ['חלה', 'לחם'], color: '#D99A4E' },
  { names: ['קוניאק', 'ברנדי', 'רום', 'ויסקי'], color: '#B5652B', cup: 'ml' },
  { names: ['כוהל', 'אלכוהול', 'וודקה'], color: '#DDEBF2', cup: 'ml' },
  { names: ['יין אדום'], color: '#7A1F35', cup: 'ml' },
  { names: ['יין'], color: '#F0E2A0', cup: 'ml' },
  { names: ['ציר', 'מרק'], color: '#E8B04A', cup: 'ml' },
  { names: ['מים', 'סודה'], color: '#7FD0EE', cup: 'ml' },
];

/** For names nobody foresaw: the same name always gets the same colour. */
const OTHER = ['#F2B8A0', '#BFD98A', '#F5D27A', '#D8B4E2', '#9FD3D0', '#E8B98A'];
const PER_CUP = { cup: 1, tbsp: 16, tsp: 48 } as const;
const ML = { cup: 240, tbsp: 15, tsp: 5 } as const;

/** The same few hundred names are asked for again and again. */
const found = new Map<string, (typeof KNOWN)[number] | undefined>();
const knownOf = (name: string) => { if (!found.has(name)) { if (found.size > 3000) found.clear(); found.set(name, KNOWN.find(k => k.names.some(n => mentions(name, n)))); } return found.get(name); };

/** Weight of one cup in grams, when it is known and it is not a liquid. */
export const cupWeight = (name: string): number | null => { const cup = knownOf(name)?.cup; return typeof cup === 'number' ? cup : null; };

type Look = Pick<Ingredient, 'vessel' | 'color'> & Partial<Pick<Ingredient, 'vesselHolds' | 'metric' | 'singular'>>;

/** The drawing, colour and weight that suit a name and a unit, for an ingredient that was typed by hand. */
export function lookOf(name: string, unit: Unit, amount: number): Look {
  const known = knownOf(name);
  const color = known?.color ?? OTHER[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % OTHER.length]!;
  const spoon = unit === 'cup' || unit === 'tbsp' || unit === 'tsp' ? unit : null;
  if (spoon) {
    const per = known?.cup === 'ml' ? ML[spoon] : known?.cup ? Math.round((known.cup / PER_CUP[spoon]) * 2) / 2 : 0;
    return { vessel: spoon, color, ...(per > 0 && { metric: { per, unit: known!.cup === 'ml' ? 'מ״ל' as const : 'גרם' as const } }) };
  }
  if (unit === 'pinch') return { vessel: 'tsp', vesselHolds: 4, color };
  if (unit === 'ml') return { vessel: 'cup', vesselHolds: 240, color };
  if (unit === 'gram') return { vessel: 'pack', vesselHolds: amount >= 400 ? 500 : 250, color };
  if (unit === 'clove') return { vessel: 'clove', color };
  // Only a name that is the plain plural has a singular we can be sure of: "עגבניות", but not "עגבניות קצוצות".
  const plain = known?.names.includes(name.trim());
  return { vessel: known?.vessel ?? 'pack', color, ...(plain && known?.singular && known.singular !== name.trim() && { singular: known.singular }) };
}
