import { BASICS, stockItem } from './stock';
import { DIETS } from './diet';
import { eveningOf } from './mix/choose';
import { isPhoto, type Photo } from './photos';

/**
 * What the devices of one home know together, and how what was done on two of them becomes one. Every device keeps its own copy, and
 * remembers what it last had in common with the others. Against that, a thing that is missing was removed, and a thing that is new was
 * added: so a heart that was taken off stays off, and nothing that was added anywhere is lost.
 */
export type Stores = Record<string, unknown>;

interface Kind {
  /** Under what name it is kept on the device. */
  key: string;
  /** What a device has before anything was done on it. */
  start: unknown;
  /** Whether it can be read at all. */
  fits(x: unknown): boolean;
  merge(base: unknown, mine: unknown, theirs: unknown): unknown;
  /** It happens by itself all the time, and may wait a little until it is sent. */
  quiet?: true;
}

/** The same thing, in whatever order its parts were written. */
const text = (x: unknown): string => JSON.stringify(x, (_, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)) ?? '';
export const same = (a: unknown, b: unknown) => text(a) === text(b);

/** What became of one thing. Undefined is a thing that is not there. */
function decide<T>(base: T | undefined, mine: T | undefined, theirs: T | undefined, both: (mine: T, theirs: T) => T): T | undefined {
  if (same(mine, base)) return theirs;
  if (same(theirs, base) || same(mine, theirs)) return mine;
  // Removed on one device and changed on the other: somebody still wants it.
  return mine === undefined ? theirs : theirs === undefined ? mine : both(mine, theirs);
}

interface Rule<T> {
  keyOf(x: T): string;
  valid(x: unknown): x is T;
  /** What an older version of the app does not know yet is not missing there because somebody removed it. */
  known?(x: T): boolean;
  both?(mine: T, theirs: T): T;
  newestFirst?: boolean;
  /** What was removed stays removed, also when it was changed elsewhere meanwhile: its file is no longer there. */
  isFinal?: true;
  tidy?(all: T[]): T[];
}
function mergeList<T>({ keyOf, valid, known = () => true, both = mine => mine, newestFirst, isFinal, tidy = all => all }: Rule<T>, base: unknown, mine: unknown, theirs: unknown): T[] {
  const list = (x: unknown) => (Array.isArray(x) ? x.filter(valid) : []);
  const mapOf = (x: unknown) => new Map(list(x).map(v => [keyOf(v), v]));
  const b = mapOf(base), m = mapOf(mine), t = mapOf(theirs);
  const isThere = (v: T | undefined): v is T => v !== undefined;
  if (isFinal) for (const k of b.keys()) if (!m.has(k) || !t.has(k)) { m.delete(k); t.delete(k); }
  const there = [...t].map(([k, v]) => (known(v) ? decide(b.get(k), m.get(k), v, both) : v)).filter(isThere);
  const here = [...m].filter(([k]) => !t.has(k)).map(([k, v]) => decide(b.get(k), v, undefined, both)).filter(isThere);
  return tidy(newestFirst ? [...here, ...there] : [...there, ...here]);
}
const listKind = <T>(key: string, rule: Rule<T>, start: T[] = []): Kind => ({ key, start, fits: Array.isArray, merge: (b, m, t) => mergeList(rule, b, m, t) });
const valueKind = <T>(key: string, start: T, fits: (x: unknown) => boolean, both: (mine: T, theirs: T) => T): Kind => ({ key, start, fits, merge: (b, m, t) => decide(b as T, m as T, t as T, both) });

const word = (x: unknown): x is string => typeof x === 'string';
const words: Rule<string> = { keyOf: x => x, valid: word };
const byTime = <T extends { at: number }>(most: number) => (all: T[]) => [...all].sort((a, b) => b.at - a.at).slice(0, most);
type Dated = { id: string; at: number };
const dated = (x: unknown): x is Dated => word((x as Dated | null)?.id) && typeof (x as Dated).at === 'number';

/** The same pot, marked on the phone and on the computer, was made once. */
const HOURS_12 = 12 * 3_600_000;
type Made = Dated & { how?: string };
function oncePerPot(all: Made[]): Made[] {
  const kept: Made[] = [];
  for (const c of [...all].sort((a, b) => a.at - b.at)) {
    const pot = kept.findIndex(k => k.id === c.id && c.at - k.at < HOURS_12);
    if (pot < 0) kept.push(c); else if (c.how) kept[pot] = { ...kept[pot]!, how: c.how };
  }
  return byTime<Made>(500)(kept);
}

interface Shopping { recipes: Array<{ id: string; scale: number }>; own: Array<{ id: string; text: string; past?: number }>; done: Record<string, number>; need: string[] }
const isShopping = (x: unknown): x is Shopping => { const s = x as Shopping | null; return Array.isArray(s?.recipes) && Array.isArray(s.own) && Array.isArray(s.need) && Boolean(s.done) && typeof s.done === 'object' && !Array.isArray(s.done); };
const EMPTY: Shopping = { recipes: [], own: [], done: {}, need: [] };
function mergeShopping(base: Shopping, mine: Shopping, theirs: Shopping): Shopping {
  const recipes = mergeList<Shopping['recipes'][number]>({ keyOf: r => r.id, valid: (r): r is Shopping['recipes'][number] => word((r as Dated | null)?.id), both: (a, b) => (b.scale > a.scale ? b : a) }, base.recipes, mine.recipes, theirs.recipes);
  const own = mergeList<Shopping['own'][number]>({ keyOf: o => o.id, valid: (o): o is Shopping['own'][number] => word((o as Dated | null)?.id), both: (a, b) => ((b.past ?? 0) > (a.past ?? 0) ? b : a) }, base.own, mine.own, theirs.own);
  const ticks = mergeList<[string, number]>({ keyOf: d => d[0], valid: (d): d is [string, number] => Array.isArray(d), both: (a, b) => (b[1] > a[1] ? b : a) }, Object.entries(base.done), Object.entries(mine.done), Object.entries(theirs.done));
  const ids = new Set(own.map(o => `own:${o.id}`));
  return {
    recipes, own,
    // The list was finished on one device while something was ticked on the other: a tick without its line would wait for the next list.
    done: Object.fromEntries(ticks.filter(([k]) => (k.startsWith('own:') ? ids.has(k) : recipes.length))),
    need: recipes.length ? mergeList(words, base.need, mine.need, theirs.need) : [],
  };
}

/** The same list that was finished on two devices is one list of the past. */
type PastList = { at: number; recipes?: Array<{ id: string; scale: number }>; own?: Array<{ text: string }> };
const listText = (p: PastList) => JSON.stringify([(p.recipes ?? []).map(r => `${r.id} ${r.scale}`).sort(), (p.own ?? []).map(o => o.text).sort()]);
const oncePerList = (all: PastList[]) => byTime<PastList>(20)(all.filter((p, k) => !all.some((o, j) => j !== k && Math.abs(o.at - p.at) < HOURS_12 && (o.at > p.at || (o.at === p.at && j < k)) && listText(o) === listText(p))));

const STRICT = ['all', 'vegetarian', 'vegan'];
interface First { ids: string[]; at: number }
const note = (x: unknown): x is { id: string; date: string } => word((x as Dated | null)?.id);

/**
 * Everything that is shared. What is about the device itself is not here: its colours, its sound, a pot that is on the fire next to it,
 * and its key, which must never leave it.
 */
export const SHARED: Readonly<Record<string, Kind>> = {
  loved: listKind('secret-recipe:loved', { ...words, newestFirst: true, tidy: all => all.slice(0, 500) }),
  cooked: listKind<Made>('secret-recipe:cooked', { keyOf: c => `${c.id} ${c.at}`, valid: dated, tidy: oncePerPot }),
  notes: listKind('secret-recipe:own-notes', { keyOf: n => n.id, valid: note, tidy: all => all.map((n, k) => ({ n, k })).sort((a, b) => (a.n.date === b.n.date ? a.k - b.k : a.n.date < b.n.date ? -1 : 1)).map(o => o.n).slice(-200) }),
  shopping: { key: 'secret-recipe:shopping', start: EMPTY, fits: isShopping, merge: (b, m, t) => mergeShopping(b as Shopping, m as Shopping, t as Shopping) },
  pastLists: listKind<PastList>('secret-recipe:shopping-past', { keyOf: p => String(p.at), valid: (p): p is PastList => typeof (p as Dated | null)?.at === 'number', tidy: oncePerList }),
  // Only what is known about them. The pictures are files of their own, and no single one of them is in the way of a shopping list.
  photos: listKind<Photo>('secret-recipe:photos', { keyOf: p => p.id, valid: isPhoto, isFinal: true, both: (a, b) => (b.main > a.main ? b : a), tidy: byTime(1000) }),
  stock: listKind('secret-recipe:stock', { ...words, known: id => Boolean(stockItem(id)) }, [...BASICS]),
  useFirst: valueKind<First>('secret-recipe:use-first', { ids: [], at: 0 }, x => Array.isArray((x as First | null)?.ids) && typeof (x as First).at === 'number', (a, b) => (b.at > a.at ? b : a)),
  // Two devices that do not agree: the one that forbids more, because the other mistake may hurt somebody.
  eating: valueKind<string>('secret-recipe:eating', 'all', word, (a, b) => (STRICT.indexOf(b) > STRICT.indexOf(a) ? b : a)),
  without: listKind('secret-recipe:without', { ...words, known: id => DIETS.some(d => d.id === id) }),
  withoutFoods: listKind('secret-recipe:without-foods', words),
  onlyFit: valueKind<boolean>('secret-recipe:only-fit', false, x => typeof x === 'boolean', mine => mine),
  opened: { ...listKind<Dated>('secret-recipe:opened', { keyOf: o => o.id, valid: dated, both: (a, b) => (b.at > a.at ? b : a), tidy: byTime(40) }), quiet: true },
  improvised: { ...listKind<Dated>('secret-recipe:improvised', { keyOf: o => `${o.id} ${eveningOf(o.at)}`, valid: dated, both: (a, b) => (b.at > a.at ? b : a), tidy: byTime(60) }), quiet: true },
};

/** Whether everything that this version of the app knows can be read. A file that cannot be must not be written over. */
export const readable = (stores: Stores) => Object.entries(SHARED).every(([name, kind]) => stores[name] === undefined || kind.fits(stores[name]));

/** `base` is null when these devices never met: then everything from both stays. What only a newer version of the app knows is passed on as it is. */
export function mergeStores(base: Stores | null, mine: Stores, theirs: Stores): Stores {
  const of = (stores: Stores | null, name: string) => { const x = stores?.[name], kind = SHARED[name]!; return kind.fits(x) ? x : kind.start; };
  return { ...theirs, ...Object.fromEntries(Object.entries(SHARED).map(([name, kind]) => [name, kind.merge(of(base, name), of(mine, name), of(theirs, name))])) };
}
