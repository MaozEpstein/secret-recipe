import { CATEGORIES, CATEGORY_IDS, type CategoryId } from '../theme/categories';
import { scaleIngredient } from './amounts';
import { dietName, isFood, isSoft, understand, unknowable } from './ask';
import { dishName, groupDishes, type Dish } from './book';
import { CHOSEN_DIETS, containsOf, kindOf, type DietId } from './diet';
import type { Recipe } from './recipe';
import { once } from './once';
import { AVOIDED, avoidedName, isOneVessel, needsWay, wayName, WAYS, waysOf, type WayId } from './ways';
import { tasteMiss, tasteName, TASTES, tastesOf, type TasteId } from './taste';
import { isMinor, stockIdOf, stockItem, WATER } from './stock';

/** Everything the reader asked for. */
export interface Filter {
  text: string;
  maxMinutes?: number;
  /** Lengths of time, any of which will do. Used instead of maxMinutes. */
  spans: SpanId[];
  kosher?: Recipe['kosher'];
  tags: string[];
  category?: CategoryId;
  /** Kitchen items it must have. */
  with: string[];
  /** What it must not contain. */
  diets: DietId[];
  /** What making it must involve, and what it must not. */
  ways: WayId[];
  noWays: WayId[];
  tastes: TasteId[];
  /** Only those with a heart. The device knows them, and gives only them to search in. */
  loved?: boolean;
}

export const SPANS = [
  { id: 'quarter', name: 'רבע שעה או פחות', over: 0, to: 15 },
  { id: 'half', name: 'מרבע שעה עד חצי שעה', over: 15, to: 30 },
  { id: 'hour', name: 'מחצי שעה עד שעה', over: 30, to: 60 },
  { id: 'two', name: 'משעה עד שעתיים', over: 60, to: 120 },
  { id: 'long', name: 'יותר משעתיים', over: 120, to: Infinity },
] as const;
export type SpanId = (typeof SPANS)[number]['id'];
const inSpan = (minutes: number, id: SpanId) => { const s = SPANS.find(x => x.id === id)!; return minutes > s.over && minutes <= s.to; };

export const NO_FILTER: Filter = { text: '', spans: [], tags: [], with: [], diets: [], ways: [], noWays: [], tastes: [] };
/** How many things were chosen, apart from the text. */
export const chosenCount = (f: Filter) => Number(Boolean(f.maxMinutes)) + Number(Boolean(f.kosher)) + Number(Boolean(f.category)) + f.tags.length + f.with.length + f.diets.length + f.spans.length + f.ways.length + f.noWays.length + f.tastes.length + Number(Boolean(f.loved));
export const isFiltering = (f: Filter) => Boolean(f.text.trim() || chosenCount(f));

/* ---------- Hebrew words ---------- */

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/** Without vowel points and quote marks, final letters like regular ones, "יי" like "י". */
const plain = (text: string) =>
  text.toLowerCase().replace(/[\u0591-\u05BD\u05BF-\u05C7"'׳״`’]/g, '').replace(/ן(?=[א-ת])/g, 'ו').replace(/[ךםןףץ]/g, c => FINALS[c]!).replace(/יי+/g, 'י');

/** A phrase as it was typed, with its spaces. */
const unquoted = (text: string) => plain(text).trim();
const SPELLED: Record<string, string> = { תפוא: 'תפוחי אדמה', תפוחיאדמה: 'תפוחי אדמה', תפוחאדמה: 'תפוחי אדמה', תפודימ: 'תפוחי אדמה', תפוד: 'תפוחי אדמה', ברוקלי: 'ברוקולי', שקשוקא: 'שקשוקה', פשתידה: 'פשטידה', פשתידת: 'פשטידת', חביטה: 'חביתה', קשואימ: 'קישואימ', עגבינות: 'עגבניות', תוספת: 'תוספות', פסתה: 'פסטה', פססטה: 'פסטה', פיטריות: 'פטריות', צימחוני: 'צמחוני', בראוניס: 'בראוניז', קישוימ: 'קישואימ', קשוא: 'קישוא', ביצמ: 'ביצימ', בצימ: 'ביצימ', פטרוזליה: 'פטרוזיליה', פטרוסיליה: 'פטרוזיליה', כוסברא: 'כוסברה', טימינ: 'תימינ', קרי: 'קארי', יוגרט: 'יוגורט', מוצארלה: 'מוצרלה', בורגל: 'בורגול', חמוס: 'חומוס', גרגירי: 'גרגרי', פרורי: 'פירורי', בשרטחונ: 'בשר טחונ', חזהעופ: 'חזה עופ', דלורית: 'דלעת', כרפס: 'סלרי', קאשיו: 'קשיו', סילנ: 'סילאנ', קווקר: 'קוואקר', פודינק: 'פודינג', שוקלד: 'שוקולד', כרשות: 'כרישות', מוצרלות: 'מוצרלה', גינגר: 'גינגר', זנגוויל: 'גינגר',
  chicken: 'עופ', pasta: 'פסטה', rice: 'אורז', egg: 'ביצה', eggs: 'ביצימ', tuna: 'טונה', salad: 'סלט', soup: 'מרק', pizza: 'פיצה', cake: 'עוגה', fish: 'דג', salmon: 'סלמונ', tofu: 'טופו', cheese: 'גבינה', chocolate: 'שוקולד', milk: 'חלב', potato: 'תפוחי אדמה', potatoes: 'תפוחי אדמה', onion: 'בצל', garlic: 'שומ', tomato: 'עגבניה', carrot: 'גזר', mushrooms: 'פטריות', bread: 'לחמ', burger: 'המבורגר', shakshuka: 'שקשוקה', hummus: 'חומוס' };
const spelled = (w: string) => { if (Object.hasOwn(Object.prototype, w)) return [w]; const own = SPELLED[w]; if (own) return own.split(' '); const rest = /^[והבלמשכ]/.test(w) ? SPELLED[w.slice(1)] : undefined; return rest ? `${w[0]}${rest}`.split(' ') : [w]; };
const wordsOf = once(text => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).flatMap(spelled));

/** The word without its plural or feminine ending: עגבניה and עגבניות are both עגבני. */
const stem = once((word: string): string => {
  // Halva is not milk.
  if (word === 'חלבה' || word === 'פירה') return word;
  const cut = word.replace(/(ימ|ות|ה)$/, '');
  return cut.length >= 2 ? cut : word;
});

/** The word without a leading ו, ה, ב, ל, מ, ש or כ, when enough of it remains to be a word. */
const withoutPrefix = (word: string) => (/^[והבלמשכ]/.test(word) && word.length >= 4 ? word.slice(1) : word);

/** The form that joins the next word: פשטידה in "פשטידת ברוקולי", אגוזים in "אגוזי מלך". */
const joins = (word: string, asked: string) => !/^(תפוחימ|ביצימ)$/.test(asked) && ((asked === 'גבינות' && word === 'גבינת') || (asked.endsWith('ה') && word === `${asked.slice(0, -1)}ת`) || (asked.length > 3 && asked.endsWith('ימ') && word === asked.slice(0, -1)));
const isWord = (word: string, asked: string) => stem(word) === stem(asked) || joins(word, asked);
const sameWord = (word: string, asked: string) => word.startsWith(asked) || isWord(word, asked);
/** As it stands, or after a leading letter such as ב or ו. */
const either = (test: typeof isWord) => (word: string, asked: string) => test(word, asked) || (withoutPrefix(word) !== word && test(withoutPrefix(word), asked));
const matchesWord = either(sameWord), isTheWord = either(isWord);
const contains = (text: string, asked: string) => wordsOf(text).some(w => matchesWord(w, asked));

/** A word that is whole as it is: "שום" is garlic, and not the beginning of שומשום. */
const WHOLE = /^(קר|קרפ|בנ|בת|דל|על|את|ינ|חמ|חמה|מה|פירה|קל|עופ|דג|דגימ|חג)$/;
/** Several things on the shelves that one word stands for. */
const FAMILY: Array<[word: string, ids: string[]]> = [
  ['שמנ', ['oil', 'oliveoil']], ['בצל', ['onion', 'springonion']], ['עגבניה', ['tomato', 'crushedtomatoes', 'tomatopaste']], ['גבינה', ['whitecheese', 'cottage', 'yellowcheese', 'mozzarella', 'parmesan', 'feta', 'ricotta']],
  ['עופ', ['chickenbreast', 'chickenparts']], ['דג', ['fish', 'salmon', 'tuna']], ['שמנת', ['cream', 'sourcream']], ['פלפל', ['pepper', 'hotpepper']], ['עדשימ', ['lentils', 'redlentils']], ['קמח', ['flour', 'matzomeal']],
  ['סוכר', ['sugar', 'brownsugar', 'icingsugar']], ['בשר', ['beef', 'ground']], ['אגוז', ['nuts']], ['לחמ', ['bread', 'breadcrumbs']],
];
/** The things on the shelves that a word stands for; null when none is known. */
const meantBy = once((asked: string): string[] | null => {
  const family = FAMILY.find(([w]) => stem(w) === stem(asked));
  if (family) return family[1];
  const id = stockIdOf(asked.replace(/[כמנפצ]$/, c => 'ךםןףץ'['כמנפצ'.indexOf(c)]!));
  return id && id !== WATER ? [id] : null;
});
const isWhole = (asked: string) => WHOLE.test(asked) || meantBy(asked) !== null;
const names = (text: string, asked: string) => (isWhole(asked) ? wordsOf(text).some(w => isTheWord(w, asked)) : contains(text, asked));
/** Whether an ingredient is what the word asks for: black pepper is not a pepper, and potatoes are not apples. */
export function isThing(name: string, asked: string): boolean {
  const ids = asked.includes(' ') ? [stockIdOf(asked)] : meantBy(asked), id = stockIdOf(name);
  if (ids?.includes(id) && id) return true;
  // What is on another shelf is something else, unless the word is not from the shelves at all.
  if (ids && id && ids[0]) return false;
  return asked.includes(' ') ? mentions(name, asked) : names(name, asked);
}

/** What goes in by one line: "שמן זית, פפריקה ופטרוזיליה להגשה". Not what may come instead. */
const piecesOf = once((name: string): string[] => { const all = name.split(/[,(/\\]|\sו(?=[א-ת]{3})/); return all.length < 2 && !/\sאו\s/.test(name) ? [] : all.filter(p => !/^\s*או\s|אפשר|ניתן|להחליף|במקום|תחליף|יכול|טבעונ|לפסח/.test(p)).map(p => p.split(/\sאו\s/)[0]!.trim()).filter(Boolean); });

/** Whether somebody who refused it by name should not get this. What is left from yesterday is still the same thing. */
export const isRefused = (name: string, food: string) => { const w = wordsOf(food).join(' '); return isThing(name, w) || piecesOf(name).some(p => isThing(p, w)) || (/ מאתמול/.test(name) && isThing(name.replace(/(?: מבושל\S*)? מאתמול.*/, ''), w)) || (w === 'קוקוס' && name.includes(w)) || (w === 'בקר' && mentions(name, w) && !/כבש|חלב|גבינ/.test(name)) || (/^בצל(ים)?$/.test(w) && /(?<![א-ת])[הולב]?(שאלוט|בצל(י|צל\S*))(?![א-ת])/.test(name)) || (/^פטרי(ה|ות)$/.test(w) && /שמפיניון|פורטובלו|שימג|שיטאקי/.test(name)) || (w === 'תירס' && /תירס|קורנפלור/.test(name)); };

/** Whether a text has every word of a phrase, in any form of it. Unlike the search, a mere beginning is not enough: שום is not שומשום. */
export const mentions = (text: string, phrase: string) => {
  const words = formsOf(text);
  return stemsOf(phrase).every(p => words.includes(p));
};
const formsOf = once(text => wordsOf(text).flatMap(w => [stem(w), stem(withoutPrefix(w))]));
const stemsOf = once(text => wordsOf(text).map(stem));

export interface Piece { text: string; hit: boolean }

/** Splits a text so that the words that were searched for can be marked. */
export function markMatches(text: string, query: string): Piece[] {
  const fits = (w: string, a: string) => (isWhole(a) ? isTheWord(w, a) : matchesWord(w, a));
  const said = understand(query), asked = [...wordsOf(said.text), ...said.tasteWords.map(plain)];
  return text.split(/([\s,.:·()־-]+)/).filter(Boolean).map(t => ({ text: t, hit: wordsOf(t).some(w => asked.some(a => fits(w, a) || matchesWord(w, withoutPrefix(a)))) }));
}

const askedWords = (query: string) => wordsOf(understand(query).text);

/* ---------- matching ---------- */

const IN_CATEGORY = 60;
interface Match { score: number; reason: string }

/** Foods in the name of a category that only some of its dishes have: liver stands under "בשר ועוף", and it is not chicken. */
const ONLY_SOME: Array<[food: string, means: RegExp]> = [['עוף', /עופ|פרגי|הודו/], ['אורז', /אורז/], ['פסטה', /פסט|אטרי|ספגטי|פתיתי/]];
const standsFor = (r: Recipe, asked: string) => {
  const food = ONLY_SOME.find(([name]) => contains(name, asked));
  return !food || r.parts.some(p => p.ingredients.some(i => food[1].test(plain(i.name))));
};

/** Why one asked word fits this recipe; the strongest place wins. */
function matchWord(r: Recipe, asked: string, loose = false): Match | null {
  if (loose ? contains(r.title, asked) : names(dishName(r), asked) || names(r.title, asked)) return { score: 100, reason: '' };
  if (r.topic && contains(r.topic, asked)) return { score: 80, reason: '' };
  if (contains(CATEGORIES[r.category].name, asked) && standsFor(r, asked)) return { score: IN_CATEGORY, reason: '' };
  const is = (name: string) => (loose ? contains(name, asked) : asked !== 'קל' && isThing(name, asked));
  const ingredient = r.parts.flatMap(p => p.ingredients).find(i => is(i.name) || (i.singular && is(i.singular)));
  if (ingredient) {
    const s = scaleIngredient(ingredient, 1);
    return { score: 40, reason: `יש בו ${[s.amount === '1' ? '' : s.amount, s.unit, s.name].filter(Boolean).join(' ')}` };
  }
  if (contains(r.source.label, asked)) return { score: 30, reason: `מקור: ${r.source.label}` };
  const tag = r.tags.find(t => names(t, asked));
  if (tag) return { score: 30, reason: `תגית: ${tag}` };
  if (contains(r.kosher, asked)) return { score: 20, reason: '' };
  return null;
}

/** "בלימון" and "לשבת" also mean לימון and שבת, when that is a word the book or the shelves know. */
const alsoMeans = (asked: string, tags: ReadonlySet<string>): string | null => {
  if (!/^[הבלמ]/.test(asked) || asked.length < 3 || meantBy(asked)) return null;
  const rest = asked.slice(1);
  return tags.has(rest) || meantBy(rest) ? rest : null;
};

/** Whether a word is part of a longer name that was asked for: the פלפל of "פלפל שחור" is not a pepper. */
const inLongerName = (asked: string[], k: number) => [k - 1, k].some(at => {
  const both = asked.slice(at, at + 2);
  if (at < 0 || both.length < 2) return false;
  const id = stockIdOf(both.join(' ')), item = id ? stockItem(id) : undefined;
  return (item?.words ?? [item?.name ?? '']).some(w => w.includes(' ') && mentions(both.join(' '), w));
});

function matchText(r: Recipe, asked: string[], tags: ReadonlySet<string>): Match | null {
  const found = asked.map((a, k) => {
    const m = matchWord(r, a, inLongerName(asked, k)), also = m && m.score > 30 ? null : alsoMeans(a, tags), other = also && matchWord(r, also);
    return other && (!m || other.score * 0.9 > m.score) ? { ...other, score: other.score * 0.9 } : m;
  });
  if (found.some(m => !m)) return null;
  const all = found as Match[];
  return { score: all.reduce((n, m) => n + m.score, 0), reason: [...new Set(all.map(m => m.reason).filter(Boolean))].join(' · ') };
}

export interface Hit extends Dish { reason: string }

/** Something that was asked for and that a recipe does not give. */
export interface Miss {
  kind: 'time' | 'taste' | 'way' | 'item' | 'tag' | 'category' | 'never';
  /** For a reader: "לוקח שעה ורבע". */
  text: string;
}

/**
 * What keeps a recipe from fitting, apart from the words. What was asked to be without, and what is or is not kosher
 * together, is 'never': such a recipe is not nearly right, it is wrong.
 */
export function missesOf(r: Recipe, filter: Filter, said = understand(filter.text)): Miss[] {
  const out: Miss[] = [];
  const miss = (kind: Miss['kind'], text = '') => { out.push({ kind, text }); };
  if (r.totalMinutes > Math.min(filter.maxMinutes ?? Infinity, said.maxMinutes ?? Infinity) || (filter.spans.length && !filter.spans.some(id => inSpan(r.totalMinutes, id)))) miss('time', `לוקח ${r.totalTime}`);
  if ((filter.kosher && r.kosher !== filter.kosher) || (said.kosher && r.kosher !== said.kosher)) miss('never');
  if ([...filter.diets, ...said.diets].some(d => containsOf(r).has(d))) miss('never');
  if ([...filter.noWays, ...said.noWays].some(w => needsWay(r, w))) miss('never');
  if (said.without.some(w => r.parts.some(p => p.ingredients.some(i => isRefused(i.name, w))) || (/^דג(ים)?$/.test(w) && r.category === 'fish'))) miss('never');
  if (said.oneVessel && !isOneVessel(r)) miss('never');
  if (said.noAlcohol && r.category === 'drinks' && containsOf(r).has('alcohol')) miss('never');
  if (said.noKinds.some(k => kindOf(r)[k])) miss('never');
  if (said.noDishes?.some(w => contains(r.title, w))) miss('never');
  if (said.noTastes.some(t => tastesOf(r).has(t))) miss('never');
  const taste = tasteMiss(r, [...filter.tastes, ...said.tastes]);
  if (taste !== null) miss('taste', taste);
  for (const w of [...filter.ways, ...said.ways]) if (!waysOf(r).has(w)) miss('way', w === 'cold' ? 'צריך אש או תנור' : `בלי ${wayName(w)}`);
  if (filter.category && r.category !== filter.category) miss('category');
  for (const t of filter.tags) if (!r.tags.includes(t)) miss('tag', `לא מסומן ״${t}״`);
  for (const id of filter.with) if (!itemsOf(r).has(id)) miss('item', `בלי ${stockItem(id)?.name ?? id}`);
  return out;
}

/**
 * The asked words that a recipe has, with how strongly, and those that it does not.
 * Standing under a category is not enough: rice is not nearly pasta because both are side dishes.
 */
export function wordsIn(r: Recipe, filter: Filter): { score: number; found: string[]; lost: string[] } {
  const found: string[] = [], lost: string[] = [];
  let score = 0;
  for (const word of understand(filter.text).text.split(/[^\p{L}\p{N}'׳״"’]+/u).filter(Boolean)) {
    if (isSoft(plain(word))) continue;
    const m = matchWord(r, plain(word)) ?? matchWord(r, withoutPrefix(plain(word)));
    if (m && m.score !== IN_CATEGORY) { found.push(word); score += m.score; } else lost.push(word);
  }
  return { score, found, lost };
}

/** Whether a name has a word that was asked for. */
export const hasWord = (name: string, word: string) => (word.includes(' ') ? mentions(name, word) : wordsOf(word).every(w => names(name, w)));

/** Dishes that fit, best first. A dish holds only the versions that fit. */
export function search(recipes: Recipe[], filter: Filter): Hit[] {
  const said = understand(filter.text);
  // A dish that is called by exactly these words is meant: "פסטה מהירה" may be its name, and not a limit of half an hour.
  const typed = wordsOf(filter.text), called = (r: Recipe) => typed.length > 1 && typed.every(w => contains(r.title, w)) && !missesOf(r, filter, { ...said, maxMinutes: undefined, oneVessel: undefined, ways: [], tastes: [] }).length;
  const byName = new Set(recipes.filter(called));
  const pool = recipes.filter(r => !byName.has(r) && !missesOf(r, filter, said).length);

  const tags = new Set(recipes.flatMap(r => r.tags.flatMap(wordsOf)));
  const run = (asked: string[]) => new Map(pool.flatMap(r => { const m = matchText(r, asked, tags); return m ? [[r, m] as const] : []; }));
  const asked = askedWords(filter.text);
  let found = run(asked);
  // "בלימון" is read as "לימון" only when it finds nothing as it was typed.
  if (!found.size) found = run(asked.map(withoutPrefix));
  const firm = asked.filter(w => !isSoft(w));
  if (!found.size && firm.length < asked.length && (firm.length || said.maxMinutes || said.kosher || said.diets.length || said.without.some(isFood) && !/תינוק/.test(filter.text) || said.noKinds.length || said.noWays.length || said.tastes.length || said.noTastes.length)) { found = run(firm); if (!found.size) found = run(firm.map(withoutPrefix)); }

  for (const r of byName) found.set(r, { score: 1000, reason: '' });

  // A taste is worked out, so a dish that says it in its name comes first.
  const named = (r: Recipe) => (said.tasteWords.some(w => contains(r.title, plain(w))) ? 50 : 0) + (asked[0] && contains(r.title.split(' ')[0]!, asked[0]) ? 5 : 0);
  for (const [r, m] of found) found.set(r, { ...m, score: m.score + named(r) });

  const best = (d: Dish) => d.versions.map(v => found.get(v)!).reduce((a, b) => (b.score > a.score ? b : a));
  return groupDishes([...found.keys()])
    .map(d => ({ d, m: best(d) }))
    .sort((a, b) => b.m.score - a.m.score)
    .map(({ d, m }) => ({ ...d, reason: m.reason }));
}

const items = new WeakMap<Recipe, Set<string>>();
/** The kitchen items a recipe uses. */
export function itemsOf(r: Recipe): Set<string> {
  let found = items.get(r);
  if (!found) items.set(r, found = new Set(r.parts.flatMap(p => p.ingredients.map(i => stockIdOf(i.name))).filter(id => id !== null)));
  return found;
}

/* ---------- the filter window ---------- */

/** One thing that can be chosen, with the number of recipes that would be left. */
export interface Choice { label: string; isOn: boolean; next: Filter; count: number; category?: CategoryId }
export interface ChoiceGroup { title: string; note?: string; choices: Choice[] }

const TIMES = [[15, 'עד רבע שעה'], [30, 'עד חצי שעה'], [45, 'עד 45 דקות'], [60, 'עד שעה'], [90, 'עד שעה וחצי']] as const;
const swap = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter(y => y !== x) : [...list, x]);
export const countOf = (recipes: Recipe[], f: Filter) => search(recipes, f).reduce((n, h) => n + h.versions.length, 0);

/** Every choice that this book makes sense of. One that would leave nothing is shown, and cannot be pressed. */
export function choicesFor(recipes: Recipe[], f: Filter): ChoiceGroup[] {
  const choice = (label: string, isOn: boolean, next: Filter, category?: CategoryId): Choice => ({ label, isOn, next, count: countOf(recipes, next), category });
  const one = <K extends keyof Filter>(key: K, value: Filter[K], label: string, category?: CategoryId) => choice(label, f[key] === value, { ...f, [key]: f[key] === value ? undefined : value }, category);

  const used = new Map<string, number>();
  for (const r of recipes) for (const id of itemsOf(r)) used.set(id, (used.get(id) ?? 0) + 1);
  const common = [...used].filter(([id]) => id !== WATER && !stockItem(id)?.basic && (!isMinor(id) || id === 'lemon')).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([id]) => id);
  const shown = [...new Set([...f.with, ...common])];
  const tags = [...new Set(recipes.flatMap(r => r.tags))].sort((a, b) => a.localeCompare(b, 'he'));

  return [
    { title: 'כמה זמן יש', choices: TIMES.map(([m, label]) => choice(label, f.maxMinutes === m, { ...f, maxMinutes: f.maxMinutes === m ? undefined : m, spans: [] })) },
    { title: 'או טווחים, אפשר לסמן כמה', choices: SPANS.map(s => choice(s.name, f.spans.includes(s.id), { ...f, spans: swap(f.spans, s.id), maxMinutes: undefined })) },
    { title: 'כשרות', choices: (['בשרי', 'חלבי', 'פרווה'] as const).map(k => one('kosher', k, k)) },
    { title: 'טעם', note: 'לפי המצרכים והכמויות של כל מתכון.', choices: TASTES.filter(t => recipes.some(r => tastesOf(r).has(t.id))).map(t => choice(t.name, f.tastes.includes(t.id), { ...f, tastes: swap(f.tastes, t.id) })) },
    { title: 'מה כולל', choices: WAYS.filter(w => recipes.some(r => waysOf(r).has(w.id))).map(w => choice(w.name, f.ways.includes(w.id), { ...f, ways: swap(f.ways, w.id), noWays: f.noWays.filter(x => x !== w.id) })) },
    { title: 'אפשר בלי', note: 'לפי הוראות ההכנה של כל מתכון.', choices: AVOIDED.filter(w => recipes.some(r => waysOf(r).has(w.id))).map(w => choice(`בלי ${w.name}`, f.noWays.includes(w.id), { ...f, noWays: swap(f.noWays, w.id), ways: f.ways.filter(x => x !== w.id) })) },
    { title: 'יש בו', choices: shown.map(id => choice(stockItem(id)!.name, f.with.includes(id), { ...f, with: swap(f.with, id) })) },
    { title: 'אין בו', note: 'לפי שמות המצרכים במתכון. מי שרגיש צריך לבדוק גם את האריזות.', choices: CHOSEN_DIETS.map(d => choice(d.name, f.diets.includes(d.id), { ...f, diets: swap(f.diets, d.id) })) },
    { title: 'סוג', choices: CATEGORY_IDS.filter(id => recipes.some(r => r.category === id)).map(id => one('category', id, CATEGORIES[id].name, id)) },
    ...(tags.length ? [{ title: 'תגיות', choices: tags.map(t => choice(t, f.tags.includes(t), { ...f, tags: swap(f.tags, t) })) }] : []),
  ];
}

const timeLabel = (m: number) => TIMES.find(([n]) => n === m)?.[1] ?? `עד ${m} דקות`;

/** What nobody should get, by the words and by the filter window. */
export function refusedIn(f: Filter): { diets: DietId[]; foods: string[] } {
  const said = understand(f.text), kosher = said.kosher ?? f.kosher;
  const diets = [...f.diets, ...said.diets, ...said.noKinds.map(k => (k === 'meat' ? 'meat' as const : 'milk' as const)),
    ...(kosher === 'פרווה' || kosher === 'חלבי' ? ['meat' as const] : []), ...(kosher === 'פרווה' || kosher === 'בשרי' ? ['milk' as const] : [])];
  return { diets: [...new Set<DietId>(diets)], foods: [...said.without, ...(said.noTastes.includes('spicy') ? ['פלפל חריף'] : [])] };
}

/** What is looked for although it sounds like a refusal, each with the search that leaves it out. */
export const doubts = (f: Filter): Array<{ name: string; without: Filter }> => understand(f.text).doubts.map(({ word, name }) => ({ name, without: { ...f, text: f.text.includes(word) ? f.text.replace(word, `בלי ${name}`) : `בלי ${name}` } }));

/** What was understood and chosen, in words, each with the filter that is left without it; null when it is a part of the text. */
export function summary(f: Filter, recipes: Recipe[] = []): Array<{ label: string; without: Filter | null; /** It was not understood, and is said for that reason. */ isLost?: true }> {
  const said = understand(f.text);
  /** Some things have no shelf and are still in a recipe. */
  const isThere = (w: string) => isFood(w) || recipes.some(r => r.parts.some(p => p.ingredients.some(i => isThing(i.name, unquoted(w)))));
  return [
    ...(said.maxMinutes ? [{ label: timeLabel(said.maxMinutes), without: null }] : []),
    ...[...said.diets.map(dietName), ...said.without.filter(isThere)].map(w => ({ label: `בלי ${w}`, without: null })),
    ...said.without.filter(w => !isThere(w) && !unknowable(f.text)?.includes(w)).map(w => ({ label: `לא הכרתי: ״${w}״`, without: null, isLost: true as const })),
    ...(/אלרג|רגיש(?:ה|ים|ות)? ל|allerg/i.test(f.text) && !/(?:לא|אין) \S*(?:אלרג|רגיש)/.test(f.text) && !said.diets.length && !said.without.length && !said.noKinds.length ? [{ label: 'לא הבנתי למה האלרגיה. אפשר לסמן ב״סינון״', without: null, isLost: true as const }] : []),
    ...(unknowable(f.text) ? [{ label: `״${unknowable(f.text)}״: את זה האפליקציה לא יודעת לבדוק`, without: null, isLost: true as const }] : []),
    ...(said.servings ? [{ label: `ל-${said.servings}`, without: null }] : []),
    ...(said.kosher ? [{ label: said.kosher, without: null }] : []),
    ...(said.oneVessel ? [{ label: 'כלי אחד', without: null }] : []),
    ...said.noKinds.map(k => ({ label: k === 'meat' ? 'בלי בשר' : 'לא חלבי', without: null })),
    ...said.tastes.map(t => ({ label: `טעם ${tasteName(t)}`, without: null })),
    ...said.noTastes.map(t => ({ label: `לא ${tasteName(t)}`, without: null })),
    ...(said.noDishes ?? []).map(w => ({ label: `לא ${w}`, without: null })),
    ...said.ways.map(w => ({ label: wayName(w), without: null })),
    ...said.noWays.map(w => ({ label: `בלי ${avoidedName(w)}`, without: null })),
    ...(f.loved ? [{ label: 'מועדפים', without: { ...f, loved: undefined } }] : []),
    ...(f.maxMinutes ? [{ label: timeLabel(f.maxMinutes), without: { ...f, maxMinutes: undefined } }] : []),
    ...f.spans.map(id => ({ label: SPANS.find(s => s.id === id)!.name, without: { ...f, spans: f.spans.filter(x => x !== id) } })),
    ...f.tastes.map(t => ({ label: `טעם ${tasteName(t)}`, without: { ...f, tastes: f.tastes.filter(x => x !== t) } })),
    ...f.ways.map(w => ({ label: wayName(w), without: { ...f, ways: f.ways.filter(x => x !== w) } })),
    ...f.noWays.map(w => ({ label: `בלי ${avoidedName(w)}`, without: { ...f, noWays: f.noWays.filter(x => x !== w) } })),
    ...(f.kosher ? [{ label: f.kosher, without: { ...f, kosher: undefined } }] : []),
    ...(f.category ? [{ label: CATEGORIES[f.category].name, without: { ...f, category: undefined } }] : []),
    ...f.with.map(id => ({ label: `עם ${stockItem(id)?.name ?? id}`, without: { ...f, with: f.with.filter(x => x !== id) } })),
    ...f.diets.map(d => ({ label: `בלי ${dietName(d)}`, without: { ...f, diets: f.diets.filter(x => x !== d) } })),
    ...f.tags.map(t => ({ label: t, without: { ...f, tags: f.tags.filter(x => x !== t) } })),
  ];
}

/* ---------- quick filters ---------- */

export interface QuickFilter {
  label: string;
  isOn: (f: Filter) => boolean;
  toggle: (f: Filter) => Filter;
}

const QUICK_MINUTES = 30;

/** Only filters that lead somewhere: the kinds and the common tags that the book really has. */
export function quickFilters(recipes: Recipe[]): QuickFilter[] {
  const count = new Map<string, number>();
  for (const t of recipes.flatMap(r => r.tags)) count.set(t, (count.get(t) ?? 0) + 1);
  const tags = [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t);
  const kinds = (['בשרי', 'חלבי', 'פרווה'] as const).filter(k => recipes.some(r => r.kosher === k));
  const without = (f: Filter, t: string) => f.tags.filter(x => x !== t);
  return [
    { label: 'עד חצי שעה', isOn: f => f.maxMinutes === QUICK_MINUTES, toggle: f => ({ ...f, spans: [], maxMinutes: f.maxMinutes === QUICK_MINUTES ? undefined : QUICK_MINUTES }) },
    ...kinds.map((k): QuickFilter => ({ label: k, isOn: f => f.kosher === k, toggle: f => ({ ...f, kosher: f.kosher === k ? undefined : k }) })),
    ...tags.map((t): QuickFilter => ({ label: t, isOn: f => f.tags.includes(t), toggle: f => ({ ...f, tags: f.tags.includes(t) ? without(f, t) : [...f.tags, t] }) })),
  ];
}
