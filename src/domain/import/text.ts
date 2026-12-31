import { parseDuration } from '../duration';
import type { Found } from './found';
import { readIngredient } from './ingredient';
import { opensWithQuantity, splitItems, takeQuantity } from './quantity';
import { stockIdOf } from '../stock';
import { taskOf, tidyText, verbOf } from './words';

/* Reads a recipe out of plain text: the words under a photo, a message, or what a page says. */

const ITEMS = /^(?:ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)(?![א-ת])|(?:כל )?מה ש?(?:צריך|תצטרכו)|רשימת ה?(?:מצרכים|מרכיבים|קניות)|ingredients\b)/i;
const STEPS = /^(?:אופן ה?(?:הכנה|עשייה)|ה?הכנה(?![א-ת])|הוראות|דרך ה?הכנה|שלבי ה?הכנה|איך (?:מכינים|עושים)|ה?שלבים(?![א-ת])|method\b|instructions\b|directions\b|preparation\b)/i;
/** Said by the site and not by the cook, wherever it stands. */
const AD = /באפליקציה|להורדה|הניוזלטר|הירשמו|להרשמה|(?:לחצו|הקליקו|הקישו|היכנסו) (?:כאן|על)|לעוד מתכונים|מתכונים נוספים|צילום\s*:|\(צילום|קטגוריה\s*:|אולי יעניין|יכול לעניין|bottom of page|log ?in|sign up|subscribe|reader:|interactions$|all rights|מצאתם טעות|^קראו? עוד|לרשימת הקניות|לוח המרת|^בחר הכל|רשימת קניות עבור|^:?קישור ל/i;
const DONE = /^(?:הערות|דרגת ה?קושי|סוג המנה|טיפים?(?![א-ת])|שאלות|לחץ|לחצו|תגובות|בתי?אבון|אולי יעניין|המתכון הבא|המתכונים הקודמים|עוד מתכונים|הניוזלטר|notes?\b|tips?\b|enjoy\b|related\b)/i;
/** What an article goes on with after the method. Among the ingredients the same words may be the name of a part. */
const AFTER = /^(?:גרס(?:ה|ת|אות)(?![א-ת])|וריאציות|שדרוגים|שאלה|ערכים תזונתיים|רוצים |הסוד |עוד כמה |אפשרויות )/;
/** Nobody knows the whole name, but it opens like something to eat: "אבקת מרק", "ממרח תמרים". */
const FOOD = /^(?:אבקת|ממרח|ריבה|ריבת|זרעי|גרגרי|פתיתי|פירורי|אריזת|רוטב|תערובת|מחית|תמצית|חופן|עלי|קמח|שמן|גבינת|חבילת|שקית|קופסת|קופסה|גביע|צרור)(?= [א-ת])/;
const SOCIAL = /עקבו|תייגו|תתייגו|שמרו את|שתפו|לינק ב|קישור ב|follow|link in bio|save this/i;
const TIME_LINE = /^(ה?זמן|משך|סה״כ|total|prep|cook)[^:0-9]*:?\s*(.+)$/i;
const SERVINGS = String.raw`מנות|סועדים|אנשים|פרוסות|עוגיות|חתיכות|יחידות|כוסות(?! [א-ת])|קציצות|לביבות|פנקייקים|מאפינס|קאפקייקס|לחמניות|סופגניות|פיתות|חלות|כיכרות|בורקסים|ריבועים|כדורים|צנצנות|servings|people`;
const SERVES = new RegExp(String.raw`(\d+(?:\s*[-–]\s*\d+)?)\s+(${SERVINGS})`, 'i');

/** How many come out of it, where that is only said along the way: "מחלקים ל-12 לחמניות", "מספיק ל-6 סועדים". */
export function servingsIn(steps: string[]): string {
  const said = new RegExp(String.raw`(?:(?:מספיק|מתאים|מיועד)\S* ל-?\s?|ל-?)(\d+(?:\s*[-–]\s*\d+)?) (מנות|סועדים|אנשים)|(?:מחלקים|יוצרים|מכינים|חותכים|מתקבל(?:ים|ות)|יוצא(?:ים|ות))(?: [א-ת]+){0,4} (?:ל-?\s?|כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?) (${SERVINGS})(?![א-ת])`);
  for (const s of steps) { const m = said.exec(tidyText(s)); if (m && !/^חותכים .*(?:חתיכות|יחידות)/.test(m[0])) return m[1] ? `${m[1]} ${m[2]}` : `${m[3]} ${m[4]}`; }
  return '';
}

const MANY_MINUTES: Record<string, number> = { שתי: 2, שלוש: 3, ארבע: 4, חמש: 5, שש: 6, שבע: 7, שמונה: 8, תשע: 9, עשר: 10, עשרים: 20, שלושים: 30, ארבעים: 40, חמישים: 50 };
const IN_WORDS = new RegExp(String.raw`(?<=(?:^|\s|\()(?:ו?[כבלמ]?-?))(${Object.keys(MANY_MINUTES).join('|')}) (?=דקות|דק(?![א-ת])|שעות)`, 'g');
/** "כשש דקות" → "כ6 דקות", "20-15 דקות" → "15-20 דקות", "18 -15-דקות" → "15-18 דקות". */
const inDigits = (text: string) => text.replace(IN_WORDS, (_, w: string) => `${MANY_MINUTES[w]} `)
  .replace(/(?<=דקה)\s?(?:-|–| או )\s?שתיים(?![א-ת])/g, '–2 דקות').replace(/דקה(?=–2 דקות)/g, '1').replace(/(?<![\d.,])(\d+)\s*[-–]\s*(\d+)(?![\d.,]*[.,]\d)\s*-?\s*(?=דק|שעות)/g, (_, a: string, b: string) => (Number(a) > Number(b) ? `${b}-${a} ` : `${a}-${b} `));

const EXTRA = String.raw`\s?(?:ו(?:חצי|רבע|שלושת רבעי)|ו-?\s?\d+ (?:דקות|דק׳|דק(?![א-ת])))`;
/** One length of time, as recipes write it. */
export const LENGTH = String.raw`(?:\d+(?:[.,]\d+)?(?:\s*(?:-|–|עד)\s*\d+(?:[.,]\d+)?)?\s*(?:דקות|דק׳|דק(?![א-ת׳])|דקה|שעות|שעה|minutes|minute|mins|min|hours|hour|hrs|hr)|שלושת רבעי שעה|חצי שעה|רבע שעה|שעתיים(?:${EXTRA})?|שעה(?:${EXTRA})?)`;
/** "חצי עד שלושת רבעי שעה", "שעה-שעתיים", "שעה עד 70 דקות": from one to the other. */
const RANGE = new RegExp(String.raw`(?<![\p{L}\d])[כלב]?-?\s?(${LENGTH})\s*(?:-|–|עד)\s*(?:כ-?\s?)?(${LENGTH})(?![\p{L}\p{N}])`, 'gu');

/** Every length of time in a text, written as this book writes it, in minutes. */
export function durationsIn(text: string): Array<{ said: string; from: number; to: number }> {
  const written = (s: string) => s.replace(/\s*(?:-|–|עד)\s*(?=\d)(?<!ו-\s*)/, '–').replace(/\s*(?:minutes?|mins?)$/i, ' דקות').replace(/\s*(?:hours?|hrs?)$/i, ' שעות').replace(/\s*דק׳?$/, ' דקות').replace(/^1 שע(?:ות|ה)$/, 'שעה').replace(/^1 דקות$/, 'דקה').replace(/(?<=שעה|שעתיים)\s?ו-?\s?(?=\d)/, ' ו-');
  const plain = inDigits(text).replace(/\([^()]*\)/g, ' ').replace(/(?<![א-ת])(כ-?)?(חצי|רבע)(?=\s*(?:-|–|עד)\s*(?:חצי|שלושת רבעי) שעה)/g, '$2 שעה');
  const found: Array<{ said: string; from: number; to: number }> = [];
  const take = (said: string) => { const d = parseDuration(said); if (d) found.push({ said, ...d }); return Boolean(d); };
  const rest = plain.replace(RANGE, (all: string, a: string, b: string) => { const from = parseDuration(written(a)), to = parseDuration(written(b)); return from && to && from.to < to.to && take(`${written(a)}–${written(b)}`) ? ' ' : all; });
  for (const m of rest.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:[לבהמ]-?)?(?:כ\\s?-?\\s?)?(${LENGTH})(?![\\p{L}\\p{N}])`, 'giu'))) take(written(m[1]!));
  return found;
}

/** The parts of a time that a page states: "20 דקות הכנה + שעה אפייה". */
const minutesIn = (text: string) => { const all = durationsIn(text); return all.length ? all.reduce((n, d) => n + d.to, 0) : null; };

interface Line { text: string; numbered: boolean; bullet: boolean }

/** A whole recipe in one paragraph: its headings go to lines of their own. "80 גרם חמאה לקרם:" has one at its end. */
const apart = (text: string) => text
  .replace(/^(\s*[\d½¼¾⅓⅔][^\n:]*[^\n:\s]) (ל[א-ת]{3,}(?: ו?ל?[א-ת]+)?:)[ \t]*$/gm, '$1\n$2')
  .replace(/(?<=[.!?\n]|\p{Extended_Pictographic}|[^\n]{3} )[ \t]*(?<![א-ת])(?=(?:ה?(?:מצרכים|מרכיבים|חומרים)|מה צריך\??|אופן ה?הכנה|הוראות ה?הכנה|דרך ה?הכנה|איך מכינים\??)\s*:)/gu, '\n');

/** "180 מעלות חצי שעה בערך", "תנור 170 מעלות 12 דקות": nobody wrote the verb, but it is a thing to do. */
const baking = (t: string) => (t.length < 80 && !ordersIn(t) && !taskOf(t.split(' ')[0]!) && /^(?:ב?תנור |ב-?\s?|על )?(?:חם |ב-?|על )?(?:1[2-9]|2[0-5])\d(?!\d)/.test(t) && /מעלות|°|תנור/.test(t) && durationsIn(t).length ? `אופים ${t.replace(/^(?=\d|תנור)/, m => (/^\d/.test(t) ? 'ב-' : 'ב') + m)}` : t);

function linesOf(text: string, page = false): Line[] {
  // "* " before each line is a list, and before one line only it is a remark.
  const stars = !page && (text.match(/^\s*\*\s/gm) ?? []).length > 2;
  if (stars) text = text.replace(/^\s*\*\s+/gm, '• ');
  return apart(text).split(/\r?\n/).flatMap(raw => {
    // A line of tags, or of names to follow, says nothing about the dish.
    const plain = tidyText(raw).replace(/(?<!\S)#\S+/g, ' ').replace(/(?!\d)\p{Extended_Pictographic}[\ufe0f\u200d\p{Emoji_Modifier}]*/gu, ' ').replace(/[*_~]{1,2}(?=\S)|(?<=\S)[*_~]{1,2}/g, '').replace(/\[[^\]]*\]/g, ' ').replace(/ {2,}/g, ' ').trim();
    const bullet = /^[-–•·▪◾◽■□☐✔✓✅☑>○●]\s*/.test(plain);
    const bare = plain.replace(/^[-–•·▪◾◽■□☐✔✓✅☑>○●\s]+/, '');
    const number = /^(?:שלב\s+)?\d{1,2}\s?[.)](?!\d)\s*(?=\S)|^שלב\s+\d{1,2}\s*[:–-]\s*/.exec(bare);
    const line = number ? bare.slice(number[0].length) : bare;
    return /[\p{L}\p{N}]/u.test(line) ? [{ text: line, numbered: Boolean(number), bullet }] : [];
  });
}

/** "לציפוי", "למילוי הבשר". But not "לימון" and "לחם", and what is only for serving is one more thing in the list. */
const PART = /^ל(?!ימונ|ימון|יים|חם|חמני|בנה|אבנה|יקר|שון|וביה|וח(?![א-ת])|פת(?![א-ת])|בבות|וז(?![א-ת])|פי |הגשה|טיגון|הגיש|וקח|א )[א-ת]{2,}/;
const isHeading = (l: Line, kind: RegExp) => kind.test(l.text) && (l.text.length < 60 || /^[^:]{0,40}:/.test(l.text));
/** What follows the colon of a heading that has its list in the same line. */
const afterColon = (text: string) => { const at = text.indexOf(':'); return at < 0 ? '' : text.slice(at + 1).trim(); };

/** The first word that tells the cook what to do, within the opening of a line. */
export const opensWithVerb = (text: string) => { const w = text.split(/\s+/); return w.slice(0, 2).some(x => verbOf(x)) || Boolean(taskOf(w[0] ?? '')); };
const ordersIn = (text: string, words = Infinity) => text.split(/\s+/).slice(0, words).filter(w => verbOf(w)).length;

/** "מתכון לשקשוקה - כך תכינו את השקשוקה | mako" → "שקשוקה" */
export function cleanTitle(raw: string): string {
  let t = tidyText(raw).replace(/#\S+/g, '').replace(/\p{Extended_Pictographic}\ufe0f?/gu, '').split(/\s[|»⋆★•]\s/)[0]!.trim()
    // "בול לימים של גשם: מתכון למרק כתום": what the news site says first is not the name.
    .replace(/^[^:]{0,70}:\s*ה?מתכון (?:של |ל)-?(?=[א-ת]{2})/, '').replace(/^מתכון\s*[:–-]\s*/, '');
  const [first, ...rest] = t.split(/\s[-–]\s/);
  // The name of the site.
  if (rest.length && rest.at(-1)!.length <= 12 && t.length > 25) { rest.pop(); t = [first, ...rest].join(' - '); }
  if (rest.length && (/^מתכון/.test(t) || rest.join('').length > 24)) t = first!;
  t = t.replace(/^מתכון (?:של |ל)?-?(?=[א-ת]{3})/, '').replace(/[.!:,\s]+$/, '').trim();
  return t.length <= 70 ? t : `${t.slice(0, 70).replace(/\s+\S*$/, '')}`;
}

/** null when there is no list of ingredients in it. From a page also come advertisements and comments, so there it is stricter. */
export function readText(text: string, title = '', page = false): Found | null {
  const lines = linesOf(text, page);
  const found: Found = { title: cleanTitle(title), servings: '', minutes: null, parts: [], steps: [] };
  let mode: 'top' | 'items' | 'steps' | 'done' = 'top';
  let name = '', whole = false, idle = 0;
  /** Lines among the steps that tell nobody to do anything: the end of the sentence before them, or already an advertisement. */
  let loose: string[] = [];
  const prelude: string[] = [];
  const part = (n: string) => {
    name = n.replace(/\([^)]*\)/g, '').replace(/[:\s]+$/, '').trim();
    if (/^ל(?:תבנית|סיר|מחבת)(?![א-ת])/.test(name)) { found.pan = name.slice(1); name = ''; }
    if (name.length > 45) name = '';
    found.parts.push({ name, lines: [] });
  };
  const item = (...many: string[]) => {
    if (!found.parts.length) part(name);
    for (const m of many) {
      // A shop repeats the name as a link to its product: "כוס סוכר לבן", "סוכר לבן".
      if (page && !opensWithQuantity(m) && found.parts.at(-1)!.lines.at(-1)?.endsWith(` ${m}`)) continue;
      if (!page || opensWithQuantity(m) || (stockIdOf(m) && m.split(' ').length < 8) || readIngredient(m).some(i => i.amount) || (FOOD.test(m) && m.split(' ').length < 6)) found.parts.at(-1)!.lines.push(m);
      else if (m.split(' ').length < 6 && !/^פרסומת/.test(m) && (/[א-ת]{2}/.test(m) || !hebrew())) (found.left ??= []).push(m);
    }
  };
  /** "קרם לימון:" among the steps goes with what comes after it. */
  let heading = '';
  const step = (said: string) => {
    const line = page ? said : baking(said);
    const t = heading ? `${heading} ${line}` : line;
    heading = '';
    // Remarks belong to what was said before them.
    const told = ordersIn(t, 14) > 0 || opensWithVerb(line) || (/^[a-z]/i.test(t) && !hebrew());
    if (told) {
      if (found.steps.length && loose.length) found.steps[found.steps.length - 1] += ` ${loose.join(' ')}`;
      found.steps.push(t); idle = 0; loose = [];
      return;
    }
    if (page) {
      // A long line is a part of what was told; two short ones are the next thing on the page.
      const long = (t.length > 45 && /[א-ת]/.test(t)) || /^(?:אפשר|ניתן|מומלץ|כדאי|שימו לב|חשוב)(?![א-ת])/.test(t);
      if (long) loose.push(t);
      idle += long ? 0.7 : 1;
      if (idle >= 2 && found.steps.length > 1) mode = 'done';
      return;
    }
    if (found.steps.length) found.steps[found.steps.length - 1] += `${/^(?:חשוב|שימו לב|טיפ|הערה|אפשר|מומלץ|כדאי|עדיף)(?![א-ת])/.test(t) && !/[.,:;!?]$/.test(found.steps.at(-1)!) ? '.' : ''} ${t}`; else found.steps.push(t);
  };
  const hebrew = () => found.parts.some(p => p.lines.some(l => /[א-ת]/.test(l)));
  const facts = (l: Line): boolean => {
    const time = TIME_LINE.exec(l.text), minutes = time && l.text.length < 80 ? minutesIn(time[2]!) : null;
    if (minutes) {
      const all = /סה״כ|כולל|total/i.test(l.text);
      if (!whole) found.minutes = all ? minutes : (found.minutes ?? 0) + minutes;
      whole ||= all;
    }
    const serves = (l.text.length < 80 && SERVES.exec(l.text)) || /^(?:כמות|מספר ה?מנות|מנות)\s*:?\s*(\d+(?:\s*[-–]\s*\d+)?)/.exec(l.text);
    if (serves && !found.servings && !opensWithVerb(l.text)) { found.servings = `${serves[1]} ${serves[2] ?? 'מנות'}`; return true; }
    return Boolean(minutes);
  };

  for (const [k, l] of lines.entries()) {
    const t = l.text;
    if (page && (/\d{1,2}[./]\d{1,2}[./]\d{2}/.test(t) || /\?$|^(?:כך|ככה|איך|למה|האם|יכול לעניין)(?![א-ת])/.test(t)) && !isHeading(l, STEPS)) continue;
    if (page && AD.test(t) && !opensWithQuantity(t)) continue;
    if (SOCIAL.test(t) && !opensWithQuantity(t) && !(mode === 'steps' && opensWithVerb(t))) continue;
    if (mode === 'done') { if (found.steps.length || !isHeading(l, STEPS)) continue; }
    const amounts = (from: number) => lines.slice(k + from, k + from + 3).filter(n => opensWithQuantity(n.text)).length >= 2;
    if (mode === 'steps' && found.steps.length) {
      // The list of the next part, after the method of the one before: "לציפוי:", "מצרכים לקרם". A plain "מצרכים" is of another recipe.
      const list = isHeading(l, ITEMS), before = lines[k - 1]?.text ?? '';
      const next = list ? [t.replace(ITEMS, '').trim(), before].find(n => PART.test(n)) : (t.endsWith(':') || PART.test(t)) && t.length < 40 && !opensWithVerb(t) ? t : undefined;
      if (next && amounts(1)) { if (found.steps.at(-1) === next) found.steps.pop(); part(next.replace(/^[\s:–-]+/, '')); mode = 'items'; continue; }
      if (list && amounts(1)) { found.another = true; mode = 'done'; continue; }
    }
    if (isHeading(l, ITEMS) && mode !== 'steps') {
      const rest = afterColon(t);
      const label = t.replace(ITEMS, '').replace(/:.*$/, '').trim();
      facts({ ...l, text: label });
      if (mode === 'top' && found.parts.length) { found.parts = []; }
      const serves = /^[(\s]*ל?-?\s?(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?)\s+([א-ת]+)/.exec(label);
      if (serves && !found.servings) found.servings = `${serves[1]} ${serves[2]}`;
      part(/^ל[א-ת]/.test(label) && !SERVES.test(label) ? label : '');
      if (rest) item(...splitItems(rest));
      mode = 'items';
      continue;
    }
    if (isHeading(l, STEPS) && (mode !== 'steps' || !found.steps.length)) {
      const rest = afterColon(t);
      // "הכנה: 20 דקות" is a time, and "הכנה: מערבבים…" is the first step.
      if (rest && rest.length < 25 && minutesIn(rest)) { found.minutes = (found.minutes ?? 0) + minutesIn(rest)!; continue; }
      mode = 'steps';
      if (rest) step(rest);
      continue;
    }
    if (mode === 'top') {
      if (facts(l)) continue;
      const next = lines[k + 1];
      // "אחד המתכונים האהובים עלינו" and "3 דברים שכדאי לדעת" open with a number as well.
      const near = lines.slice(k + 1, k + 4), told = isHeading(near[0] ?? l, ITEMS) || near.some(n => isHeading(n, ITEMS));
      if (opensWithQuantity(t) && t.length < 70 && next && !told && (near.some(n => opensWithQuantity(n.text)) || readIngredient(next.text).some(i => i.check))) { mode = 'items'; if (prelude.at(-1)?.endsWith(':')) name = prelude.at(-1)!.slice(0, -1);
        // "קופסת תירס" at the top of the list has no number to know it by.
        const early = page ? [] : prelude.slice(title ? 0 : 1); while (early.length && !(FOOD.test(early[0]!) && early[0]!.split(' ').length < 6)) early.shift();
        item(...early.filter(e => !e.endsWith(':')), t); continue; }
      if (!found.title && /\p{L}{2}/u.test(t) && !t.endsWith(':')) found.title = cleanTitle(t.split(/(?<=[.!?])\s/)[0]!);
      prelude.push(t);
      continue;
    }
    if (mode === 'items') {
      const before = lines[k - 1]?.text ?? '';
      // "זמן הכנה", and in the next line "1 שעה ו-30 דקות". "כמות", and then "6 פנקייקים".
      if (/^ה?זמן/.test(before) && durationsIn(t).length) { found.minutes ||= minutesIn(t); continue; }
      const yields = /^ל-?\s?(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)? (?!גרם|מ״ל|ק״ג|כוס|כפ|כף)[א-ת]{3,})\s*:?$/.exec(t);
      if (yields) { found.servings ||= yields[1]!; continue; }
      if (/^(?:כמות|מספר מנות|מנות)\s*:?$/.test(before) && /^\d+(?:\s*[-–]\s*\d+)? [א-ת]+$/.test(t)) { found.servings ||= t; continue; }
      if (/^(?:כמות|מספר מנות|מנות|ה?זמן ה?הכנה)\s*:?$/.test(t)) continue;
      if (/^ל(?:הגשה|קישוט|עיטור|פיזור)\s*:?$/.test(t)) { part(t); continue; }
      // "לשמן אדום:" is no order to oil something, when amounts follow it.
      const quantity = opensWithQuantity(t), head = PART.test(t) && t.split(' ').length < 4 && amounts(1), inline = /^([^:\d]{2,30}):\s*(.*\d.*)$/.exec(t);
      if (DONE.test(t) && !quantity) { mode = 'done'; continue; }
      const listed = found.parts.reduce((n, p) => n + p.lines.length, 0) > 1, short = t.replace(/\s*\([^)]*\)/g, '');
      if (!quantity && !head && (((l.numbered || listed || t.length > 25) && opensWithVerb(t)) || (t.length > 45 && ordersIn(t) > 1))) { mode = 'steps'; step(t); continue; }
      if (!quantity && (t.endsWith(':') || (PART.test(t) && !l.bullet && short.split(' ').length <= 3))) { facts(l); if (found.parts.at(-1)?.lines.length === 0) found.parts.pop(); part(SERVES.test(t) ? '' : t); continue; }
      if (inline && takeQuantity(inline[2]!) && !/^\d/.test(t) && (inline[2]!.includes(',') || !takeQuantity(inline[2]!)!.rest === false)) { part(inline[1]!); item(...splitItems(inline[2]!)); continue; }
      // A long remark in the middle of the list.
      if (!quantity && t.length > 60 && !/\d/.test(t)) continue;
      item(...(t.length > 80 && /[,;]/.test(t) ? splitItems(t) : [t]));
      continue;
    }
    if (mode === 'steps') {
      if (found.steps.length && (DONE.test(t) || AFTER.test(t))) { mode = 'done'; continue; }
      const wish = t.search(/בתי?אבון/);
      if (wish > 0) { step(t.slice(0, wish).replace(/[\s,–-]+$/, '')); mode = 'done'; continue; }
      if (t.endsWith(':') && t.length < 40 && !opensWithVerb(t)) { if (!isHeading(l, STEPS)) heading = t; continue; }
      if (facts(l) && !opensWithVerb(t) && t.length < 30) continue;
      step(t);
    }
  }
  found.parts = found.parts.filter(p => p.lines.length);
  // The page holds everything twice, once for phones.
  const half = found.parts.length / 2, lined = (from: number, to?: number) => JSON.stringify(found.parts.slice(from, to).map(p => p.lines));
  if (half >= 1 && lined(0, half) === lined(half)) { found.parts = found.parts.slice(0, half); found.steps = found.steps.filter((s, k, all) => all.findIndex(x => x.slice(0, 60) === s.slice(0, 60)) === k); }
  found.steps = found.steps.length === 1 ? splitSteps(found.steps[0]!) : found.steps;
  return found.parts.reduce((n, p) => n + p.lines.length, 0) >= 2 ? found : null;
}

/** A whole method in one paragraph: by its own numbers, or else sentence by sentence. */
export function splitSteps(text: string): string[] {
  const t = tidyText(text).replace(/\[[^\]]*\]/g, ' ').replace(STEPS, '').replace(/^[\s:.–-]+/, '');
  const numbered = t.split(/(?:^|\s)\d{1,2}[.)]\s+(?=\D)/).map(s => s.trim()).filter(Boolean);
  if (numbered.length > 2) return numbered;
  if (t.length < 60) return [t.replace(/^\d{1,2}[.)]\s+/, '')].filter(Boolean);
  const out: string[] = [];
  for (const s of t.split(/(?<=[.!?])\s*(?=[^\d\s.)])/).map(x => x.trim()).filter(Boolean)) {
    if (out.length && (!s.split(/\s+/).slice(0, 5).some(w => verbOf(w)) || out.at(-1)!.length < 12)) out[out.length - 1] += ` ${s}`;
    else out.push(s);
  }
  return out;
}
