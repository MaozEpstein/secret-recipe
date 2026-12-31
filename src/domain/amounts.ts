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

/** Keeps "2½" and "45–50" in order inside Hebrew text. */
export function isolate(text: string): string {
  return text.replace(/\d+[½¼¾⅓⅔⅛⅞]|\d+–\d+/g, m => `\u2066${m}\u2069`);
}

/** Things that are counted, not measured: nobody adds 3¾ eggs. */
const isCounted = (unit: Unit) => unit === 'piece' || unit === 'clove';
/** What a knife divides, and the other half is kept: half an onion is half an onion, and half an egg is a mess. */
const HALVED = /^(בצל|גזר|קישוא|חציל|פלפל|גמב|בטט|תפוח|עגבני(ות|ה|יה)(?! שרי)|מלפפו|לימו|תפוז|חבוש|סלק|קולורבי|כרוב|כרובי|אבוקדו|אגס|בננ)/;
const canHalve = (i: Ingredient) => i.unit === 'piece' && HALVED.test(i.name);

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
  const raw = ingredient.amount * scale;
  const counted = isCounted(ingredient.unit);
  // From three on, a half no longer matters.
  const halves = canHalve(ingredient) && raw < 2.75;
  const value = !counted ? raw : halves ? Math.max(0.5, Math.round(raw * 2) / 2) : Math.max(1, Math.round(raw));

  let amount: string;
  let unit: string;
  if (ingredient.unit === 'gram' || ingredient.unit === 'ml') {
    const [small, large] = ingredient.unit === 'gram' ? ['גרם', 'ק״ג'] : ['מ״ל', 'ליטר'];
    const n = raw < 10 ? Math.max(1, Math.round(raw)) : Math.round(raw / 5) * 5;
    [amount, unit] = n >= 1000 ? [kilos(n / 1000), large] : [String(n), small];
  } else {
    const [n, measure] = readable(raw, ingredient.unit);
    amount = counted ? toFraction(value) : fraction(n, n < (measure === 'cup' ? 2 : 1));
    // "1 כוס" but "1¼ כוסות"
    unit = UNIT_NAMES[measure][(counted ? value : n) > 1.06 ? 1 : 0];
  }

  const metric = ingredient.metric;
  return {
    raw,
    value,
    amount,
    unit,
    name: value <= 1 && counted ? (ingredient.singular ?? ingredient.name) : counted && !ingredient.singular && value > 1 ? manyOf(ingredient.name) : ingredient.name,
    metric: metric ? `${Math.max(metric.per < 10 ? 1 : 5, roundMetric(raw * metric.per))} ${metric.unit}` : '',
    roundedFrom: counted && Math.abs(raw - value) > 0.01 ? toFraction(raw) : '',
  };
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
