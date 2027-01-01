import { isDairy } from '../diet';
import { amountText } from '../form';
import type { Unit } from '../recipe';
import { stockIdOf } from '../stock';
import { GLYPH, isOneOf, MEASURED, NUMBER, numberOf, opensWithQuantity, PACKS, splitItems, takeQuantity, unitAt, WORD } from './quantity';
import { ALMOST, GLUED, SHORT, straighten, unpraised } from './straighten';
import { areSeveral, guessAmount } from './unwritten';
import { tidyText } from './words';

export interface ReadIngredient {
  name: string;
  /** null when it was not written and there is no usual amount. */
  amount: number | null;
  unit: Unit;
  /** What was decided here and not written there. */
  check?: string;
}

/** What one package usually holds. */
const USUAL = new Set([10, 11, 80, 85, 90, 100, 125, 150, 170, 180, 200, 225, 250, 330, 400, 500, 540, 560, 750, 800, 1000]);
const BY = '(?:לפי ה?טעם|לפי ה?צורך|to taste)';
/** Alone in its brackets, or without any. Inside a longer remark the brackets stay. */
const TASTE = new RegExp(String.raw`[\s,]*(?:-|–)?\s*\(\s*${BY}\s*\)|[\s,]*(?:-|–)?\s*(?<!\()${BY}|(?<=\()\s*${BY}[\s,]*`);
/** Written among the ingredients, and nobody eats it. */
const NOT_FOOD = /^(?:\d+ )?(?:תבנית|תבניות|סכין|סכיני)(?![א-ת]| ביצים)|^(?:\d+(?: ?[-–] ?\d+)? )?(?:שיפוד(?:ים|י)?|קיס(?:ם|מים|מי))(?=$|[\s,(]+(?:ה?עץ|מתכת|במבוק|ברזל|נירוסטה|ארוכ|קצר|גדול|קטנ|דק|שיני|להגשה|לצלי))|^(?:\d+ )?מארז(?:ים)?$|^טבלת ה?(?:המרות|מידות)|נייר אפי|מגבת|מגבות|אלומיניום|^\d+(?: ?[-–] ?\d+)? ?(?:דקות|דק׳|שעות|שעה|מעלות)(?![א-ת])|\?$/;
/** Said about the ingredients, and not one of them. */
const REMARK = /^(?:אני (?:משתמש|השתמש|אוהב|ממליצ|מעדיפ|מכינ|עוש)[א-ת]*|להחליף|החליפו|במקום|לגרסה|לא ל[א-ת]{3,}|אין (?:צורך|להשתמש)|שימו לב|הערה|הערות|טיפ(?! טיפה)|חשוב|ניתן|מומלץ|כדאי|אפשר)(?![א-ת])|\?\s*(?:לא|אין) (?:צריך|חייבים|חובה|צורך)|^(?:אופציה|אפשרות)(?: [א-ת]+){0,3}:|^ה[א-ת]{3,}.* ש(?:הכנו|הכנתם|הכנתן)(?![א-ת])|(?:במרכיבים|במצרכים|ברכיבים) הבאים:?$/;
/** "לתיבול: סוכר, מלח": what is before the colon is not a name. But "לימון: 2" is. */
const LABEL = /^(ל(?!ימון|יים|חם|חמני|בנה|אבנה|יקר|שון|וביה|פת(?!ן))[א-ת]+(?: [א-ת]+){0,2}|תוספות|תיבול|תבלינים|ציפוי|רוטב|מלית|קישוט|הגשה):\s+(?=\S)/;
const AMOUNT = `(?:${NUMBER}|${WORD})`, ML: Partial<Record<Unit, number>> = { cup: 240, tbsp: 15, tsp: 5, ml: 1 };
/** What a part of a recipe is called when it holds only what goes on the plate. */
export const isOnTop = (part: string) => /^ל?(?:ה?גשה|קישוט|עיטור|פיזור)(?![א-ת])/.test(part.trim());
const isHeavy = (u: Unit) => u === 'gram' || u === 'ml';

const cleanName = (s: string) => s
  .replace(/\(\s*([^()]*?)\s*\)/g, ', $1')
  .replace(/\s+–\s+|\s-\s|\s+\.\s+/g, ', ')
  .replace(/[[\]{}|#*:]/g, ' ')
  .replace(/\s+/g, ' ').replace(/\s*(?:,\s*)+/g, ', ')
  .replace(/^[\s,.–-]+|[\s,.–-]+$/g, '');

/** Without a colour it is the black one. */
const pepper = (name: string) => name.replace(/^פלפל(?=$| גרוס| טחון)/, 'פלפל שחור');

/** Two that were written as one: "מלח וחצי כוס מים". But not "כוס וחצי קמח". */
function pairIn(text: string): [string, string] | null {
  for (const m of text.matchAll(/\s+ו(?:-|-?\s(?=\d))?(?=\S)/g)) {
    const left = text.slice(0, m.index), right = text.slice(m.index + m[0].length);
    // "חומוס יבש – כוס וחצי": the half is of the same cup.
    if (/^(?:חצי|רבע|שליש|שלושת רבעי)(?![א-ת])/.test(right) && /(?<![א-ת])(?:כוס|כוסות|כף|כפות|כפית|כפיות|ליטר|קילו|ק״ג|שעה)$/.test(left)) continue;
    if (/\d\s*$/.test(left) || left.split('(').length !== left.split(')').length) continue;
    const a = takeQuantity(left), b = takeQuantity(right);
    if (b?.rest && !/^ל[א-ת]{4,}$/.test(b.rest) && (b.counted || b.quantity.unit !== 'piece') && !right.startsWith('שני ') && (a ? a.rest.length > 1 : stockIdOf(left))) return [left, right];
  }
  return null;
}

/** "כפית מלח + כפית פלפל", "4 ביצים + 1 חלמון": each has its own amount. */
function eachOf(text: string): string[] | null {
  // "כוס (200 גרם) סוכר + 2 כפות סוכר": the weight is of the cup.
  // "כוס אורז (אורז אדום) + 2 כוסות מים"
  const said = text.replace(/\s*\((?:כ-?\s?)?\d+ ?(?:גרם|מ״ל)\)/g, ''), held = /\s\+\s/.test(said) ? said.replace(/\s*\([^()\d]*\)/g, '') : said;
  if (held.includes('(')) return null;
  const all = held.split(/\s*[,+]\s+|\s+\+\s*/);
  const own = (p: string) => { const q = takeQuantity(p.replace(/^(?:מעט|קצת)\s+/, '')); return (isOneOf(p) && stockIdOf(p.replace(/^\S+\s+/, ''))) || (q?.rest && q.counted && isOneOf(q.rest) && stockIdOf(q.rest.replace(/^\S+\s+/, ''))) || (q?.rest && (q.quantity.unit !== 'piece' || (q.counted && stockIdOf(q.rest)))) || (/^(?:מעט|קצת)\s/.test(p) && stockIdOf(p.replace(/^\S+\s+/, ''))); };
  if (all.length < 2 || !all.every(own) || all.slice(1).some(p => /^(?:פרוס|קצוצ|חתוכ|מאוד|מטוגנ|טרופ|מגורר|מגורד|מבושל|מרוסק)/.test(p))) return null;
  // "2 כוסות קמח + חצי כוס לקימוח": more of the same.
  const [first] = [takeQuantity(all[0]!)?.rest ?? ''];
  return all.map((p, k) => { const rest = takeQuantity(p)?.rest ?? ''; return k && /^ל[א-ת]{4,}$/.test(rest) && !stockIdOf(rest) ? p.replace(rest, `${first} ${rest}`) : p; });
}

/** "3/4 כוס מים 2 כפות שומשום", "קוביות200 גרם חמאה": the page lost the ends of its lines. Only where each has its number and its unit, and they are of several things. */
const ENDS = new RegExp(String.raw`(?<=[א-ת)%])(?<!(?:^|[\s(])(?:או|עד|של|עוד|ועוד|עם|על|כל|בערך|לפחות|כמעט|שהם|סה״כ|פחות|מתוך))\s*(?<![\s(]-?[ובלכמ]-?)(?=(?:\d+(?:[.,/]\d+)?|\d+ \d\/\d|${GLYPH})\s?(?:${MEASURED}|ביצים|ביצה|שיני)\s[א-ת])`, 'u');
function unended(text: string): string[] | null {
  if (!ENDS.test(text)) return null;
  const all = text.split(ENDS).map(s => s.trim()).filter(Boolean), ids = all.map(p => { const q = takeQuantity(p); return q?.counted && q.rest ? stockIdOf(q.rest.replace(/\([^()]*\)?/g, ' ').split(/[,–/]/)[0]!.trim()) : null; });
  return all.length > 1 && all.every(p => p.split('(').length === p.split(')').length && takeQuantity(p)?.rest) && ids.filter(Boolean).length > 1 && new Set(ids.filter(Boolean)).size === ids.filter(Boolean).length && ids.filter(i => !i).length < 2 ? all : null;
}

const even = (s: string) => s.split('(').length === s.split(')').length;
const NAME = String.raw`(?:[^\d(½¼¾⅓⅔]|\d+(?:\.\d+)?%)`, REST = String.raw`(?=$|[\s,(–-])\s*(.*)$`;
const SIZE = String.raw`(?:\s+(?:שטוחה|גדושה|גדולה|קטנה|שטוחות|גדושות))?`;
const WITH_MARK = new RegExp(String.raw`^(${NAME}{2,45}?)\s*(?:\s[–-]|:)\s*((?:כ-?\s?)?(?:${AMOUNT}(?:\s(?:וחצי|ורבע))?(?:\s*(?:[-–]|עד|או)\s*${NUMBER})?\s*)?(?:${MEASURED}|שן|שיניים|שיני)(?:\s+(?:וחצי|ורבע))?)${SIZE}${REST}`, 'u');
const WITHOUT_MARK = new RegExp(String.raw`^((?!.*:\s)${NAME}{2,60}?)\s+((?:כ-?\s?)?${AMOUNT}(?:\s(?:וחצי|ורבע))?(?:\s*(?:[-–]|עד|או)\s*${NUMBER})?(?:\s*(?:${MEASURED}|שן|שיניים|שיני)(?:\s+(?:וחצי|ורבע))?)?)(?=\s*(?:$|[,(–]|\s-\s|גדוש|שטוח|ב[א-ת]))\s*(.*)$`, 'u');

/** The amount first, where the name was: "גרגירי חומוס – 250 גרם (מומלץ מזן קטן)", "שמן זית 3 כפות (45 מ״ל)". */
function amountFirst(text: string): string | null {
  for (const form of [WITH_MARK, WITHOUT_MARK]) {
    const m = form.exec(text);
    if (!m || takeQuantity(m[1]!)?.counted || !takeQuantity(m[2]!) || /(?:^|\s)(?:או|or|של|עם|עד|בגודל|גודל|מספר|מס׳|בקוטר)$/.test(m[1]!)) continue;
    const front = unitAt(m[1]!), only = takeQuantity(m[2]!)!;
    // "כפות מיץ לימון 4" is measured in spoons.
    if (form === WITHOUT_MARK && (!m[3] || front) && (front ? only.quantity.unit !== 'piece' || !front.rest : only.quantity.unit === 'piece')) continue;
    const said = m[3]!.replace(TASTE, '').trim();
    return front && form === WITHOUT_MARK ? `${m[2]} ${m[1]} ${said}` : `${m[2]} ${m[1]}${said && !/^[(,–-]/.test(said) ? `, ${said}` : ` ${said}`}`.trim();
  }
  return null;
}

/** "כוס + 3/4 כוס מים", "ליטר חלב ועוד רבע כוס": one ingredient that was measured in two goes. */
const SUM = new RegExp(String.raw`^((?:${AMOUNT}\s*)?${MEASURED})\s*([^\d+(]*?)\s*(?:\+|ועוד|plus)\s*(${AMOUNT}?\s*${MEASURED})(?=\s|$)\s*(.*)$`, 'iu');
function sumOf(text: string): ReadIngredient | null {
  const m = SUM.exec(text), [a, b] = m ? [takeQuantity(m[1]!), takeQuantity(m[3]!)] : [];
  // In "1 tbsp oil plus 1 tsp if roasting" the second is for something else.
  if (!m || !a || !b || !(m[2] || m[4]) || (m[2] && /plus/i.test(text))) return null;
  const [first] = readLine(`${m[1]} ${[m[2], m[4]].filter(Boolean).join(' ')}`);
  if (!first || first.amount === null) return null;
  const [one, other] = [ML[a.quantity.unit], ML[b.quantity.unit]];
  if (one && other) return { ...first, amount: first.amount + (b.quantity.amount * other) / one, check: `${first.name}: היה כתוב ${m[1]} ועוד ${m[3]}, חיברתי` };
  return a.quantity.unit === b.quantity.unit ? { ...first, amount: first.amount + b.quantity.amount } : { ...first, name: `${first.name}, ועוד ${m[3]}` };
}

/** Names without an amount. "מלח ופלפל" are two. */
function unwritten(said: string, how: Parameters<typeof guessAmount>[1]): ReadIngredient[] {
  const some = (s: string) => s.replace(/^ו(?=מלח|פלפל|כמון|כורכום|פפריקה|קינמון)/, '').replace(/^(?:מעט|קצת|טיפה|טיפת|קורט|קמצוץ)\s+/, '');
  const names = said.split(/\s*[,/+.]\s*|\s+ו-?(?=[א-ת])|\s+and\s+(?=(?:\w+ )*pepper)/).map(some).map(cleanName).filter(Boolean);
  const several = areSeveral(names, !/\sו[א-ת]|\//.test(said));
  return (several ? names : [cleanName(some(said))]).filter(Boolean).map(n => {
    const name = pepper(n), { amount, unit, said: guessed } = guessAmount(name, how);
    return { name, amount, unit, check: `${name}: לא היה כתוב כמה${guessed ? `, רשמתי ${guessed}` : ''}` };
  });
}

/** "על כל ליטר מים 2 כפות מלח": how much depends on something else, so nobody can write a number here. */
const RATIO = new RegExp(String.raw`^(?:(?:על|עבור) |ל)כל\s\S+(?:\s\S+){0,3}?\s(?=${AMOUNT}\s|(?:כף|כפית|כוס)\s)`, 'u');
/** What can be measured in a kitchen: nobody has a spoon of 0.38. */
const SPOONS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1];
const measurable = (n: number) => (n > 1 || n < 0.2 ? n : SPOONS.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) - 0.001 ? s : best)));

/** What was read in another way than it was written, so that the reader is told. */
function noteOf(line: string): string {
  const t = tidyText(line).replace(/^[^\p{L}\p{N}½¼¾⅓⅔]+/u, ''), glued = GLUED.exec(t), almost = ALMOST.exec(t), short = SHORT.exec(t);
  if (glued && Number(glued[2]) < Number(glued[3])) return `היה כתוב ${glued[0]}, קראתי ${amountText(numberOf(`${glued[1]} ${glued[2]}/${glued[3]}`)!)}`;
  if (almost) return `היה כתוב ״${almost[0].trim().replace(/ מ-?$/, '')}״, ורשמתי בדיוק`;
  return short ? `היה כתוב ״${short[0].trim()}״, קראתי את זה ככפות` : '';
}

/** One written line. Usually one ingredient; "מלח ופלפל" are two. `onTop` is for what a part called "להגשה" has in it. */
export function readIngredient(line: string, onTop = false): ReadIngredient[] {
  const all = readLine(line, onTop), note = noteOf(line);
  const at = note ? Math.max(0, all.findIndex(i => i.amount !== null && !i.check && (!GLUED.test(line) || i.amount % 1 !== 0))) : -1;
  return at < 0 ? all : all.map((i, k) => (k === at ? { ...i, check: `${i.name}: ${note}` } : i));
}

function readLine(line: string, onTop = false): ReadIngredient[] {
  const read = (l: string) => readLine(l, onTop);
  const START = /^[^\p{L}\p{N}½¼¾⅓⅔⅛⅞(]+/u;
  // What is told after the name: "מלח לפי הטעם. השילוב הזה מעניק…"
  const clean = straighten(unpraised(tidyText(line)).replace(START, '').replace(/(?<=[א-ת)]{2})\. (?=[א-ת])[^\d:]{40,}$/, ''));
  if (REMARK.test(clean)) return [];
  const ratio = RATIO.exec(clean), share = ratio && takeQuantity(clean.slice(ratio[0].length));
  if (ratio && share?.rest) { const name = cleanName(share.rest); return [{ name, amount: null, unit: share.quantity.unit, check: `${name}: היה כתוב ״${ratio[0].trim()} ${share.quantity.said}״, אז לא רשמתי כמה` }]; }
  // "פלפל גרוס, עלי דפנה 3": the number is only of the second.
  const [, one = '', other = ''] = /^([^\d,(:]{2,25}), ([^\d,(:]{2,25} \d+)$/.exec(clean) ?? [];
  if (one && !takeQuantity(clean) && !isOneOf(clean) && guessAmount(one).unit === 'pinch') return [one, other].flatMap(read);
  const label = LABEL.exec(clean);
  if (label) return splitItems(clean.slice(label[0].length)).flatMap(l => readLine(l, onTop || isOnTop(label[1]!))).map((i, _, all) => (all.length === 1 && /הגשה|קישוט|עיטור|טיגון/.test(label[1]!) && !i.name.includes(label[1]!) ? { ...i, name: `${i.name}, ${label[1]}` } : i));
  // "שייק תות: 2 בננות, 5 תותים"
  const list = /^[^\d:(]{2,40}:\s+/.exec(clean), listed = list ? splitItems(clean.slice(list[0].length)) : [];
  if (listed.length > 1 && listed.every(opensWithQuantity) && listed.some(l => stockIdOf(l) !== null)) return listed.flatMap(read);
  // "5 קישואים מגורדים, 3 ביצים, גביע קוטג׳, 4 כפות קמח": a whole list in one line.
  const many = splitItems(clean);
  if (many.length > 2 && many.filter(opensWithQuantity).length > 2) return many.flatMap(read);
  // "3 כפות קמח מדוללות ב-1 כוס מים", "2 כפות סילאן מדוללות ב-1/4 כוס חלב סויה": two things, and the second may be what somebody must not eat.
  const thin = new RegExp(String.raw`^(.*\p{L}.*?),? (?:מדולל|מומס|מהול|מעורבב)[א-ת]* (?:ב|עם )-?\s?((?:${AMOUNT}\s*)?${MEASURED}\s.+)$`, 'u').exec(clean);
  if (thin && even(thin[1]!) && takeQuantity(thin[1]!)?.rest) return [thin[1]!, thin[2]!].flatMap(read);
  // "בצל קצוץ, לטגן עד לשקיפות בחצי כוס שמן"
  const fried = new RegExp(String.raw`^([^,(]{2,40}), (?:לטגן|מטוגן|מטוגנים|מטוגנת|מטגנים)(?: (?!ב)[א-ת]+){0,3} ב-?\s?((?:${AMOUNT}\s*)?${MEASURED}\s(?:שמן|חמאה).*)$`, 'u').exec(clean);
  if (fried) return [`${fried[1]!}, מטוגן`, fried[2]!].flatMap(read);
  // "1/2 כוס מכל אחד מהעלים הבאים: סלרי, פטרוזיליה וכוסברה"
  const every = new RegExp(String.raw`^((?:${AMOUNT}\s*)?${MEASURED}) (?:מכל אחד|מכל אחת|מכל סוג|מכל)(?: מ?ה?[א-ת]+){0,3}(?: הבאים| הבאות)?\s*:\s*(.+)$`, 'u').exec(clean);
  if (every) return every[2]!.split(/,\s*|\s+ו-?(?=[א-ת]{3})/).map(s => s.trim()).filter(Boolean).flatMap(s => read(`${every[1]} ${s}`));
  const ended = unended(clean);
  if (ended) return ended.flatMap(read);
  // "2 כפות שמן זית ומלח"
  const salted = /^((?:.*\s)?(?:שמן זית|שמן|חומץ|מיץ לימון|סוכר)) ו(מלח(?: ו-?פלפל(?: שחור)?)?)$/.exec(clean);
  if (salted) return [salted[1]!, salted[2]!].flatMap(read);
  const pair = pairIn(clean);
  if (pair) return pair.flatMap(read);
  const each = eachOf(clean);
  if (each) return each.flatMap(read);
  const text = clean.replace(START, '').replace(/(\d)(?=[א-תa-z])/gi, '$1 ').replace(/[.,;]+$/, '');
  const thing = clean.replace(/\([^()]*\)/g, ' ').replace(/\s*(?:לשימון|לתבנית|לריפוד|for the (?:pan|tin)).*$/, '').trim();
  if (!/\p{L}/u.test(text) || NOT_FOOD.test(thing)) return [];
  // "מיץ מ-½ לימון" is half a lemon, of which only the juice is used.
  const fruit = new RegExp(String.raw`^(מיץ|גרידה|גרידת קליפה|קליפה|(?:גרידת|קליפת) לימון) (?:(?:סחוט|טרי|מגוררת|מגורדת|דק) )*(?:מ-?\s*|של )(?:ה?קליפה של )?(?:(${AMOUNT})\s+)?(לימון|לימונים|תפוז|תפוזים|ליים)(?:\s+(?:1|אחד|שלם|גדול|גדולים|קטן|קטנים|בינוני|בינוניים))*(?:\s*\((לא ח[^()\d]*|אופציונלי|רשות)\))?$`).exec(text);
  if (fruit) return [{ name: `${fruit[3]}, רק ${fruit[1] === 'מיץ' ? 'המיץ' : 'הגרידה'}${fruit[4] ? ', לא חובה' : ''}`, amount: fruit[2] ? numberOf(fruit[2]) : 1, unit: 'piece' }];
  const turned = amountFirst(text);
  if (turned) return read(turned);
  const sum = sumOf(text);
  if (sum) return [sum];
  // "גבינה בולגרית (כ-8 כפות)": the only amount there is.
  const only = /^([^()\d]+?)\s*\((?:כ-?\s?)?([^()]*)\)(.*)$/.exec(text), held = only && takeQuantity(only[2]!);
  if (only && held?.counted && !held.rest && held.quantity.unit !== 'piece' && !takeQuantity(only[1]!) && !PACKS.has(only[1]!.split(' ')[0]!)) return read(`${only[2]} ${only[1]}${only[3]}`);

  const LITTLE = /^(?:ו?(?:מעט|קצת|טיפה|טיפת|טיפ טיפה)(?: של)?)\s+/;
  const said = text.replace(TASTE, '').replace(/^עוד\s+/, '').replace(LITTLE, '').replace(/\(\s*\)/, '').trim(), how = { toTaste: TASTE.test(text), little: LITTLE.test(text), onTop };
  // "חבילת פסטה" is one of them.
  let taken = takeQuantity(said) ?? ((PACKS.has(said.split(' ')[0]!) || isOneOf(said)) && said.includes(' ') ? { quantity: { amount: 1, unit: 'piece' as Unit, said: '' }, counted: false, rest: said } : null);
  // Some sites write "כפות מיץ לימון 4", and some people "קמח: 2 כוסות".
  if (!taken?.counted) {
    const tail = new RegExp(String.raw`^(.*?\p{L}.*?)[\s:–-]+(${AMOUNT}(?:\s*[-–]\s*${NUMBER})?(?:\s+[\p{L}׳״]+(?:\s+(?:וחצי|ורבע))?)?)$`, 'u').exec(said);
    const after = tail && takeQuantity(tail[2]!);
    if (tail && after && after.counted && !after.rest && !/(?:מספר|מס׳|גודל)$/.test(tail[1]!)) {
      const front = takeQuantity(tail[1]!);
      const times = front && after.quantity.unit === 'piece' ? unitAt(tail[1]!)?.times ?? 1 : 1;
      taken = { ...after, rest: front?.rest || tail[1]!, quantity: { ...after.quantity, amount: after.quantity.amount * times, unit: after.quantity.unit === 'piece' && front ? front.quantity.unit : after.quantity.unit } };
    }
  }
  if (!taken || !taken.rest) return unwritten(said, how);
  // "כפיות אבקת אפייה": the number is missing.
  if (!taken.counted && /^(?:כוסות|כפות|כפיות) /.test(said)) { const name = cleanName(taken.rest); return [{ name, amount: null, unit: taken.quantity.unit, check: `${name}: לא היה כתוב כמה` }]; }
  return measured(taken);
}

/** An amount, a unit and a name, with whatever else was written in between. */
function measured({ quantity, rest: name }: { quantity: NonNullable<ReturnType<typeof takeQuantity>>['quantity']; rest: string }): ReadIngredient[] {
  // "כפית גדושה כמון": the name is כמון.
  let { amount, unit: u } = quantity, rest = name.replace(/^(גדושה|גדושות|גדוש|שטוחה|שטוחות|שטוח|מלאה|מלאות)\s+(.+)$/, '$2, $1');
  let check: string | undefined;
  if (quantity.to) {
    const counted = u === 'piece' || u === 'clove', mean = (amount + quantity.to) / 2;
    if (!counted) amount = isHeavy(u) ? Math.round(mean / 5) * 5 || mean : measurable(mean);
    check = `היה כתוב ${quantity.said}, רשמתי ${amountText(amount)}`;
  }
  // "חבילת פסטה, 500 גרם": as good as in brackets.
  if (u === 'piece' && PACKS.has(rest.split(' ')[0]!)) rest = rest.replace(/^([^()]*?),?\s(\d+\s*(?:גרם|מ״ל|ק״ג|ליטר))(?![א-ת])/, '$1 ($2)');
  // "קופסה (400 גרם) עגבניות": the weight says more than the package. "כוס (240 גרם)": said twice.
  for (const [all, inside] of rest.matchAll(/\(\s*([^()]*)\)/g)) {
    if (isHeavy(u) && PACKS.has(inside!.trim())) { rest = rest.replace(all, ' ').trim(); continue; }
    const ofAll = /^(?:סה״כ|סך הכל|בסך הכל|total)|(?:סה״כ|סך הכל)$/.test(inside!);
    const q = takeQuantity(tidyText(inside!).replace(/^(?:סה״כ|סך הכל|בסך הכל|total)\s*/, '').replace(/\s*(?:סה״כ|סך הכל)$/, '').replace(/-(?=(?:ounce|oz)\b)/, ' '));
    if (q && q.quantity.unit !== 'piece' && q.rest && rest.replace(all, ' ').trim().startsWith(q.rest)) { rest = rest.replace(all, ' ').trim(); continue; }
    // "550-600 מ״ל (בערך 2 ושליש עד 2 וחצי כוסות) מים"
    if (isHeavy(u) && /^(?:בערך|שהם|שזה|כ-?)\s?(?:\d|[½¼¾]|חצי|כוס)[^()]*(?:כוס|כף|כפ)/.test(inside!)) { rest = rest.replace(all, ' ').trim(); continue; }
    // "240 מ״ל (כוס) מים", "200 מ״ל (1 מכל) שמנת": the same amount, said again.
    if (q && isHeavy(u) && (q.quantity.unit !== 'piece' ? !q.rest || /^(?:פחות|ועוד|\+|גדוש|שטוח|מחוק)/.test(q.rest) : PACKS.has(q.rest.split(' ')[0]!))) { rest = rest.replace(all, ' ').trim(); continue; }
    if (!q?.counted || q.quantity.unit === 'piece') continue;
    rest = rest.replace(all, ' ').trim().replace(/^(?:יחידות|יחידה|יח׳)\s+/, '');
    const [first] = rest.split(' '), pack = PACKS.has(first!);
    // "1 גבינה לבנה 9% (250 גרם)": nobody measures cheese or sugar in pieces. An onion stays one onion.
    if (u !== 'piece' || (!pack && !(isHeavy(q.quantity.unit) && (isDairy(rest) || /קמח|סוכר|שוקולד|אורז/.test(rest))))) continue;
    const written = q.quantity.amount, one = written / amount, packs = amount;
    // The weight of one, or of all of them? A part of a pack, and a weight that only the whole can have, are of all.
    amount = ofAll || packs <= 1 || packs % 1 !== 0 || (USUAL.has(one) && (!USUAL.has(written) || written >= 500)) ? written : packs * written;
    if (packs > 1) check = `היה כתוב ${packs} אריזות ו-${written} ${q.quantity.unit === 'ml' ? 'מ״ל' : 'גרם'}, רשמתי ${amountText(amount)} בסך הכול`;
    u = q.quantity.unit;
    if (pack) rest = rest.slice(first!.length).trim().replace(/^של /, '');
  }
  // "2 כוסות 280 גרם קמח"
  if (ML[u] && u !== 'ml') rest = rest.replace(/(?<!או)\s\d+\s*(?:גרם|מ״ל|מל|ג׳)(?![א-ת])/, '');
  // "1 דלעת 300 גרם"
  const clean = cleanName(rest.replace(/(?<=[א-ת]) (?=(?:כ-)?\d+ (?:גרם|ק״ג)$)/, ', '));
  // "שמנת מתוקה 250": nobody counts so many. The unit was left out.
  if (u === 'piece' && amount >= 50 && stockIdOf(clean)) { u = /^(?:שמנת|חלב|מים|שמן|מיץ|יין)(?![א-ת])/.test(clean) ? 'ml' : 'gram'; check = `היה כתוב ${quantity.said} בלי יחידה, רשמתי ${u === 'ml' ? 'מ״ל' : 'גרם'}`; }
  if (u === 'pinch') { const each = clean.split(/,\s*|\s+ו-?(?=[א-ת])/); if (areSeveral(each, false)) return each.map(n => ({ name: pepper(n), amount, unit: u })); }
  return clean ? [{ name: clean, amount, unit: u, ...(check && { check: `${clean}: ${check}` }) }] : [];
}
