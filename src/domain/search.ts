import { CATEGORIES } from '../theme/categories';
import { scaleIngredient } from './amounts';
import { dishName, groupDishes, type Dish } from './book';
import type { Recipe } from './recipe';

/** Everything the reader asked for. The advanced filter of a later stage adds fields here. */
export interface Filter {
  text: string;
  maxMinutes?: number;
  kosher?: Recipe['kosher'];
  tags: string[];
}

export const NO_FILTER: Filter = { text: '', tags: [] };
export const isFiltering = (f: Filter) => Boolean(f.text.trim() || f.maxMinutes || f.kosher || f.tags.length);

/* ---------- Hebrew words ---------- */

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/** Without vowel points and quote marks, final letters like regular ones, "יי" like "י". */
const plain = (text: string) =>
  text.toLowerCase().replace(/[\u0591-\u05BD\u05BF-\u05C7"'׳״`’]/g, '').replace(/[ךםןףץ]/g, c => FINALS[c]!).replace(/יי+/g, 'י');

const wordsOf = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** The word without its plural or feminine ending: עגבניה and עגבניות are both עגבני. */
function stem(word: string): string {
  const cut = word.replace(/(ימ|ות|ה)$/, '');
  return cut.length >= 2 ? cut : word;
}

/** The word without a leading ו, ה, ב, ל, מ, ש or כ, when enough of it remains to be a word. */
const withoutPrefix = (word: string) => (/^[והבלמשכ]/.test(word) && word.length >= 4 ? word.slice(1) : word);

const sameWord = (word: string, asked: string) => word.startsWith(asked) || stem(word) === stem(asked);
const matchesWord = (word: string, asked: string) => sameWord(word, asked) || (withoutPrefix(word) !== word && sameWord(withoutPrefix(word), asked));
const contains = (text: string, asked: string) => wordsOf(text).some(w => matchesWord(w, asked));

/** Whether a text has every word of a phrase, in any form of it. Unlike the search, a mere beginning is not enough: שום is not שומשום. */
export const mentions = (text: string, phrase: string) => {
  const words = wordsOf(text).flatMap(w => [stem(w), stem(withoutPrefix(w))]);
  return wordsOf(phrase).every(p => words.includes(stem(p)));
};

export interface Piece { text: string; hit: boolean }

/** Splits a text so that the words that were searched for can be marked. */
export function markMatches(text: string, query: string): Piece[] {
  const asked = askedWords(query);
  return text.split(/([\s,.:·()־-]+)/).filter(Boolean).map(t => ({ text: t, hit: wordsOf(t).some(w => asked.some(a => matchesWord(w, a) || matchesWord(w, withoutPrefix(a)))) }));
}

const askedWords = (query: string) => wordsOf(query);

/* ---------- matching ---------- */

interface Match { score: number; reason: string }

/** Why one asked word fits this recipe; the strongest place wins. */
function matchWord(r: Recipe, asked: string): Match | null {
  if (contains(dishName(r), asked) || contains(r.title, asked)) return { score: 100, reason: '' };
  if (r.topic && contains(r.topic, asked)) return { score: 80, reason: '' };
  if (contains(CATEGORIES[r.category].name, asked)) return { score: 60, reason: '' };
  const ingredient = r.parts.flatMap(p => p.ingredients).find(i => contains(i.name, asked) || (i.singular && contains(i.singular, asked)));
  if (ingredient) {
    const s = scaleIngredient(ingredient, 1);
    return { score: 40, reason: `יש בו ${[s.amount === '1' ? '' : s.amount, s.unit, s.name].filter(Boolean).join(' ')}` };
  }
  const tag = r.tags.find(t => contains(t, asked));
  if (tag) return { score: 30, reason: `תגית: ${tag}` };
  if (contains(r.source.label, asked)) return { score: 30, reason: `מקור: ${r.source.label}` };
  if (contains(r.kosher, asked)) return { score: 20, reason: '' };
  return null;
}

function matchText(r: Recipe, asked: string[]): Match | null {
  const found = asked.map(a => matchWord(r, a));
  if (found.some(m => !m)) return null;
  const all = found as Match[];
  return { score: all.reduce((n, m) => n + m.score, 0), reason: [...new Set(all.map(m => m.reason).filter(Boolean))].join(' · ') };
}

export interface Hit extends Dish { reason: string }

/** Dishes that fit, best first. A dish holds only the versions that fit. */
export function search(recipes: Recipe[], filter: Filter): Hit[] {
  const pool = recipes.filter(r =>
    (!filter.maxMinutes || r.totalMinutes <= filter.maxMinutes)
    && (!filter.kosher || r.kosher === filter.kosher)
    && filter.tags.every(t => r.tags.includes(t)));

  const run = (asked: string[]) => new Map(pool.flatMap(r => { const m = matchText(r, asked); return m ? [[r, m] as const] : []; }));
  const asked = askedWords(filter.text);
  let found = run(asked);
  // "בלימון" is read as "לימון" only when it finds nothing as it was typed.
  if (!found.size) found = run(asked.map(withoutPrefix));

  const best = (d: Dish) => d.versions.map(v => found.get(v)!).reduce((a, b) => (b.score > a.score ? b : a));
  return groupDishes([...found.keys()])
    .map(d => ({ d, m: best(d) }))
    .sort((a, b) => b.m.score - a.m.score)
    .map(({ d, m }) => ({ ...d, reason: m.reason }));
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
    { label: 'עד חצי שעה', isOn: f => f.maxMinutes === QUICK_MINUTES, toggle: f => ({ ...f, maxMinutes: f.maxMinutes ? undefined : QUICK_MINUTES }) },
    ...kinds.map((k): QuickFilter => ({ label: k, isOn: f => f.kosher === k, toggle: f => ({ ...f, kosher: f.kosher === k ? undefined : k }) })),
    ...tags.map((t): QuickFilter => ({ label: t, isOn: f => f.tags.includes(t), toggle: f => ({ ...f, tags: f.tags.includes(t) ? without(f, t) : [...f.tags, t] }) })),
  ];
}
