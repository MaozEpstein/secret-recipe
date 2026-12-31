import { CATEGORIES, type CategoryId } from '../../theme/categories';
import { amountText, emptyForm, type Form, type FormIngredient, type FormPart, type FormStep, type Problem } from '../form';
import { isDairy, isMeat } from '../diet';
import { lookOf } from '../pantry';
import type { Ingredient, Recipe } from '../recipe';
import { mentions } from '../search';
import { goodOf } from '../shopping';
import { stockIdOf, stockItem, WATER } from '../stock';
import type { Found } from './found';
import { isOnTop, readIngredient } from './ingredient';
import { takeQuantity } from './quantity';
import { cleanTitle, durationsIn, servingsIn, splitSteps } from './text';
import { taskOf, tidyText, verbOf } from './words';

export interface Imported {
  form: Form;
  /** What was guessed or is missing, for the reader to look at. */
  checks: Problem[];
}

/* ---------- finding an ingredient inside a sentence ---------- */

const FINAL: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const stem = (w: string) => { const p = w.toLowerCase().replace(/[׳״'"]/g, '').replace(/[ךםןףץ]/g, c => FINAL[c]!).replace(/יי+/g, 'י').replace(/וו+/g, 'ו'); const cut = p.replace(/(ימ|יות|ות|יה|ה|(?<=..)י|s)$/, ''); return cut.length >= 2 ? cut : p; };
interface Word { at: number; end: number; text: string }
const wordsIn = (text: string): Word[] => [...text.matchAll(/[\p{L}\p{N}½¼¾⅓⅔⅛⅞]+(?:[׳״'"/.][\p{L}\p{N}]+)*׳?/gu)].map(m => ({ at: m.index, end: m.index + m[0].length, text: m[0] }));

/** The letters that Hebrew puts before a name, when what is left is that name: "והשום" → "וה". */
const jointOf = (word: string, name: string): string | null => {
  // "בין" is not "in wine".
  if (verbOf(word) || /^ו?ל?בין$/.test(word)) return null;
  // "חמאה ווניל": the first letter is "and".
  if (/^וו/.test(word) && /^ו[^ו]/.test(name) && stem(word.slice(1)) === stem(name)) return 'ו';
  for (const m of ['', ...(/^(?:ו?[הבלמשכ]?ה?)(?=[א-ת]{2})/.exec(word)?.[0] ?? '').split('').map((_, k, all) => all.slice(0, k + 1).join(''))])
    if (stem(word.slice(m.length)) === stem(name)) return m;
  return null;
};

const HOW = /^(?:finely|thinly|roughly|freshly|chopped|sliced|shredded|grated|minced|diced|crushed|canned|frozen|fresh|dried|large|small|medium|plus|extra|for|serving|boneless|skinless)$/i;

/** What a cook calls it: "עגבניות" for "עגבניות מכמה שיותר סוגים". */
function shortName(name: string): string {
  // "חופן של שזיפים"
  const head = name.split(',')[0]!.trim().replace(/^\S+ של (?=\S+ \S)/, ''), words = head.split(' ');
  if (words.length < 3) return head;
  const item = stockItem(stockIdOf(name) ?? '');
  const known = item && (item.words ?? [item.name]).filter(w => mentions(head, w)).sort((a, b) => b.length - a.length)[0];
  // In the form that was written: "פלפלים", not "פלפל".
  if (known) { const all = known.split(' '); const own = words.filter((w, n) => words.indexOf(w) === n && all.some(k => jointOf(w, k) === '')); if (own.length >= all.length) return own.slice(0, 3).join(' '); }
  if (/^[a-z]/i.test(head)) return words.filter(w => !HOW.test(w)).slice(0, 4).join(' ').replace(/ (?:or|and)$/, '') || head;
  return words.slice(0, words.length > 4 ? 2 : 3).join(' ').replace(/ (?:או|עם|ללא|של|מ|ב)$/, '');
}

/** The names by which the steps may call it. The most exact ones first. */
function callsOf(name: string): string[] {
  const head = name.split(',')[0]!.trim(), words = head.split(' ');
  if (/^[a-z]/i.test(head)) { const own = words.filter(w => !HOW.test(w)); return [...new Set([head, own.join(' '), own.at(-1) ?? ''])].filter(w => w.length > 2); }
  const item = stockItem(stockIdOf(name) ?? '');
  const known = item ? (item.words ?? [item.name]).filter(w => mentions(head, w)) : [];
  // "חבילת פסטה" is called pasta.
  let bare = /^(?:חביל|שקי|קופס|פחי|גביע|מיכל|צנצנ|בקבוק|צרור|חופן|אגוד|פרוס|רצוע|קובי|תערוב|עלי(?![א-ת])|גבעול|ענפ|שורש)/.test(words[0]!) ? words.slice(1) : words;
  // "צרור קטן של פטרוזיליה"
  while (bare.length > 1 && /^(?:קטנ|קטן|גדול|בינוני|גדוש|של$|עלי$)/.test(bare[0]!)) bare = bare.slice(1);
  return [...new Set([head, bare.join(' '), bare.slice(0, 2).join(' '), ...known, bare[0] ?? ''])].filter(w => w.length > 1);
}

/** What stands between the name and its place in the sentence, and goes away together with it: "את פרוסות ה…". */
const AROUND = /^(?:את|פרוסות|רצועות|קוביות|חתיכות|קרעי|עלי|חצאי|קצת|כל)$/;
/** Only a share of it is meant, so its whole amount must not be written here. */
const SHARE = /^(?:מחצית|חצי|רבע|שליש|שאר|יתרת|מעט|קצת|עוד|מרבית|רוב|שארית)$/;

interface Place { from: number; to: number; joint: string; differs: string }

function placeOf(text: string, call: string, item: FormIngredient, taken: Array<[number, number]>, verb: string): Place | null {
  const words = wordsIn(text), names = call.split(' ');
  // Not in a small heading: "הוספת הביצים: …"
  const label = /^[^.,;:]{2,40}:/.exec(text)?.[0].length ?? 0;
  // What it looks like when it is done is not a place to put it in.
  const signs = [...text.matchAll(/(?<![א-ת])עד ש[^.,;]*|until [^.,;]*/g)].map(m => [m.index, m.index + m[0].length] as const);
  for (let k = 0; k + names.length <= words.length; k++) {
    const joint = jointOf(words[k]!.text, names[0]!);
    if (joint === null || !names.slice(1).every((n, j) => jointOf(words[k + 1 + j]!.text, n) !== null)) continue;
    // Olive oil is not olives.
    if (/^זית/.test(names[0]!) && /שמן$/.test(words[k - 1]?.text ?? '')) continue;
    let from = words[k]!.at;
    let next = k + names.length;
    while (words[next] && /^ו?ה(?:קצוצ|קצוץ|קלופ|חתוכ|פרוס|מגורר|מומס|כתוש|טחונ|טחון|טרי|רותח)/.test(words[next]!.text)) next++;
    // "עגבניות מגורדות", "הבצל האדום": what the list says of it as well.
    const own = item.name.split(/[\s,]+/).slice(1);
    while (words[next] && /^\s+$/.test(text.slice(words[next - 1]!.end, words[next]!.at)) && !verbOf(words[next]!.text) && own.some(n => n.length > 2 && ['', 'ה'].includes(jointOf(words[next]!.text, n) ?? '-'))) next++;
    const to = words[next - 1]!.end;
    if (from < label || taken.some(([a, b]) => from < b && a < to) || /[מכש]/.test(joint) || signs.some(([a, b]) => from > a && from < b)) continue;
    // Water that washes, soaks or is poured away is not the water of the list.
    if (stockIdOf(item.name) === WATER && /שוטפ|שטפו|תחת|משרים|השרו|מסננ|סננו|מעט ה?|(?:סיר|קערת|קערה)[^.,;]{0,20}$/.test(`${/[.;]/.test(text.slice(0, from)) ? '' : verb} ${text.slice(Math.max(0, text.slice(0, from).search(/[^.;]*$/)), from)}`)) return null;
    let back = k - 1;
    const before = () => (back >= 0 && /^\s*$/.test(text.slice(words[back]!.end, from)) ? words[back]!.text : '');
    if (SHARE.test(before()) || /^(?:שנשאר|הנותר|שנותר)/.test(words[next]?.text ?? '')) continue;
    // Its amount is already written: "4 ביצים".
    let differs = '';
    for (let n = Math.min(5, k); n >= 1; n--) {
      const at = words[k - n]!.at, said = text.slice(at, from).trim(), q = takeQuantity(tidyText(said));
      if (!q || q.rest || !q.counted || joint) continue;
      const same = Math.abs(q.quantity.amount - (item.original?.amount ?? 0)) < 0.02 && q.quantity.unit === item.unit;
      if (same) { from = at; back = k - n - 1; } else differs = `${said} ${words[k]!.text}`;
      break;
    }
    // "כפית מלח" in the step, where the list has two of them: the rest of it goes somewhere else.
    const one = /^([ובלה]*)(כוס|כף|כפית|קורט)$/.exec(before());
    if (!differs && one && !joint && item.original) { const said = `${one[2]} ${words[k]!.text}`, q = takeQuantity(one[2]!); if (q && q.quantity.unit === item.unit && item.original.amount === 1) { from = words[back]!.at + one[1]!.length; back = -1; } else differs = said; }
    if (differs) return { from, to, joint, differs };
    // "קוביות חמאה קטנות" goes away with its size.
    const size = /^(?:חתיכות|קוביות|פרוסות)$/.test(before()) && /^(?:קטנ|גדול|דק)(?:ים|ות)$/.test(words[next]?.text ?? '') && /^\s+$/.test(text.slice(to, words[next]!.at));
    while (AROUND.test(before())) { from = words[back]!.at; back--; }
    return { from, to: size ? words[next]!.end : to, joint: joint.replace('ה', ''), differs };
  }
  return null;
}

/* ---------- steps ---------- */

const DONE_WHEN = /(?<![א-ת])עד ש(?!עה|עתיים|לוש|ני |תי |ש |בע |מונה |ליש )([^.,;()]{3,70})/;
const DONE_WORDS: Array<[RegExp, string]> = [[/עד ל?הזהבה/, 'הצבע זהוב'], [/עד לריכוך/, 'זה רך'], [/עד לרתיחה/, 'הנוזל מבעבע'], [/עד לקבלת ([^.,;()]{3,60})/, 'יש $1'], [/until ([^.,;()]{3,70})/, '$1']];
const doneWhenOf = (text: string): string => {
  const m = DONE_WHEN.exec(text);
  // "עד שהוא מזהיב והופכים": what follows is already the next thing to do.
  if (m) { const w = m[1]!.replace(/^-/, '').split(/\s+–\s/)[0]!.trim().split(' '); const at = w.findIndex((x, k) => k > 0 && x.startsWith('ו') && verbOf(x)); return w.slice(0, at < 0 ? undefined : at).join(' '); }
  for (const [form, says] of DONE_WORDS) { const d = form.exec(text); if (d) return says.replace('$1', d[1]?.trim() ?? ''); }
  return '';
};

const MAY = /אפשר|ניתן|מומלץ|כדאי/;
/** Splits off the command that opens a step. */
function openStep(whole: string): { verb: string; rest: string } {
  const text = whole.replace(/^(?:כעת|עכשיו|לאחר מכן|אחר כך|לבסוף|בינתיים|בשלב זה|לסיום)[,\s]+(?=\S{2})/, '');
  // "להכנת הבצק: בקערה גדולה מערבבים קמח": the verb is looked for behind the small heading.
  const label = /^[^.,;:\d]{2,40}:\s+/.exec(text)?.[0];
  if (label && !label.split(/\s+/).some(w => verbOf(w) ?? taskOf(w))) {
    const { verb, rest } = openStep(text.slice(label.length));
    if (rest.length > 1) return { verb, rest: `${label}${rest}` };
  }
  const words = wordsIn(text);
  const firstClause = text.search(/[.,:;]/);
  for (const [k, w] of words.slice(0, 14).entries()) {
    const before = text.slice(0, w.at).trim();
    // "במחבת לחמם שמן" is an order as well, but "אפשר לחמם" is not.
    const verb = verbOf(w.text) ?? (k === 0 || /(?:^|\s)(?:יש|צריך)$/.test(before) || (k < 4 && /^[בל][^.,;]*$/.test(before) && !MAY.test(before)) ? taskOf(w.text) : null);
    // "שימו לב" is not a thing to put.
    if (!verb || (verb === 'שמים' && words[k + 1]?.text === 'לב')) continue;
    const after = text.slice(w.end).replace(/^[\s,:–-]+/, '');
    const inSameClause = firstClause < 0 || w.at < firstClause;
    const opener = /^(?:יש|צריך|כדאי|כעת|עכשיו|לאחר מכן|אחר כך|לבסוף|בינתיים|ואז|אז)$/.test(before);
    if (after.length > 1 && (k === 0 || opener)) return { verb, rest: after };
    // "בקערה גדולה מערבבים קמח": reads well without its verb.
    if (after.length > 1 && inSameClause && k <= 4 && /^[בל]/.test(before)) return { verb, rest: `${before} ${after}` };
    // "הרוטב: מוסיפים עגבניות"
    if (after.length > 1 && /^[^.,;:]{2,40}:$/.test(before)) return { verb, rest: `${before} ${after}` };
    return { verb, rest: text };
  }
  if (/^[A-Za-z]+/.test(text)) return { verb: words[0]!.text, rest: text.slice(words[0]!.end).trim() || text };
  return { verb: 'מכינים', rest: text };
}

/** Without what a cook at the stove does not need: sentences with no ingredient, time or heat in them. */
function shorten(text: string): string {
  if (text.length <= 110) return text;
  const kept = text.replace(/\s*\([^(){}]*\)/g, m => (/\d/.test(m) ? m : '')).split(/(?<=[.!])\s+/)
    .filter((s, k) => k === 0 || /\{|\d/.test(s) || s.split(/\s+/).slice(0, 2).some(w => verbOf(w)));
  return kept.join(' ');
}

/** Whether anybody is told to do something in it. */
export const hasOrder = (text: string) => /^[^א-ת]*$/.test(text) || text.split(/\s+/).some((w, k, all) => (verbOf(w) && all[k + 1] !== 'לב') || (k < 5 && taskOf(w) && !MAY.test(all.slice(0, k).join(' '))) || (/^(?:יש|צריך)$/.test(all[k - 1] ?? '') && taskOf(w)));
/** "השקשוקה מוכנה ברגע ש…": when it is done. */
const READY = /^[^.,]{0,30}(?:מוכן|מוכנה|מוכנים|מוכנות) (?:ברגע ש|כש|כאשר )(.+?)[.\s]*$/;
/** What a cook may do, or should know, belongs to the step before it: "אפשר להכין יום מראש". */
const joinRemarks = (steps: string[]) => steps.reduce<string[]>((all, s) => {
  const t = tidyText(s), remark = /^\*|^(?:אפשר|ניתן|מומלץ|כדאי|שימו לב|טיפ|הערה|חשוב|אין צורך)(?![א-ת])/.test(t);
  if (all.length && /[א-ת]/.test(t) && !READY.test(t) && (remark || (!hasOrder(t) && t.length >= 40))) all[all.length - 1] += `${/[.!?:]$/.test(all.at(-1)!) ? '' : '.'} ${t.replace(/^\*\s*/, '')}`; else all.push(s);
  return all;
}, []);

/* ---------- what kind of dish ---------- */

const GUESSES: Array<[CategoryId, string[]]> = [
  ['soups', ['מרק', 'soup']],
  ['drinks', ['משקה', 'שייק', 'לימונדה', 'סמודי', 'סחלב', 'קוקטייל', 'שוקו']],
  ['cakes', ['עוגה', 'עוגת', 'עוגיות', 'עוגיה', 'קינוח', 'בראוניז', 'מאפינס', 'קרמבל', 'מוס', 'גלידה', 'פנקייק', 'פנקייקים', 'וופל', 'סופגניות', 'טירמיסו', 'פבלובה', 'רולדה', 'קאפקייקס', 'פודינג', 'מלבי', 'פנקוטה', 'אלפחורס', 'מקרון', 'מקרונים', 'חיתוכיות', 'טראפלס', 'ארטיק', 'cake', 'cookies']],
  ['breads', ['לחם', 'חלה', 'חלות', 'פיתות', 'פיתה', 'פוקאצ׳ה', 'פוקצ׳ה', 'לחמניות', 'לחמנייה', 'מאפים', 'פיתה', 'באגט', 'בגט', 'בורקס', 'פיצה', 'מאפה', 'ג׳בטה', 'מופלטה', 'bread']],
  ['salads', ['סלט', 'salad']],
  ['spreads', ['ממרח', 'רוטב', 'מטבל', 'ריבה', 'ריבת', 'חרוסת', 'צ׳אטני', 'ויניגרט', 'חמוצים', 'סחוג', 'חומוס', 'פסטו', 'לאבנה', 'sauce']],
];
const FISH = ['דג', 'דגי', 'דגים', 'סלמון', 'דניס', 'לברק', 'אמנון', 'טונה', 'בורי', 'בקלה', 'מוסר', 'נסיכה', 'fish', 'salmon'];
const SIDES = ['אורז', 'פסטה', 'ספגטי', 'קוסקוס', 'בורגול', 'פתיתים', 'תפוחי אדמה', 'תפוח אדמה', 'פירה', 'ניוקי', 'ריזוטו', 'אטריות', 'נודלס'];
const any = (text: string, words: string[]) => words.some(w => mentions(text, w));

function guessCategory(title: string, names: string[]): CategoryId | '' {
  // "פסטה ברוטב" is not a sauce, and "רוטב לפסטה" is one.
  const [guess] = GUESSES.find(([id, words]) => any(id === 'spreads' ? title.split(' ')[0]! : title, words)) ?? [];
  if (guess) return guess;
  // A pie may be of lemon or of meat.
  if (any(title, ['פאי', 'טארט', 'שטרודל']) && names.some(n => any(n, ['סוכר', 'שוקולד', 'סילאן', 'מייפל', 'דבש'])) && !names.some(isMeat)) return 'cakes';
  // "בקלות" (easily) is spelled like cods.
  if (any(title.replace(/(?<![א-ת])בקלות(?![א-ת])/g, ''), FISH)) return 'fish';
  if (names.some(isMeat) || isMeat(title)) return 'meat';
  if (any(title, SIDES)) return 'sides';
  if (any(title, ['קציצות', 'המבורגר', 'לביבות', 'חצילים', 'ירקות', 'כרובית', 'תבשיל', 'מאק אנד צ׳יז', 'מק אנד צ׳יז'])) return names.some(isDairy) ? 'dairy' : 'sides';
  if (names.some(n => any(n, FISH))) return 'fish';
  return names.some(isDairy) ? 'dairy' : '';
}

const SERVING_WORDS = ['מנות', 'פרוסות', 'עוגיות', 'כוסות', 'חתיכות', 'יחידות'];

/* ---------- all of it ---------- */

export function toImportedForm(found: Found, source: Recipe['source']): Imported {
  const checks: Problem[] = [];
  const form = emptyForm();
  form.title = cleanTitle(found.title).replace(/[{}|#]/g, ' ').trim();
  if (found.pan) form.rules = [{ ...form.rules[0]!, setup: found.pan.replace(/[{}|#]/g, ' ') }];
  form.source = source;

  // Ingredients.
  // "ל-30 עוגיות (2 תבניות)" among them is how many come out.
  let yields = found.servings;
  const only = found.parts.map(p => ({ ...p, lines: p.lines.filter(l => { const t = tidyText(l), m = /^(?:ל-?\s?|כמות:?\s*)(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?) (?!גרם|מ״ל|כוס|כפ|כף|ק״ג)([א-ת]{3,})[^:]*:?$/.exec(t) ?? /^(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?) (מנות|סועדים|אנשים|עוגיות)\.?$/.exec(t); if (m) yields ||= `${m[1]} ${m[2]}`; return !m; }) }));
  found = { ...found, servings: yields, parts: only };
  // "לציפוי:" among the lines of the page's data is the name of what follows.
  const parts = found.parts.flatMap(p => p.lines.reduce<Array<{ name: string; lines: string[] }>>((all, l) => {
    const head = /^([^\d:]{2,40}|ל?-?\s?\d+ מנות)\s*:$/.exec(tidyText(l));
    if (head) all.push({ name: /מנות|מנה|^(?:ה?מצרכים|ה?מרכיבים|ה?חומרים)$/.test(head[1]!) ? '' : head[1]!, lines: [] }); else all.at(-1)!.lines.push(l);
    return all;
  }, [{ name: p.name, lines: [] }]).filter(p => p.lines.length));
  let n = 0;
  form.parts = parts.flatMap((p, k): FormPart[] => {
    const ingredients = p.lines.flatMap(l => readIngredient(l, isOnTop(p.name))).map((i): FormIngredient => {
      const id = `i${++n}`;
      if (i.check) checks.push({ field: `amount:${id}`, text: i.check });
      if (i.amount === null) return { id, amount: '', unit: i.unit, name: i.name };
      const short = shortName(i.name);
      const look = lookOf(i.name, i.unit, i.amount), called = lookOf(short, i.unit, i.amount);
      const original: Ingredient = { id, name: i.name, amount: i.amount, unit: i.unit, ...look, ...(short !== i.name && { short, ...(called.singular && { shortSingular: called.singular }) }) };
      return { id, amount: amountText(i.amount), unit: i.unit, name: i.name, original };
    });
    const name = tidyText(p.name).replace(/[:{}|#[\]]/g, ' ').trim();
    return ingredients.length ? [{ id: `p${k + 1}`, name: name || (parts.length > 1 && k > 0 ? `חלק ${k + 1}` : 'מצרכים'), ingredients }] : [];
  });
  const items = form.parts.flatMap(p => p.ingredients);
  const names = items.map(i => i.name);

  // Steps. Each ingredient's amount is written where it is first used, once.
  const waiting = new Map(items.map(i => [i.id, callsOf(i.name)]));
  const firsts = items.map(i => stem(i.name.split(' ')[0]!));
  form.steps = [];
  let heading = '';
  const untold: string[] = [];
  for (const raw of joinRemarks(found.steps.length === 1 ? splitSteps(found.steps[0]!) : found.steps)) {
    let text = tidyText(raw).replace(/\[\s*\/?\s*caption[^\]]*\]/g, ' ').replace(/[,\s]*בתי?אבון!*/g, '').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/[|#]/g, ' ').replace(/\s+/g, ' ').trim();
    // "1. " before it and the number of the next one behind it.
    text = text.replace(/\p{Extended_Pictographic}\ufe0f?/gu, '').replace(/^\d{1,2}[.)]\s*(?=[^\d\s])/, '').replace(/([.!])\s*\d{1,2}\.$/, '$1').trim();
    if (!/\p{L}/u.test(text)) continue;
    // "הכנת הבצק", alone in a step, is a heading for the next one. A story before the first thing to do is not a step.
    if (!hasOrder(text) && !READY.test(text) && /[א-ת]/.test(text) && !/\d/.test(text)) { if (text.length < 40) { heading = text.replace(/[:.\s]+$/, ''); continue; } if (!form.steps.length) { untold.push(text); continue; } }
    if (heading) { text = `${heading}: ${text}`; heading = ''; }
    // Beside salt, the pepper is the black one.
    if (names.some(n => mentions(n, 'פלפל שחור'))) text = text.replace(/(מלח(?: (?:גס|דק|ים))?(?:,? ו-?|, )ה?פלפל)(?![א-ת]| שחור| לבן| חריף| אדום| ירוק| אנגלי| קלוי| צ׳ילי)/, '$1 שחור');
    // It belongs to the step before it.
    const ready = READY.exec(text);
    const last = form.steps.at(-1);
    if (ready && last && !last.doneWhen) { last.doneWhen = ready[1]!; continue; }

    const id = `s${form.steps.length + 1}`;
    const { verb, rest } = openStep(text);
    const places: Array<Place & { id: string }> = [];
    const taken: Array<[number, number]> = [];
    const calls = [...waiting].flatMap(([iid, all]) => all.map((call, k) => ({ iid, call, only: k === all.length - 1 && all.length > 1 && !call.includes(' ') }))).sort((a, b) => b.call.length - a.call.length);
    for (const { iid, call, only } of calls) {
      if (!waiting.has(iid)) continue;
      // "פלפל" alone is not enough when there is also another kind of it.
      if (only && firsts.filter(f => f === stem(call)).length > 1) continue;
      const item = items.find(i => i.id === iid)!;
      const place = placeOf(rest, call, item, taken, verb);
      if (!place) continue;
      // "הביצה" for the dough and "הביצים למילוי": with two of a kind, one word is enough only when it is the same word.
      if (!call.includes(' ') && firsts.filter(f => f === stem(call)).length > 1 && !rest.slice(place.from, place.to).endsWith(call)) continue;
      taken.push([place.from, place.to]);
      if (!item.original) continue;
      if (place.differs) { checks.push({ field: `short:${id}`, text: `שלב ${form.steps.length + 1}: ״${place.differs}״ כתוב כמילים, ולא ישתנה עם הכמות` }); waiting.delete(iid); continue; }
      places.push({ ...place, id: iid });
      waiting.delete(iid);
    }
    let detailed = rest;
    for (const p of places.sort((a, b) => b.from - a.from)) detailed = `${detailed.slice(0, p.from)}${p.joint ? `${p.joint}-` : ''}{${p.id}}${detailed.slice(p.to)}`;
    detailed = detailed.replace(/,\s*(?=,)/g, '');
    const time = durationsIn(text).filter(d => d.to >= 1).sort((a, b) => b.to - a.to)[0];
    const step: FormStep = { id, verb, time: time?.said ?? '', short: shorten(detailed), detailed, doneWhen: doneWhenOf(text) };
    form.steps.push(step);
  }
  if (heading && form.steps.length) form.steps.at(-1)!.detailed += ` ${heading}.`;
  if (untold.length && !form.steps.length) form.steps = untold.map((t, k) => ({ id: `s${k + 1}`, verb: 'מכינים', time: '', short: shorten(t), detailed: t, doneWhen: '' }));
  if (!form.steps.length) { form.steps = emptyForm().steps; checks.push({ field: 'short:s1', text: 'לא מצאתי את אופן ההכנה' }); }

  // Facts.
  form.category = guessCategory(form.title, names);
  const meat = names.some(isMeat), dairy = names.some(isDairy), foreign = !names.some(n => /[א-ת]/.test(n));
  const saysMeat = !meat && isMeat(form.title) && !/טבעונ|צמחונ|עדשים|טופו|סויה/.test(form.title);
  form.kosher = foreign || saysMeat || (meat && dairy) ? '' : meat ? 'בשרי' : dairy ? 'חלבי' : 'פרווה';
  if (foreign) checks.push({ field: 'kosher', text: 'המתכון לא בעברית, אז לא בחרתי כשרות' });
  else if (saysMeat) checks.push({ field: 'kosher', text: 'בשם כתוב בשר, ובמצרכים לא מצאתי בשר. כדאי לבדוק שכל המצרכים כאן' });
  else if (!form.kosher) checks.push({ field: 'kosher', text: 'יש במצרכים גם בשר וגם חלב, אז לא בחרתי כשרות' });
  const strange = form.kosher === 'פרווה' ? names.filter(n => !goodOf(n)?.stock && goodOf(n)?.department === 'other') : [];
  if (strange.length) checks.push({ field: 'kosher', text: `לא הכרתי ${strange.slice(0, 3).map(n => `״${n}״`).join(', ')}. כדאי לבדוק שהמתכון באמת פרווה` });
  if (!form.category) checks.push({ field: 'category', text: 'לא ידעתי לאיזו קטגוריה זה שייך' });
  const chosen = [form.kosher, form.category && `בקטגוריה ״${CATEGORIES[form.category].name}״`].filter(Boolean);
  if (chosen.length) checks.push({ field: form.kosher ? 'kosher' : 'category', text: `בחרתי לפי השם והמצרכים: ${chosen.join(', ')}` });

  // "עוגה בקוטר 24 ס״מ" is the pan.
  if (/קוטר|תבנית|ס״מ|\binch|\d\s?[״"”]/.test(found.servings) && !/מנות|פרוסות|סועדים|אנשים|יחידות|חתיכות|ריבועים|עוגיות|serv|slices|^\d+ from/.test(found.servings)) { if (!found.pan) form.rules = [{ ...form.rules[0]!, setup: tidyText(found.servings).replace(/[{}|#]/g, ' ') }]; found = { ...found, servings: '' }; }
  const counted = found.servings || servingsIn(found.steps);
  if (counted && !found.servings) checks.push({ field: 'servings', text: `לקחתי מאופן ההכנה כמה יוצא: ${counted}` });
  // "8-6 מנות": written from right to left.
  const serves = /(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:\d+\s+)?([\p{L}]+)?/u.exec(tidyText(counted).replace(/(\d+)(\s*[-–]\s*)(\d+)/, (all, a: string, dash: string, b: string) => (Number(a) > Number(b) ? `${b}${dash}${a}` : all)));
  if (serves) {
    form.servings = serves[1]!;
    const word = serves[3] ?? '';
    form.servingsMany = SERVING_WORDS.includes(word) ? word : !word || /סועדים|אנשים|מנה|serv|people|portion/i.test(word) ? 'מנות' : 'יחידות';
    if (serves[2]) checks.push({ field: 'servings', text: `היה כתוב ${serves[1]}–${serves[2]} ${form.servingsMany}, רשמתי ${serves[1]}` });
  } else checks.push({ field: 'servings', text: 'לא היה כתוב כמה יוצא, רשמתי 4 מנות' });

  const cooking = form.steps.reduce((sum, s) => sum + (durationsIn(s.time)[0]?.to ?? 0), 0);
  if (found.minutes) form.minutes = String(found.minutes);
  else if (cooking) { form.minutes = String(Math.max(10, Math.ceil((cooking + 10) / 5) * 5)); checks.push({ field: 'minutes', text: `הזמן לא היה כתוב. חיברתי את זמני השלבים ועוד 10 דקות הכנה` }); }
  else checks.push({ field: 'minutes', text: 'לא היה כתוב כמה זמן זה לוקח' });

  // Nothing that was in the list disappears without a word.
  const first = `amount:${items[0]?.id ?? 'i1'}`, left = [...new Set(found.left ?? [])].slice(0, 4).map(l => `״${tidyText(l)}״`).join(', ');
  if (left) checks.push({ field: first, text: `לא הכנסתי שורות שלא נראו כמו מצרכים: ${left}` });
  if (found.another) checks.push({ field: 'title', text: 'בדף יש עוד מתכון. לקחתי רק את הראשון' });

  // What stops saving comes first.
  const missing = (c: Problem) => Number(/^לא (?:מצאתי|ידעתי)|: לא היה כתוב כמה$|^לא היה כתוב כמה זמן|לא בחרתי/.test(c.text));
  return { form, checks: checks.sort((a, b) => missing(b) - missing(a)) };
}
