import type { FormIngredient, FormPart } from '../form';
import { mentions } from '../search';
import { stockIdOf, stockItem, WATER } from '../stock';
import { takeQuantity } from './quantity';
import { taskOf, tidyText, verbOf } from './words';

/* Finds where a step uses an ingredient, so that its amount can be written there. A wrong place is worse than none. */

const FINAL: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
export const stem = (w: string) => { const p = w.toLowerCase().replace(/[׳״'"]/g, '').replace(/[ךםןףץ]/g, c => FINAL[c]!).replace(/יי+/g, 'י').replace(/וו+/g, 'ו').replace(/^איטרי/, 'אטרי'); const cut = p.replace(/(ימ|יות|ות|יה|ה|(?<=..)י|s)$/, ''); return cut.length >= 2 ? cut : p; };
interface Word { at: number; end: number; text: string }
export const wordsIn = (text: string): Word[] => [...text.matchAll(/[\p{L}\p{N}½¼¾⅓⅔⅛⅞]+(?:[׳״'"/.][\p{L}\p{N}]+)*׳?/gu)].map(m => ({ at: m.index, end: m.index + m[0].length, text: m[0] }));

/** The letters that Hebrew puts before a name, when what is left is that name: "והשום" → "וה". */
const jointOf = (word: string, name: string): string | null => {
  // "בין" is not "in wine", and "על" is not one leaf of "עלים".
  if (verbOf(word) || /^(?:ו?ל?בין|ו?מ?על|ו?מ?דק|ו?[לב]?ימים)$/.test(word)) return null;
  // "חמאה ווניל": the first letter is "and".
  if (/^וו/.test(word) && /^ו[^ו]/.test(name) && stem(word.slice(1)) === stem(name)) return 'ו';
  for (const m of ['', ...(/^(?:ו?[הבלמשכ]?ה?)(?=[א-ת]{2})/.exec(word)?.[0] ?? '').split('').map((_, k, all) => all.slice(0, k + 1).join(''))])
    if (stem(word.slice(m.length)) === stem(name)) return m;
  return null;
};

/* ---------- what it is called ---------- */

const HOW = /^(?:finely|thinly|roughly|freshly|chopped|sliced|shredded|grated|minced|diced|crushed|canned|frozen|fresh|dried|large|small|medium|plus|extra|for|serving|boneless|skinless)$/i;
/** A part or a pack of something, and the same for one. "2 לחם" is not "2 פרוסות לחם". */
const PORTIONS: Record<string, string> = { פרוסות: 'פרוסת', פרוסת: 'פרוסת', ענפי: 'ענף', גבעולי: 'גבעול', עלי: 'עלה', כוכבי: 'כוכב', מקלות: 'מקל', מקל: 'מקל', נתחי: 'נתח', חתיכות: 'חתיכת', קוביות: 'קוביית', חבילות: 'חבילת', חבילת: 'חבילת', קופסאות: 'קופסת', קופסת: 'קופסת', קופסא: 'קופסת', קופסה: 'קופסת', קופסית: 'קופסית', פחיות: 'פחית', פחית: 'פחית', שקיות: 'שקית', שקית: 'שקית', צרור: 'צרור', חופן: 'חופן', אגודת: 'אגודת', ראש: 'ראש', ליבת: 'ליבת', אריזת: 'אריזת', סל: 'סל', סלסלת: 'סלסלת', מיכל: 'מיכל', גביע: 'גביע', פילה: 'פילה' };
/** What makes another thing of the word after it: lemon juice is no lemon. */
const MADE = /^(?:מיץ|קליפת|קליפות|גרידת|אבקת|רסק|מחית|ממרח|קרם|רוטב|ציר|מרק|עלי|זרעי|גרגרי|גרגירי|נתחי|פילה|חזה|חמאת|שמן|קמח|חלב|סירופ|תמצית|פירורי|שימורים|שימורי|שורש|ראש|ליבת|דג|ריבת|מי|פתיתי|נטיפי|חומץ)$/;
const SIZE = /^(?:קטנ|קטן|גדול|בינוני|נדיב|גדוש|יפה|של$)/;

/** What a cook calls it: "עגבניות" for "עגבניות מכמה שיותר סוגים", "מיץ לימון" for "מיץ לימון סחוט טרי". */
export function shortName(name: string, counted = false): string {
  // "חופן של שזיפים"
  const whole = name.split(',')[0]!.trim().replace(/^\S+ של (?=\S+ \S)/, '');
  if (whole.split(' ').length < 3 && !whole.includes('/')) return whole;
  // "חמאה או שמן זית": the first of them, and not the one that is longer.
  const either = /^([א-ת]{3,}) או /.exec(whole)?.[1];
  if (either && stockIdOf(either)) return either;
  if (/^[a-z]/i.test(whole)) { const words = whole.split(' '); return words.length < 3 ? whole : words.filter(w => !HOW.test(w)).slice(0, 4).join(' ').replace(/ (?:or|and)$/, '') || whole; }
  // What may be taken instead of it, comes with it, or tells how good it is, is not its name.
  const head = /^(.{3,}?)\s*(?:(?<= \S+)\/| \/|(?<=\S{3} \S+) או | עם | ללא | בלי | למי ש| (?:ב?טמפרטורת|בטמפ׳|באיכות|מאיכות|בגודל|בקוביות|לפי|כ-?\d|\d+$))/.exec(whole)?.[1] ?? whole, words = head.split(' ');
  if (words.length < 3) return head;
  const item = stockItem(stockIdOf(head) ?? '');
  const known = item && (item.words ?? [item.name]).filter(w => mentions(head, w)).sort((a, b) => b.length - a.length)[0];
  // In the form that was written: "פלפלים", not "פלפל".
  if (known) {
    const all = known.split(' '), own = words.flatMap((w, n) => (words.indexOf(w) === n && all.some(k => jointOf(w, k) === '') ? [n] : []));
    if (own.length >= all.length) {
      let from = own[0]!;
      let last = own[Math.min(own.length, 3) - 1]!;
      // "אגוזי מלך", "זיתי קלמטה": the first word needs the second.
      if (/[א-ת]{3}י$/.test(words[last]!) && words[last + 1] && !SIZE.test(words[last + 1]!)) own.push(++last);
      const before = (w = '') => MADE.test(w) || (counted && w in PORTIONS);
      for (;;) { if (before(words[from - 1])) from--; else if (SIZE.test(words[from - 1] ?? '') && before(words[from - 2])) from -= 2; else break; }
      return words.filter((w, n) => n >= from && n <= last && (n < own[0]! ? !SIZE.test(w) || w === 'של' : own.includes(n))).join(' ');
    }
  }
  return words.slice(0, words.length > 4 ? 2 : 3).join(' ').replace(/ (?:או|עם|ללא|של|מ|ב)$/, '');
}
/** "פרוסות לחם" → "פרוסת לחם". null when it is not a part of something. */
export const oneOf = (name: string): string | null => { const [first, ...rest] = name.split(' '); const one = rest.length ? PORTIONS[first!] : undefined; return one ? [one, ...rest].join(' ') : null; };

/** Too little to know it by: every recipe has some sauce or mixture of its own. */
const LOOSE = /^(?:רוטב|קרם|תערובת|מיץ|מילוי|מלית|נדיב|אבקת|תמצית|מחית|ממרח|קליפת|גרידת|זרעי|גרגרי|גרגירי|פתיתי|נטיפי|משקה|חומר|סוג|תבלין|תבלינים|עלה|עלי|עלים|ענף|ענפי|גבעול|גבעולי|חתיכת|חתיכות|מקל|ראש|קוביית|פרוסת|פרוסות|כדורי)$/;
/** Without what was left of an amount: "3/4 כוס סוכר". */
const plainName = (name: string) => name.replace(/^[\d\s+/½¼¾⅓⅔]+(?:(?:כוס|כוסות|כף|כפות|כפית|כפיות|גרם) )?(?=[א-ת])/, '');
/** The names by which the steps may call it. The most exact ones first. */
function callsOf(name: string): string[] {
  const head = plainName(name).split(/,|(?<= \S+)\/| \//)[0]!.trim(), words = head.split(' ');
  if (/^[a-z]/i.test(head)) { const own = words.filter(w => !HOW.test(w)); return [...new Set([head, own.join(' '), own.at(-1) ?? ''])].filter(w => w.length > 2); }
  const main = / (?:או|עם) /.test(head) ? head.split(/ (?:או|עם) /)[0]! : head;
  const item = stockItem(stockIdOf(main) ?? '');
  const known = item ? (item.words ?? [item.name]).filter(w => mentions(main, w) && !(MADE.test(words[0]!) && !w.includes(' ') && /^(?:קליפ|גריד|רסק|ממרח|שמן|קמח|חלב|ריבת)/.test(words[0]!))) : [];
  // "חבילת פסטה" is called pasta.
  let bare = /^(?:חביל|שקי|קופס|פחי|גביע|מיכל|צנצנ|בקבוק|צרור|חופן|אגוד|פרוס|רצוע|קובי|תערוב|עלי(?![א-ת])|גבעול|ענפ|שורש|סלסל|אריז|מארז|סל(?![א-ת])|חתיכת|חתיכה|ענף|מקל|מקלות|ראש(?![א-ת])|ראשי|קוביית|נתח)/.test(words[0]!) ? main.split(' ').slice(1) : main.split(' ');
  // "צרור קטן של פטרוזיליה"
  while (bare.length > 1 && (SIZE.test(bare[0]!) || /^(?:עלי|שימורים|שימורי|נתחי)$/.test(bare[0]!))) bare = bare.slice(1);
  // "גבינת מסקרפונה" is also called "המסקרפונה", and "רוטב סויה" is "הסויה". But "שמן זית" is never "הזית".
  const second = (/^(?:גבינת|פתיתי|זרעי|גרגרי|גרגירי|רוטב|מיץ|תבלין)$/.test(bare[0] ?? '') || (bare[0] === 'אבקת' && !/^(?:אפי|סוכר|מרק|שום|בצל|חלב)/.test(bare[1] ?? ''))) && (bare[1] ?? '').length > 2 ? [bare[1]!] : [];
  return [...new Set([head, main, bare.join(' '), bare.slice(0, 2).join(' '), ...known, ...second, LOOSE.test(bare[0] ?? '') ? '' : bare[0] ?? ''])].filter(w => w.length > 1);
}

/* ---------- where it stands ---------- */

/** What stands between the name and its place in the sentence, and goes away together with it: "את פרוסות ה…". */
const AROUND = /^(?:את|כדורי|פרוסות|רצועות|קוביות|חתיכות|קרעי|עלי|פרחי|שיני|נתחי|חצאי|כל)$/;
/** Only a share of it is meant, so its whole amount must not be written here. */
const PART_OF = /^[ובלה]?(?:מחצית|חצי|רבע|שליש|שאר|יתרת|יתר|מרבית|רוב|שארית|שכבת|מ?כמות)$/, MEASURE = /^(?:כוס|כוסות|כף|כפות|כפית|כפיות|גרם|מ״ל|קורט)$/;
const SHARE = /^[ובלה]?ה?(?:מחצית|חצי|רבע|שליש|שני שליש|שאר|שאריות|יתרת|יתר|מעט|קצת|עוד|מרבית|רוב|שארית|טיפת|טיפה|טיפ|חלק|פרוסת|חתיכת|קוביית|קורט|קמצוץ|שכבת|פלח)$/;
/** What the recipe has made by now, and not the thing itself: "ממרח האגוזים", "רוטב העגבניות", "בלילת הביצים". */
const OTHER = /^(?:תבנית|אבן) |^[ובלמהכ]?ה?(?:מיץ|רסק|אבקת|ממרח|חמאת|סירופ|רוטב|תמצית|ציר|מרק|זרעי|קרם|קארד|מחית|ריבת|תערובת|בלילת|בצק|מלית|מילוי|סלט|מי|קערת|בנוסח|בצבע|בטעם|בגודל|בצורת|עוגת|עוגות|עוגיות|עובי|גודל|כמות|צבע|טעם|ריח|מרקם|קצף|קציפת|קצוות|שולי|דפנות|כדורי|עיגולי|גוש|יחידות) $|שמן (?=זית|זיתים|קנולה|שומשום|אגוז|קוקוס|בוטנ)|קמח (?=שקד|תירס|אורז|חומוס|כוסמ|קוקוס|תפוח)|חלב (?=קוקוס|סויה|שקד|אורז)/;
/** Places in a sentence where a name is only talked about: how it should look, why, what may be left out. */
const ASIDE = [
  /(?<![א-ת])עד ש[^.,;]*|until [^.,;]*/g, /(?<![א-ת])(?:עד ל?קבלת|(?<!תוך )כדי|על מנת|בשביל|לקבלת|כך ש|במקום|אם|ואם|במידה|כאילו|כמו|לפי)(?![א-ת])[^.,;:)]*/g, /(?<![א-ת])לפני ש(?:(?! ו?מ[א-ת]+ים )[^.,;])*/g, /(?<![א-ת])כך ש[^.,;]*/g,
  /(?<![א-ת])(?:מלבד|חוץ מ|למעט|פרט ל)[^.,;:)]*/g, /\((?:כזו|כזה|כזאת|אם|או|אפשר|ניתן|לא|זהירות|שימו|רצוי|עדיף|זה)(?![א-ת])[^)]*\)?/g,
  // A small heading: "הוספת הביצים: …". What is being made is not what goes in: "עד סיום הכנת הבצלים".
  /^[^.,;:]{2,40}:/g, /(?<![א-ת])ל?הכנת [^.,;:)]*/g,
  // Advice, unless it is to add something.
  /(?<=^|[.!] )(?:אפשר|ניתן|מומלץ|כדאי|שימו לב|טיפ|הערה)(?! (?:גם )?(?:להוסיף|לפזר|לקשט|לתבל|להגיש|לערבב|לשים))[^.!]*/g,
];

interface Place { from: number; to: number; joint: string; differs: string; /** The amount was already written before it. */ exact: boolean }

/** Where one sentence of a text ends and the next one begins. */
const endAfter = (text: string, at: number) => { const n = text.slice(at).search(/[.!](?:\s|$)/); return n < 0 ? text.length : at + n; };

function placeOf(text: string, call: string, item: FormIngredient, taken: Array<[number, number]>, verb: string, /** Up to here it is told when, and not what. */ skip = 0, onShare?: () => void): Place | null {
  const words = wordsIn(text), names = call.split(' ');
  const asides = ASIDE.flatMap(a => [...text.matchAll(a)].map(m => [m.index, m.index + m[0].length] as const));
  if (skip) asides.push([0, skip]);
  // After the first sentence, one that asks for nothing only explains.
  for (let at = endAfter(text, 0) + 1; at < text.length; at = endAfter(text, at) + 1) { const said = text.slice(at, endAfter(text, at)); if (!/^\s*ב(?:קערה|סיר|מחבת|כלי|תבנית|צלחת|סוף)/.test(said) && !said.split(/\s+/).some(w => verbOf(w) ?? taskOf(w))) asides.push([at, at + said.length]); }
  // Greasing a pan takes some of it, and nobody measures how much.
  const greased = (at: number) => { const all = `${verb} ${text.slice(0, at)}`, said = wordsIn(all.slice(all.search(/[^.!]*$/))).map(w => verbOf(w.text) ?? taskOf(w.text)).filter(Boolean); return (/קמח/.test(item.name) ? /^מקמחים$/ : /^(?:משמנים|מברישים)$/).test(said.at(-1) ?? ''); };
  const spread = /שימון|הברש|משיח|תבנית|זיגוג|ציפוי|קימוח|לעבודה|^ביצ|^חלמון/.test(item.name) || (/שמן/.test(item.name) && /^t/.test(item.unit) && (item.original?.amount ?? 9) <= 3);
  for (let k = 0; k + names.length <= words.length; k++) {
    const joint = jointOf(words[k]!.text, names[0]!);
    if (joint === null || !names.slice(1).every((n, j) => jointOf(words[k + 1 + j]!.text, n) !== null)) continue;
    const previous = words[k - 1]?.text ?? '', next0 = words[k + names.length]?.text ?? '';
    const touching = /^\s$/.test(text.slice(words[k - 1]?.end ?? 0, words[k]!.at));
    // "חצי מהסוכר", "2 כפות מהשמן": from here on the whole amount would mislead.
    if (touching && (PART_OF.test(previous) || (/^מ/.test(joint) && MEASURE.test(previous)))) { if (!asides.some(([a, b]) => words[k]!.at >= a && words[k]!.at < b)) onShare?.(); continue; }
    // "כפית של שוקולד" on each of them, and one egg out of three.
    const single = /^\s$/.test(text.slice(words[k + names.length - 1]!.end, words[k + names.length]?.at)) && /^אח[דת]$/.test(next0) && !/(?:ים|ות)$/.test(words[k]!.text) && item.original?.amount !== 1;
    if (single || (touching && previous === 'של' && MEASURE.test(words[k - 2]?.text ?? ''))) { if (single) onShare?.(); continue; }
    // Olive oil is not olives, and nut spread is not nuts. The juice of the 2 lemons in the list is.
    if (touching && (OTHER.test(`${previous} `) || OTHER.test(`${previous} ${words[k]!.text}`)) && !item.name.includes(previous.replace(/^[ובלהמכ]+(?=[א-ת]{3})/, '')) && !(/מיץ$/.test(previous) && /^(?:לימונ|לימון|תפוז|ליים|אשכולי)/.test(item.name))) continue;
    // A cooked one was already used before, unless the list says that it is bought so.
    const cooked = /^ה?(מטוגנ|מטוגן|מבושל|קלוי|אפוי|מוכנ|מוכן|מאודה|מאודים|חלוט|צלוי)/.exec(next0)?.[1];
    if (cooked && !item.name.includes(cooked.slice(0, 4))) continue;
    // Two spoons of oil in the list, and the pot is full of it.
    if (/^עמוק/.test(next0) && (item.unit === 'tbsp' || item.unit === 'tsp')) continue;
    let from = words[k]!.at;
    let next = k + names.length;
    while (words[next] && /^ו?ה(?:קצוצ|קצוץ|קלופ|חתוכ|פרוס|מגורר|מומס|כתוש|גרוס|טחונ|טחון|טרי|רותח|סחוט|מסוננ|מסונן|שטופ|מרוסק|מעוכ|קר(?:ה|ים|ות)?$|רכ|רך|פושר)/.test(words[next]!.text)) next++;
    // "עגבניות מגורדות", "הבצל האדום": what the list says of it as well.
    const own = item.name.split(/[\s,/]+/).slice(1);
    while (words[next] && /^\s+$/.test(text.slice(words[next - 1]!.end, words[next]!.at)) && !verbOf(words[next]!.text) && own.some(n => n.length > 2 && ['', 'ה'].includes(jointOf(words[next]!.text, n) ?? '-'))) next++;
    // "הדגים הטחונים או הקצוצים"
    if (next > k + names.length && words[next]?.text === 'או' && /^ה(?:קצוצ|מגורר|מגורד|טחונ|פרוס|חתוכ|כתוש)/.test(words[next + 1]?.text ?? '')) next += 2;
    const to = words[next - 1]!.end;
    if (taken.some(([a, b]) => from < b && a < to) || /[מכש]/.test(joint) || asides.some(([a, b]) => from >= a && from < b) || (!spread && greased(from))) continue;
    // Water that washes, soaks or is poured away is not the water of the list.
    if (stockIdOf(item.name) === WATER && /שוטפ|שטפו|תחת|משרים|השרו|מסננ|סננו|סינון|מעט ה?|(?:סיר|קערת|קערה)[^.,;]{0,20}$/.test(`${/[.;]/.test(text.slice(0, from)) ? '' : verb} ${text.slice(Math.max(0, text.slice(0, from).search(/[^.;]*$/)), from)}`)) return null;
    let back = k - 1;
    const before = () => (back >= 0 && /^\s*$/.test(text.slice(words[back]!.end, from)) ? words[back]!.text : '');
    // "מעט מלח" is the pinch that the list says.
    const little = item.unit === 'pinch' && !joint.replace('ה', '') ? /^([ובל]?)(?:מעט|קצת|קורט|קמצוץ)$/.exec(before()) : null;
    if (little && !/^ו?עוד$/.test(words[back - 1]?.text ?? '')) return { from: words[back]!.at, to, joint: little[1]!, differs: '', exact: false };
    if (SHARE.test(before()) || /^(?:שנשאר|הנותר|שנותר|הנשאר)/.test(words[next]?.text ?? '')) continue;
    // "על כל חציל": something is done to each of them.
    if (/^(?:לכל|מכל|בכל|ולכל)$/.test(before()) || (before() === 'כל' && /^(?:על|מעל|בין|של|עבור)$/.test(words[back - 1]?.text ?? ''))) continue;
    // Its amount is already written: "4 ביצים".
    let differs = '', exact = false, and = joint.replace('ה', '');
    for (let n = Math.min(5, k); n >= 1; n--) {
      const at = words[k - n]!.at, said = text.slice(at, from).trim(), q = takeQuantity(tidyText(said));
      if (!q || q.rest || !q.counted || (joint && joint !== 'ה')) continue;
      const same = Math.abs(q.quantity.amount - (item.original?.amount ?? 0)) < 0.02 && q.quantity.unit === item.unit;
      if (same) { from = at; back = k - n - 1; exact = true; } else differs = `${said} ${words[k]!.text}`;
      break;
    }
    // "כפית מלח" in the step, where the list has two of them: the rest of it goes somewhere else.
    const one = /^([ובלה]*)(כוס|כף|כפית|קורט)$/.exec(before());
    if (!differs && !exact && one && (!joint || joint === 'ה') && item.original) { const said = `${one[2]} ${words[k]!.text}`, q = takeQuantity(one[2]!); if (q && q.quantity.unit === item.unit && item.original.amount === 1) { from = words[back]!.at; and = one[1]!; back = and ? -1 : back - 1; exact = true; } else differs = said; }
    if (differs) return { from, to, joint, differs, exact };
    // "קוביות חמאה קטנות" goes away with its size.
    const size = /^(?:חתיכות|קוביות|פרוסות)$/.test(before()) && /^(?:קטנ|גדול|דק)(?:ים|ות)$/.test(words[next]?.text ?? '') && /^\s+$/.test(text.slice(to, words[next]!.at));
    // "וקוביות החמאה": the "and" stays.
    while (AROUND.test(before())) { from = words[back]!.at; back--; }
    const more = !and && /^([וב])(?:פרוסות|רצועות|קוביות|חתיכות|עלי|פרחי|שיני|נתחי|כל|את)$/.exec(before());
    if (more) { and = more[1]!; from = words[back]!.at; }
    return { from, to: size ? words[next]!.end : to, joint: and, differs, exact };
  }
  return null;
}

/** What the list keeps something for, and the order that is given then. */
const FOR: Array<[RegExp, RegExp]> = [[/לפיזור|לבזיק|לזרי|לקישוט|לעיטור|להגשה/, /^(?:מפזרים|בוזקים|זורים|מקשטים|מעטרים|מגישים)$/], [/להברש|למשיח|לזיגוג|לציפוי/, /^(?:מברישים|מורחים)$/], [/לטיגון/, /^(?:מטגנים)$/], [/לשימון|לתבנית/, /^משמנים$/], [/לקימוח|לעבודה/, /^מקמחים$/]];
const meantFor = (name: string, verb: string) => FOR.some(([kept, order]) => kept.test(name) && order.test(verb));

/* ---------- a whole method ---------- */

/** "את כל חומרי הבצק", "את שאר המצרכים": what goes in without being named. */
const ALL = /(?:^\S+ |(?<![א-ת])(?:ו?את (?:כל |שאר |יתר )?|(?:כל|שאר|יתר) ))(?:ה(?:מצרכים|מרכיבים|חומרים|רכיבים)(?: (?:של ה?|ל)([א-ת]+))?|(?:מצרכי|מרכיבי|חומרי|רכיבי) ה?([א-ת]+(?: [א-ת]+)?))(?! ה?(?:יבש|רטוב|נוזלי|לח(?![א-ת])))/;
/** "לשים הכול במיקסר", before anything of this part was used. */
const EVERYTHING = /^\S+ (?:את )?הכו?ל(?![א-ת])/;
const EXCEPT = /(?<![א-ת])(?:מלבד|חוץ מ|למעט|פרט ל)([^.;:)]*)/;
const KINDS = /יבש|רטוב|נוזל/;

/** Writes each ingredient's amount where it is first used, once. Give it the steps in their order. */
export function placer(parts: FormPart[]) {
  const items = parts.flatMap((p, k) => p.ingredients.map(i => ({ i, part: k, calls: callsOf(i.name), first: stem(plainName(i.name).split(/[\s,/]+/)[0]!) })));
  type Item = (typeof items)[number];
  const same = (call: string) => call.split(' ').map(stem).join(' ');
  // Soft butter for the dough and melted butter for the crumbs are both "החמאה".
  const headOf = (x: Item) => plainName(x.i.name).split(',')[0]!.replace(/(?<=\S) (?:רכה|רך|רכים|מומסת|מומס|קרה|קר|קרים|פושרים|פושר|מנופה|טרי|טריה|טרייה)$/, '').trim();
  const keys = new Map(items.map(x => [x, new Set(x.calls.map(same))]));
  const waiting = new Set(items);
  const partNames = parts.map(p => p.name.replace(/^ל/, '').split(' ').map(w => stem(w.replace(/^ה(?=[א-ת]{3})/, ''))).filter(w => w.length > 2 && !/^(?:מצרכ|מרכיב|חומר|חלק|הכנת)/.test(w)));
  /** The one part whose name is in these words. */
  const partIn = (words: string): number | null => {
    const said = wordsIn(words).flatMap(w => [stem(w.text), stem(w.text.replace(/^[ולב]?ה?(?=[א-ת]{3})/, ''))]);
    const fits = partNames.map(n => n.filter(w => said.includes(w)).length), most = Math.max(...fits);
    return most && fits.filter(f => f === most).length === 1 ? fits.indexOf(most) : null;
  };
  let active = 0;
  /** Another part has something by this name too, so that the part we are in decides. */
  const rivals = (x: Item, call: string) => items.some(y => y.part !== x.part && keys.get(y)!.has(same(call)));

  return (text: string, verb: string, heading = '', skip = 0) => {
    if (parts.length > 1) {
      const label = heading || (/^[^.,;:]{2,40}:/.exec(text)?.[0] ?? /(?<![א-ת])(?:ל?הכנת|חומרי|מצרכי|מרכיבי|רכיבי) (?:את )?[א-ת]+/.exec(text)?.[0] ?? (/מכינים/.test(verb) ? text.slice(0, 30) : ''));
      const named = label ? partIn(label) : null;
      if (named !== null) active = named;
      else {
        const votes = parts.map((_, k) => items.filter(x => x.part === k && waiting.has(x) && x.calls.some(c => !rivals(x, c) && placeOf(text, c, x.i, [], verb))).length), most = Math.max(...votes);
        if (most && votes.filter(v => v === most).length === 1) active = votes.indexOf(most);
      }
    }
    const here = (x: Item, call: string) => x.part === active || !rivals(x, call);
    /** "פלפל" alone is not enough when there is also another kind of it. */
    const kinds = (x: Item, call: string) => { const f = same(call), all = items.filter(y => y.first === f || keys.get(y)!.has(f)); const mine = all.filter(y => y.part === x.part); return x.part === active ? mine.length : all.length; };

    // What went in under one name for all of it is not looked for later: "salt" there is some other salt.
    const start = verb === 'מכינים' ? '' : `${verb} `, fresh = items.every(x => x.part !== active || waiting.has(x)), all = ALL.exec(start + text) ?? (fresh ? EVERYTHING.exec(start + text) : null), of = all?.[1] ?? all?.[2] ?? '', which = of ? partIn(of) : null, except = EXCEPT.exec(text)?.[1] ?? '';
    // "רוטב פיצה – טוחנים את כל המצרכים", in one list for everything: only those of the sauce, and nobody says which.
    const small = parts.length === 1 && which === null && /^[^.,;:]{2,40}(?::| [–-]) /.test(text);
    const spends = all && !small && !KINDS.test(all[0]) && (which !== null || !all[2]), last = spends ? endAfter(text, Math.max(0, all.index - start.length)) : 0;
    const gone = (x: Item) => spends && x.part === (which ?? active) && !(except && x.calls.some(c => placeOf(except, c, x.i, [], '')));

    const found: Array<Place & { id: string }> = [], taken: Array<[number, number]> = [], differs: string[] = [];
    const calls = [...waiting].flatMap(x => x.calls.map(call => ({ x, call }))).sort((a, b) => b.call.length - a.call.length);
    for (const { x, call } of calls) {
      if (!waiting.has(x) || !here(x, call)) continue;
      const alone = kinds(x, call) === 1;
      // "אבקת סוכר לפיזור" is the one that is scattered.
      const meant = meantFor(x.i.name, verb);
      if (!alone && !meant && same(headOf(x)) !== same(call)) continue;
      const place = placeOf(text, call, x.i, taken, verb, skip, alone ? () => waiting.delete(x) : undefined);
      if (!place || !waiting.has(x) || (gone(x) && place.from > last)) continue;
      // Sugar twice in one list: lists go by the order of use, so the first is the first. After that it may be any of them, unless its amount is written as well.
      const twins = alone || meant ? [] : items.filter(y => y.part === x.part && same(headOf(y)) === same(headOf(x)));
      if (!(place.exact && !place.differs) && twins.length > 1 && (twins[0] !== x || twins.some(y => !waiting.has(y)))) continue;
      // "הביצה" for the dough and "הביצים למילוי": with two of a kind, one word is enough only when it is the same word.
      if (!call.includes(' ') && !alone && !meant && !text.slice(place.from, place.to).endsWith(call)) continue;
      taken.push([place.from, place.to]);
      if (!x.i.original) continue;
      waiting.delete(x);
      if (place.differs) differs.push(place.differs); else found.push({ ...place, id: x.i.id });
    }

    for (const x of [...waiting]) if (gone(x)) waiting.delete(x);

    let detailed = text;
    for (const p of found.sort((a, b) => b.from - a.from)) detailed = `${detailed.slice(0, p.from)}${p.joint ? `${p.joint}-` : ''}{${p.id}}${detailed.slice(p.to)}`;
    return { detailed: detailed.replace(/,\s*(?=,)/g, '')
      // "ביצים סוכר ושמן", as people write in a hurry.
      .replace(/\}\s+(?=\{)/g, '}, '), differs };
  };
}
