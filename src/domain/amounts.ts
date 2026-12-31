import { manyOf } from './plural';
import type { Ingredient, Unit } from './recipe';

const FRACTIONS: ReadonlyArray<readonly [number, string]> = [
  [0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, ''],
];

const UNIT_NAMES: Record<Unit, readonly [one: string, many: string]> = {
  cup: ['כוס', 'כוסות'],
  tbsp: ['כף', 'כפות'],
  tsp: ['כפית', 'כפיות'],
  pinch: ['קורט', 'קורט'],
  gram: ['גרם', 'גרם'],
  ml: ['מ״ל', 'מ״ל'],
  clove: ['שן', 'שיני'],
  piece: ['', ''],
};

/**
 * The spoon or cup that a cook would take. "⅛ כוס" for 3 tablespoons would be a third too little, and nobody counts
 * 12 tablespoons: a small part of a cup is told in spoons, and many spoons in cups.
 */
function readable(n: number, unit: Unit): [number, Unit] {
  if (unit === 'cup' && n < 0.245) return n * 16 >= 0.95 ? readable(n * 16, 'tbsp') : [n * 48, 'tsp'];
  // Only when it is a part of a cup that has a mark on it.
  const cups = unit === 'tbsp' ? n / 16 : unit === 'tsp' ? n / 48 : 0;
  if (cups >= 0.49 && FRACTIONS.some(([f]) => Math.abs(f - (cups % 1)) <= 0.02 && f !== 1 / 8 && f !== 7 / 8)) return [cups, 'cup'];
  if (unit === 'tsp' && n >= 6) return [n / 3, 'tbsp'];
  return [n, unit];
}

/** A number as a cook reads it: 1.25 → "1¼". Never "0": the smallest amount is ⅛. */
export const toFraction = (n: number): string => fraction(n, true);

function fraction(n: number, eighths: boolean): string {
  let whole = Math.floor(n + 1e-6);
  const rest = n - whole;
  let best = FRACTIONS[0]!;
  for (const f of FRACTIONS.filter(([part]) => eighths || (part !== 1 / 8 && part !== 7 / 8))) if (Math.abs(f[0] - rest) <= Math.abs(best[0] - rest) + 1e-9) best = f;
  if (best[0] === 1) whole += 1;
  if (whole === 0) return best[1] || '⅛';
  return whole + best[1];
}

const ONE = String.raw`(?:\d+(?:[.,]\d+)?[½¼¾⅓⅔⅛⅞]?|[½¼¾⅓⅔⅛⅞])`;
/** A range is one thing, with everything that is in its numbers: "1.5–2", "2–2½". */
const RANGE = new RegExp(String.raw`(?<![\d.,])(?:${ONE}–${ONE}|\d+[½¼¾⅓⅔⅛⅞])`, 'g');
/** Keeps "2½" and "45–50" in order inside Hebrew text. */
export function isolate(text: string): string {
  return text.replace(RANGE, m => `\u2066${m}\u2069`);
}

/**
 * From a quarter of a cup on: the nearest mark, and where it is too far, the mark below it and spoons.
 * "½ כוס" for a third and a quarter more is a fifth too much, and no cup has a mark of ⅜.
 */
const MARKS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
function cups(n: number): [string, string] {
  const whole = Math.floor(n + 1e-6), at = MARKS.map(m => whole + m), near = at.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) - 1e-9 ? b : a));
  const said = (m: number): [string, string] => [fraction(m, false), UNIT_NAMES.cup[m > 1.06 ? 1 : 0]];
  if (Math.abs(near - n) / n <= 0.068) return said(near);
  let best = near, spoons = 0, off = Math.abs(near - n);
  for (const m of at) for (let k = 1; k <= 3; k++) {
    const d = Math.abs(m + k / 16 - n) + k * 0.004;
    if (m >= 0.24 && m < n && d < off) [best, spoons, off] = [m, k, d];
  }
  // Three eighths are six spoons, and that is shorter to say.
  if (best === 1 / 4 && spoons === 2) return ['6', 'כפות'];
  const [amount, unit] = said(best);
  return [amount, spoons ? `${unit} ועוד ${spoons === 1 ? 'כף' : `${spoons} כפות`}` : unit];
}

/** Things that are counted, not measured: nobody adds 3¾ eggs. */
const isCounted = (unit: Unit) => unit === 'piece' || unit === 'clove';
/** What is whole in the kitchen. All the rest a knife or a scale divides, and the other half is kept: an onion, a package of pasta, a bunch of dill. */
const WHOLE = /^(ביצ|חלמונ|חלבונ|על(י|ה|ים)( |$)|מקל|פרוס|פיל[הט]|שוק(?!ול)|כרע|כנפ|ירכ|שניצל|נקניק|לשון|דג(י|ים)?( |$)|דניס|לברק|פורל|סלמון|נתח|טבלי|גרגיר|שיני|שן|סטייק|צלע|בורי|אמנון|קרפיון|גבעול|ענפ|כוכב|ציפורנ|תמר|זית|אגוז|ביסקוויט)/;
const SACHETS = /אבקת אפ|סוכר וניל|סודה לשתי|פודינג|^שקי|ג׳לטין|שמרים/;
export const canHalve = (i: Pick<Ingredient, 'unit' | 'name'>) => i.unit === 'piece' && !WHOLE.test(i.name);

/** How many whole ones, or which part of one, a cook takes. */
export function countOf(i: Pick<Ingredient, 'unit' | 'name'>, n: number, /** As the recipe itself says it. */ written = false): number {
  const part = n - Math.floor(n + 1e-6);
  if (written && MARKS.some(m => Math.abs(m - part) < 0.011)) return n;
  if (!canHalve(i)) return Math.max(1, Math.round(n));
  if (n < 1) return MARKS.slice(1).reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) - 1e-9 ? b : a));
  // Of what comes in little bags a quarter is easy to leave, and half a bag more is too much.
  if (n < 2.75 && SACHETS.test(i.name)) return Math.round(n * 4) / 4;
  // From three on, a half no longer matters.
  return n < 2.75 ? Math.round(n * 2) / 2 : Math.round(n);
}

/** Oil to fry in is as deep as it has to be, and the rest is fried after it: twice the food is not two pots of oil. */
const DEEP = /^שמן.*(טיגון|לאפייה)/;
const isDeep = (i: Ingredient) => DEEP.test(i.name) && (/עמוק/.test(i.name) || (i.unit === 'cup' ? i.amount >= 2 : i.unit === 'ml' && i.amount >= 480));
/** How much of it there is at this scale. All the rest grows with the recipe. */
export const grown = (i: Ingredient, scale: number) => i.amount * (!isDeep(i) ? scale : scale <= 1.3 || /לאפייה/.test(i.name) ? 1 : 1.5);

/** A little of these is a lot: five grams more of gelatin are half as much again. */
const EXACT = /שמרים|ג׳לטין|ג'לטין|אבקת אפ|סודה לשתי|^מלח|אגר|פקטין|מלח לימון|חומצת לימון/;
const grams = (i: Ingredient, n: number) => {
  if (!EXACT.test(i.name)) return n < 10 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5;
  return n < 10 ? Math.max(0.5, Math.round(n * 2) / 2) : n < 50 ? Math.round(n) : Math.round(n / 5) * 5;
};

export interface ScaledAmount {
  /** The exact scaled quantity, in the ingredient's unit. */
  raw: number;
  /** What the cook should take, after rounding counted things. */
  value: number;
  amount: string;
  unit: string;
  name: string;
  metric: string;
  /** Set when a counted ingredient was rounded: "עיגלנו מ-3¾". */
  roundedFrom: string;
}

/** "1½ ק״ג", but 2,400 grams are 2.4: a third is not a mark on a scale. */
const kilos = (n: number) => (Math.abs(n * 4 - Math.round(n * 4)) < 0.02 ? toFraction(n) : String(+n.toFixed(2)));

export function scaleIngredient(ingredient: Ingredient, scale: number): ScaledAmount {
  const raw = grown(ingredient, scale);
  const counted = isCounted(ingredient.unit);
  const value = counted ? countOf(ingredient, raw, scale === 1) : raw;

  let amount: string;
  let unit: string;
  if (ingredient.unit === 'gram' || ingredient.unit === 'ml') {
    const [small, large] = ingredient.unit === 'gram' ? ['גרם', 'ק״ג'] : ['מ״ל', 'ליטר'];
    // At the usual amount it is as the recipe says it: 12 grams are not 10.
    const n = scale === 1 && Number.isInteger(raw * 2) ? raw : grams(ingredient, raw);
    [amount, unit] = n >= 1000 ? [kilos(n / 1000), large] : [n % 1 ? toFraction(n) : String(n), small];
  } else {
    const [n, measure] = readable(raw, ingredient.unit);
    // "1 כוס" but "1¼ כוסות"
    // Nobody measures 11¼ spoons or ¾ of a pinch, and ⅞ of a teaspoon is a teaspoon.
    const spoons = scale === 1 || counted ? n : measure === 'pinch' ? Math.max(1, Math.round(n)) : measure === 'tbsp' && n >= 8 ? Math.round(n) : measure !== 'cup' && n > 0.85 && n < 1 ? 1 : n;
    [amount, unit] = !counted && measure === 'cup' && n < 4 ? cups(n) : [counted ? toFraction(value) : fraction(spoons, spoons < 1 && measure !== 'cup'), UNIT_NAMES[measure][(counted ? value : spoons) > 1.06 ? 1 : 0]];
  }

  const metric = ingredient.metric;
  return {
    raw,
    value,
    amount,
    unit,
    name: value <= 1 && counted ? (ingredient.singular ?? ingredient.name) : counted && (!ingredient.singular || ingredient.singular === ingredient.name) && value > 1 ? manyOf(ingredient.name) : ingredient.name,
    metric: metric ? `${Math.max(metric.per < 10 ? 1 : 5, roundMetric(raw * metric.per))} ${metric.unit}` : '',
    roundedFrom: counted && Math.abs(raw - value) > 0.01 && toFraction(raw) !== amount ? toFraction(raw) : '',
  };
}

/** An egg that was rounded far, and how to take exactly what is needed. Empty where it does not matter. */
export function exactEgg(i: Ingredient, scale: number): string {
  if (i.unit !== 'piece' || !/^ביצ(ה|ים)/.test(i.name) || /הברש|קש(ה|ות)|דגים|מבושל/.test(i.name)) return '';
  const { raw, value, roundedFrom } = scaleIngredient(i, scale), part = Math.round((raw % 1) * 4);
  if (!roundedFrom || Math.abs(value - raw) / raw < 0.15 || part < 1 || part > 3) return '';
  const spoons = ['', 'כף', '2 כפות', '2½ כפות'][part]!;
  return value > raw ? `לדיוק: ${value === 1 ? 'טורפים את הביצה' : 'ביצה אחת טורפים לבד'}, ולוקחים ממנה רק ${spoons}.` : `לדיוק: טורפים עוד ביצה, ומוסיפים ממנה ${spoons}.`;
}

const roundMetric = (n: number) => (n < 20 ? Math.round(n) : Math.round(n / 5) * 5);

/** The ingredient as it is said inside a step: "2½ כוסות קמח". */
export function inStep(ingredient: Ingredient, scale: number): { full: string; amount: string; value: number } {
  const s = scaleIngredient(ingredient, scale);
  const name = s.value <= 1 && isCounted(ingredient.unit)
    ? (ingredient.shortSingular ?? ingredient.singular ?? ingredient.short ?? ingredient.name)
    : isCounted(ingredient.unit) && s.value > 1 && !ingredient.singular && !ingredient.shortSingular ? manyOf(ingredient.short ?? ingredient.name) : (ingredient.short ?? ingredient.name);
  const amount = [s.amount, s.unit].filter(Boolean).join(' ');
  return { full: `${amount} ${name}`, amount, value: s.value };
}
