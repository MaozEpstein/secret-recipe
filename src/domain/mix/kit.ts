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
  /** What it makes the whole dish taste of. */
  tastes?: TasteId[];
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

/** Adds "עם …" only while the title stays short enough to be large. */
export const titled = (start: string, extra: string[]) => {
  for (const n of [2, 1]) { const t = `${start} עם ${and(extra.slice(0, n))}`; if (extra.length >= n && t.length <= 27) return t; }
  return start;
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
}

export const VEGETABLES: Record<string, Vegetable> = {
  onion: { title: 'בצל', many: 'בצלים', one: 'בצל', weighs: 120, by: 'piece', cooks: 'hard', share: 0.6, grated: ['בצלים מגוררים', 'בצל מגורר'] },
  carrot: { title: 'גזר', many: 'גזרים', one: 'גזר', weighs: 100, by: 'piece', cooks: 'hard', grated: ['גזרים מגוררים', 'גזר מגורר'] },
  potato: { title: 'תפוחי אדמה', many: 'תפוחי אדמה', one: 'תפוח אדמה', weighs: 170, by: 'piece', cooks: 'hard', grated: ['תפוחי אדמה מגוררים וסחוטים', 'תפוח אדמה מגורר וסחוט'] },
  sweetpotato: { title: 'בטטה', many: 'בטטות', one: 'בטטה', weighs: 250, by: 'piece', cooks: 'hard', grated: ['בטטות מגוררות', 'בטטה מגוררת'] },
  pumpkin: { title: 'דלעת', many: 'קוביות דלעת', weighs: 120, by: 'cup', cooks: 'hard' },
  cauliflower: { title: 'כרובית', many: 'פרחי כרובית', weighs: 100, by: 'cup', cooks: 'hard' },
  broccoli: { title: 'ברוקולי', many: 'פרחי ברוקולי', weighs: 90, by: 'cup', cooks: 'mid' },
  pepper: { title: 'פלפלים', many: 'פלפלים', one: 'פלפל', weighs: 150, by: 'piece', cooks: 'mid' },
  zucchini: { title: 'קישואים', many: 'קישואים', one: 'קישוא', weighs: 180, by: 'piece', cooks: 'mid', grated: ['קישואים מגוררים וסחוטים', 'קישוא מגורר וסחוט'] },
  eggplant: { title: 'חצילים', many: 'חצילים', one: 'חציל', weighs: 300, by: 'piece', cooks: 'mid' },
  cabbage: { title: 'כרוב', many: 'כרוב קצוץ', weighs: 80, by: 'cup', cooks: 'mid' },
  mushrooms: { title: 'פטריות', many: 'פטריות פרוסות', weighs: 80, by: 'cup', cooks: 'mid' },
  tomato: { title: 'עגבניות', many: 'עגבניות', one: 'עגבנייה', weighs: 120, by: 'piece', cooks: 'soft' },
  spinach: { title: 'תרד', many: 'עלי תרד', weighs: 30, by: 'cup', cooks: 'soft', share: 0.35 },
  peas: { title: 'אפונה', many: 'אפונה', weighs: 145, by: 'cup', cooks: 'soft' },
  corn: { title: 'תירס', many: 'גרגרי תירס', weighs: 160, by: 'cup', cooks: 'soft' },
  cucumber: { title: 'מלפפונים', many: 'מלפפונים', one: 'מלפפון', weighs: 110, by: 'piece', cooks: 'soft' },
  lettuce: { title: 'חסה', many: 'חסה קרועה', weighs: 50, by: 'cup', cooks: 'soft', share: 0.4 },
};

export const vegetableSlot = (ids: string[], min: number, max: number, best: number): Slot => ({
  id: 'veg', title: min ? 'ירקות' : 'ירקות, אם רוצים', min, max, best, options: ids.map(id => ({ id, name: VEGETABLES[id]!.title })),
});

export interface Vegetables { all: Ingredient[]; hard: Ingredient[]; mid: Ingredient[]; soft: Ingredient[]; titles: string[] }

/** Divides a total weight between the chosen vegetables, in pieces or cups that a cook would count. */
export function vegetables(ids: string[], grams: number, cut: string): Vegetables {
  const shares = ids.map(id => VEGETABLES[id]!.share ?? 1);
  const sum = shares.reduce((a, b) => a + b, 0);
  const all = ids.map((id, k) => {
    const v = VEGETABLES[id]!, amount = (grams * shares[k]!) / sum / v.weighs;
    if (v.by === 'cup') return ing(id, v.many, Math.max(0.5, Math.round(amount * 2) / 2), 'cup');
    const [many, one] = cut === 'grated' ? v.grated! : [`${v.many} ${cut}`, `${v.one} ${cut}`];
    return ing(id, many, Math.max(1, Math.round(amount)), 'piece', { singular: one, short: v.many, shortSingular: v.one });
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

/** On the stove more food needs a wider pan, and beyond that a second one. */
export const onStove = (small: string, large: string, several: string, time: string, why: string): Recipe['scaling'] => [
  { upTo: 1.1, setup: small, time },
  { upTo: 2.1, setup: large, time, note: why },
  { upTo: 4, setup: several, time, note: 'מחלקים ל-{n} כלים, כדי שהכול יתבשל באותו קצב.' },
];

export const PORTIONS = { amount: 4, one: 'מנה אחת', many: 'מנות' };
