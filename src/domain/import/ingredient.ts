import { amountText } from '../form';
import type { Unit } from '../recipe';
import { parseAmount } from '../scaling';
import { mentions } from '../search';
import { stockIdOf, stockItem } from '../stock';
import { tidyText } from './words';

/* ---------- amounts ---------- */

const GLYPH = '[½¼¾⅓⅔⅛⅞]';
const NUMBER = String.raw`(?:\d+(?:\s+|\s*ו-?\s*)\d+\/\d+|\d+\s*(?:ו-?\s*)?${GLYPH}|\d+\/\d+|${GLYPH}|\d+(?:[.,]\d+)?)`;
const WORDS: Record<string, number> = {
  'שלושת רבעי': 0.75, 'שלושה רבעי': 0.75, 'שני שליש': 2 / 3, 'שני שלישי': 2 / 3, חצי: 0.5, מחצית: 0.5, רבע: 0.25, שליש: 1 / 3, שמינית: 1 / 8, אחד: 1, אחת: 1, שני: 2, שתי: 2, שניים: 2, שתיים: 2,
  שלוש: 3, שלושה: 3, ארבע: 4, ארבעה: 4, חמש: 5, חמישה: 5, שש: 6, שישה: 6, שבע: 7, שבעה: 7, שמונה: 8, תשע: 9, תשעה: 9, עשר: 10, עשרה: 10, תריסר: 12,
};
const WORD = Object.keys(WORDS).join('|');
const END = String.raw`(?![\p{L}\p{N}׳״])`;
const QUANTITY = new RegExp(String.raw`^(?:כ-\s*|כ(?=${WORD})|בערך\s+|about\s+)?(?:(${NUMBER})(?:\s*(?:-|–|עד|to)\s*(${NUMBER}))?|(${WORD})${END})\s*`, 'u');
const AND_PART = new RegExp(String.raw`^(וחצי|ורבע|ושליש|ושלושת רבעי)${END}\s*`, 'u');
const PARTS: Record<string, number> = { וחצי: 0.5, ורבע: 0.25, ושליש: 1 / 3, 'ושלושת רבעי': 0.75 };

const UNITS: Record<string, [Unit, number]> = {};
const unit = (names: string, u: Unit, times = 1) => { for (const n of names.split(' ')) UNITS[n] = [u, times]; };
unit('כוס כוסות זכוכית cup cups', 'cup');
unit('כף כפות tbsp tbs tablespoon tablespoons', 'tbsp');
unit('כפית כפיות tsp teaspoon teaspoons', 'tsp');
unit('קורט קמצוץ pinch', 'pinch');
unit('גרם גרמים גר ג g gr gram grams', 'gram');
unit('קג קילו קילוגרם קילוגרמים kg kilo', 'gram', 1000);
unit('oz ounce ounces', 'gram', 28);
unit('lb lbs pound pounds', 'gram', 450);
unit('מל מיליליטר סמק ml', 'ml');
unit('ליטר l liter litre liters litres', 'ml', 1000);
unit('שן שיני שיניים clove cloves', 'clove');
unit('יחידה יחידות יח', 'piece');

/** Packages. They stay in the name, unless their weight is written beside them. */
const PACKS = new Set('סלסלה סלסלת סלסלות חבילה חבילת חבילות שקית שקיות קופסה קופסא קופסת קופסאות קופסאת פחית פחיות גביע גביעי גביעים מיכל מיכלי מיכלים מכל צנצנת צנצנות בקבוק צרור צרורות חופן אגודה אגודת can cans package packages pack bunch handful'.split(' '));

export interface Quantity { amount: number; unit: Unit; /** The other end of "2-3". */ to?: number; /** How it was written. */ said: string }

const numberOf = (s: string) => parseAmount(s.replace(/\s*ו-?\s*/, ' ').replace(new RegExp(String.raw`\s+(?=${GLYPH})`), '').trim());
const unitAt = (s: string): { unit: Unit; times: number; rest: string } | null => {
  const word = /^[\p{L}׳״]+/u.exec(s)?.[0];
  const found = word && UNITS[word.replace(/[׳״]/g, '').toLowerCase()];
  return found ? { unit: found[0], times: found[1], rest: s.slice(word.length).replace(/^\.(?!\d)/, '').trimStart() } : null;
};

/** The quantity that a text opens with, and what follows it. `known` is false when only a name was found. */
export function takeQuantity(text: string): { quantity: Quantity; counted: boolean; rest: string } | null {
  let rest = text, amount: number | null = null, to: number | undefined;
  const m = QUANTITY.exec(rest);
  if (m) {
    amount = m[3] ? WORDS[m[3]]! : numberOf(m[1]!);
    if (amount === null) return null;
    to = m[2] ? numberOf(m[2]) ?? undefined : undefined;
    rest = rest.slice(m[0].length);
  }
  const more = () => { const p = AND_PART.exec(rest); if (p) { amount = (amount ?? 1) + PARTS[p[1]!]!; rest = rest.slice(p[0].length); } };
  if (m) more();
  // "3 שני שום" is a common slip of the keyboard.
  if (m) rest = rest.replace(/^שני(?= שום)/, 'שיני');
  const u = unitAt(rest);
  if (!u && amount === null) return null;
  if (u) { rest = u.rest; more(); }
  const times = u?.times ?? 1;
  const said = text.slice(0, text.length - rest.length).trim();
  return { quantity: { amount: (amount ?? 1) * times, unit: u?.unit ?? 'piece', ...(to !== undefined && to > (amount ?? 0) && { to: to * times }), said }, counted: Boolean(m), rest: rest.replace(/^(?:של|of)\s+/, '') };
}

/** Whether a part of a list, which has no amount, is an ingredient of its own: "סלסלת פטריות", but not "קצוצות דק". */
export const standsAlone = (piece: string) => PACKS.has(piece.split(' ')[0]!) || (piece.split(' ').length < 5 && stockIdOf(piece) !== null && !/^(?:או|בלי|ללא|כולל|רצוי|עדיף|עם|לא|קצוצ|קצוץ|חתוכ|פרוס|מגורר|כתוש|טחונ|טחון|מומס)/.test(piece));
export const opensWithQuantity = (line: string) => { const q = takeQuantity(tidyText(line)); return Boolean(q && q.rest); };

/* ---------- a line ---------- */

export interface ReadIngredient {
  name: string;
  /** null when it was not written and there is no usual amount. */
  amount: number | null;
  unit: Unit;
  /** What was decided here and not written there. */
  check?: string;
}

const TASTE = /[\s,]*(?:-|–)?\s*\(?(?:לפי ה?טעם|לפי ה?צורך|to taste)\)?/;
const SEASONING = ['מלח', 'פלפל שחור', 'פלפל', 'תבלינים'];
const DRY_SPICES = ['salt', 'blackpepper', 'paprika', 'cumin', 'turmeric', 'curry', 'cinnamon', 'chiliflakes', 'oregano', 'thyme', 'rosemary'];
const HERBS = ['parsley', 'coriander', 'dill', 'mint', 'basil'];
/** Written among the ingredients, and nobody eats it. */
const NOT_FOOD = /נייר אפי|מגבת|מגבות|תבנית|שיפוד|קיסמ|\?$/;

const cleanName = (s: string) => s
  .replace(/\(\s*([^()]*?)\s*\)/g, ', $1')
  .replace(/\s+–\s+|\s-\s/g, ', ')
  .replace(/[[\]{}|#*:]/g, ' ')
  .replace(/\s+/g, ' ').replace(/\s*(?:,\s*)+/g, ', ')
  .replace(/^[\s,.–-]+|[\s,.–-]+$/g, '');

/** Two that were written as one: "מלח וחצי כוס מים". But not "כוס וחצי קמח". */
function pairIn(text: string): [string, string] | null {
  for (const m of text.matchAll(/\s+ו-?(?=\S)/g)) {
    const left = text.slice(0, m.index), right = text.slice(m.index + m[0].length);
    if (/\d\s*$/.test(left) || left.split('(').length !== left.split(')').length) continue;
    const a = takeQuantity(left), b = takeQuantity(right);
    if (b?.rest && (b.counted || b.quantity.unit !== 'piece') && !right.startsWith('שני ') && (a ? a.rest.length > 1 : stockIdOf(left))) return [left, right];
  }
  return null;
}

/** One written line. Usually one ingredient; "מלח ופלפל" are two. */
export function readIngredient(line: string): ReadIngredient[] {
  const pair = pairIn(tidyText(line));
  if (pair) return pair.flatMap(readIngredient);
  const text = tidyText(line).replace(/^[^\p{L}\p{N}½¼¾⅓⅔⅛⅞(]+/u, '').replace(/(\d)(?=[א-תa-z])/gi, '$1 ').replace(/[.,;]+$/, '');
  if (!/\p{L}/u.test(text) || NOT_FOOD.test(tidyText(line))) return [];
  // "מיץ מ-½ לימון" is half a lemon, of which only the juice is used.
  const fruit = new RegExp(String.raw`^(מיץ|גרידה|גרידת קליפה) (?:מ-?\s*|של )(?:(${NUMBER}|${WORD})\s+)?(לימון|לימונים|תפוז|תפוזים|ליים)(?:\s+(אחד|שלם))?$`).exec(text);
  if (fruit) return [{ name: `${fruit[3]}, רק ${fruit[1] === 'מיץ' ? 'המיץ' : 'הגרידה'}`, amount: fruit[2] ? WORDS[fruit[2]] ?? numberOf(fruit[2]) : 1, unit: 'piece' }];
  const toTaste = TASTE.test(text);
  const said = text.replace(TASTE, '').replace(/^(?:מעט|קצת|עוד)\s+/, '');

  // "חבילת פסטה" is one of them.
  let taken = takeQuantity(said) ?? (PACKS.has(said.split(' ')[0]!) && said.includes(' ') ? { quantity: { amount: 1, unit: 'piece' as Unit, said: '' }, counted: false, rest: said } : null);
  // Some sites write "כפות מיץ לימון 4", and some people "קמח: 2 כוסות".
  if (!taken?.counted) {
    const tail = new RegExp(String.raw`^(.*?\p{L}.*?)[\s:–-]+((?:${NUMBER}|${WORD})(?:\s*[-–]\s*${NUMBER})?(?:\s+[\p{L}׳״]+(?:\s+(?:וחצי|ורבע))?)?)$`, 'u').exec(said);
    const after = tail && takeQuantity(tail[2]!);
    if (tail && after && after.counted && !after.rest) {
      const front = takeQuantity(tail[1]!);
      const times = front && after.quantity.unit === 'piece' ? unitAt(tail[1]!)?.times ?? 1 : 1;
      taken = { ...after, rest: front?.rest || tail[1]!, quantity: { ...after.quantity, amount: after.quantity.amount * times, unit: after.quantity.unit === 'piece' && front ? front.quantity.unit : after.quantity.unit } };
    }
  }

  if (!taken || !taken.rest) {
    const names = said.split(/\s*[,/+]\s*|\s+ו-?(?=[א-ת])/).map(cleanName).filter(Boolean);
    const several = names.length > 1 && names.every(n => { const id = stockIdOf(n); return id && SEASONING.concat('פפריקה', 'כמון', 'כורכום', 'קארי').some(w => mentions(n, w)) || SEASONING.includes(n); });
    return (several ? names : [cleanName(said)]).filter(Boolean).map(n => {
      const name = several && n === 'פלפל' ? 'פלפל שחור' : n;
      const id = stockIdOf(name);
      if (id === 'oil' || id === 'oliveoil') return { name, amount: 2, unit: 'tbsp', check: `${name}: לא היה כתוב כמה, רשמתי 2 כפות` };
      if (several || toTaste || (id && stockItem(id) && DRY_SPICES.includes(id)))
        return { name, amount: 1, unit: 'pinch', check: `${name}: לא היה כתוב כמה, רשמתי קורט` };
      if (id && HERBS.includes(id)) return { name, amount: 2, unit: 'tbsp', check: `${name}: לא היה כתוב כמה, רשמתי 2 כפות` };
      if (id && stockItem(id)) return { name, amount: 1, unit: 'piece', check: `${name}: לא היה כתוב כמה, רשמתי 1` };
      return { name, amount: null, unit: 'piece', check: `${name}: לא היה כתוב כמה` };
    });
  }

  const { quantity } = taken;
  // "כפית גדושה כמון": the name is כמון.
  let { amount, unit: u } = quantity, rest = taken.rest.replace(/^(גדושה|גדושות|גדוש|שטוחה|שטוחות|שטוח|מלאה|מלאות)\s+(.+)$/, '$2, $1');
  let check: string | undefined;
  if (quantity.to) {
    const counted = u === 'piece' || u === 'clove', mean = (amount + quantity.to) / 2;
    if (!counted) amount = u === 'gram' || u === 'ml' ? Math.round(mean / 5) * 5 || mean : mean;
    check = `היה כתוב ${quantity.said}, רשמתי ${amountText(amount)}`;
  }
  // "קופסה (400 גרם) עגבניות": the weight says more than the package. "כוס (240 גרם)": said twice.
  for (const [all, inside] of rest.matchAll(/\(\s*([^()]*)\)/g)) {
    const q = takeQuantity(tidyText(inside!));
    if (!q?.counted || q.quantity.unit === 'piece') continue;
    rest = rest.replace(all, ' ').trim();
    const [first] = rest.split(' ');
    if (u !== 'piece' || !PACKS.has(first!)) continue;
    const heavy = q.quantity.unit === 'gram' || q.quantity.unit === 'ml';
    amount = heavy && amount >= 1 ? amount * q.quantity.amount : q.quantity.amount;
    u = q.quantity.unit;
    rest = rest.slice(first!.length).trim();
  }
  if (u !== 'gram' && u !== 'ml') rest = rest.replace(/\s\d+\s*(?:גרם|מ״ל|מל|ג׳)(?![א-ת])/, '');
  const name = cleanName(rest);
  if (!name) return [];
  return [{ name, amount, unit: u, ...(check && { check: `${name}: ${check}` }) }];
}
