import type { TasteId } from '../taste';
import type { CategoryId } from '../../theme/categories';
import { lookOf } from '../pantry';
import type { Ingredient, Recipe, Unit } from '../recipe';

/** The chosen options of every slot, in the order they were chosen. */
export type Picks = Record<string, string[]>;

export interface Option {
  /** Letters only: it is written into the address. */
  id: string;
  name: string;
  /** Kitchen items it takes. Defaults to the item with the same id. */
  needs?: string[];
  kosher?: 'בשרי' | 'חלבי';
  /** Options of other slots that it does not work with. */
  except?: string[];
  /** Options of other slots that it does not work with when they are all there together. */
  never?: string[][];
  /** Options that it is not put with by itself, though a person may: fish and milk, or two things that do not suit each other. */
  shy?: string[];
  /** What it makes the whole dish taste of. */
  tastes?: TasteId[];
  /** Always possible and not exciting: it is chosen only when nothing else is at home. `fine`: and the dish is not a lesser one for it. */
  plain?: true | 'fine';
  /** What remained from yesterday. It is never chosen, nor asked to be bought, when it is not marked as being at home. */
  left?: true;
}

export interface Slot { id: string; title: string; min: number; max: number; /** How many are chosen by themselves. */ best?: number; options: Option[] }

export interface Built {
  title: string;
  category: CategoryId;
  minutes: number;
  servings?: Recipe['servings'];
  parts: Array<{ name: string; ingredients: Ingredient[] }>;
  steps: Recipe['steps'];
  scaling: Recipe['scaling'];
}

export interface Template {
  id: string;
  name: string;
  /** What it is good for, in a few words. */
  blurb: string;
  /** What can be done before the guests come, and what cannot. */
  ahead: string;
  slots: Slot[];
  build: (p: Picks) => Built;
}

/* ---------- ingredients ---------- */

type Names = Partial<Pick<Ingredient, 'singular' | 'short' | 'shortSingular'>>;
export const ing = (id: string, name: string, amount: number, unit: Unit, names: Names = {}): Ingredient => ({ id, name, ...names, amount, unit, ...lookOf(name, unit, amount), ...names });

/** "{a}, {b} ו-{c}" */
export function refs(items: Array<Ingredient | string>): string {
  const all = items.map(i => `{${typeof i === 'string' ? i : i.id}}`);
  return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} ו-${all.at(-1)}`;
}
/** "גזר וכרוב" */
export const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ו${names.at(-1)}`);

/** Adds "עם …" only while the title stays short enough to be large. When the first of them is the heart of the dish, it is named even at the cost of the taste. */
export const titled = (start: string, taste: string, extra: string[], heart = false) => {
  for (const t of heart ? [taste, ''] : [taste]) for (const n of [2, 1]) { const whole = `${start}${t} עם ${and(extra.slice(0, n))}`; if (extra.length >= n && whole.length <= 27) return whole; }
  return start + taste;
};

/* ---------- vegetables ---------- */

interface Vegetable {
  /** In titles: "פשטידת קישואים". */
  title: string;
  many: string;
  one?: string;
  /** Grams of one piece, or of one cup. */
  weighs: number;
  by: 'piece' | 'cup';
  /** hard ones go into the pan first, soft ones last. */
  cooks: 'hard' | 'mid' | 'soft';
  /** Less of it than of the others. */
  share?: number;
  grated?: readonly [many: string, one: string];
  /** How it goes into a salad, when it is too hard for cubes. */
  raw?: readonly [many: string, one: string];
  /** What goes into a patty by the cup: leaves, and what is too large to count in whole ones. */
  fine?: readonly [name: string, weighs: number];
}

export const VEGETABLES: Record<string, Vegetable> = {
  onion: { title: 'בצל', many: 'בצלים', one: 'בצל', weighs: 120, by: 'piece', cooks: 'hard', share: 0.6, grated: ['בצלים מגוררים וסחוטים', 'בצל מגורר וסחוט'] },
  carrot: { title: 'גזר', many: 'גזרים', one: 'גזר', weighs: 100, by: 'piece', cooks: 'hard', grated: ['גזרים מגוררים', 'גזר מגורר'], raw: ['גזרים מגוררים', 'גזר מגורר'] },
  potato: { title: 'תפוחי אדמה', many: 'תפוחי אדמה', one: 'תפוח אדמה', weighs: 170, by: 'piece', cooks: 'hard', grated: ['תפוחי אדמה מגוררים וסחוטים', 'תפוח אדמה מגורר וסחוט'] },
  sweetpotato: { title: 'בטטה', many: 'בטטות', one: 'בטטה', weighs: 250, by: 'piece', cooks: 'hard', fine: ['בטטה מגוררת', 120] },
  pumpkin: { title: 'דלעת', many: 'קוביות דלעת', weighs: 120, by: 'cup', cooks: 'hard' },
  cauliflower: { title: 'כרובית', many: 'פרחי כרובית', weighs: 100, by: 'cup', cooks: 'hard' },
  broccoli: { title: 'ברוקולי', many: 'פרחי ברוקולי', weighs: 90, by: 'cup', cooks: 'mid' },
  pepper: { title: 'פלפלים', many: 'פלפלים', one: 'פלפל', weighs: 150, by: 'piece', cooks: 'mid' },
  zucchini: { title: 'קישואים', many: 'קישואים', one: 'קישוא', weighs: 180, by: 'piece', cooks: 'mid', grated: ['קישואים מגוררים וסחוטים', 'קישוא מגורר וסחוט'] },
  eggplant: { title: 'חצילים', many: 'חצילים', one: 'חציל', weighs: 300, by: 'piece', cooks: 'mid' },
  cabbage: { title: 'כרוב', many: 'כרוב קצוץ', weighs: 80, by: 'cup', cooks: 'mid' },
  mushrooms: { title: 'פטריות', many: 'פטריות פרוסות', weighs: 80, by: 'cup', cooks: 'mid' },
  tomato: { title: 'עגבניות', many: 'עגבניות', one: 'עגבנייה', weighs: 120, by: 'piece', cooks: 'soft' },
  spinach: { title: 'תרד', many: 'עלי תרד', weighs: 30, by: 'cup', cooks: 'soft', share: 0.35, fine: ['עלי תרד קצוצים דק', 30] },
  peas: { title: 'אפונה', many: 'אפונה', weighs: 145, by: 'cup', cooks: 'soft' },
  corn: { title: 'תירס', many: 'גרגרי תירס', weighs: 160, by: 'cup', cooks: 'soft' },
  cucumber: { title: 'מלפפונים', many: 'מלפפונים', one: 'מלפפון', weighs: 110, by: 'piece', cooks: 'soft' },
  leek: { title: 'כרישה', many: 'כרישות', one: 'כרישה', weighs: 150, by: 'piece', cooks: 'mid', share: 0.7 },
  fennel: { title: 'שומר', many: 'שומרים', one: 'שומר', weighs: 220, by: 'piece', cooks: 'hard', raw: ['שומרים בפרוסות דקות', 'שומר בפרוסות דקות'] },
  beet: { title: 'סלק', many: 'סלקים', one: 'סלק', weighs: 170, by: 'piece', cooks: 'hard', raw: ['סלקים מגוררים', 'סלק מגורר'] },
  greenbeans: { title: 'שעועית ירוקה', many: 'שעועית ירוקה חתוכה', weighs: 110, by: 'cup', cooks: 'mid' },
  leftpotato: { title: 'תפוחי אדמה', many: 'תפוחי אדמה מבושלים מאתמול', one: 'תפוח אדמה מבושל מאתמול', weighs: 170, by: 'piece', cooks: 'mid' },
  leftpasta: { title: 'פסטה', many: 'פסטה מבושלת מאתמול', weighs: 110, by: 'cup', cooks: 'mid' },
  lettuce: { title: 'חסה', many: 'חסה קרועה', weighs: 50, by: 'cup', cooks: 'soft', share: 0.4 },
};

const LEFT: Record<string, string> = { leftpotato: 'תפוחי אדמה מאתמול', leftpasta: 'פסטה מאתמול' };
export const vegetableSlot = (ids: string[], min: number, max: number, best: number): Slot => ({
  id: 'veg', title: min ? 'ירקות' : 'ירקות, אם רוצים', min, max, best, options: ids.map(id => (LEFT[id] ? { id, name: LEFT[id], left: true, except: [id.replace('left', '')] } : { id, name: VEGETABLES[id]!.title })),
});

export interface Vegetables { all: Ingredient[]; hard: Ingredient[]; mid: Ingredient[]; soft: Ingredient[]; titles: string[] }

/** Divides a total weight between the chosen vegetables, in pieces or cups that a cook would count. */
export function vegetables(ids: string[], grams: number, cut: string): Vegetables {
  const shares = ids.map(id => VEGETABLES[id]!.share ?? 1);
  // Spinach alone would otherwise fill the whole weight: 25 cups of leaves.
  const sum = Math.max(0.6, shares.reduce((a, b) => a + b, 0));
  const all = ids.map((id, k) => {
    const v = VEGETABLES[id]!, fine = cut === 'grated' ? v.fine : undefined, amount = (grams * shares[k]!) / sum / (fine?.[1] ?? v.weighs);
    if (fine || v.by === 'cup') return ing(id, fine?.[0] ?? v.many, Math.max(0.5, Math.round(amount * 2) / 2), 'cup');
    const [many, one] = cut === 'grated' ? v.grated! : cut === 'raw' ? v.raw ?? [`${v.many} בקוביות`, `${v.one} בקוביות`] : [`${v.many} ${cut}`, `${v.one} ${cut}`];
    // Half an onion can be taken as well. From three on it no longer matters.
    return ing(id, many, amount < 2.75 ? Math.max(0.5, Math.round(amount * 2) / 2) : Math.round(amount), 'piece', cut === 'grated' || cut === 'raw' ? { singular: one } : { singular: one, short: v.many, shortSingular: v.one });
  });
  const of = (cooks: Vegetable['cooks']) => all.filter((_, k) => VEGETABLES[ids[k]!]!.cooks === cooks);
  return { all, hard: of('hard'), mid: of('mid'), soft: of('soft'), titles: ids.map(id => VEGETABLES[id]!.title) };
}

/* ---------- hot ---------- */

/** Never chosen by itself: not everyone at the table likes it. */
export const HEAT: Slot = { id: 'hot', title: 'שיהיה חריף?', min: 0, max: 1, best: 0, options: [{ id: 'chiliflakes', name: 'צ׳ילי גרוס', tastes: ['spicy'] }, { id: 'hotpepper', name: 'פלפל חריף', tastes: ['spicy'] }] };
export const heat = (p: Picks): Ingredient | undefined => ({
  chiliflakes: ing('hot', 'צ׳ילי גרוס', 1, 'tsp'),
  hotpepper: ing('hot', 'פלפלים חריפים קצוצים, בלי גרעינים', 1, 'piece', { singular: 'פלפל חריף קצוץ, בלי גרעינים', short: 'פלפלים חריפים', shortSingular: 'פלפל חריף' }),
})[p.hot?.[0] ?? ''];

/* ---------- steps and pans ---------- */

type Step = Recipe['steps'][number];
export const step = (id: string, verb: string, time: string, short: string, detailed: string, doneWhen: string, more: Partial<Step> = {}): Step => ({ id, verb, ...(time && { time }), short, detailed, doneWhen, ...more });
export const only = <T,>(...list: Array<T | false | undefined | null | ''>): T[] => list.filter(Boolean) as T[];

type Rule = Recipe['scaling'][number];
/** On the stove more food needs a wider pan, and beyond that a second one. `half` is for so little that the usual pan is too large. */
export const onStove = (small: string, large: string, several: string, time: string, why: string, half?: Omit<Rule, 'upTo' | 'time'> & { time?: string }, many = 'מחלקים הכול שווה בשווה בין הכלים, וכל אחד מהם מתבשל לפי אותן הוראות.'): Recipe['scaling'] => [
  ...(half ? [{ upTo: 0.6, time, ...half }] : []),
  { upTo: 1.1, setup: small, time },
  { upTo: 2.1, setup: large, time, note: why },
  { upTo: 4, setup: several, time, note: many },
];

export const PORTIONS = { amount: 4, one: 'מנה אחת', many: 'מנות' };
