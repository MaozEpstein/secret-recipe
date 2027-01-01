import { CATEGORIES, type CategoryId } from '../../theme/categories';
import { amountText, emptyForm, type Form, type FormIngredient, type FormPart, type FormStep, type Problem } from '../form';
import { breaksDiet, DIETS, isDairy, isMeat } from '../diet';
import { lookOf } from '../pantry';
import type { Ingredient, Recipe } from '../recipe';
import { mentions } from '../search';
import { stockIdOf } from '../stock';
import { takeQuantity } from './quantity';
import { goodOf } from '../shopping';
import type { Found } from './found';
import { isOnTop, readIngredient } from './ingredient';
import { oneOf, placer, shortName } from './places';
import { doneWhenOf, hasOrder, isRemark, onlyAfter, openStep, READY, shorten, stepsOf, timeOf } from './steps';
import { cleanTitle, durationsIn, servingsIn } from './text';
import { asCooks, tidyText } from './words';

export interface Imported {
  form: Form;
  /** What was guessed or is missing, for the reader to look at. */
  checks: Problem[];
}

/* ---------- what kind of dish ---------- */

const GUESSES: Array<[CategoryId, string[]]> = [
  ['soups', ['מרק', 'soup']],
  ['drinks', ['משקה', 'שייק', 'לימונדה', 'סמודי', 'סחלב', 'קוקטייל', 'שוקו']],
  ['cakes', ['עוגה', 'עוגת', 'עוגיות', 'עוגיה', 'קינוח', 'בראוניז', 'מאפינס', 'קרמבל', 'מוס', 'גלידה', 'פנקייק', 'פנקייקים', 'וופל', 'סופגניות', 'טירמיסו', 'פבלובה', 'רולדה', 'קאפקייקס', 'פודינג', 'מלבי', 'פנקוטה', 'אלפחורס', 'מקרון', 'מקרונים', 'חיתוכיות', 'טראפלס', 'ארטיק', 'cake', 'cookies']],
  ['breads', ['לחם', 'חלה', 'חלות', 'פיתות', 'פיתה', 'פוקאצ׳ה', 'פוקצ׳ה', 'לחמניות', 'לחמנייה', 'מאפים', 'פיתה', 'באגט', 'בגט', 'בורקס', 'פיצה', 'מאפה', 'ג׳בטה', 'מופלטה', 'סמבוסק', 'סמבוסה', 'bread']],
  ['salads', ['סלט', 'salad']],
  ['spreads', ['ממרח', 'רוטב', 'מטבל', 'ריבה', 'ריבת', 'חרוסת', 'צ׳אטני', 'ויניגרט', 'חמוצים', 'סחוג', 'חומוס', 'פסטו', 'לאבנה', 'sauce']],
];
const FISH = ['דג', 'דגי', 'דגים', 'סלמון', 'דניס', 'לברק', 'אמנון', 'טונה', 'בורי', 'בקלה', 'מוסר', 'נסיכה', 'fish', 'salmon'];
const SIDES = ['אורז', 'פסטה', 'ספגטי', 'קוסקוס', 'בורגול', 'פתיתים', 'תפוחי אדמה', 'תפוח אדמה', 'פירה', 'ניוקי', 'ריזוטו', 'אטריות', 'נודלס'];
const any = (text: string, words: string[]) => words.some(w => mentions(text, w));

function guessCategory(title: string, names: string[]): CategoryId | '' {
  // "רוטב לסלט" is no salad.
  if (/^(?:רוטב|ממרח|מטבל|ויניגרט) /.test(title)) return 'spreads';
  // "פסטה ברוטב" is not a sauce, and "רוטב לפסטה" is one.
  const [guess] = GUESSES.find(([id, words]) => any(id === 'spreads' ? title.split(' ')[0]! : title, words)) ?? [];
  // "עוגת סחלב" is a cake, and "פאי בשר" is none.
  if (any(title, ['עוגה', 'עוגת', 'עוגות', 'עוגיות'])) return 'cakes';
  if (guess && !(guess === 'cakes' && names.some(isMeat))) return guess;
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

/* ---------- what the method uses and the list does not have ---------- */

/** Each row: how the steps call it, what in the list covers it, and how it is said. Only what changes who may eat it, and what no dish can do without. */
const USED: Array<[RegExp, RegExp, string, 'dairy'?]> = [
  [/חמאה(?! ו?(?:קוקוס|בוטנים|שקדים))/, /חמאה|מרגרינה|נטורינה|מחמאה|שמן/, 'חמאה', 'dairy'], [/שמנת(?! צמחית)/, /שמנת|קרם|קצפת/, 'שמנת', 'dairy'], [/גבינה|גבינות|מוצרלה|פרמזן/, /גבינ|פטה|מוצרל|ריקוט|קוטג|פרמזן|פרמג|מסקרפ|לבנה|צ׳דר|בולגרית/, 'גבינה', 'dairy'],
  [/ביצה|ביצים|חלמונים|חלמון|חלבונים|חלבון ה?ביצה/, /ביצ|חלמון|חלמונ|חלבון|חלבונ|קציצ/, 'ביצים'], [/סוכר/, /סוכר|ממתיק|סילאן|דבש|מייפל|סוכרזית|אריתריטול/, 'סוכר'], [/קמח/, /קמח|סולת|קורנפלור|מצה/, 'קמח'],
  [/אגוזים|בוטנים|שקדים/, /אגוז|בוטנ|שקד|פקאן|לוז|פיסטוק|קשיו/, 'אגוזים'], [/טחינה(?! (?:גסה|דקה|בינונית|(?:קטנה |אחת |טובה )?של (?:ה?פלפל|ה?מלח)))|שומשום/, /טחינ|שומשו|סומסו/, 'טחינה או שומשום'],
];
/** Words that are nothing else, so that a dish does not lose them without a word. */
const ONLY_TOLD: Array<[RegExp, RegExp, string]> = [
  [/אטריות|נודלס/, /אטריות|איטריות|נודלס|פסטה|ספגטי|ראמן/, 'אטריות'], [/כוסברה/, /כוסבר|עשבי|עשב|ירוק/, 'כוסברה'], [/תרד/, /תרד|מנגולד|עלים/, 'תרד'], [/קינמון/, /קינמון/, 'קינמון'], [/שמרים/, /שמרי|שמרית|בצק|מחמצת|שאור/, 'שמרים'],
  [/אבקת ה?אפייה|אבקת ה?אפיה/, /אפי|תופח|סודה/, 'אבקת אפייה'], [/אבקת ה?סוד?ה(?: לשתי+ה)?/, /סוד|תופח/, 'אבקת סודה'], [/אבקת ה?סוכר/, /אבקת סוכר|סוכר/, 'אבקת סוכר'], [/קוקוס/, /קוקוס/, 'קוקוס'], [/(?<!(?:מועך|מעיכת|מגרסת) )תפוחי ה?אדמה/, /תפו/, 'תפוחי אדמה'], [/עלי ה?דפנה|עלה דפנה/, /דפנה/, 'עלי דפנה'], [/פלפל אנגלי/, /אנגלי/, 'פלפל אנגלי'], [/קטשופ/, /קטשופ/, 'קטשופ'], [/אבקת ה?שום/, /שום/, 'אבקת שום'], [/ה?בצל ה?ירוק/, /ירוק|עירית/, 'בצל ירוק'], [/רוטב ה?סויה/, /סויה|טריאקי|תמרי/, 'רוטב סויה'],
];
/** What a cook is told to put in, and nobody was told to buy. */
function unlisted(steps: string[], names: string[], title: string): Array<{ said: string; kind?: 'meat' | 'dairy' }> {
  const vanilla = (s: string) => s.replace(/סוכר וניל/g, ' '), list = vanilla(`${names.join(' ')} ${title}`);
  const told = steps.flatMap(s => tidyText(s).split(/(?<=[.!?])\s+/)).filter(s => !isRemark(s) && hasOrder(s) && !/^(?:לה)?מ?גישים|^הגישו|^להגיש|^(?:ב|ל)הגשה/.test(s)).map(s => vanilla(s).replace(/(?<![א-ת])ל(?:צד|יד) [^.]*/g, ' ').replace(/בשר ה?(?:חציל|אבוקדו|דלעת|אבטיח|עגבני|פרי)[א-ת]*/g, ' ').replace(/אבקת (?:מרק |ציר )?עוף|מרק אבקת עוף/g, ' ').replace(/\([^()]*\)/g, ' ').replace(/(?<![א-ת])(?:או|במקום|כמו|אם|ללא|בלי|בצבע|בגודל|טעם|בטעם|עובי) [^.,]*/g, ' '));
  const uses = (word: RegExp) => told.some(s => new RegExp(String.raw`(?<![א-ת])ו?[בלמה]?ה?(?:${word.source})(?![א-ת])`).test(s));
  const all: Array<{ said: string; kind?: 'meat' | 'dairy' }> = USED.filter(([word, covers]) => !covers.test(list) && uses(word)).map(([, , said, kind]) => ({ said, ...(kind && { kind }) }));
  for (const [word, covers, said] of ONLY_TOLD) if (!covers.test(list) && uses(word)) all.push({ said });
  // Rice that nobody said how much water it takes.
  if (!/מים|ציר|מרק|משקה|חלב|יין|מיץ/.test(list) && told.some(s => /(?<![א-ת])ו?(?:מוסיפים|יוצקים|שופכים|מוזגים|ממלאים) (?:(?:את|עם|ב-?|שוב|כ?-?\d+ כוסות(?: מלאות)?) ?)?ה?מים(?![א-ת])/.test(s))) all.push({ said: 'מים' });
  // "מוסיפים לסיר 2 עלי דפנה ו-5 גרגרי פלפל אנגלי": with an amount, so it is something to buy.
  const have = new Set(names.map(n => stockIdOf(n)));
  for (const s of told) for (const m of s.matchAll(/(?<![א-ת\d.,/–-])ו?-?(?=(?:\d|[½¼¾]|חצי |רבע |כף |כפית |כוס ))/g)) {
    const q = takeQuantity(s.slice(m.index + m[0].length)), words = q?.rest.split(/[\s,]+/) ?? [], n = [1, 2].find(k => words.length >= k && stockIdOf(words.slice(0, k).join(' '))), what = n ? words.slice(0, n).join(' ') : '', id = what && stockIdOf(what);
    if (!q || !id || have.has(id) || !/^[א-ת׳]+(?: [א-ת׳]+)?$/.test(what) || /^(?:מעלות|דקות|עליון|נוזלים|[הבלמ][א-ת]{4})|(?<![א-ת])(?:על|עם|עד)(?![א-ת])|טחינה$/.test(what) || ['water', 'oil', 'oliveoil', 'salt'].includes(id) || list.includes(what.split(' ')[0]!.replace(/(?:ים|ות|ה|ת|י)$/, ''))) continue;
    have.add(id);
    if (!all.some(a => a.said.slice(0, 4) === what.slice(0, 4) || stockIdOf(a.said) === id)) all.push({ said: what });
  }
  if (!names.some(isMeat) && uses(/בשר|עוף/) && !/טבעונ|צמחונ|טופו|סויה|דג/.test(list)) all.push({ said: 'בשר', kind: 'meat' });
  return all;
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
  const only = found.parts.map(p => ({ ...p, lines: p.lines.filter((l, k) => { const t = tidyText(l); if (!k && /^ה?(?:מצרכים|מרכיבים|חומרים)(?![א-ת])[^:]*$/.test(t)) { const n = /ל-?\s?(?:כ-?\s?)?(\d+ [א-ת]{3,})/.exec(t); if (n) yields ||= n[1]!; return false; } const m = /^(?:ל-?\s?|כמות:?\s*)(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?) (?!גרם|מ״ל|כוס|כפ|כף|ק״ג)([א-ת]{3,})[^:]*:?$/.exec(t) ?? /^(?:כ-?\s?)?(\d+(?:\s*[-–]\s*\d+)?) (מנות|סועדים|אנשים|עוגיות)\.?$/.exec(t); if (m && yields && !t.startsWith('ל') && !yields.startsWith(m[1]!)) return true; if (m) yields ||= `${m[1]} ${m[2]}`; return !m; }) }));
  found = { ...found, servings: yields, parts: only };
  // "לציפוי:" among the lines of the page's data is the name of what follows.
  // "1. מלח", "2. 2 כפות פפריקה": the page counted its lines, and they are not amounts.
  const plain = (lines: string[]) => (lines.length > 2 && lines.every((l, k) => l.trim().startsWith(`${k + 1}. `)) ? lines.map(l => l.trim().replace(/^\d+\. /, '')) : lines);
  // "מצרכים (ל-20 עוגיות): 110 גרם סוכר", "מצרכים (ל-20 עוגיות): 2 ביצים": the name of the list, before every line of it.
  const bared = (lines: string[]) => { const head = /^[^:\d]*(?:מצרכים|מרכיבים|חומרים)[^:]*:\s*/.exec(lines[0] ?? '')?.[0]; return head && lines.length > 1 && lines.every(l => l.startsWith(head) && l.length > head.length) ? lines.map(l => l.slice(head.length)) : lines; };
  const parts = found.parts.flatMap(p => plain(bared(p.lines)).reduce<Array<{ name: string; lines: string[] }>>((all, l) => {
    const head = /^([^\d:]{2,40}|ל?-?\s?\d+ מנות)\s*:$/.exec(tidyText(l)) ?? /^(?:ה?(?:מצרכים|מרכיבים|חומרים) )?(ל(?:הגשה|קישוט|בצק|מילוי|מלית|ציפוי|רוטב|קרם|בלילה)|(?<=(?:מצרכים|מרכיבים|חומרים) )ל[א-ת ]{3,25})\s*;?$/.exec(tidyText(l));
    if (head) all.push({ name: /מנות|מנה|^(?:ה?מצרכים|ה?מרכיבים|ה?חומרים)$/.test(head[1]!) ? '' : head[1]!, lines: [] }); else all.at(-1)!.lines.push(l);
    return all;
  }, [{ name: p.name, lines: [] }]).filter(p => p.lines.length && !/^ה?ערכים ה?תזונתיים/.test(p.name)))
    // "לבצק:" before every line of it.
    .reduce<Array<{ name: string; lines: string[] }>>((all, p) => { const last = all.at(-1); if (last?.name && last.name === p.name) last.lines.push(...p.lines); else all.push(p); return all; }, []);
  let n = 0;
  /** Lines of the list that gave no ingredient. */
  const nothing: string[] = [];
  form.parts = parts.flatMap((p, k): FormPart[] => {
    const ingredients = p.lines.flatMap(l => { const read = readIngredient(l, isOnTop(p.name)); if (!read.length && /[\p{L}\p{N}]/u.test(l) && !/^טבלת |מארז$/.test(l)) nothing.push(l); return read; }).map((i): FormIngredient => {
      const id = `i${++n}`;
      if (i.check) checks.push({ field: `amount:${id}`, text: i.check });
      if (i.amount === null) return { id, amount: '', unit: i.unit, name: i.name };
      const short = shortName(i.name, i.unit === 'piece'), one = i.unit === 'piece' && oneOf(short) !== short ? oneOf(short) : null;
      const look = lookOf(i.name, i.unit, i.amount), called = lookOf(short, i.unit, i.amount);
      const original: Ingredient = { id, name: i.name, amount: i.amount, unit: i.unit, ...look, ...(one && short === i.name && { singular: one }), ...(short !== i.name && { short, ...((one ?? called.singular) && { shortSingular: one ?? called.singular }) }) };
      return { id, amount: amountText(i.amount), unit: i.unit, name: i.name, original };
    });
    const name = tidyText(p.name).replace(/[:{}|#[\]]/g, ' ').trim();
    return ingredients.length ? [{ id: `p${k + 1}`, name: name || (parts.length > 1 && k > 0 ? `חלק ${k + 1}` : 'מצרכים'), ingredients }] : [];
  });
  const items = form.parts.flatMap(p => p.ingredients);
  const names = items.map(i => i.name);

  // Steps. Each ingredient's amount is written where it is first used, once.
  const place = placer(form.parts), { steps, left: aside } = stepsOf(asCooks(found.steps.join('\n')).split('\n'));
  form.steps = [];
  let heading = '';
  const untold: string[] = [];
  for (const line of steps) {
    let text = line;
    // "הכנת הבצק", alone in a step, is a heading for the next one. A story before the first thing to do is not a step.
    const title = text.length < 40 && /[א-ת]/.test(text) && !/\d/.test(text) && !READY.test(text) && (text.endsWith(':') || !hasOrder(text));
    if (title) { if (!/אופן ה?הכנה/.test(text)) heading = [heading, text.replace(/^(?:מכינים|נתחיל|מתחילים|הכינו) (?:את |עם |ב(?=הכנת))?/, '').replace(/[:.\s]+$/, '')].filter(Boolean).join(' – '); continue; }
    if (!hasOrder(text) && !READY.test(text) && /[א-ת]/.test(text) && !/\d/.test(text) && !form.steps.length) { untold.push(text); continue; }
    const under = heading;
    if (heading) { text = `${heading}: ${text}`; heading = ''; }
    // Beside salt, the pepper is the black one.
    if (names.some(n => mentions(n, 'פלפל שחור'))) text = text.replace(/(מלח(?: (?:גס|דק|ים))?(?:,? ו-?|, )ה?פלפל)(?![א-ת]| שחור| לבן| חריף| אדום| ירוק| אנגלי| קלוי| צ׳ילי)/, '$1 שחור');
    // It belongs to the step before it.
    const ready = READY.exec(text);
    const last = form.steps.at(-1);
    if (ready && last && !last.doneWhen) { last.doneWhen = ready[1]!; continue; }

    const id = `s${form.steps.length + 1}`;
    const { verb, rest, skip } = openStep(text, under);
    const { detailed, differs } = place(rest, verb, under, skip);
    for (const d of differs) checks.push({ field: `short:${id}`, text: `שלב ${form.steps.length + 1}: ״${d}״ כתוב כמילים, ולא ישתנה עם הכמות` });
    const time = timeOf(text);
    const step: FormStep = { id, verb, time: time && last?.time === time && onlyAfter(text) ? '' : time, short: shorten(detailed), detailed, doneWhen: doneWhenOf(text) };
    form.steps.push(step);
  }
  if (heading && form.steps.length) form.steps.at(-1)!.detailed += ` ${heading}.`;
  if (form.steps.length) aside.push(...untold);
  if (untold.length && !form.steps.length) form.steps = untold.map((t, k) => ({ id: `s${k + 1}`, verb: 'מכינים', time: '', short: shorten(t), detailed: t, doneWhen: '' }));
  if (aside.length) checks.push({ field: 'short:s1', text: `לא הכנסתי לשלבים: ${aside.slice(0, 3).map(a => `״${a.length > 60 ? `${a.slice(0, 60).replace(/\s+\S*$/, '')}…` : a}״`).join(', ')}` });
  if (!form.steps.length) { form.steps = emptyForm().steps; checks.push({ field: 'short:s1', text: 'לא מצאתי את אופן ההכנה' }); }

  // Facts.
  form.category = guessCategory(form.title, names);
  const meat = names.some(isMeat), dairy = names.some(isDairy), foreign = !names.some(n => /[א-ת]/.test(n));
  const saysMeat = !meat && isMeat(form.title) && !/טבעונ|צמחונ|עדשים|טופו|סויה/.test(form.title);
  const absent = foreign ? [] : unlisted(form.steps.map(s => `${s.verb} ${s.detailed.replace(/\{\w+\}/g, ' ')}`), names, form.title);
  // Butter that only the method knows of: then nobody can say that it is without milk.
  const named = (found.headed ?? []).find(h => (isMeat(h) && !meat) || (isDairy(h) && !dairy));
  const hidden = absent.filter(a => a.kind && !(a.kind === 'meat' ? meat : dairy));
  if (absent.length) checks.push({ field: `amount:${items[0]?.id ?? 'i1'}`, text: `בשלבים כתוב ${absent.map(a => a.said).join(', ')}, ובמצרכים לא מצאתי. כדאי לבדוק שהרשימה שלמה` });
  // "שמן (או חמאה לגרסה חלבית)", beside powder of chicken soup.
  const choice = meat && !dairy && names.some(n => /(?<![א-ת])ל?חלבית?(?![א-ת])/.test(n));
  form.kosher = foreign || saysMeat || choice || (meat && dairy) || hidden.length || named ? '' : meat ? 'בשרי' : dairy ? 'חלבי' : 'פרווה';
  if (foreign) checks.push({ field: 'kosher', text: 'המתכון לא בעברית, אז לא בחרתי כשרות' });
  else if (saysMeat) checks.push({ field: 'kosher', text: 'בשם כתוב בשר, ובמצרכים לא מצאתי בשר. כדאי לבדוק שכל המצרכים כאן' });
  else if (hidden.length) checks.push({ field: 'kosher', text: `${hidden.map(a => a.said).join(' ו')} כתוב רק בשלבים, אז לא בחרתי כשרות` });
  else if (named) checks.push({ field: 'kosher', text: `״${tidyText(named)}״ נלקח ככותרת ואולי הוא מצרך, אז לא בחרתי כשרות` });
  else if (choice) checks.push({ field: 'kosher', text: 'יש במצרכים בשר או עוף, ולאחד מהם כתובה גם אפשרות חלבית. לא בחרתי כשרות' });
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
  // "לכ-250 גרם פסטה" is for how much of something, and not for how many.
  const serves = /^\D*\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+)? ?(?:גרם|ק״ג|קילו|מ״ל|ליטר|ס״מ|דקות|שעות)(?![א-ת])/.test(tidyText(counted)) ? null : /(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:\d+\s+)?([\p{L}]+)?/u.exec(tidyText(counted).replace(/(\d+)(\s*[-–]\s*)(\d+)/, (all, a: string, dash: string, b: string) => (Number(a) > Number(b) ? `${b}${dash}${a}` : all)));
  if (serves) {
    form.servings = serves[1]!;
    const word = serves[3] ?? '';
    form.servingsMany = SERVING_WORDS.includes(word) ? word : !word || /סועדים|אנשים|מנה|serv|people|portion/i.test(word) ? 'מנות' : 'יחידות';
    if (serves[2]) checks.push({ field: 'servings', text: `היה כתוב ${serves[1]}–${serves[2]} ${form.servingsMany}, רשמתי ${serves[1]}` });
  } else checks.push({ field: 'servings', text: 'לא היה כתוב כמה יוצא, רשמתי 4 מנות' });

  const times = form.steps.flatMap(s => durationsIn(s.time).slice(0, 1)), cooking = times.reduce((sum, t) => sum + (t.to > 3 * t.from ? t.from : t.to), 0);
  // Twenty minutes of work, and a night in water: who asks for what is ready in forty minutes should not get it.
  const short = Boolean(found.minutes) && (times.some(t => t.from > found.minutes!) || (found.minutes! <= 45 && cooking > found.minutes! * 1.5));
  // "אופים עד שקיסם יוצא יבש", "למקרר לכמה שעות": the longest of them has no time, and a sum of the others is far too short.
  const said = form.steps.map(s => `${s.verb} ${s.detailed}`), baked = said.findLastIndex(t => /^(?:אופים(?! עם)|(?:מכניסים|מעבירים|מחזירים) (?:[א-ת]+ ){0,3}לתנור)(?![א-ת])/.test(t) && !/נייר אפיי?ה/.test(t));
  const open = cooking < 180 && (said.flatMap(t => t.split(/[.!]\s/)).some(t => /(?:כמה|מס׳|מספר) שעות|(?:כל|למשך|מהלך|עד) ה?(?:לילה|בוקר)(?![א-ת])|עד ל?מחרת|עדיפות ללילה|(?:מקרר|מקפיא) ללילה/.test(t) && !/ניתן|אפשר/.test(t))
    // "מתפיחים עד הכפלת הנפח": an hour or two that nobody wrote.
    || said.some(t => /(?<![א-ת])(?:מתפיחים|ל?התפחה|לתפיחה|הכפלת ה?(?:נפח|כמות))(?![א-ת])/.test(t) && !durationsIn(t).length && !/ניתן|אפשר/.test(t)) || (baked >= 0 && !/דקות|שעה|שעתיים/.test(said[baked]!) && !form.steps.slice(baked).some(s => s.time)));
  // "30 דקות", and in the method a whole night in the oven.
  const night = Boolean(found.minutes) && found.minutes! < 240 && said.some(t => /(?:כל|למשך|מהלך) ה?לילה(?![א-ת])/.test(t) && !/ניתן|אפשר|או (?:כל|למשך)|עדיף|רצוי|מומלץ|לילה לפני|קודם/.test(t));
  if (night) checks.push({ field: 'minutes', text: `היה כתוב ${found.minutes} דקות, ויש שלב של לילה שלם. לא רשמתי כמה זמן זה לוקח` });
  else if (found.minutes && !short) form.minutes = String(found.minutes);
  else if (cooking && !open) { form.minutes = String(Math.max(10, Math.ceil((cooking + 10) / 5) * 5)); checks.push({ field: 'minutes', text: short ? `היה כתוב ${found.minutes} דקות, והשלבים ארוכים יותר. חיברתי את זמני השלבים ועוד 10 דקות הכנה` : `הזמן לא היה כתוב. חיברתי את זמני השלבים ועוד 10 דקות הכנה` }); }
  else checks.push({ field: 'minutes', text: `לא היה כתוב כמה זמן זה לוקח${open && cooking ? ', ויש שלב ארוך בלי זמן' : ''}` });

  // Nothing that was in the list disappears without a word.
  const first = `amount:${items[0]?.id ?? 'i1'}`, others = [...new Set([...(found.left ?? []), ...nothing].map(tidyText))], left = others.slice(0, 5).map(l => `״${l.length > 70 ? `${l.slice(0, 70).replace(/\s+\S*$/, '')}…` : l}״`).join(', ');
  if (left) checks.push({ field: first, text: `לא הכנסתי שורות שלא נראו כמו מצרכים: ${left}${others.length > 5 ? `, ועוד ${others.length - 5}` : ''}` });
  // "קרוטונים גדולים", left out of a salad that is otherwise without gluten.
  const missed = DIETS.filter(d => ['gluten', 'milk', 'eggs', 'nuts', 'sesame', 'fish', 'soy'].includes(d.id) && !names.some(n => breaksDiet(n, [d.id])) && others.some(l => l.length < 70 && !/במקום|ללא|בלי|מתכון|צורך|חליפו|להחליף|גרס[הת]|ארוחת (?:בוקר|צהריים|ערב)/.test(l) && breaksDiet(l.replace(/(?<![א-ת])ל(?:טוסט|כריך|סנדוויץ|לחם|פסטה)[א-ת׳']*/g, ' '), [d.id])));
  if (missed.length) checks.push({ field: first, text: `לרגישים: בשורות שלא הכנסתי יש ${missed.map(d => d.name).join(', ')}. האפליקציה לא תזהיר על זה עד שהמצרך יהיה ברשימה` });
  const headed = [...new Set((found.headed ?? []).map(tidyText))].filter(h => form.parts.some(p => h.includes(p.name)));
  if (headed.length) checks.push({ field: first, text: headed.length === 1 ? `״${headed[0]}״ נלקח ככותרת של חלק. אם זה מצרך, להוסיף אותו` : `${headed.map(h => `״${h}״`).join(', ')} נלקחו ככותרות של חלקים. אם אחת מהן היא מצרך, להוסיף אותה` });
  if (found.told) checks.push({ field: first, text: 'המתכון היה כתוב ברצף, בלי רשימה. כדאי לעבור על המצרכים ולבדוק שהכול כאן' });
  // "5 מתכונים לקוקטייל חם"
  if (found.another || /(?<!\d)(?:[2-9]|\d\d) (?:מתכונים|מתכוני)(?![א-ת])/.test(found.title)) checks.push({ field: 'title', text: 'בדף יש עוד מתכון, או עוד חלק של המתכון. לקחתי רק את הראשון' });

  // What stops saving comes first.
  const missing = (c: Problem) => Number(/^לא (?:מצאתי|ידעתי)|: לא היה כתוב כמה$|^לא היה כתוב כמה זמן|לא בחרתי/.test(c.text));
  return { form, checks: checks.sort((a, b) => missing(b) - missing(a)) };
}
