import type { Ingredient, Recipe } from './recipe';
import { mentions } from './search';

/** How a dish tastes, worked out from what is in it and how much, so that nobody has to mark it. */
export const TASTES = [
  { id: 'sweet', name: 'מתוק' },
  { id: 'salty', name: 'מלוח' },
  { id: 'spicy', name: 'חריף' },
  { id: 'sour', name: 'חמצמץ' },
  { id: 'creamy', name: 'קרמי' },
] as const;
export type TasteId = (typeof TASTES)[number]['id'];
export const tasteName = (id: TasteId) => TASTES.find(t => t.id === id)!.name;

/* ---------- how people say it ---------- */

const SAID: ReadonlyArray<readonly [TasteId, RegExp]> = [
  ['sweet', /^(מתוק|מתקתק)(ה|ים|ות)?$/],
  ['salty', /^(מלוח|מליח)(ה|ים|ות)?$/],
  ['spicy', /^(חריף|חריפ(ה|ים|ות)|פיקנטי(ת|ים|ות)?|ספייסי)$/],
  ['sour', /^(חמוץ|חמוצ(ה|ות)|חמצמץ|חמצמצ(ה|ים|ות)|לימוני(ת|ים|ות)?)$/],
  ['creamy', /^(קרמי|שמנתי)(ת|ים|ות)?$/],
];
/** "חמוצים" alone are pickles, so it is not a taste. */
export const tasteFrom = (word: string): TasteId | undefined => SAID.find(([, say]) => say.test(word))?.[0];

/** Things whose own name has a taste in it: "שמנת חמוצה" asks for sour cream, not for something sour. */
const NAMES = /^(שמנת (חמוצה|מתוקה)|פפריקה (חריפה|מתוקה)|צ[׳'’]?ילי (מתוק|חריף)|(פלפל|רוטב|סחוג) חריף|פלפלים חריפים|מלפפון חמוץ|מלפפונים חמוצים|כרוב חמוץ|תפוח אדמה מתוק|תירס מתוק|דג מלוח|(חמאה|בייגלה|קרקר) (מלוחה|מלוח))$/;
export const isNameWithTaste = (word: string, next: string) => NAMES.test(`${word.replace(/^ו(?=.{3})/, '')} ${next}`);

/* ---------- what gives it ---------- */

/** Strength of a tablespoon of it. The first name that fits wins. */
type Giver = readonly [names: string[], tastes: Partial<Record<TasteId, number>>, not?: string[]];
const GIVERS: Giver[] = [
  [['גרידה', 'גרידת', 'קליפת'], {}],
  [['צ׳ילי מתוק'], { sweet: 0.5 }],
  [['פלפל חריף', 'פפריקה חריפה', 'צ׳ילי', 'חריסה', 'אריסה', 'הריסה', 'סחוג', 'שאטה', 'טבסקו', 'ג׳לפניו', 'חלפיניו', 'קאיין', 'סריראצ׳ה', 'חריף'], { spicy: 1 }],
  [['סוכר', 'דבש', 'סילאן', 'מייפל', 'ריבה', 'ריבת', 'סירופ', 'סוכריות', 'מרנג'], { sweet: 1 }],
  [['שוקולד מריר'], { sweet: 0.2 }],
  [['חלב מרוכז', 'שוקולד', 'צימוקים', 'תמרים', 'חמוציות'], { sweet: 0.4 }],
  [['מיץ תפוזים', 'קטשופ'], { sweet: 0.12 }],
  [['סויה'], { salty: 1 }, ['משקה', 'חלב', 'שמן', 'שניצל', 'פולי', 'קמח', 'נקניקיות', 'קוביות', 'פתיתי', 'יוגורט', 'שמנת', 'מעדן', 'נבטי', 'לציטין']],
  [['אנשובי', 'צלפים'], { salty: 0.6 }],
  [['פרמזן'], { salty: 0.25 }],
  [['זיתים', 'בולגרית', 'פטה', 'צפתית', 'חלומי'], { salty: 0.2 }],
  [['מלפפון חמוץ', 'מלפפונים חמוצים', 'כרוב חמוץ'], { salty: 0.15, sour: 0.3 }],
  [['לימון', 'חומץ', 'ליים', 'רכז רימונים', 'סומק'], { sour: 1 }],
  [['שמנת חמוצה', 'יוגורט'], { creamy: 0.7, sour: 0.12 }],
  [['שמנת', 'קרם קוקוס', 'חלב קוקוס', 'מיונז', 'מסקרפונה'], { creamy: 1 }],
  [['טחינה', 'ריקוטה', 'קוטג׳', 'גבינה לבנה', 'גבינת שמנת'], { creamy: 0.7 }],
];

/** From how much in one portion it can be tasted. Anything hot at all is hot. */
/** A little sugar only feeds the yeast; a cake is sweet with very little of it. */
const SWEET_FROM: Partial<Record<Recipe['category'], number>> = { breads: 0.9, cakes: 0.15 };
const FROM: Record<TasteId, number> = { sweet: 0.45, salty: 0.45, spicy: 0, sour: 0.45, creamy: 1.2 };
/** In tablespoons. A piece is about the juice of one lemon. */
const SPOONS: Record<Ingredient['unit'], number> = { cup: 16, tbsp: 1, tsp: 1 / 3, pinch: 0.02, gram: 1 / 15, ml: 1 / 15, clove: 0.3, piece: 2 };

const given = new Map<string, Partial<Record<TasteId, number>>>();
function givenBy(name: string) {
  let found = given.get(name);
  if (!found) given.set(name, found = GIVERS.find(([names, , not]) => names.some(n => mentions(name, n)) && !not?.some(n => mentions(name, n)))?.[1] ?? {});
  return found;
}

const known = new WeakMap<Recipe, Set<TasteId>>();

export function tastesOf(r: Recipe): Set<TasteId> {
  let found = known.get(r);
  if (found) return found;
  const sum: Record<TasteId, number> = { sweet: 0, salty: 0, spicy: 0, sour: 0, creamy: 0 };
  for (const i of r.parts.flatMap(p => p.ingredients))
    for (const [taste, strength] of Object.entries(givenBy(i.name))) sum[taste as TasteId] += (strength * i.amount * SPOONS[i.unit]) / r.servings.amount;
  found = new Set(TASTES.map(t => t.id).filter(id => sum[id] > (id === 'sweet' ? SWEET_FROM[r.category] ?? FROM.sweet : FROM[id])));
  // Yogurt inside a cake makes it soft, not creamy.
  if (r.category === 'cakes' || r.category === 'breads') found.delete('creamy');
  // Who named the dish knows best: "עוגה פחות מתוקה" is the one thing a name can say the other way round.
  if (!/(לא|פחות|בלי)\s/.test(r.title)) for (const w of [r.title, ...r.tags].join(' ').split(/[\s,.־-]+/)) { const t = tasteFrom(w); if (t) found.add(t); }
  known.set(r, found);
  return found;
}

/** Someone who asks for something salty does not mean sweet and salty, unless they say so. */
const against = (asked: readonly TasteId[]): TasteId[] => (asked.includes('salty') && !asked.includes('sweet') ? ['sweet'] : []);

/** Why a recipe does not taste as it was asked to: "חמצמץ, לא מלוח"; null when it does. */
export function tasteMiss(r: Recipe, asked: readonly TasteId[]): string | null {
  const has = tastesOf(r), not = asked.filter(t => !has.has(t)), wrong = against(asked).filter(t => has.has(t));
  if (!not.length && !wrong.length) return null;
  // When all that was asked is there and something is against it, the whole taste is told: "מתוק ומלוח".
  const is = [...has].filter(t => !not.length || !asked.includes(t)).map(tasteName);
  return [...(is.length ? [is.join(' ו')] : []), ...(not.length ? [`לא ${not.map(tasteName).join(' ולא ')}`] : [])].join(', ');
}
/** Whether it tastes the opposite of what was asked. */
export const isAgainst = (r: Recipe, asked: readonly TasteId[]) => against(asked).some(t => tastesOf(r).has(t));
/** Whether an option of an improvised dish brings what was asked and nothing against it. */
export const brings = (tastes: readonly TasteId[] | undefined, asked: readonly TasteId[]) => (tastes && !against(asked).some(t => tastes.includes(t)) ? asked.filter(t => tastes.includes(t)).length : 0);
