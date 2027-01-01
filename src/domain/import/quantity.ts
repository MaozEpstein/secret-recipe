import type { Unit } from '../recipe';
import { parseAmount } from '../scaling';
import { stockIdOf } from '../stock';
import { tidyText } from './words';

/* How much: numbers, words for numbers, units and packages. */

export const GLYPH = '[½¼¾⅓⅔⅛⅞⅜⅝⅙⅕]';
export const NUMBER = String.raw`(?:\d+(?:\s+|\s*ו-?\s*)\d+\/\d+|\d+\s*(?:ו-?\s*)?${GLYPH}|\d+\/\d+|${GLYPH}|\d+(?:[.,]\d+)?)`;
const WORDS: Record<string, number> = {
  'שלושת רבעי': 0.75, 'שלושה רבעי': 0.75, 'שני שליש': 2 / 3, 'שני שלישי': 2 / 3, חצי: 0.5, מחצית: 0.5, רבע: 0.25, שליש: 1 / 3, שמינית: 1 / 8, אחד: 1, אחת: 1, שני: 2, שתי: 2, שניים: 2, שתיים: 2,
  שלוש: 3, שלושה: 3, ארבע: 4, ארבעה: 4, חמש: 5, חמישה: 5, שש: 6, שישה: 6, שבע: 7, שבעה: 7, שמונה: 8, תשע: 9, תשעה: 9, עשר: 10, עשרה: 10, תריסר: 12,
};
export const WORD = Object.keys(WORDS).join('|');
const END = String.raw`(?![\p{L}\p{N}׳״])`;
const TO = String.raw`\s*(?:-|–|עד\s|או\s|to\s|or\s)\s*`;
const QUANTITY = new RegExp(String.raw`^(?:(?:עוד|לפחות|כמעט|עד)\s+(?=\d|${WORD}))?(?:כ-\s*|כ\s*(?=\d|${WORD})|בערך\s+|about\s+)?(?:(${NUMBER})(?:${TO}(${NUMBER}))?|(${WORD})${END}(?:${TO}(${WORD})${END})?)\s*`, 'u');
const AND_PART = new RegExp(String.raw`^(וחצי|ורבע|ושליש|ושלושת רבעי)${END}\s*`, 'u');
const PARTS: Record<string, number> = { וחצי: 0.5, ורבע: 0.25, ושליש: 1 / 3, 'ושלושת רבעי': 0.75 };

const UNITS: Record<string, [Unit, number]> = {};
const unit = (names: string, u: Unit, times = 1) => { for (const n of names.split(' ')) UNITS[n] = [u, times]; };
unit('כוס כוסות זכוכית cup cups', 'cup');
// Glasses, in a site that a machine translated.
unit('משקפיים', 'cup');
unit('כף כפות tbsp tbs tablespoon tablespoons', 'tbsp');
unit('כפית כפיות tsp teaspoon teaspoons', 'tsp');
unit('קורט קמצוץ pinch', 'pinch');
unit('גרם גרמים גר ג g gr gram grams', 'gram');
unit('קג קילו קילוגרם קילוגרמים kg kilo', 'gram', 1000);
unit('oz ounce ounces', 'gram', 28);
unit('lb lbs pound pounds', 'gram', 450);
unit('מל מיליליטר סמק ml', 'ml');
unit('ליטר ליטרים l liter litre liters litres', 'ml', 1000);
unit('quart quarts', 'ml', 950);
unit('pint pints', 'ml', 475);
unit('שן שיני שיניים clove cloves', 'clove');
unit('יחידה יחידות יח', 'piece');
/** Units that may be written after a name as well. */
export const MEASURED = String.raw`(?:כוס|כוסות|כף|כפות|כפית|כפיות|גרם|ק״ג|קילו|מ״ל|ליטר|cups?|tbsp|tsp|tablespoons?|teaspoons?|grams?|g|ml)`;

/** Packages. They stay in the name, unless their weight is written beside them. */
export const PACKS = new Set('סלסלה סלסלת סלסלות חבילה חבילת חבילות שקית שקיות קופסה קופסא קופסת קופסאות קופסאת פחית פחיות גביע גביעי גביעים מיכל מיכלי מיכלים מכל מכלי מכלים חפיסה חפיסת חפיסות שרוול שרוולי שרוולים שקיק שקיקים טבלה טבלת טבלאות קרטון מכולה מכולות תיק צנצנת צנצנות בקבוק צרור צרורות חופן אגודה אגודת can cans package packages pack bunch handful'.split(' '));

/** One of them, when no number is written: "חבילת פסטה", "ענף סלרי", "מקל קינמון". */
const ONE = /^(?:סלסל[הת]|חביל[הת]|שקית|קופס[הת]|קופסא|קופסאת|פחית|גביע|מי?כל|חפיס[הת]|שרוול|שקיק|טבל[הת]|תיק|צנצנת|בקבוק|צרור|חופן|אגוד[הת]|ענף|גבעול|עלה|מקל|חתיכת|חתיכה|פרוסת|פרוסה|קוביית)(?= (?:של )?[א-ת]{2})/;
/** What is counted by it when it comes after the name: "כוסברה חצי צרור", "סלרי - 3 גבעולים". */
const COUNTED = [...PACKS, 'פרוסות', 'פרוסה', 'חתיכות', 'חתיכה', 'ענפים', 'ענף', 'גבעולים', 'גבעול', 'נתחים', 'נתח', 'עלים', 'עלה', 'ראשים', 'ראש', 'מקלות', 'מקל'];
export const COUNTED_BY = `(?:${COUNTED.sort((a, b) => b.length - a.length).join('|')})`;

export interface Quantity { amount: number; unit: Unit; /** The other end of "2-3". */ to?: number; /** How it was written. */ said: string }

export const numberOf = (s: string) => WORDS[s] ?? parseAmount(s.replace(/\s*ו-?\s*/, ' ').replace(new RegExp(String.raw`\s+(?=${GLYPH})`), '').trim());
export const unitAt = (s: string): { unit: Unit; times: number; rest: string } | null => {
  const word = /^[\p{L}׳״]+/u.exec(s)?.[0];
  const found = word && UNITS[word.replace(/[׳״]/g, '').toLowerCase()];
  return found ? { unit: found[0], times: found[1], rest: s.slice(word.length).replace(/^\.(?!\d)/, '').trimStart() } : null;
};

/** The quantity that a text opens with, and what follows it. `counted` is false when there was a unit and no number. */
export function takeQuantity(text: string): { quantity: Quantity; counted: boolean; rest: string } | null {
  let rest = text, amount: number | null = null, to: number | undefined;
  const m = QUANTITY.exec(rest);
  if (m) {
    amount = numberOf(m[1] ?? m[3]!);
    if (amount === null) return null;
    to = numberOf(m[2] ?? m[4] ?? '') ?? undefined;
    // "10-8 שיניים": written from right to left, digits and all.
    if (to !== undefined && to < amount && to >= amount / 3) [amount, to] = [to, amount];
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
export const standsAlone = (piece: string) => PACKS.has(piece.split(' ')[0]!) || (piece.replace(/\s*[\d(].*$/, '').split(' ').length < 5 && stockIdOf(piece) !== null && !/^(?:או|בלי|ללא|כולל|רצוי|עדיף|עם|לא|קצוצ|קצוץ|חתוכ|פרוס|מגורר|כתוש|טחונ|טחון|מומס)/.test(piece));
export const isOneOf = (line: string) => ONE.test(line);
export const opensWithQuantity = (line: string) => { const t = tidyText(line), q = takeQuantity(t); return Boolean(q ? q.rest : isOneOf(t) && t.split(' ').length < 9); };

/** Splits "2 ביצים, כוס סוכר (200 גרם), מלח" but keeps "בצל, קצוץ דק" together. */
export function splitItems(text: string): string[] {
  const out: string[] = [];
  for (const piece of text.split(/[,;]\s+(?![^(]*\))|\.\s+(?=(?:ל[א-ת]+(?: [א-ת]+){0,2}:|\d|[½¼¾⅓⅔]|חצי |רבע |כף |כפית |כוס ))/).map(s => s.trim()).filter(Boolean)) {
    if (!out.length || opensWithQuantity(piece) || standsAlone(piece) || /^(?:מלח|פלפל|מים|מעט|קצת)(?: |$)/.test(piece) || /^ל[א-ת]+(?: [א-ת]+){0,2}:/.test(piece)) out.push(piece);
    else out[out.length - 1] += `, ${piece}`;
  }
  return out;
}
