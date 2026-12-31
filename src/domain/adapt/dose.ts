import type { Ingredient } from '../recipe';
import type { Dish } from './dish';

/**
 * How much of a taste a dish has to hold for it to be felt. Three spoons of lemon are a lot in a salad and vanish in a big pot, so
 * everything here is for a kilo of the finished dish: what is felt and still gentle, what nobody misses, and where it is ruined.
 * The numbers were gathered from some 270 published recipes and from studies of taste. Where they come from: docs/doses.md
 */
export type Dose = readonly [little: number, lot: number, most: number];

export const kilos = (d: Dish) => d.grams / 1000;
const beef = (d: Dish) => d.all.some(i => /^בשר (בקר|לבישול|טחון)|^לשון|^טחול|^כבד|אסאדו|כבש|שריר/.test(i.name));
const red = (d: Dish) => d.kind === 'eggs' || (d.kind === 'pan' && Boolean(d.get('crushed') ?? d.get('egg')));

/** Spoons of lemon juice, or of vinegar where there is meat. However heavy the pot is, nobody eats more than two of them. */
export function sourDose(d: Dish): Dose { const [a, b, most] = sourOf(d); return [a, b, Math.min(most, (d.portions * (d.kind === 'salad' ? 1.5 : 1.75)) / kilos(d))]; }
function sourOf(d: Dish): Dose {
  if (red(d)) return [1, 2.2, 3.4];
  switch (d.kind) {
    case 'soup': return [1.2, 2.6, 4.5];
    case 'stew': return d.meat && beef(d) ? [0.9, 2.3, 4.5] : [1.2, 2.8, 4];
    case 'rice': return [1.5, 3.4, 4.7];
    case 'pasta': return [1.3, 2.7, 3.7];
    case 'tray': return [1.6, 3.7, 5.3];
    case 'pan': return [1.3, 3, 4.5];
    case 'salad': return [2.4, 4.6, 6.7];
    case 'mash': return [2.8, 5, 7.5];
    default: return [1.2, 2.6, 4];
  }
}

/** Teaspoons of crushed chili. The heat of a dish is not what is written on the spice: fat, starch and meat swallow it. */
export function heatDose(d: Dish): Dose {
  if (d.r.totalMinutes >= 360 && d.kind === 'stew') return [0.5, 1.2, 3];
  if (red(d)) return [0.8, 1.7, 4];
  switch (d.kind) {
    case 'soup': return d.all.some(i => /^(עדשים|שעועית|אפונה|תפוח.? אדמה|בטט|דלעת|קמח|חומוס)/.test(i.name)) ? [0.65, 1.4, 3.5] : [0.45, 1.1, 2.5];
    case 'pan': case 'rice': return [1, 2.1, 5];
    case 'pasta': return [0.8, 1.7, 4];
    case 'fried': case 'burger': return d.meat || d.get('fish') ? [1.3, 2.8, 6] : [1.1, 2.4, 5];
    case 'breaded': return [1.6, 3.6, 7];
    case 'pie': case 'quiche': return [0.9, 2, 4.5];
    case 'salad': return [0.55, 1.4, 3];
    case 'mash': return [0.7, 1.7, 3.5];
    case 'spread': return [1.2, 2.7, 5];
    case 'pizza': case 'baked': return [0.55, 1.2, 2.5];
    default: return [0.85, 1.8, 4.5];
  }
}

/** Grams of sugar in a dish that is not a dessert: a spoon of it in a big pot only takes the edge off the tomatoes. */
export const sweetDose = (): Dose => [14, 28, 50];

/**
 * What to reach, for a little and for a lot. What is in the dish already grows by enough to be felt, and never to less than what such a
 * dish needs. Null when it is so near the limit that nothing honest is left to offer.
 */
export function goal(d: Dish, [little, lot, most]: Dose, was = 0, grow: readonly [number, number] = [1.5, 2.2]): [number, number | null] | null {
  const kg = kilos(d), cap = most * kg, a = Math.min(cap, Math.max(was * grow[0], little * kg)), b = Math.min(cap, Math.max(was * grow[1], lot * kg, a * 1.5));
  return a < was * 1.2 ? null : [a, b < a * 1.25 ? null : b];
}

/* ---------- how hot what is in it already is ---------- */

/** The heat sits in the white membranes: a pepper without them is a third of a teaspoon of chili, and one with them is a whole one. */
export const isCleaned = (i: Ingredient) => i.unit === 'piece' && /בלי (ה)?גרעינים|מנוקה|מנוקים|ללא גרעינים/.test(i.name);
export function heatOf(i: Ingredient): number {
  if (/מתוק/.test(i.name)) return 0;
  if (i.unit === 'piece') return i.amount * (isCleaned(i) ? 0.3 : 1);
  if (i.unit === 'gram') return i.amount / 20;
  const tsp = i.amount * (i.unit === 'cup' ? 48 : i.unit === 'tbsp' ? 3 : i.unit === 'pinch' ? 1 / 8 : i.unit === 'tsp' ? 1 : 0);
  return tsp * (/פפריקה/.test(i.name) ? 1 / 3 : /אריסה|חריסה|סחוג/.test(i.name) ? 1 / 4 : 1);
}
/** Grams of sugar. Honey and date syrup are heavy, and a fifth of them is water. */
export function sugarOf(i: Ingredient): number {
  const tbsp = i.amount * (i.unit === 'cup' ? 16 : i.unit === 'tbsp' ? 1 : i.unit === 'tsp' ? 1 / 3 : 0);
  return i.unit === 'gram' ? i.amount : tbsp * (/^(דבש|סילאן)/.test(i.name) ? 16.5 : 12.5);
}

/* ---------- garlic and spices ---------- */

/** Cloves. Cooked garlic takes three times as much as raw garlic, and in a salad more than this is harsh. Above twenty, more of it only makes the pot sweeter. */
export function garlicDose(d: Dish): Dose { const [a, b, most] = garlicOf(d), most20 = Math.min(most, Math.max(20, (d.get('garlic')?.amount ?? 0) * 1.5) / kilos(d)); return [a, b, most20]; }
function garlicOf(d: Dish): Dose {
  if (d.r.totalMinutes >= 360 && d.kind === 'stew') return [2.5, 6, 12];
  if (red(d)) return [3, 5.5, 8];
  switch (d.kind) {
    case 'soup': return [1.7, 3.2, 10];
    case 'stew': return d.get('fish') ? [5, 9, 12] : [2.5, 5, 12];
    case 'rice': return [2.6, 5.5, 9];
    case 'pasta': return [3.5, 6.5, 10];
    case 'pan': return [3.2, 6, 10];
    case 'tray': return [4, 8, 12];
    case 'fried': case 'burger': return [2, 4, 8];
    case 'pie': case 'quiche': return [2, 4, 6];
    case 'puree': return [4, 8, 12];
    case 'salad': return [1.1, 2.3, 3.5];
    case 'mash': case 'spread': return [1.8, 3.2, 4.5];
    case 'pizza': case 'baked': return [1.2, 2.2, 3.5];
    default: return [2, 4, 8];
  }
}

const TSP: ReadonlyArray<readonly [RegExp, wet: number, dry: number]> = [[/^כורכום/, 1.3, 1.3], [/^כמון/, 3, 5.5], [/^פפריקה/, 6, 6.5], [/קארי/, 7, 7], [/^כוסברה טחונה/, 3.3, 4], [/^בהרט|ראס אל/, 2.5, 4], [/^(רוזמרין|קינמון|פלפל אנגלי)/, 1, 2], [/^(תימין|אורגנו|זעתר)/, 2.5, 4]];
/** Those that turn a pot into medicine long before they are strong. */
const WARM = /^(כורכום|בהרט|ראס אל|קינמון|פלפל אנגלי|רוזמרין|תימין)/;
/** How many times as much of a spice: a third more of it is lost in a stew. Never to where it is bitter or dusty; 1 is to leave it. */
export function spiceTimes(d: Dish, i: Ingredient, level: 0 | 1): number {
  const wet = ['stew', 'soup', 'pan', 'rice', 'pasta', 'eggs', 'tray'].includes(d.kind), tsp = i.amount * (i.unit === 'tbsp' ? 3 : i.unit === 'tsp' ? 1 : i.unit === 'cup' ? 48 : 0);
  const limit = TSP.find(t => t[0].test(i.name)), f = WARM.test(i.name) ? [1.5, 2][level]! : [1.7, 2.5][level]!;
  if (!tsp || !limit) return f;
  const to = Math.min(f, (limit[wet ? 1 : 2] * kilos(d)) / tsp);
  return to < 1.2 ? 1 : to;
}
