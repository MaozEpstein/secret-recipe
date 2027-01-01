import { durationsIn, LENGTH, splitSteps } from './text';
import { taskOf, tidyText, verbOf } from './words';
import { wordsIn } from './places';

/* What a cook reads at the stove: one thing to do, its own time, and how it looks when it is done. */

const MAY = /אפשר|ניתן|מומלץ|כדאי|עדיף/;
/** What a cook may do, or should know. It belongs to the step before it, and its time is not the time of the step. */
const REMARK = /^\*|^(?:(?:ו?בשלב (?:זה|הזה)|לחלופין|לחילופין|אם רוצים|כמובן ש?)[, ]*)?(?:אפשר|ניתן(?! ל(?:מחית|בצק|תערובת|עוג|בשר|דג|סיר|מנה|קרם))|מומלץ|כדאי|עדיף|רצוי|שימו לב|טיפ|הערה|חשוב|אין צורך)(?![א-ת])/;
/** Whether anybody is told to do something in it. */
export const hasOrder = (text: string) => /^[^א-ת]*$/.test(text) || text.split(/\s+/).some((w, k, all) => (verbOf(w) && all[k + 1] !== 'לב') || (k < 5 && taskOf(w) && !MAY.test(all.slice(0, k).join(' '))) || (/^(?:יש|צריך)$/.test(all[k - 1] ?? '') && taskOf(w)));
/** "השקשוקה מוכנה ברגע ש…": when it is done. */
export const READY = /^[^.,]{0,30}(?:מוכן|מוכנה|מוכנים|מוכנות) (?:ברגע ש|כש|כאשר )(.+?)[.\s]*$/;

const sentencesOf = (text: string) => text.split(/(?<=[^\d\s][.!?]\)?)(?<!(?:^|[\s(])[א-ת]\.)\s+|(?<=\d[.!])\s+(?=[א-ת])/).filter(s => /[\p{L}\p{N}]/u.test(s));
export const isRemark = (s: string) => REMARK.test(s);

/* ---------- time ---------- */

/** Not how long the step takes: how often to stir, or how long before something else. */
const OFTEN = new RegExp(String.raw`(?<![א-ת])ו?(?:ב?כל|מדי) (?:כ-?\s?)?(?:${LENGTH})(?![א-ת])|(?:${LENGTH}) (?:מראש|קודם|לפני (?:ה?סוף|סיום|תום))(?![א-ת])|(?<=ל-?כל \d+ ס״מ[^.,]*)(?:${LENGTH})|(?<=(?<![א-ת])(?:לשמור|שומרים|שמרו|נשמר(?:ת|ים|ות)?|מחזיק(?:ה|ים|ות)?) [^.,]*(?<![א-ת])עד (?:כ-?\s?)?)(?:${LENGTH})|(?<=(?:מוציאים|הוציאו)(?:(?! ו?מ[א-ת]+ים )[^.,])*)(?:${LENGTH})(?= לפני)`, 'g');
/** "סך הכול 5 שעות בתנור", after the times of its parts. */
const TOTAL = new RegExp(String.raw`(?:ב?סך הכו?ל|סה״כ) (?:כ-?\s?)?(?:${LENGTH})`, 'g');
const THEN = new RegExp(String.raw`(?<=^|[.!] )((?:לאחר|אחרי|כעבור) (?:כ-?\s?)?(?:${LENGTH})) (?=(ל[א-ת]{3,}) )`, 'g');
/** A time that stands in brackets with nothing else: "(כשעה)". */
const ALONE = new RegExp(String.raw`\(\s*((?:במשך |בערך |עוד )*(?:כ\s?-?\s?)?(?:${LENGTH})(?: (?:נוספות|נוספים|נוספת|בערך|לערך|מכל צד|לכל צד|בלבד))*)[.\s]*\)`, 'g');
const TWICE = new RegExp(String.raw`(?:${LENGTH})(?: [^.,\d]{0,20})? ועוד (?:כ\s?-?\s?)?(?:${LENGTH})(?! (?:נוספ|מכל))`);
/** The time to wait, of those that a text has. Empty when none of them is surely that. */
export function timeOf(text: string): string {
  const all = sentencesOf(text), told = all.filter(s => !isRemark(s) && !/^ו?(?:אם|במידה)(?![א-ת])/.test(s));
  // "10 דקות ועוד 20 דקות" at another heat are two times, and no one timer is right for them.
  if (TWICE.test(told.join(' '))) return '';
  const clean = (told.some(hasOrder) ? told : all).join(' ').replace(ALONE, ' $1 ').replace(OFTEN, ' ');
  // "לאחר 10 דקות הופכים": a moment on the way, when there is also a whole time.
  const whole = clean.replace(new RegExp(String.raw`(?<![א-ת])(?:לאחר|אחרי|כעבור) (?:כ-?\s?)?(?:${LENGTH})`, 'g'), ' ').replace(AFTER_IT, ' ');
  const longest = longestIn;
  return longest(whole.replace(TOTAL, ' ')) || longest(whole) || longest(clean);
}
/** "לאחר לישה של 10 דקות": a time that has passed by then. */
const AFTER_IT = new RegExp(String.raw`(?<![א-ת])(?:לאחר|אחרי) [א-ת]+ (?:[א-ת]+ )?של (?:כ-?\s?)?(?:${LENGTH})`, 'g');
const longestIn = (t: string) => durationsIn(t).filter(d => d.to >= 1).sort((a, b) => b.to - a.to)[0]?.said ?? '';
/** "לאחר חצי שעה מוציאים": that half hour was the timer of the step before it. */
export const onlyAfter = (text: string) => !longestIn(text.replace(ALONE, ' $1 ').replace(new RegExp(String.raw`(?<![א-ת])(?:לאחר|אחרי|כעבור|בתום|בסוף) (?:כ-?\s?)?(?:${LENGTH})`, 'g'), ' ').replace(AFTER_IT, ' '));

/* ---------- as people write to each other ---------- */

/** An infinitive that only says what for, or what happens by itself: "לתת לבצק לנוח", "להניח בתבנית להתפיח". */
const BY_ITSELF = /^ל(?:נוח|תפוח|הת[א-ת]+|הזהיב|השחים|היספג)$/, LEADS = /^ו?ל(?:תת|התחיל|המשיך|השאיר|הביא|השתמש|נסות|הקפיד|דאוג|חזור|הכין)$/;
/** "לערבב שמן ופפריקה ולמרוח על העוף" → "לערבב שמן ופפריקה ומורחים על העוף": its first word becomes the verb of the step, and the others go with it. */
function asOrders(s: string): string {
  const words = s.split(/\s+/), bare = (w = '') => w.replace(/[^א-ת]/g, '');
  if (!taskOf(words[0]!) && words[0] !== 'לשים' && !/(?:^|[.!] )(?:לאחר|אחרי|כעבור) [^,.]{2,20}, ל[א-ת]{3,} /.test(s)) return s;
  const loose = !/[.,;:!?](?=\s)/.test(s);
  let free = true, leads = LEADS.test(bare(words[0]));
  return words.map((w, k) => {
    if (!k) return w;
    const before = words[k - 1]!;
    if (/[.,;:!?]$/.test(before)) { free = true; leads = false; }
    if (/^(?:לא|ולא|בלי|מבלי|כדי|אפשר|ניתן|כדאי|מומלץ|עדיף|יש|צריך)$/.test(before)) free = false;
    const [, and = '', to = '', end = ''] = /^(ו?)(ל[א-ת]+)([^א-ת]*)$/.exec(w) ?? [], order = to === 'לשים' ? 'שמים' : taskOf(to);
    if (!order) return w;
    const joined = and || /[.,;:!?]$|^ו?אז$/.test(before);
    if (!free || (!joined && (!loose || leads || BY_ITSELF.test(to) || taskOf(before) || taskOf(before.slice(1))))) { free = false; return w; }
    leads = LEADS.test(to);
    return `${joined || /^(?:מידי|מדי) פעם$/.test(`${words[k - 2]} ${before}`) ? '' : '\0'}${and}${order}${end}`;
  }).join(' ').replace(/ \0/g, ', ');
}
/** The verb behind it is no new order: "עד שהשוליים מזהיבים", "או מעבירים", "מדי פעם מערבבים". */
const MIDDLE = /(?:(?<![א-ת])(?:או|לא|תוך|תוך כדי|כלומר|מידי פעם|מדי פעם|לפעמים|[-–]|ו?אז|ו?אחר כך|ו?לאחר מכן|ו?אחרי זה|כאילו(?: עכשיו)?|ו?(?:בעזרת|באמצעות|עם) [א-ת]+)|(?<![א-ת])(?:(?:עד|אחרי|לאחר|לפני|ברגע|כדי|כך) ש|כש)[א-ת]+(?: ה[א-ת]+)?)$/;
/** A whole method without one full stop: a new sentence begins at each order. */
function withStops(s: string): string {
  if (s.length < 60 || /[.,;:!?](?=\s)/.test(s) || s.split(' ').filter(w => verbOf(w)).length < 3) return s;
  return s.replace(/(?<=\S{2} \S+)\s+(?=(?:(?:ו?אז|ו?אחר כך|ו?לאחר מכן|ו?אחרי זה) )?([א-ת]+))/g, (all, w: string, at: number) => (((verbOf(w) && !w.startsWith('ו')) || /^(?:עדיף|מומלץ|אפשר|כדאי)$/.test(w)) && !MIDDLE.test(s.slice(0, at)) ? '. ' : all));
}
/** "לשים את העוף בתבנית" is to put, where the others are written that way too. Dough is kneaded. */
const puts = (s: string, others: boolean) => ((others || /^לשים (?:את )?(?:הכו?ל|[א-ת]+) ב(?:סיר|תבנית|מחבת|כוס|צלחת)/.test(s)) && !/בצק|לוש|היטב|^לשים (?:במשך |כ-?)?\d/.test(s) ? s.replace(/^לשים(?= )/, 'שמים') : s);

/* ---------- where one step ends ---------- */

/** Longer than this is hard to follow with a pan in the hand. */
const LONG = 220;
const opens = (s: string) => { const w = s.split(/\s+/); return !isRemark(s) && !/^(?:ו?אם|או)(?![א-ת])/.test(s) && (w.slice(0, 5).some(x => verbOf(x)) || Boolean(taskOf(w[0] ?? '')) || /^[^.,;:]{2,40}:/.test(s)) && hasOrder(s); };
/** "מטגנים 5 דקות, מוסיפים מים ומבשלים 20 דקות": each of them needs a timer. */
function clausesOf(s: string): string[] {
  for (const m of s.matchAll(/,\s+(?=([א-ת]+))|\s+ו?(?:אז|לאחר מכן|אחר כך),?\s+(?=([א-ת]+))/g)) {
    if (!verbOf(m[1] ?? m[2] ?? '') || /^ו/.test(m[1] ?? '')) continue;
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
    if (before.length < 20 || (before.match(/\(/g) ?? []).length !== (before.match(/\)/g) ?? []).length || !hasOrder(before)) continue;
    if ((timeOf(before) && timeOf(after)) || (s.length > LONG && before.length > 80 && after.length > 50)) return [`${before}.`, ...clausesOf(after)];
  }
  return [s];
}

/** Long enough to leave the kitchen: that is never the time of "מסננים את התירס" before it. */
const waits = (s: string) => durationsIn(timeOf(s)).some(d => d.to >= 20);
/** One paragraph with several things to do becomes several steps, so that each has a time of its own. Nothing is left out. */
export function splitLong(text: string): string[] {
  if (!/[א-ת]/.test(text)) return [text];
  const all = sentencesOf(text).flatMap(s => (isRemark(s) ? [s] : clausesOf(s))), out: string[] = [];
  let now = '';
  for (const s of all) {
    const timed = timeOf(s) !== '', before = now ? timeOf(now) !== '' : false, rest = all.slice(all.indexOf(s)).join(' ');
    const cut = now && opens(s) && hasOrder(now) && (
      // A small heading in the middle: "להכנת הרוטב: …"
      (now.length > 30 && /^(?:ל?הכנת|ל[א-ת]{3,}|ה[א-ת]{3,}) ?[^.,;:]{0,30}:\s+\S/.test(s))
      || (before && timeOf(rest) !== '') || (timed && now.length >= (waits(s) ? 20 : 40)) || (now.length >= 70 && now.length + s.length > LONG));
    if (cut) { out.push(now); now = s; } else now = now ? `${now} ${s}` : s;
  }
  return now ? [...out, now] : out;
}

/** Who took the picture and where to look for more is not a thing to do. */
const CREDIT = /^(?:מקור|קרדיט|צילום|צילומים|באדיבות|לעוד מתכונים|למתכונים נוספים|עקבו|הירשמו|תייגו|המתכון (?:פורסם|באדיבות|לקוח))(?![א-ת])/;

/** The steps as they were written → one thing to do in each. `left` is what was not for the cook, to be told to the reader. */
export function stepsOf(written: string[]): { steps: string[]; left: string[] } {
  const left: string[] = [];
  const clean = (raw: string) => tidyText(tidyText(raw).replace(/\[\s*\/?\s*caption[^\]]*\]/g, ' ').replace(/[,\s]*בתי?אבון!*/g, '').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/[|#]/g, ' ')
    .replace(/\p{Extended_Pictographic}\ufe0f?/gu, '')
    // "במקרר.מוציאים", "העוגה:טובלים"
    .replace(/(?<=[א-ת]{2}[׳)]?|\d{2})([.:;!?])(?=[א-ת]{2})/g, '$1 ').replace(/\s+/g, ' '))
    .replace(/(?<![א-ת])ו(?=\d)/g, 'ו-')
    // "יש לערבב ולאפות" is "לערבב ולאפות".
    .replace(/((?:^|[.:;]\s)(?:ב[א-ת]+ (?:[א-ת]+ )?)?)יש (?=(ל[א-ת]+))/g, (all: string, before: string, next: string) => (taskOf(next) ? before : all))
    // "אחרי שעה ורבע להוריד את המכסה": when, and then what.
    .replace(THEN, (all: string, when: string, next: string) => (next !== 'לשים' && taskOf(next) ? `${when}, ` : all))
    // "1. " before it and the number of the next one behind it.
    .replace(/^(?:\d{1,2}[.)]\s*|[א-י]׳?[.)]\s+)(?=[^\d\s])/, '').replace(/([.!])\s*\d{1,2}\.$/, '$1').trim();
  const lines = written.length === 1 ? splitSteps(written[0]!) : written.flatMap(s => (/(?:^|\s)1[.)]\s.*\s2[.)]\s.*\s3[.)]\s/.test(s) ? splitSteps(s) : [s]));
  const whole = lines.map(clean).filter(s => /\p{L}/u.test(s)).reduce<string[]>((all, s, k) => {
    // The story before the method, in one paragraph with it.
    const at = k ? null : /(?:אופן|דרך) ה?הכנה\s*:?\s*(?=[א-ת])/.exec(s);
    if (at && at.index > 40) { left.push(s.slice(0, at.index).trim()); s = s.slice(at.index + at[0].length); }
    const said = sentencesOf(s), kept = said.filter(x => !CREDIT.test(x));
    const tips = s.search(/(?<=[.!] )(?:טיפים|הערות|דגשים)(?![א-ת])/);
    if (tips > 40) { left.push(s.slice(tips)); s = s.slice(0, tips).trim(); }
    else if (kept.length < said.length) { left.push(...said.filter(x => CREDIT.test(x))); s = kept.join(' '); }
    if (!s) return all;
    // "ממהרים? אפשר להשתמש בשימורים": advice for somebody else's kitchen.
    if (all.length > 1 && /^[^.,!?]{2,30}\?\s+\S/.test(s)) { left.push(s); return all; }
    // "הפפריקה. קחו…", after the dish was served: a word about something in it.
    const [title = '', ...more] = sentencesOf(s);
    if (more.length && title.length < 25 && !hasOrder(title) && all.some(x => /^(?:לה)?מ?גישים|הגישו/.test(x))) { left.push(s); return all; }
    const last = all.at(-1);
    // "להכנת הרוטב: מחממים", and in the next line what.
    if (last && verbOf(/(?:^|:\s)([א-ת]+)$/.exec(last)?.[1] ?? '') && !hasOrder(s.split(/\s+/).slice(0, 2).join(' '))) all[all.length - 1] += ` ${s}`;
    // Remarks belong to what was said before them.
    else if (last && /[א-ת]/.test(s) && !READY.test(s) && (isRemark(s) || (!hasOrder(s) && s.length >= 40))) all[all.length - 1] += `${/[.!?:]$/.test(last) ? '' : '.'} ${s.replace(/^\*\s*/, '')}`;
    else all.push(s);
    return all;
  }, []);
  const infinitives = whole.filter(s => !s.startsWith('לשים ') && taskOf(s.split(' ')[0]!)).length > 1;
  // Some pages tell all of it twice, the second time beside pictures.
  const key = (s: string) => s.replace(/[^א-ת]/g, ''), twice = whole.flatMap((s, k) => (key(s).length > 20 && whole.slice(0, k).some(x => key(s).endsWith(key(x)) && key(x).length > 20) ? [k] : []));
  const once = twice.length > 3 && twice.length * 2 >= whole.length - twice[0]! ? whole.slice(0, twice[0]) : [...whole];
  // Or in other pieces: most of what follows was already said above it.
  const again = once.findIndex((s, k) => k > 2 && key(s).length > 15 && key(once.slice(0, k).join('')).includes(key(s)) && once.length - k > 3 && once.slice(k).filter(x => key(once.slice(0, k).join('')).includes(key(x).slice(0, 30))).length * 5 >= (once.length - k) * 3);
  if (again > 0) { const before = key(once.slice(0, again).join('')); left.push(...once.slice(again).filter(x => !before.includes(key(x).slice(0, 30)))); once.splice(again); }
  return { steps: once.map(s => puts(withStops(asOrders(s)), infinitives)).flatMap(splitLong), left };
}

/* ---------- the parts of one step ---------- */

const DONE_WHEN = /(?<![א-ת])ו?עד ש(?!מסיי?מי|עה|עתיים|לוש|ני |תי |ש |בע |מונה |ליש )([^.,;()]{3,})/;
const DONE_WORDS: Array<[RegExp, string]> = [
  [/עד ל?(?:הזהבה|זהוב)/, 'הצבע זהוב'], [/עד ל?השחמה/, 'הצבע חום'], [/עד ל?(?:ה?תרככות|ריכוך)/, 'זה רך'], [/עד ל?רתיחה/, 'הנוזל מבעבע'], [/עד ל?(?:המסה|התמוססות)/, 'הכול נמס'],
  [/עד ל?הכפלת ה?נפח/, 'הנפח הוכפל'], [/עד ל?ספיגת ה?נוזלים/, 'הנוזלים נספגו'], [/עד ל?קבלת ([^.,;()]{3,60})/, 'יש $1'], [/until ([^.,;()]{3,70})/, '$1'],
];
/** Up to where the next thing to do begins: "בצק אחיד ומניחים בצד". */
const beforeOrder = (t: string) => { const w = t.trim().split(' '), at = w.findIndex((x, k) => k > 0 && (x === 'ואז' || (x.startsWith('ו') && verbOf(x)))); return w.slice(0, at < 0 ? undefined : at).join(' '); };
const short = (t: string, most = 90) => (t.length <= most ? t : t.slice(0, most).replace(/\s+\S*$/, ''));
export function doneWhenOf(text: string): string {
  const all = sentencesOf(text).filter(s => !isRemark(s) && !/^לא ל/.test(s));
  // What is said together with the time is the end of the step, and not of something on the way.
  const said = [...all.filter(s => timeOf(s)), ...all.reverse()];
  for (const s of said) {
    const m = DONE_WHEN.exec(s);
    if (!m) continue;
    // "עד שהוא מזהיב והופכים": what follows is already the next thing to do.
    const w = m[1]!.replace(/^-/, '').split(/\s+–\s/)[0]!.trim().split(' '), at = w.findIndex((x, k) => k > 0 && (x === 'ואז' || (x.startsWith('ו') && verbOf(x))));
    const first = w.slice(0, at < 0 ? undefined : at).join(' ');
    // "רך, שקוף וזהוב", "חם מאוד, אבל לא רותח": the comma is not its end.
    const more = at < 0 && !/\s–\s/.test(m[1]!) ? /^,\s+((?:אבל לא|אך לא|ולא|בלי|ללא)(?= )[^.,;()]{3,40}|[א-ת]+(?: [א-ת]+)? ו[א-ת]+(?: [א-ת]+)?)(?=[.,;(]|$)/.exec(s.slice(m.index + m[0].length))?.[1] : undefined;
    const time = more !== undefined && durationsIn(more).length > 0;
    return short(more && !time && !more.split(' ').some(x => verbOf(x)) ? `${first}, ${more}` : first);
  }
  for (const s of said) { for (const [form, says] of DONE_WORDS) { const d = form.exec(s); if (d) return says.replace('$1', beforeOrder(d[1] ?? '')); } const r = READY.exec(s); if (r) return short(r[1]!); }
  return '';
}

/** Splits off the command that opens a step. */
export function openStep(whole: string, heading = ''): { verb: string; rest: string; /** Where the verb stands in `rest`, when what is before it only says when. */ skip?: number } {
  const text = whole.replace(/^(?:כעת|עכשיו|לאחר מכן|אחר כך|לבסוף|בינתיים|בשלב זה|לסיום)[,\s]+(?=\S{2})/, '');
  // "להכנת הבצק: בקערה גדולה מערבבים קמח": the verb is looked for behind the small heading.
  const label = heading && text.startsWith(`${heading}: `) ? `${heading}: ` : /^[^.,;:\d]{2,40}:\s+/.exec(text)?.[0];
  if (label && (heading || !label.split(/\s+/).some(w => verbOf(w) ?? taskOf(w)))) {
    const { verb, rest, skip } = openStep(text.slice(label.length));
    if (rest.length > 1) return { verb, rest: `${label}${rest}`, ...(skip && { skip: skip + label.length }) };
  }
  const words = wordsIn(text);
  const firstClause = text.search(/[.,:;]/);
  for (const [k, w] of words.slice(0, 14).entries()) {
    const before = text.slice(0, w.at).trim();
    // "במחבת לחמם שמן" is an order as well, but "אפשר לחמם" is not.
    const verb = verbOf(w.text) ?? (k === 0 || /(?:^|\s)(?:יש|צריך)$/.test(before) || (k < 4 && /^(?:[בל]|את )[^.,;]*$/.test(before) && !MAY.test(before)) ? taskOf(w.text) : null);
    // "שימו לב" is not a thing to put.
    if (!verb || (verb === 'שמים' && words[k + 1]?.text === 'לב')) continue;
    // "כשהג׳לטין ספג את המים והפך לרך": what happens by then, and not what to do.
    if (/^ו/.test(w.text) && /^(?:כש|כאשר |(?:לאחר|אחרי|ברגע) ש)[^,]*$/.test(before)) continue;
    const after = text.slice(w.end).replace(/^[\s,:–-]+/, '').replace(/^\.\s+/, '');
    const inSameClause = firstClause < 0 || w.at < firstClause;
    const opener = /^(?:יש|צריך|כדאי|כעת|עכשיו|לאחר מכן|אחר כך|לבסוף|בינתיים|ואז|אז)$/.test(before);
    // "טועמים, מתקנים תיבול": the first of two is said above, and the second is joined to it.
    const and = /^[,.]/.test(text.slice(w.end)) && verbOf(words[k + 1]?.text ?? '') && !/^ו(?!ו)/.test(after) ? 'ו' : '';
    if (after.length > 1 && (k === 0 || opener)) return { verb, rest: and + after };
    // "בקערה גדולה מערבבים קמח": reads well without its verb. "לאחר שהעוגיות מתקררות שומרים אותן" does not.
    const clause = /(?<![א-ת])(?:ש[א-ת]{2,}|כש[א-ת]{2,}|כאשר)/.test(before.replace(/(?<![א-ת])ש(?:מן|ום|קית|קדים|מנת|וקולד|עה|עתיים|ומשום|ני|תי|לוש|טוח|טוחה)(?![א-ת])/g, ''));
    if (after.length > 1 && inSameClause && !clause && ((k <= 4 && /^[בל]/.test(before)) || (k <= 6 && /^את /.test(before)))) return { verb, rest: `${before} ${after}` };
    // "הרוטב: מוסיפים עגבניות"
    if (after.length > 1 && /^[^.,;:]{2,40}:$/.test(before)) return { verb, rest: `${before} ${after}` };
    return { verb, rest: text, ...(!/[,.;]|^את /.test(before) && { skip: w.at }) };
  }
  if (/^[A-Za-z]+/.test(text)) return { verb: words[0]!.text, rest: text.slice(words[0]!.end).trim() || text };
  // "כבר אפשר לחמם תנור"
  const task = words.map(w => taskOf(w.text)).find(Boolean);
  return { verb: task ?? 'מכינים', rest: text };
}

/** Without what a cook at the stove does not need: sentences that ask for nothing and warn of nothing. */
export function shorten(text: string): string {
  if (text.length <= 110) return text;
  const kept = text.replace(/\s*\([^(){}]*\)/g, m => (/\d|לא חובה|אם |אופציונ|רצוי|בלי|ללא|זהירות|לא ל/.test(m) ? m : '')).split(/(?<=[.!])\s+/)
    .filter((s, k) => k === 0 || /\{|\d/.test(s) || (!isRemark(s) && s.split(/\s+/).some(w => verbOf(w))) || /(?<![א-ת])(?:לא|אסור|להיזהר|להקפיד|בזהירות|בלי|חייב|חשוב)(?![א-ת])/.test(s));
  return kept.join(' ');
}
