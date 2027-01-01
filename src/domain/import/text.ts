import { parseDuration } from '../duration';
import type { Found } from './found';
import { readIngredient } from './ingredient';
import { isOneOf, opensWithQuantity, splitItems, takeQuantity } from './quantity';
import { breaksDiet, DIETS, isDairy, isMeat } from '../diet';
import { goodOf } from '../shopping';
import { stockIdOf } from '../stock';
import { unpraised } from './straighten';
import { asBook, asCooks, taskOf, tidyText, verbOf } from './words';

/* Reads a recipe out of plain text: the words under a photo, a message, or what a page says. */

const ITEMS = /^(?:ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)(?![א-ת]| את(?![א-ת]))|מצטיידים ב(?![א-ת])|מה\s*[:?]?$|(?:(?:כל|אז) )?מה ש?(?:צריך|תצטרכו)|רשימת ה?(?:מצרכים|מרכיבים|קניות)|ingredients\b)/i;
const STEPS = /^(?:איך\s*[:?]?$|אופן ה?(?:הכנה|עשייה)|ה?הכנה(?![א-ת])|הוראות|דרך ה?הכנה|שלבי ה?הכנה|איך (?:מכינים|עושים)|ה?שלבים(?![א-ת])|method\b|instructions\b|directions\b|preparation\b)/i;
/** Said by the site and not by the cook, wherever it stands. */
const AD = /באפליקציה|להורדה|הניוזלטר|הירשמו|להרשמה|(?:לחצו|הקליקו|הקישו|היכנסו) (?:כאן|על)|לעוד מתכונים|מתכונים נוספים|צילו(?:ם|מים)(?: [א-ת]+){0,2}\s*:|\(צילום|קטגוריה\s*:|אולי יעניין|יכול לעניין|bottom of page|log ?in|sign up|subscribe|reader:|interactions$|all rights|מצאתם טעות|^קראו? עוד|לרשימת הקניות|לוח המרת|^בחר הכל|רשימת קניות עבור|^:?קישור ל|אל תחפשו את המתכון|צלמו את הצלחת|^כדאי להכיר|^טבלת ה?(?:המרות|מידות)|^המחיר ה|^(?:הדפסה?|הדפיסו|שמור|שלח|שתף)(?: (?:הדפס|שמור|שלח|שתף|מתכון))*$/i;
const DONE = /^(?:הערות|דרגת ה?קושי|סוג המנה|טיפים?(?![א-ת])|שאלות|לחץ|לחצו|תגובות|בתי?אבון|אולי יעניין|המתכון הבא|המתכונים הקודמים|עוד מתכונים|הניוזלטר|notes?\b|tips?\b|enjoy\b|related\b)/i;
/** What an article goes on with after the method. Among the ingredients the same words may be the name of a part. */
const AFTER = /^(?:גרס(?:ה|ת|אות)(?![א-ת])|וריאציות|שדרוגים|שאלה|ערכים תזונתיים|רוצים |הסוד |עוד כמה |אפשרויות |מה (?:חשוב|כדאי|נותן|משנים|עוד) |תחליפים|ו?(?:ככה|כך) (?:זה )?נרא|ה?טיפ(?:ים)?(?: [א-תA-Za-z0-9]+){1,4}:?$|מתכון ל[^:.]{3,40}:)/;
/** "קיפולים (שעה)", "טיגון מסורתי", without a colon: what the next lines are about. */
const STAGE = /^(?:ה?(?:כנת|אפיי?ת?ה?|ליש(?:ה|ת)|התפח(?:ה|ת)|קיפולים|טיגון|הרכב(?:ה|ת)|ציפוי|בישול|הגשה|עיצוב|צלייה|קירור)(?![א-ת])[^.,:;!?\d]{0,25}(?:\([^()]*\))?|יום (?:\d|ראשון|שני|שלישי))$/;
/** Nobody knows the whole name, but it opens like something to eat: "אבקת מרק", "ממרח תמרים". */
const FOOD = /^(?:אבקת|ממרח|ריבה|ריבת|זרעי|גרגרי|פתיתי|פירורי|אריזת|רוטב|תערובת|מחית|תמצית|חופן|עלי|קמח|שמן|גבינת|סובין|נתח|נתחי|צלי|כתף|צוואר|חבילת|שקית|קופסת|קופסה|גביע|צרור)(?= [א-ת])/;
/** Below the recipe: the comments, the shop, and other recipes. */
const FOOTER = /תגוב(?:ה|ות)|אימייל|דוא״ל|דואר|ניוזלטר|כתבו לנו|טוען|פרטיות|cookie|קובצי|קבצי|שת(?:פו|ף|יתוף)|שיתוף|פייסבוק|facebook|קרא(?:ו|י)? עוד|לקריאה|כל הזכויות|עוד מתכונים|ה?מתכונים (?:נוספים|דומים|חדשים|הכי|שאהבנו)|למתכון (?:הקודם|הבא|המלא)|המתכון הבא|פוסטים|אולי (?:יעניין|תאהבו)|הצג הכו?ל|השאירו|הזן|^מתכון\s*:|https?:/i;
/** What a part of a recipe may be called without "ל" and without a colon. */
const PART_WORD = /^ה?(?:בצק|מילוי|מלית|קרם|רוטב|ציפוי|מרק|בלילה|תחתית|בסיס|קרא?מבל|שטרויזל|פירורים|גנאש|סירופ|מרינדה|קישוט|הגשה|תוספות|תוספת|קצפת|מרנג|זיגוג|תיבול|תבלינים|מעטפת|קציצות|כופתאות|קובה|קובות|שכבה|שכבת|ירקות|טופינג)(?![א-ת])/;
/** Nobody buys these: even with a food behind them they are made here. */
const NAME_ONLY = /^ה?(?:בצק|מילוי|מלית|קרם|רוטב|ציפוי|מרק|בלילה|תחתית|בסיס|גנאש|סירופ|מרינדה|קראמבל|שטרויזל|מרנג|זיגוג)$/;
const MADE_HERE = /^ה?(?:מילוי|מלית|בלילה|בלילת|תחתית|בסיס|קראמבל|שטרויזל|גנאש|מרינדה|זיגוג|מעטפת|שכבה|שכבת|קישוט|הגשה)(?![א-ת])|^ה?(?:בצק|קרם|רוטב|ציפוי|מרק|סירופ|תוספות|תוספת|מרנג|תיבול|קציצות|כופתאות|קובות|טופינג)$|^ה?(?:רוטב|קרם|ציפוי|סירופ|תיבול|תבלינים) ל(?!קישוט|הגשה|פיזור|דגים)[א-ת]{2,}|^ה?(?:רוטב|בצק|קרם|ציפוי|תיבול|תבלינים|מרק) ו(?:ה?)(?:רוטב|תיבול|תבלינים|קישוט|ציפוי|מילוי|הגשה|תוספות)$/;
const EVERY_DIET = DIETS.map(d => d.id);
/** Somebody may buy it, or may not eat it: then it has to be in the list, or the reader has to be asked. */
const isFood = (t: string) => !/^(?:לא|אם|כדי|כמו|זה|היא|הוא)(?![א-ת])/.test(t) && !t.replace(/\([^()]*\)?/g, ' ').split(' ').some(w => taskOf(w)) && (stockIdOf(t) !== null || (goodOf(t)?.department ?? 'other') !== 'other' || isMeat(t) || isDairy(t) || breaksDiet(t, EVERY_DIET) || (FOOD.test(t) && t.split(' ').length < 6));
/** From the table of what is in a portion: "648 קלוריות", "46 גרם חלבון". */
const NUTRITION = /^(?:כ-?\s?)?\d+(?:[.,]\d+)?\s?(?:(?:קלוריות|קק״ל)(?![א-ת])|(?:גרם|ג׳) (?:חלבון|חלבונים|פחמימות|שומן|שומנים|סיבים)(?: ל?(?:כל )?(?:מנה|למנה))?$)/;
const MIND = /^(?:אפשר|ניתן|מומלץ|כדאי|עדיף|רצוי|לא|בלי)$/;
/** What a cook may do, or should know. */
const SAYS = /^(?:אפשר|ניתן|מומלץ|כדאי|שימו לב|חשוב|רצוי|עדיף)(?![א-ת])/;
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
const NUM = String.raw`(?:\d+(?:[.,]\d+)?(?:\s?[½¼¾])?|[½¼¾])`;
const valueOf = (s: string) => Number(s.replace(/\s?[½¼¾]/, '').replace(',', '.') || 0) + ({ '½': 0.5, '¼': 0.25, '¾': 0.75 }[s.at(-1)!] ?? 0);
/** "כשש דקות" → "כ6 דקות", "20-15 דקות" → "15-20 דקות", "18 -15-דקות" → "15-18 דקות". */
const inDigits = (text: string) => text.replace(/(?:(\d+)\s)?(?<![\d/])([13])\/([24])(?=\s*(?:שע|דק))/g, (all, n: string | undefined, a: string, b: string) => { const part = b === '2' ? (a === '1' ? '½' : '') : a === '1' ? '¼' : '¾'; return part ? `${n ?? ''}${part}` : all; }).replace(IN_WORDS, (_, w: string) => `${MANY_MINUTES[w]} `)
  .replace(/(?<=דקה)\s?(?:-|–| או )\s?שתיים(?![א-ת])/g, '–2 דקות').replace(/דקה(?=–2 דקות)/g, '1').replace(new RegExp(String.raw`(?<![\d.,½¼¾])(${NUM})\s*[-–]\s*(${NUM})\s*-?\s*(?=דק|שעות)`, 'g'), (_, a: string, b: string) => (valueOf(a) > valueOf(b) ? `${b}-${a} ` : `${a}-${b} `));

const EXTRA = String.raw`\s?(?:ו(?:חצי|רבע|שלושת רבעי)|ו-?\s?\d+ (?:דקות|דק׳|דק(?![א-ת])))`;
/** One length of time, as recipes write it. */
export const LENGTH = String.raw`(?:(?:\d+\s)?(?:\d\/\d|${NUM})(?:\s*(?:-|–|עד)\s*(?:\d+\s)?(?:\d\/\d|${NUM}))?\s*(?:דקות|דק׳|דק(?![א-ת׳])|דקה|שעות|שעה|minutes|minute|mins|min|hours|hour|hrs|hr)|שלושת רבעי שעה|חצי שעה|רבע שעה|שעתיים(?:${EXTRA})?|שעה(?:${EXTRA})?)`;
/** "חצי עד שלושת רבעי שעה", "שעה-שעתיים", "שעה עד 70 דקות": from one to the other. */
const RANGE = new RegExp(String.raw`(?<![\p{L}\d])[כלב]?-?\s?(${LENGTH})\s*(?:-|–|עד)\s*(?:כ-?\s?)?(${LENGTH})(?![\p{L}\p{N}])`, 'gu');

/** Every length of time in a text, written as this book writes it, in minutes. */
export function durationsIn(text: string): Array<{ said: string; from: number; to: number }> {
  const written = (s: string) => s.replace(/\s*(?:-|–|עד)\s*(?=\d)(?<!ו-\s*)/, '–').replace(/\s*(?:minutes?|mins?)$/i, ' דקות').replace(/\s*(?:hours?|hrs?)$/i, ' שעות').replace(/\s*דק׳?$/, ' דקות').replace(/^1 שע(?:ות|ה)$/, 'שעה').replace(/^1 דקות$/, 'דקה').replace(/(?<=שעה|שעתיים)\s?ו-?\s?(?=\d)/, ' ו-');
  // "בתנור 190 שעה": the first is how hot, and the second how long.
  const plain = inDigits(text.replace(/(?<!\d)(1[2-9]0|1[2-9]5|2[0-5]0)(?: מעלות)?,? (?=(?:חצי |רבע )?שעה(?![א-ת])|שעתיים|שלושת רבעי)/g, '$1 מעלות, ')).replace(/\([^()]*\)/g, ' ').replace(/(?<![א-ת])(כ-?)?(חצי|רבע)(?=\s*(?:-|–|עד)\s*(?:חצי|שלושת רבעי) שעה)/g, '$2 שעה');
  const found: Array<{ said: string; from: number; to: number }> = [];
  const take = (said: string) => { const d = parseDuration(said); if (d) found.push({ said, ...d }); return Boolean(d); };
  const rest = plain.replace(RANGE, (all: string, a: string, b: string) => { const from = parseDuration(written(a)), to = parseDuration(written(b)); return from && to && from.to < to.to && take(`${written(a)}–${written(b)}`) ? ' ' : all; });
  for (const m of rest.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:[לבהמ]-?)?(?:כ\\s?-?\\s?)?(${LENGTH})(?![\\p{L}\\p{N}])`, 'giu'))) take(written(m[1]!));
  return found;
}

/** The parts of a time that a page states: "20 דקות הכנה + שעה אפייה". */
const minutesIn = (text: string) => { const all = durationsIn(text); return all.length ? all.reduce((n, d) => n + d.to, 0) : null; };

/** `apart`: an empty line stands before it, or it alone is in bold. */
interface Line { text: string; numbered: boolean; bullet: boolean; apart: boolean }

const DATE = String.raw`\d{1,2}[./-]\d{1,2}[./-]\d{2,4}`, CLOCK = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]\.?M\.?)?`, WHEN = `(?:${DATE},?\\s+${CLOCK}|${CLOCK}(?:,?\\s+${DATE})?)`;
/** "[14:22, 12.3.2026] אמא: ", "12.3.2026, 14:22 - אמא: ": what is put before each message when several are copied together. */
const STAMP = new RegExp(String.raw`^\s*(?:\[\s*${WHEN}\s*\]|${DATE},?\s+${CLOCK}\s+[-–]|${CLOCK},?\s+${DATE}\s+[-–])\s*(?:[^:\n]{1,40}:(?:\s+|$))?`, 'i');
/** What the program says of a message: "הועבר", "<המדיה לא נכללה>". */
const BY_PROGRAM = /^\s*[<(]?\s*(?:הועבר(?:ה)?(?: פעמים רבות)?|המדיה לא נכללה|(?:ה?תמונה|ה?סרטון|ה?סטיקר|ה?קובץ|ה?הקלטה|GIF) (?:הושמט|הושמטה|לא נכלל|לא נכללה)|(?:ה?הודעה|הודעה) (?:זו |הזו |הזאת )?(?:נמחקה|נערכה)|מחקת (?:את ה)?הודעה(?: זו)?|נערכה?|ההודעות והשיחות מוצפנות.*|(?:image|video|media|sticker|audio|gif) omitted|forwarded(?: many times)?|(?:this message|you) (?:was )?(?:deleted|edited)(?: this message)?)\s*[>)]?\.?\s*$/i;
/** What the others answer: "תודה!", "נשמע מעולה". */
const REPLY = /^\s*(?:(?:וואו|וואי|יאמי|יאם|אין עלייך|אין עליך|אלופה|אלוף|מדהים|מדהימה|מושלם|מושלמת|מעולה|נהדר|איזה (?:יופי|כיף)|נשמע (?:מעולה|טעים|מדהים|מושלם|נהדר|טוב)|נראה (?:מעולה|טעים|מדהים|מושלם|נהדר|טוב)|בשמחה|בכיף|בבקשה|אוהבת|אמן|(?:המון |אלף )?תודה)(?: (?:רבה|רבות|ענקית|גדולה|לך|לכם|לכן|אהובה|אהוב|מתוקה|אמא|אבא|סבתא|יקרה|על המתכון|אחותי|מאוד|ממש|גם לך))*[\s,.!]*)+$/;
/** Only the words that people wrote. */
const messages = (text: string) => text.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\u202f/g, ' ').split(/\r?\n/)
  .map(l => l.replace(STAMP, '').replace(/\s*<\s*(?:ה?הודעה (?:זו )?נערכה|this message was edited)\s*>\s*$/i, '')).filter(l => !BY_PROGRAM.test(l) && !REPLY.test(l.replace(/\p{Extended_Pictographic}[\ufe0f\u200d\p{Emoji_Modifier}]*/gu, ' '))).join('\n');

const HUNDREDS: Record<string, string> = { מאה: '100', מאתיים: '200', 'שלוש מאות': '300', 'ארבע מאות': '400', 'חמש מאות': '500', 'שש מאות': '600', 'שבע מאות': '700', 'שמונה מאות': '800' };
/** What people send in other forms: a table ("| קמח | 2 כוסות |", "קמח;500;גרם"), steps with arrows between them, a whole list behind the name. */
function rows(text: string): string {
  const cells = (l: string) => { const c = /^\s*\|.*\|\s*$/.test(l) ? l.trim().slice(1, -1).split('|') : /^[^;\t]{2,40}(?:[;\t][^;\t]{1,30}){1,2}$/.test(l) && /[;\t]/.test(l) ? l.split(/[;\t]/) : []; return c.map(x => x.trim()); };
  const lines = text.split('\n'), amount = (c: string) => takeQuantity(tidyText(c))?.counted || /^(?:כוס|כף|כפית|שקית|חבילה|קורט|ליטר|קילו)(?![א-ת])/.test(tidyText(c));
  const table = lines.filter(l => { const c = cells(l); return c.length > 1 && c.some(amount); }).length > 2;
  return (table ? lines.flatMap(l => {
    const c = cells(l);
    if (c.length < 2) return [l];
    if (c.every(x => /^:?-*:?$/.test(x)) || (c.some(x => /^(?:ה?חומר(?:ים)?|ה?מצרך|ה?מצרכים|ה?מרכיב(?:ים)?|ה?רכיב(?:ים)?)$/.test(x)) && !c.some(amount))) return [];
    const name = c.findIndex(x => !amount(x) && x), rest = c.filter((x, k) => k !== name && x);
    return [name < 0 ? c.join(' ') : `${rest.join(' ')} ${c[name]}`.trim()];
  }) : lines)
    // "קוביות בקורנפלור > לתנור 18 דקות > מערבבים"
    .map(l => (l.split(/\s>\s/).length > 2 ? `אופן ההכנה:\n${l.split(/\s>\s/).map((s, k) => `${k + 1}. ${s}`).join('\n')}` : l))
    // "עוגת יוגורט - 2 יוגורט, 3 ביצים, כוס סוכר"
    .map(l => { const m = /^([א-ת][א-ת ]{2,40}?)\s*(?:\s[–-]|:)\s+(.+)$/.exec(l), list = m ? splitItems(tidyText(m[2]!)) : []; return m && list.length > 3 && list.filter(opensWithQuantity).length > 2 ? `${m[1]}\nמצרכים:\n${list.join('\n')}\nאופן ההכנה:` : l; })
    .join('\n').replace(/(?<![א-ת])(מאתיים|(?:(?:שלוש|ארבע|חמש|שש|שבע|שמונה) מאות)|מאה)(?= (?:גרם|גר|מ״ל|מ"ל|מל)(?![א-ת]))/g, w => HUNDREDS[w] ?? w);
}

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
  // "1 – …", "2 – …", "3 – …": numbers of lines, and not amounts.
  const counted = [1, 2, 3].every(n => new RegExp(`^\\s*${n}\\s?[–-]\\s`, 'm').test(text));
  let gap = false;
  return apart(counted ? text.replace(/^(\s*\d{1,2})\s?[–-]\s+/gm, '$1. ') : text).split(/\r?\n/).flatMap(raw => {
    // A line of tags, or of names to follow, says nothing about the dish.
    const plain = tidyText(raw).replace(/(?<!\S)#\S+/g, ' ').replace(/(?!\d)\p{Extended_Pictographic}[\ufe0f\u200d\p{Emoji_Modifier}]*/gu, ' ').replace(/(?<=\d)\s?\*\s?(?=\d)/g, '×').replace(/[*_~]{1,2}(?=\S)|(?<=\S)[*_~]{1,2}/g, '').replace(/\[[^\]]*\]/g, ' ').replace(/ {2,}/g, ' ').trim();
    const bullet = /^[-–•·▪◾◽■□☐✔✓✅☑>○●]\s*/.test(plain);
    const bare = plain.replace(/^[-–•·▪◾◽■□☐✔✓✅☑>○●\s]+/, '');
    const number = /^(?:שלב\s+)?\d{1,2}\s?[.)](?!\d)\s*(?=\S)|^[א-י]׳?[.)]\s+(?=[א-ת])|^שלב\s+\d{1,2}\s*[:–-]\s*/.exec(bare);
    // "בצק -", "מלית פרג -": a dash where others put a colon.
    const line = (number ? bare.slice(number[0].length) : bare).replace(/^(?!שימו|הערה|טיפ)([^\d:]{2,30}[^\d:\s])\s?[-–]$/, '$1:');
    if (!/[\p{L}\p{N}]/u.test(line)) { gap = true; return []; }
    const alone = gap || /^\s*([*_]{1,2})(?=\S)[^*_]+\1\s*$/.test(raw);
    gap = false;
    return [{ text: line, numbered: Boolean(number), bullet, apart: alone }];
  });
}

/** "לציפוי", "למילוי הבשר". But not "לימון" and "לחם", and what is only for serving is one more thing in the list. */
const PART = /^ל(?!זני|יצ׳|ואיז|ובסטר|פתן|קט(?![א-ת])|תת(?![א-ת])|יקריץ|בן(?![א-ת])|קרד|חי(?![א-ת])|חיי|חוח|ינגוו|מון|בנדר|וטוס|וקום|לא(?![א-ת])|ימונ|ימון|יים|חם|חמני|בנה|אבנה|יקר|שון|וביה|וח(?![א-ת])|פת(?![א-ת])|בבות|וז(?![א-ת])|פי |הגשה|טיגון|הגיש|וקח|א )[א-ת]{2,}/;
const isHeading = (l: Line, kind: RegExp) => kind.test(l.text) && (l.text.length < 60 || /^[^:]{0,40}:/.test(l.text));
/** What follows the colon of a heading that has its list in the same line. */
const afterColon = (text: string) => { const at = text.indexOf(':'); return at < 0 ? '' : text.slice(at + 1).trim(); };

/** The first word that tells the cook what to do, within the opening of a line. */
export const opensWithVerb = (text: string) => { const w = text.split(/\s+/); return w.slice(0, 2).some(x => verbOf(x)) || Boolean(taskOf(w[0] ?? '')); };
const ordersIn = (text: string, words = Infinity) => text.split(/\s+/).slice(0, words).filter(w => verbOf(w)).length;
/** An order within a line: "במחבת רחבה לטגן את הבצל". But "אפשר לטגן" and "לא חייבים לשמור" are none. */
const tells = (said: string) => { const text = said.replace(/^(?:ו?אז|פשוט|עכשיו|רק)\s+(?=ל[א-ת]{3})/, ''); if (/^שימו(?: לב)?\s*[-–:]*$/.test(text)) return false; const w = text.split(/\s+/); return ordersIn(text, 14) > 0 || opensWithVerb(text) || (/^(?:יש|צריך)$/.test(w[0] ?? '') && taskOf(w[1] ?? '') !== null) || (/^(?:[בל]|את$|על$)/.test(w[0] ?? '') && w.slice(0, 7).some((x, k) => taskOf(x) && !w.slice(0, k).some(y => MIND.test(y)))); };
/** "קמח: 3 כוסות" is what goes in, and not how many cups come out. */
const isCups = (t: string) => /כוסות/.test(t) && stockIdOf(/^([^\d:]{2,30}):/.exec(t)?.[1] ?? '') !== null;
/** A line of the list, whichever comes first in it: "2 ביצים", "ביצים 2", "מלח - כפית". */
const hasAmount = (t: string) => {
  if (/^\d{1,2} ב(?:ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)/.test(t)) return false;
  if (NUTRITION.test(t)) return false;
  // "צלי כתף לראש השנה, כמות ל-8"
  if (/(?<![א-ת])כמות ל-?\s?\d/.test(t)) return false;
  if (/^(?:עוד |כ-?\s?)?\d[\d\s–-]*(?:מעלות|°|דקות|דק׳?(?![א-ת])|שעות|ס״מ)/.test(t)) return false;
  // "2 חלות בתבנית אחת:" is a heading.
  if (/^\d+ [^\d]*:$/.test(t) && takeQuantity(t)?.quantity.unit === 'piece') return false;
  if (opensWithQuantity(t)) return !/^\d+ (?:תגובות|צפיות|דירוגים|כוכבים)/.test(t);
  if (t.length > 60 || /^(?:אני|אנחנו|צפיות|דירוג)(?![א-ת])/.test(t) || !/\d|[½¼¾⅓⅔]|(?<![א-ת])(?:חצי|רבע|כוס|כף|כפית|שתי|שני|שלוש)/.test(t) || /מעלות|°|:$|[?!]$/.test(t) || (SERVES.test(t) && !isCups(t)) || durationsIn(t).length || tells(t)) return false;
  return readIngredient(t).some(i => i.amount !== null && !i.check?.includes('לא היה כתוב') && (i.unit !== 'piece' || stockIdOf(i.name) !== null));
};

const OCCASION = String.raw`ה?(?:שבת|חג|חגים|פסח|שבועות|סוכות|חנוכה|פורים|ראש השנה|יום (?:העצמאות|כיפור|שישי|הולדת)|ט״ו בשבט|ל״ג בעומר|שבוע|היום|הערב|ארוחת (?:ערב|בוקר|צהריים)|אירוח|חורף|קיץ|ילדים|אורחים|סעודה שלישית|מימונה)`;
/** "מתכון לשבת: סלט חצילים", "המתכון של סבתא: קציצות": for when, or whose, and then the name of the dish. */
const FOR_WHEN = new RegExp(String.raw`^ה?מתכון (?:מ?נצח |טעים |קל |מהיר |מושלם )?(?:(?:ל|של )-?${OCCASION}(?: [א-ת]+)?|של (?:ה?(?:אמא|אימא|אבא|סבתא|סבא|דודה|דוד|חמותי|השכנה|חברה))(?: [א-ת]+){0,2})\s*(?::|\s[-–])\s*(?=[א-ת]{2})`);
/** "מתכון לשקשוקה - כך תכינו את השקשוקה | mako" → "שקשוקה" */
export function cleanTitle(raw: string): string {
  let t = tidyText(raw.replace(/&raquo;/g, '»').replace(/&(?:[a-z]+|#\d+);/g, ' ')).replace(FOR_WHEN, '').replace(/[,(–-]?\s*כמות ל-?\s?\d+\)?\s*$/, '').replace(/^(?:תרשמי|תרשום|תרשמו|רשמי|קחי|קח)(?: לך| לכם)?\s+(?=[א-ת])/, '').replace(/#\S+/g, '').replace(/\p{Extended_Pictographic}\ufe0f?/gu, '').split(/\s[|»⋆★•]\s/)[0]!.trim()
    // "בול לימים של גשם: מתכון למרק כתום": what the news site says first is not the name.
    .replace(/^[^:]{0,70}:\s*ה?מתכון (?:של |ל)-?(?=[א-ת]{2})/, '').replace(/^מתכון\s*[:–-]\s*/, '');
  const [first, ...rest] = t.split(/\s[-–]\s/);
  // The name of the site.
  if (rest.length && rest.at(-1)!.length <= 12 && t.length > 25) { rest.pop(); t = [first, ...rest].join(' - '); }
  if (rest.length && (/^מתכון/.test(t) || rest.join('').length > 24)) t = first!;
  t = t.replace(/^מתכון (?:של |ל)?-?(?=[א-ת]{3})/, '').replace(/[.!:,\s]+$/, '').trim();
  return t.length <= 70 ? t : `${t.slice(0, 70).replace(/\s+\S*$/, '')}`;
}

/** The same line of a list, written twice: "1 סוכר וניל" and "1 שקית סוכר וניל". Never with another amount. */
export const alike = (a: string, b: string) => {
  const words = (s: string) => tidyText(s).replace(/(\d)(?=[א-ת])/g, '$1 ').split(/[^א-ת\d½¼¾⅓⅔/.]+/).filter(Boolean), x = words(a), y = words(b), least = Math.min(x.length, y.length);
  const numbers = (w: string[]) => w.filter(n => /[\d½¼¾⅓⅔]/.test(n)).join(' '), shared = x.filter(w => y.includes(w)).length;
  return numbers(x) === numbers(y) && shared > 0 && shared >= least - (least > 3 ? 1 : 0);
};

/** "היי, זה המתכון של עוגת התפוזים שביקשת" opens a message, and is not the name of the dish. */
const HELLO = /^(?:היי*|הי+|שלום|אהלן|בוקר טוב|ערב טוב|שבוע טוב|שבת שלום|חברות|בנות|דודה|אמא|סבתא|אז|בבקשה|הנה|כמו ש|מצורף|מצרפת)(?![א-ת])/;
/** What a message says that it is about. */
const about = (t: string) => (FOR_WHEN.test(t) ? t.replace(FOR_WHEN, '').split(/[.!,]/)[0]!.trim() : (/(?:^|\s)ה?מתכון (?:של |ל)ה?([א-ת]{3,}(?: (?!ש)[א-ת]{2,}){0,4})/.exec(t) ?? /איך (?:את |אתה |אתם )?(?:עוש(?:ה|ים)|מכינ(?:ה|ים)|מכין) (?:את )?ה?([א-ת]{3,}(?: [א-ת]{2,}){0,3})/.exec(t))?.[1] ?? '');

/** The amounts of one sentence, each with what follows it: "שתי כוסות קמח כוס סוכר שלוש ביצים". */
function amountsOf(sentence: string): string[] {
  return sentence.split(/,\s+|\s\+\s/).flatMap(piece => {
    const words = piece.split(' '), out: string[] = [];
    let until = 0;
    for (let k = 0; k < words.length; k++) {
      const rest = words.slice(k).join(' ').replace(/^ו-?(?=\d|[א-ת]{3})/, m => (takeQuantity(words.slice(k).join(' ')) ? m : '')), q = takeQuantity(rest);
      const starts = k >= until && !(k && /^(?:אחד|אחת)$/.test(words[k]!)) && !/^חצי (?:יבש|מתוק|מריר|קשה|רך|אפוי)[א-ת]{0,2}(?![א-ת])/.test(rest) && !/^(?:או|של|כל|על|ל)$/.test(words[k - 1] ?? '') && ((q && /[א-ת]{2}/.test(q.rest) && (q.counted || q.quantity.unit !== 'piece')) || isOneOf(rest));
      if (starts) { out.push(rest.split(' ')[0]!); until = k + (q ? q.quantity.said.split(' ').length : 1); } else if (out.length) out[out.length - 1] += ` ${words[k]}`; else out.push(words[k]!);
    }
    return out;
  }).map(s => s.replace(/[.,;:!\s]+$/, '')).filter(Boolean);
}

/** A recipe that was said in one breath, with its amounts inside the sentences. The reader is told that the list was picked out of them. */
function dictated(text: string, title: string): Found | null {
  const found: Found = { title: cleanTitle(title), servings: '', minutes: null, parts: [{ name: '', lines: [] }], steps: [], told: true };
  /** A short line between the name and the first amount: of the list, or only said. */
  let before = '';
  const known = () => new Set(found.parts.at(-1)!.lines.flatMap(l => readIngredient(l).map(i => stockIdOf(i.name) ?? i.name)));
  for (const [raw, own] of linesOf(text).flatMap(l => l.text.split(/(?<=[^\d\s][.!?])\s+/).map((s, _, all) => [s, all.length === 1] as const))) {
    const untitled = !found.title;
    // "טוב אז לגולאש את צריכה קילו בשר"
    const needs = /^(?:(?:טוב|אוקיי?|נו|אז),? )*ל(ה?[א-ת]{3,}(?: [א-ת]{3,}){0,2}?) (?:את |אתה |אתם )?(?:צריך|צריכה|צריכים|תצטרכי|תצטרך|תצטרכו)[:,]?\s+/.exec(raw);
    const intro = /^([א-ת ]{3,40}?) (?:אני )?(?:עוש(?:ה|ים)|מכינים) ?(?:את זה )?(?:ככה|כך)\s*:?\s*/.exec(raw);
    if (!found.title) found.title = cleanTitle(intro?.[1] ?? needs?.[1]?.replace(/^ה/, '') ?? (about(raw) || (HELLO.test(raw) || raw.length > 40 || amountsOf(raw).some(hasAmount) || tells(raw) ? '' : raw)));
    if (/\?$/.test(raw)) continue;
    let s = raw.slice((intro ?? needs)?.[0].length ?? 0).replace(/^(?:אז|פשוט)\s+/, '').replace(/^(?:אני (?:עושה|שמה|שם)|לוקחים|צריך|שמים)\s+(?=\S+ )/, m => (amountsOf(raw.slice(raw.indexOf(m) + m.length))[0] && hasAmount(amountsOf(raw.slice(raw.indexOf(m) + m.length))[0]!) ? '' : m));
    if (/(?:^|\s)(?:על כל|לכל) /.test(s) && !tells(s)) { (found.left ??= []).push(s); continue; }
    const then = /^(?:ו?אחרי זה|ו?אחר כך|ו?אז|ו?לאחר מכן)\s+/.exec(s), label = /^([א-ת]{3,}(?: [א-ת]+)?)\s*(?:\s[-–]|:)\s+(?=\S)/.exec(s);
    if (label && !stockIdOf(label[1]!) && amountsOf(s.slice(label[0].length)).filter(hasAmount).length > 1) { found.parts.push({ name: label[1]!, lines: [] }); s = s.slice(label[0].length); }
    const words = s.split(' '), at = words.findIndex(w => verbOf(w)), front = words.slice(then ? then[0].trim().split(' ').length : 0, at < 0 ? undefined : Math.max(at, 0)).join(' ');
    const list = amountsOf(front), many = list.filter(hasAmount).length;
    if (many > 1 || (many && at < 0 && (list.length === many || list.every(i => hasAmount(i) || isFood(i))))) {
      found.parts.at(-1)!.lines.push(...list);
      if (at > 0) found.steps.push(/[.,;:]$/.test(words[at - 1]!) || found.steps.length === 0 && many > 3 ? words.slice(at).join(' ') : `${words.slice(at).join(' ')} ${front}`);
      else if (found.steps.length && then) found.steps.push(`מוסיפים ${front}`);
      continue;
    }
    // "מוסיפים 3 ביצים וכוס סוכר": the amounts stay in the step, and are in the list as well.
    if (at >= 0) { const have = known(); found.parts.at(-1)!.lines.push(...[...(at > 0 && many === 1 ? list : []), ...amountsOf(words.slice(at + 1).join(' ').replace(/ ו(?=(?:כוס|כף|כפית|קורט|חצי|רבע|שקית|\d))/g, ', '))].filter(a => hasAmount(a) && !durationsIn(a).length && readIngredient(a).some(i => stockIdOf(i.name) && !have.has(stockIdOf(i.name)!)))); }
    // "אגוזים קצוצים", "מלח": a line of the list that has no amount.
    const begun = found.parts.some(p => p.lines.length), name = s.replace(/[.,;:!\s]+$/, '');
    if (!tells(s) && baking(s) === s && !(untitled && found.title) && /[א-ת]{2}/.test(s)) {
      // After the first order only what is clearly a thing: "הבצק רך" is said of it.
      const thing = !found.steps.length || (own && name.split(' ').length < 4 && !/^ה|(?<![א-ת])(?:צריך|צריכה|יהיה|תהיה|יוצא|יוצאת|מוכן|מוכנה|ומוכן|רך|רכה)(?![א-ת])/.test(name) && !known().has(stockIdOf(name) ?? name));
      if (thing && name.split(' ').length < 6 && isFood(name) && !/[:?]$/.test(s) && !durationsIn(s).length) { if (!found.parts.some(p => p.lines.includes(name))) found.parts.at(-1)!.lines.push(name); continue; }
      if (!begun && !found.steps.length && name.split(' ').length < 4 && !/\d|[:?!]$/.test(s) && !HELLO.test(s)) before = s;
      if (begun && !found.steps.length) { (found.left ??= []).push(s); continue; }
    }
    if (/[א-ת]{2}/.test(s) && (tells(s) || found.steps.length)) { const step = baking(s); if (tells(step) || !found.steps.length) found.steps.push(step); else found.steps[found.steps.length - 1] += `${/[.!]$/.test(found.steps.at(-1)!) ? '' : '.'} ${step}`; }
  }
  if (before) (found.left ??= []).unshift(before);
  found.parts = found.parts.filter(p => p.lines.length);
  return found.steps.length && found.parts.flatMap(p => p.lines).filter(hasAmount).length > 2 ? found : null;
}

/** null when there is no list of ingredients in it. From a page also come advertisements and comments, so there it is stricter. */
export function readText(text: string, title = '', page = false): Found | null {
  if (page) return readLines(text, title, true);
  const plain = asBook(rows(messages(text))), found = readLines(plain, title, false);
  // "200 גרם שוקולד ו-150 גרם חמאה ממיסים במיקרו": amounts and orders in the same lines.
  const mixed = (found?.parts.flatMap(p => p.lines).filter(l => ordersIn(l) && /\d|[½¼¾⅓⅔]|(?<![א-ת])(?:חצי|כוס|כף|כפית)(?![א-ת])/.test(l)).length ?? 0) > 1;
  if (found?.steps.length && !mixed) return found;
  return (!mixed && found && withMethod(found, plain)) || (dictated(plain, title) ?? found);
}

/** A list that was read well, and what to do stands in it as one more line: "יש לערבב את הכול ולאפות 40 דקות". */
function withMethod(found: Found, text: string): Found | null {
  const all = [...found.parts.flatMap(p => p.lines), ...(found.left ?? [])], told = new Set(all.filter(l => tells(l) && !hasAmount(l)));
  const steps = linesOf(text).map(l => l.text).filter(l => told.has(l)), parts = found.parts.map(p => ({ ...p, lines: p.lines.filter(l => !told.has(l)) })).filter(p => p.lines.length), left = found.left?.filter(l => !told.has(l));
  return steps.length && parts.flatMap(p => p.lines).filter(hasAmount).length > 1 ? { ...found, parts, steps: steps.length === 1 ? splitSteps(steps[0]!) : steps, ...(left && { left }) } : null;
}

/** Written among the things to buy, and nobody eats it. */
const UTENSIL = /^(?:\d+ )?(?:סיר|סירים|מחבת|תבנית|תבניות|קערה|קערת|קערות|מסננת|מטרפה|מערבל|מיקסר|בלנדר|מג׳ימיקס|מעבד|מערוך|סכין|קרש|צנצנת|צנצנות|מד(?:חום|יד[הת])|כלים|שקית זילוף|שק זילוף|צנתר|מברשת|פומפיה|קולפן|נייר|חוט|מגבת|כפפות|קיסמ|שיפוד|רשת)(?![א-ת])/;
/** "ביצים כמספר הסועדים, אני מעדיפה קשות" */
const ASIDE = /\s*[,(–-]\s*(?:אני|אצלי|אנחנו)(?![א-ת]).*$/;
/** A short line that only names something, and the method says what is done with it. */
function isUsed(line: string, steps: string[]): boolean {
  const said = line.replace(ASIDE, '').replace(/\([^()]*\)?/g, ' ').replace(/^(?:תבלינים|תיבול)\s*:\s*/, '').replace(/\s*[–-]\s*ראו? .*$/, '').trim(), words = said.split(/[\s,]+/);
  if (words.length > 14 || !/^[א-ת]/.test(said) || UTENSIL.test(said) || PART_WORD.test(said) || /^(?:ה[א-ת]{3}|הכנת |אולי |מצרך )/.test(said) || /[!?:]|\.$/.test(said) || tells(said) || /(?<![א-ת])(?:אני|שלי|שלנו|שלכם|אתם|במקום|אופצי[א-ת]*|אפשר|אפשרי[א-ת]*|ניתן|מומלץ|כדאי|מתכון|לפני|הכי)(?![א-ת])/.test(said)) return false;
  const all = steps.join(' '), stem = (w: string) => w.replace(/(?:ים|ות|י|ה|ת)$/, '');
  return words.some((w, k) => stem(w).length > 2 && (k < 2 || (k === words.length - 1 && k < 5) || isFood(w)) && !/^(?:מעט|קצת|חצי|גדול|קטן|כמה|טרי|בול|אחד|אחת|מים|של$)/.test(w) && new RegExp(`(?<![א-ת])[והבלמשכ]{0,3}${stem(w)}`).test(all));
}

function readLines(text: string, title: string, page: boolean): Found | null {
  // "כף אבקת", and "סוכר" in the next line.
  const lines = linesOf(asCooks(text), page).reduce<Line[]>((all, l) => {
    const last = all.at(-1);
    if (last && /\s(?:אבקת|של|עם|או|רסק|תמצית|גבינת|מיץ|קליפת)$/.test(last.text) && opensWithQuantity(last.text) && !opensWithQuantity(l.text) && l.text.split(' ').length < 4) last.text += ` ${l.text}`; else all.push(l);
    return all;
  }, []);
  const found: Found = { title: cleanTitle(title), servings: '', minutes: null, parts: [], steps: [] };
  let mode: 'top' | 'items' | 'steps' | 'done' = 'top';
  let name = '', whole = false, idle = 0, titled = 0, headed = false;
  /** Lines among the steps that tell nobody to do anything: the end of the sentence before them, or already an advertisement. */
  let loose: string[] = [], now = 0, titles = false;
  const prelude: string[] = [];
  /** Whether somebody is told to do something soon after this line, before the page turns to other things. */
  const goesOn = () => {
    for (const n of lines.slice(now + 1, now + 8)) {
      if (AD.test(n.text)) continue;
      if (DONE.test(n.text) || AFTER.test(n.text) || FOOTER.test(n.text) || /\?$/.test(n.text) || isHeading(n, ITEMS)) return false;
      // Not what people tell about themselves: "אני אוהבת להגיש".
      if ((n.numbered && tells(n.text)) || ((opensWithVerb(n.text) || ordersIn(n.text, 5)) && !/(?<![א-ת])(?:אני|אנחנו|שלי|שלנו|מכם|אתכם)(?![א-ת])/.test(n.text.slice(0, 80)))) return true;
    }
    return false;
  };
  const same = (l: string) => l.replace(/[^א-תa-z0-9]/gi, ''), seen = () => new Set(found.parts.flatMap(p => p.lines).map(same));
  /** Another list begins below this line, and it is not the one that was already read. */
  const other = (from: number) => { const next = lines.slice(from, from + 4).filter(n => hasAmount(n.text)), have = seen(); return next.length > 1 && next.filter(n => !have.has(same(n.text))).length > 1; };
  /** How a heading without a colon was written: when nothing follows it, it was one more thing in the list. */
  const written = new Map<object, string>();
  const leave = (...many: string[]) => { (found.left ??= []).push(...many); };
  /** Lines of the list that nobody here knows, and where they stood: "עצם מח גדולה", "צבע מאכל". When the method uses them they are things to buy. */
  const maybe: Array<{ part: Found['parts'][number]; at: number; line: string }> = [];
  /** A heading with nothing under it. */
  const empty = (p: Found['parts'][number]) => { const t = written.get(p); if (t) { if (!page || !PART.test(t)) leave(t); found.headed = found.headed?.filter(h => h !== t); } };
  const part = (n: string, guessed = false) => {
    name = n.replace(/\([^)]*\)/g, '').replace(/[:\s]+$/, '').trim();
    if (/^ל(?:תבנית|סיר|מחבת)(?![א-ת])/.test(name)) { found.pan = name.slice(1); name = ''; }
    if (name.length > 45) name = '';
    found.parts.push({ name, lines: [] });
    if (/[^:\s]\s*$/.test(n)) written.set(found.parts.at(-1)!, n);
    if (guessed) (found.headed ??= []).push(n);
  };
  const drop = () => { const p = found.parts.at(-1); if (p && !p.lines.length) { empty(p); found.parts.pop(); } };
  const item = (...many: string[]) => {
    if (!found.parts.length) part(name);
    for (const m of many) {
      // "(3 רולדות חתוכות לכ-30 עוגיות)"
      const makes = page && /^\(.*(?<![א-ת])ל-?כ?-?\s?(\d+) (עוגיות|מנות|סועדים|אנשים|פרוסות|לביבות|קציצות|כדורים|לחמניות|מאפינס)\)$/.exec(m);
      if (makes) { found.servings ||= `${makes[1]} ${makes[2]}`; continue; }
      // A shop repeats the name as a link to its product: "כוס סוכר לבן", "סוכר לבן".
      if (page && !hasAmount(m) && found.parts.at(-1)!.lines.at(-1)?.endsWith(` ${m}`)) continue;
      if (!page || hasAmount(m) || (stockIdOf(m) && m.split(' ').length < (/^(?:מים|שמן)(?![א-ת])/.test(m) ? 12 : 8)) || readIngredient(m).some(i => i.amount) || (FOOD.test(m) && m.replace(/\s*\([^()]*\)/g, '').split(' ').length < 6)) found.parts.at(-1)!.lines.push(m);
      else if (!/^(?:פרסומת|גלריה)/.test(m) && !FOOTER.test(m) && (/[א-ת]{2}/.test(m) || (!hebrew() && /\s/.test(m) && m.split(' ').length < 6))) { maybe.push({ part: found.parts.at(-1)!, at: found.parts.at(-1)!.lines.length, line: m }); leave(m); }
      else if (isFood(m) && m.split(' ').length < 6) leave(m);
    }
  };
  /** What goes on with the last step: "מניחים בקערה.", and in the next line "את כל המצרכים". */
  const add = (more: string) => { const last = found.steps.at(-1)!; if (/(?<![א-ת])(?:של|עם|או|את|על|כל|עד|כדי|לתוך|בתוך)$/.test(last) || (/^(?:\(|ו(?!ניל|ופל|אז)|במהירות|במשך|למשך|למניעת)/.test(more) && !/[.:;!?]$/.test(last))) { found.steps[found.steps.length - 1] = `${last} ${more}`; return; } found.steps[found.steps.length - 1] = `${/^(?:את(?![א-ת])|ב|ל(?!א(?![א-ת])|כן|זכר)|עד(?![א-ת])|עם(?![א-ת])|ש)/.test(more) && !/^בנוסף/.test(more) && more.length < 45 ? last.replace(/\.$/, '') : /[.,:;!?]$/.test(last) ? last : `${last}.`} ${more}`; };
  /** "קרם לימון:" among the steps goes with what comes after it. */
  let heading = '';
  const step = (said: string) => {
    // "הכנת המילוי: במחבת-", and in the next line what is done there.
    if (/[-–]$/.test(said) && said.length < 40 && !tells(said)) { heading = said.replace(/\s?[-–]$/, ''); return; }
    // "אפיה 170 מעלות עד הזהבה"
    const line = page ? said.replace(/^אפיי?ה (?:ב-?\s?)?(?:חום (?:של )?)?(?=(?:1[2-9]|2[0-5])\d(?!\d))/, 'אופים ב-') : baking(said);
    const t = heading ? `${heading} ${line}` : line;
    heading = '';
    // Remarks belong to what was said before them.
    // "אני לא יודעת למה…": the writer about themselves.
    const story = page && found.steps.length > 1 && !opensWithVerb(line) && /(?<![א-ת])(?:אני|אנחנו|לי|שלי)(?![א-ת])/.test(line.slice(0, 30));
    const told = (!story && (tells(line) || tells(t))) || (/^[a-z]/i.test(t) && !hebrew());
    if (told) {
      // "קיפולים (שעה)" is of what comes after it.
      const stage = found.steps.length && loose.length && STAGE.test(loose.at(-1)!) ? `${loose.pop()!}: ` : '';
      if (found.steps.length) for (const more of loose) add(more);
      found.steps.push(stage + t); idle = 0; loose = []; titles = false;
      return;
    }
    // "ונוסיף למעלה –", and in the next line what: nuts that nobody heard of are a danger.
    if (page && /[:–-]$/.test(found.steps.at(-1) ?? '') && /[א-ת]{2}/.test(t) && !FOOTER.test(t)) { found.steps[found.steps.length - 1] += ` ${t}`; return; }
    if (page) {
      // A long line is a part of what was told; two short ones are the next thing on the page.
      const long = (t.length > 45 && /[א-ת]/.test(t)) || SAYS.test(t);
      if (FOOTER.test(t) && t.length < 60 && found.steps.length > 1) { mode = 'done'; return; }
      // "30-40 דקות.", alone in its line, is the time of what was just said.
      const timed = t.length < 30 && durationsIn(t).length > 0 && !/[א-ת]{2}/.test(t.replace(/(?<![א-ת])(?:או|עד|בין|עוד|בערך|לערך|במשך|למשך|דקות|דק|דקה|שעה|שעות|שעתיים|חצי|וחצי|רבע|ורבע|שלושת|רבעי)(?![א-ת])/g, ' '));
      // "את הקולורבי", "אח״כ את הבטטה": what goes in next, and who reads knows what to do with it.
      if (found.steps.length && t.length < 60 && /^(?:(?:אח״כ|ו?אחר כך|ואז|ו?לבסוף|ולאחר מכן),? )?ו?את ה?[א-ת]{3,}/.test(t)) { add([...loose, t].join(' ')); loose = []; idle = 0; return; }
      if (!(found.steps.length && timed)) { if (/[א-ת]{2}.*\s.*[א-ת]{2}/.test(t) && !FOOTER.test(t)) loose.push(t); }
      else { add([...loose, t].join(' ')); loose = []; return; }
      idle += long ? 0.7 : 1;
      // Two titles one after the other are of something else: "חדשות היום", "עוד כתבה".
      const title = t.length < 30 && !/[\d.,:;!]/.test(t) && !SAYS.test(t);
      if (idle >= 2 && found.steps.length > 1 && ((title && titles) || !goesOn())) mode = 'done';
      titles = title;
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
    // "3 כוסות (20 יחידות) תמרים": what stands in brackets, or far behind another amount, is of the thing that is bought.
    const plain = opensWithQuantity(l.text) ? l.text.replace(/\([^()]*\)/g, ' ') : l.text, serves = (l.text.length < 80 && SERVES.exec(plain)) || /^(?:כמות|מספר ה?מנות|מנות)\s*:?\s*(\d+(?:\s*[-–]\s*\d+)?)/.exec(l.text);
    // "2 יחידות חצילים", "4 פרוסות לחם" are things to buy.
    const behind = serves ? plain.slice(serves.index! + serves[0].length).replace(/^[\s,:]+(?:של\s+)?/, '') : '';
    const bought = serves && /^(?:כ?-?\s?)?[\d½¼¾⅓⅔]|^(?:חצי|רבע|כוס|כף|כפית)(?![א-ת])/.test(l.text) && (serves.index! > 0 ? !/^כ?-?\s?$/.test(plain.slice(0, serves.index!)) && hasAmount(l.text) : /^(?:יחידות|חתיכות|פרוסות|כוסות|כדורים|עוגיות|לחמניות|פיתות|חלות)$/.test(serves[2] ?? '') && behind !== '' && !/^[בל]/.test(behind) && isFood(behind));
    if (serves && !bought && !isCups(l.text) && !found.servings && !opensWithVerb(l.text)) { found.servings = `${serves[1]} ${serves[2] ?? 'מנות'}`; return !hasAmount(afterColon(l.text)); }
    return Boolean(minutes);
  };

  for (const [k, l] of lines.entries()) {
    now = k;
    // Who took the picture, behind what the cook has to do. A line that is only a picture's comes twice.
    if (page && !l.text.includes('|')) l.text = l.text.replace(/(?<=.{25})[\s(]*צילו(?:ם|מים)(?: [א-ת]+){0,2}\s*:.*$/, '');
    const t = l.text;
    if (page && (/\d{1,2}[./]\d{1,2}[./]\d{2}/.test(t) || /\?$|^(?:כך|ככה|איך|למה|האם|יכול לעניין)(?![א-ת])/.test(t)) && !isHeading(l, STEPS) && !/^(?:אז )?מה צריך\s*\?$/.test(t)) { if (mode === 'items' && t.length < 80 && isFood(t.replace(/\?$/, ''))) leave(t); continue; }
    if (page && NUTRITION.test(t)) { if (mode === 'steps' && found.steps.length) mode = 'done'; continue; }
    if (page && AD.test(t) && !opensWithQuantity(t)) continue;
    if (SOCIAL.test(t) && !opensWithQuantity(t) && !(mode === 'steps' && opensWithVerb(t))) continue;
    if (mode === 'done') { if (found.steps.length || !isHeading(l, STEPS)) { if (found.steps.length && isHeading(l, ITEMS) && other(k + 1)) found.another = true; continue; } }
    const amounts = (from: number) => lines.slice(k + from, k + from + 3).filter(n => hasAmount(n.text)).length >= 2;
    // "מילוי", "מרק", "גנאש שוקולד": the name of a part, when amounts follow it.
    const worded = PART_WORD.test(t) && !l.bullet && t.split(' ').length < 5 && !/[\d:]/.test(t) && !tells(t);
    // "בצק עלים" and "קצפת" may as well be bought, unless the line stands apart from the list: then it is a name, and the reader is asked.
    const after = lines[k + 1], stands = Boolean(after && ((l.apart && !after.apart) || (after.bullet && !l.bullet) || (after.numbered && !l.numbered)));
    const named = worded && (MADE_HERE.test(t) || !isFood(t) || (mode === 'steps' ? !stockIdOf(t) : stands));
    if (mode === 'steps' && found.steps.length) {
      // The list of the next part, after the method of the one before: "לציפוי:", "מצרכים לקרם". A plain "מצרכים" is of another recipe.
      const list = isHeading(l, ITEMS), before = lines[k - 1]?.text ?? '';
      // "2. צלי עם ירקות", and then its own list.
      const second = list && lines[k - 1]?.numbered && !tells(before);
      const next = second ? undefined : list ? [t.replace(ITEMS, '').trim(), before].find(n => PART.test(n)) : (((t.endsWith(':') || PART.test(t)) && (!opensWithVerb(t) || t.endsWith(':'))) || named) && t.length < 40 ? t : undefined;
      // "לירקות", and below it "טבעות בצל", "2 עגבניות", "פלפלים חריפים": a list with few numbers.
      const few = page && next === t && PART.test(t) && t.split(' ').length < 4 && !tells(t) && (() => { const n = lines.slice(k + 1, k + 5); return n.length === 4 && n.every(x => x.text.length < 70 && !x.numbered && !tells(x.text) && !/[.:!?]$/.test(x.text)) && n.some(x => hasAmount(x.text)) && n.filter(x => hasAmount(x.text) || isFood(x.text) || isOneOf(x.text)).length > 1; })();
      if (next && (few || amounts(1))) { if (found.steps.at(-1) === next) found.steps.pop(); part(next.replace(/^[\s:–-]+/, ''), next === t && named && !PART.test(t)); mode = 'items'; continue; }
      if (list && amounts(1)) { found.another ||= other(k + 1); mode = 'done'; continue; }
      // A list without any heading, after the method: of another recipe on the page.
      if (hasAmount(t) && !tells(t) && !before.endsWith(':') && amounts(0) && amounts(1) && !tells(lines[k + 1]?.text ?? '')) { if (found.steps.at(-1)?.endsWith(` ${before}`)) found.steps[found.steps.length - 1] = found.steps.at(-1)!.slice(0, -before.length - 1); found.another ||= other(k); mode = 'done'; continue; }
    }
    if (isHeading(l, ITEMS) && mode !== 'steps') {
      const rest = afterColon(t);
      const label = t.replace(ITEMS, '').replace(/:.*$/, '').trim();
      facts({ ...l, text: label });
      if (mode === 'top' && found.parts.length) { found.parts = []; }
      const serves = /^[(\s]*(?:ל|עבור |בשביל )?-?\s?(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?)\s+([א-ת]+)/.exec(label);
      if (serves && !found.servings) found.servings = `${serves[1]} ${serves[2]}`;
      part(/^ל[א-ת]/.test(label) && !SERVES.test(label) ? label : '');
      // "החומרים: ל-15 לביבות. כל לביבה…"
      const many = /^ל-?\s?(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)? (?!גרם|מ״ל|ק״ג|כוס|כפ|כף)[א-ת]{3,})(?:[.,] .*)?\.?$/.exec(rest);
      if (many) found.servings ||= many[1]!;
      else if (rest) item(...splitItems(rest));
      mode = 'items';
      continue;
    }
    // The story stood between the list and "אופן ההכנה".
    if (page && isHeading(l, STEPS) && mode === 'steps' && !headed && found.steps.length < 3) { found.steps = []; loose = []; }
    if (isHeading(l, STEPS) && (mode !== 'steps' || !found.steps.length)) {
      const rest = afterColon(t);
      // "הרכבה: 2 חבילות בישקוטים, כוס אספרסו": of what, and not how.
      if (mode === 'items' && splitItems(rest).filter(opensWithQuantity).length > 1 && !tells(rest)) { part(t.slice(0, t.indexOf(':'))); item(...splitItems(rest)); continue; }
      headed = true;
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
      const several = splitItems(t).filter(opensWithQuantity).length > 2;
      const size = t.replace(/\s*\([^()]*\)?/g, '').length;
      if (hasAmount(t) && (size < 70 || several) && next && !told && (several || near.some(n => hasAmount(n.text)) || (opensWithQuantity(t) && readIngredient(next.text).some(i => i.check)))) { mode = 'items'; if (prelude.at(-1)?.endsWith(':')) name = prelude.at(-1)!.slice(0, -1);
        // "קופסת תירס" at the top of the list has no number to know it by.
        const food = (e: string) => (FOOD.test(e) && e.split(' ').length < 6) || (e.split(' ').length < 5 && (stockIdOf(e) !== null || (goodOf(e)?.department ?? 'other') !== 'other') && !/[!?.:]$/.test(e));
        const early = prelude.slice(title ? 0 : titled); while (early.length && !food(early[0]!)) early.shift();
        // "בצק", under the name of the dish.
        const heads = !page && prelude.length > (title ? 0 : titled) && NAME_ONLY.test(prelude.at(-1)!) ? prelude.at(-1)! : '';
        // "עלי לזניה (אין צורך לבשל)", right before the first amount: too long to be sure of.
        const sure = new Set(early), unsure = prelude.slice(title ? 0 : titled).filter((e, n, all) => e !== heads && !HELLO.test(e) && !sure.has(e) && !/[!?:]$/.test(e) && !tells(e) && (e.split(' ').length < 25 && isFood(e) || (n === all.length - 1 && e.split(' ').length < 4 && !/\d/.test(e))));
        if (!page) leave(...unsure);
        if (heads) { early.pop(); if (early.length) item(...early.filter(e => !e.endsWith(':'))); early.length = 0; part(heads, true); }
        if (page) { const last = early.findLastIndex(e => !food(e)); leave(...early.slice(last + 1)); early.length = 0; }
        item(...early.filter(e => !e.endsWith(':')), ...(several ? splitItems(t) : [t])); continue; }
      const topic = !found.title && about(t);
      if (topic) { found.title = cleanTitle(topic); titled = prelude.length + 1; }
      else if (!found.title && /\p{L}{2}/u.test(t) && !t.endsWith(':') && !HELLO.test(t)) { found.title = cleanTitle(t.split(/(?<=[.!?])\s/)[0]!); titled = prelude.length + 1; }
      prelude.push(t);
      continue;
    }
    if (mode === 'items') {
      l.text = unpraised(l.text);
      const t = l.text, before = lines[k - 1]?.text ?? '';
      // "זמן הכנה", and in the next line "1 שעה ו-30 דקות". "כמות", and then "6 פנקייקים".
      if (/^ה?זמן/.test(before) && durationsIn(t).length) { found.minutes ||= minutesIn(t); continue; }
      const yields = /^(?:ל|(?:כמה )?(?:יוצא(?:ים|ות)?|מתקבל(?:ים|ות)?)\s*:?\s*)-?\s?(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)? (?!גרם|מ״ל|ק״ג|כוס|כפ|כף)[א-ת]{3,})\s*(?::?$|[.,] )/.exec(t);
      if (yields) { found.servings ||= yields[1]!; continue; }
      if (/^(?:כמות|מספר מנות|מנות)\s*:?$/.test(before) && /^\d+(?:\s*[-–]\s*\d+)? [א-ת]+$/.test(t)) { found.servings ||= t; continue; }
      if (/^(?:כמות|מספר מנות|מנות|ה?זמן ה?הכנה)\s*:?$/.test(t)) continue;
      if (/^ל(?:הגשה|קישוט|עיטור|פיזור)\s*:?$/.test(t)) { part(t); continue; }
      // "לשמן אדום:" is no order to oil something, when amounts follow it.
      // "בסיום מוסיפים", and then what is added.
      // "שעועית - כוס וחצי - שהושרתה לפחות 12 שעות…": its amount stands at the head of a long line.
      const quantity = hasAmount(t) || (t.length > 60 && /^[^\d:–-]{2,30} [–-] /.test(t) && hasAmount(t.split(/ [–-] |\s*\(/).slice(0, 2).join(' - '))), last = /^(?:ב?סוף|בסיום|לסיום|בהמשך|אחר כך)(?![א-ת])/.test(t) && t.split(' ').length < 5, head = (last || (PART.test(t) && t.split(' ').length < 4) || (!l.bullet && !/\d/.test(t) && t.split(' ').length < 8 && (/^ל(?:בסיס|קרם|מילוי|מלית|ציפוי|בצק|רוטב|שכב[הת]|בלילה)(?![א-ת])/.test(t) || /^ה?מתכון ל[א-ת]{2}/.test(t))) || named || (t.endsWith(':') && t.length < 40)) && (amounts(1) || (!page && named && NAME_ONLY.test(t) && after !== undefined && !isHeading(after, STEPS) && !tells(after.text))), inline = /^([^:\d]{2,30}):\s*(.*\d.*)$/.exec(t);
      // The table of calories, or the other recipes of the site, between the list and the method.
      if (page && !quantity && /^ה?(?:ערכים ה?תזונתיים|ערך ה?תזונתי|(?:ה?מתכונים|ה?כתבות) (?:נוספים|דומים|חדשים|הכי|ה?נצפים))(?![א-ת])/.test(t)) { mode = 'done'; continue; }
      if (DONE.test(t) && !quantity) { if (amounts(1) && !headed && !lines.slice(k + 1, k + 4).some(n => isHeading(n, STEPS))) leave(t); else mode = 'done'; continue; }
      // "לקישוט– פטרוזיליה/ כוסברה"
      const top = /^(ל(?:הגשה|קישוט|עיטור|פיזור))\s?[–-]\s?(?=[א-ת]{2})(?!.*[\d:])(.{2,60})$/.exec(t);
      if (top && !tells(top[2]!)) { item(`${top[1]}: ${top[2]}`); continue; }
      // "לציפוי: קקאו איכותי": a name and the only thing in it.
      const only = /^([^:\d]{2,30}):\s*([^\s\d][^\d]*)$/.exec(t);
      if (only && !l.numbered && (PART.test(only[1]!) || PART_WORD.test(only[1]!)) && !tells(only[2]!) && t.length < 80) { if (amounts(1)) { drop(); part(`${only[1]!}:`); item(...splitItems(only[2]!)); } else item(t); continue; }
      if (!page && (baking(t) !== t || /^(?:את )?הכו?ל (?:[לב][א-ת]{2}|ביחד|יחד)/.test(t))) { mode = 'steps'; step(baking(t) !== t || tells(t) ? t : `מערבבים ${t}`); continue; }
      // "המתכון:", after the list, is how it is made.
      if (/^ה?מתכון\s*:?$/.test(t) && !amounts(1) && lines[k + 1] && tells(lines[k + 1]!.text)) { mode = 'steps'; continue; }
      // "זמן הכנה: 2 שעות"
      if (TIME_LINE.test(t) && t.length < 60 && !quantity && facts(l)) continue;
      // "15 מ״ל ויסקי. מוסיפים קרח ומערבבים": the last of the list, and what to do, in one line.
      const end = quantity ? /^(.{6,}?)\.\s+(?=([א-ת]+))/.exec(t) : null;
      if (end && verbOf(end[2]!)) { item(end[1]!); mode = 'steps'; step(t.slice(end[0].length)); continue; }
      if (last && head) { drop(); part(t); continue; }
      const listed = found.parts.reduce((n, p) => n + p.lines.length, 0) > 1, short = t.replace(/\s*\([^)]*\)/g, '');
      if (!page && !quantity && !head && listed && tells(t) && (t.length > 25 || /[.!]$/.test(t))) { mode = 'steps'; step(t); continue; }
      if (!quantity && !head && (((l.numbered || listed || t.length > 25) && (opensWithVerb(t) || (l.numbered && tells(t)))) || (t.length > 45 && ordersIn(t) > 1))) { mode = 'steps'; step(t); continue; }
      if (!quantity && (t.endsWith(':') || head || (PART.test(t) && !l.bullet && short.split(' ').length <= 3))) { facts(l); drop(); part(SERVES.test(t) ? '' : t, named && !PART.test(t) && !t.endsWith(':')); continue; }
      // "ביצים: 4 מופרדות", "מים פושרים: כ-2 כוסות (לפי הצורך)": one thing, and not a part with its list.
      if (inline && !PART.test(t) && !PART_WORD.test(t) && takeQuantity(inline[2]!)?.counted && (stockIdOf(inline[1]!) || /^(?:[,(]|$)/.test(takeQuantity(inline[2]!)!.rest)) && splitItems(inline[2]!).filter(opensWithQuantity).length < 2 && !stockIdOf(takeQuantity(inline[2]!)?.rest.replace(/\([^()]*\)/g, '') ?? '')) { item(t); continue; }
      if (inline && takeQuantity(inline[2]!) && !/^\d/.test(t) && (inline[2]!.includes(',') || !takeQuantity(inline[2]!)!.rest === false)) { part(inline[1]!); item(...splitItems(inline[2]!)); continue; }
      // "גרנולה, נענע, קוקוס מיובש, פירות יער": a list in one line, without any amount.
      const row = page && !quantity && !/[.!?:\d]/.test(t) && !tells(t) ? t.split(/,\s+/) : [];
      if (row.length > 2 && row.every(w => w.split(' ').length < 5) && row.filter(w => isFood(w)).length * 2 >= row.length) { found.parts.at(-1)?.lines.push(...row); continue; }
      // A long remark in the middle of the list.
      if (!quantity && t.length > 60 && !/\d/.test(t) && readIngredient(t).filter(i => i.amount !== null && !i.check).length < 2) { if (!page || (!FOOTER.test(t) && t.length < 160 && found.parts.some(p => p.lines.length))) leave(t); continue; }
      item(...(t.length > 80 && /[,;]/.test(t) ? splitItems(t) : [t]));
      continue;
    }
    if (mode === 'steps') {
      if (found.steps.length && (DONE.test(t) || AFTER.test(t))) { mode = 'done'; continue; }
      const wish = t.search(page ? /בתי?אבון/ : /(?<![א-ת])(?:בתי?אבון|בהצלחה|חג שמח|שבת שלום)/);
      if (wish > 0) { step(t.slice(0, wish).replace(/[\s,–-]+$/, '')); mode = 'done'; continue; }
      if (isHeading(l, STEPS) && found.steps.length && t.length < 40 && !tells(t)) { const of = t.replace(/^אופן\s+/, '').replace(/[:\s]+$/, ''); heading = /^הכנת /.test(of) ? `${of}:` : ''; continue; }
      if (/^יום (?:\d|ראשון|שני|שלישי)$/.test(t)) { heading = `${t}:`; continue; }
      if (t.endsWith(':') && t.length < 40 && !tells(t)) { if (!isHeading(l, STEPS)) heading = t; continue; }
      if (facts(l) && !opensWithVerb(t) && t.length < 30) continue;
      step(t);
    }
  }
  // "אפשר להקפיא", behind the last thing to do. What comes after that is of the page.
  const own = (t: string) => !/(?<![א-ת])(?:אני|אנחנו|שלי|שלנו|מכם|אתכם)(?![א-ת])/.test(t), last = loose.slice(0, 7).findLastIndex((t, k, all) => all.slice(0, k + 1).every(own) && ((SAYS.test(t) && all.slice(0, k).every(x => SAYS.test(x))) || (durationsIn(t).length > 0 && /אש|להבה|תנור|מבושל|בישול|להתבשל|אפי/.test(t))));
  if (found.steps.length) for (const more of loose.slice(0, last + 1)) add(more);
  for (const { part: p, at, line } of maybe.reverse()) if (p.lines.length && isUsed(line, found.steps)) { p.lines.splice(at, 0, line.replace(/\s*[–-]\s*ראו? .*$/, '').replace(ASIDE, '')); found.left!.splice(found.left!.lastIndexOf(line), 1); }
  if (!found.left?.length) delete found.left;
  found.parts = found.parts.filter(p => { if (!p.lines.length) empty(p); return p.lines.length; });
  // The page holds everything twice, once for phones.
  // But the same lines under two names, "לבצק" and "למילוי", are of two things.
  const twice = (n: number) => found.parts.slice(0, n).every((p, k) => { const [a, b] = [p.name, found.parts[n + k]!.name].map(x => same(x)); return !a || !b || a === b || a!.includes(b!) || b!.includes(a!); });
  const half = found.parts.length / 2, lined = (from: number, to?: number) => JSON.stringify(found.parts.slice(from, to).map(p => p.lines));
  const firsts = () => { found.steps = found.steps.filter((s, k, all) => all.findIndex(x => x.slice(0, 60) === s.slice(0, 60)) === k); };
  // Or once above the story and once below it, and not letter by letter the same.
  for (let n = 1; n * 2 <= found.parts.length; n++) {
    const one = found.parts.slice(0, n).map(p => p.lines), two = found.parts.slice(n, n * 2).map(p => p.lines);
    const more = two.map((lines, k) => lines.filter(l => !one[k]!.some(x => alike(x, l))));
    if (one.flat().length > 2 && twice(n) && one.every((lines, k) => lines.filter(l => two[k]!.some(x => alike(x, l))).length >= lines.length - (lines.length > 5 ? 1 : 0))) { if (more.flat().length) (found.left ??= []).push(...more.flat()); found.parts.splice(n, n); firsts(); n = 0; }
  }
  if (half >= 1 && found.parts.length === half * 2 && lined(0, half) === lined(half) && twice(half)) { found.parts = found.parts.slice(0, half); firsts(); }
  found.steps = found.steps.length === 1 ? splitSteps(found.steps[0]!) : found.steps;
  return found.parts.reduce((n, p) => n + p.lines.length, 0) >= 2 ? found : null;
}

/** A whole method in one paragraph: by its own numbers, or else sentence by sentence. */
export function splitSteps(text: string): string[] {
  const t = tidyText(text).replace(/\[[^\]]*\]/g, ' ').replace(STEPS, '').replace(/^[\s:.–-]+/, '');
  const numbered = t.split(/(?:^|\s)\d{1,2}[.)]\s+(?=\D)/).map(s => s.trim()).filter(Boolean);
  if (numbered.length > 2) return numbered;
  // "א. חותכים. ב. מבשלים."
  const lettered = t.split(/(?:^|\s)[א-י]׳?[.)]\s+(?=[א-ת])/).map(s => s.trim()).filter(Boolean);
  if (lettered.length > 2) return lettered;
  if (t.length < 60) return [t.replace(/^\d{1,2}[.)]\s+/, '')].filter(Boolean);
  const out: string[] = [];
  for (const s of t.split(/(?<=[.!?])\s*(?=[^\d\s.)])/).map(x => x.trim()).filter(Boolean)) {
    if (out.length && (!s.split(/\s+/).slice(0, 5).some(w => verbOf(w)) || out.at(-1)!.length < 12)) out[out.length - 1] += ` ${s}`;
    else out.push(s);
  }
  return out;
}
