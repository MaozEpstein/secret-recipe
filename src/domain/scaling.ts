import type { Recipe } from './recipe';

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 4;
export const SCALE_MARKS = [0.5, 1, 1.25, 1.5, 2, 3] as const;

export const clampScale = (n: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, n));

/** One quarter up or down, landing on whole quarters even from a typed 1.3. */
export function nudge(scale: number, direction: 1 | -1): number {
  const quarters = scale * 4;
  const next = direction === 1 ? Math.floor(quarters + 1e-6) + 1 : Math.ceil(quarters - 1e-6) - 1;
  return clampScale(next / 4);
}

const GLYPHS: Record<string, number> = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅞': 7 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅙': 1 / 6, '⅕': 1 / 5 };

/** Reads what a person may type: 1.25, 1,25, 1¼, 1 1/4, 1/2. Null when it is not an amount. */
export function parseAmount(input: string): number | null {
  const s = input.trim().replace(',', '.');
  let value: number | null = null;
  const glyph = s.match(/^(\d*)\s*([½¼¾⅓⅔⅛⅞⅜⅝⅙⅕])$/);
  const mixed = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (glyph) value = Number(glyph[1] || 0) + GLYPHS[glyph[2]!]!;
  else if (mixed) value = Number(mixed[1] || 0) + Number(mixed[2]) / Number(mixed[3]);
  else if (/^\d+(\.\d+)?$|^\.\d+$/.test(s)) value = Number(s);
  return value !== null && Number.isFinite(value) && value > 0 ? value : null;
}

export function parseScale(input: string): number | null {
  const value = parseAmount(input);
  return value === null ? null : clampScale(value);
}

/**
 * Where a scale sits among the marks: 0 is the first mark, 5 the last. The marks are evenly
 * spaced, although the numbers are not, and other values land between them.
 */
export function markPosition(scale: number): number {
  const points: Array<[number, number]> = [...SCALE_MARKS.map((m, i): [number, number] => [m, i]), [MAX_SCALE, 5.4]];
  for (let k = 1; k < points.length; k++) {
    const [a, at] = points[k - 1]!;
    const [b, bt] = points[k]!;
    if (scale <= b) return at + ((bt - at) * (scale - a)) / (b - a);
  }
  return 5.4;
}

export interface Setup {
  setup: string;
  time: string;
  note: string;
}

/** What a recipe that says nothing about other amounts needs to be told. Only what is true for every dish that is made so. */
function kindNote(recipe: Recipe, scale: number): string {
  if (scale > 0.75 + 1e-6 && scale < 1.25 - 1e-6) return '';
  const told = recipe.steps.map(s => `${s.verb} ${s.detailed ?? s.short}`).join(' '), much = scale >= 1.5 - 1e-6, little = scale <= 0.75 + 1e-6;
  if (recipe.parts.some(p => p.ingredients.some(i => /^שמן.*טיגון עמוק/.test(i.name)))) return much ? 'אותו גובה של שמן, ויותר סבבים.' : '';
  if (/אופים|לאפות|אפיי?ה|לתנור|בתנור|לאפיה/.test(told)) {
    if (/עוגי|לחמני|פית(ה|ות)|קציצ|בורקס|כדורים|מאפינס|פיצה|סופגני/.test(recipe.title)) return much ? 'שכבה אחת בכל תבנית. הזמן הוא לכל תבנית, ולא מוכפל.' : '';
    if (/עוגה|עוגת|פשטיד|קיש( |$)|לזניה|קוגל|קיגל|בראוני|לחם/.test(recipe.title)) return little ? 'בתבנית קטנה יותר, כדי שהגובה יישאר אותו דבר. בודקים מוקדם.' : 'כל כמות של המתכון נאפית בתבנית משלה, ואז הזמן לא משתנה. בתבנית אחת עמוקה צריך יותר זמן, ובודקים במרכז.';
    return much ? 'שכבה אחת בכל תבנית, ולא מצופפים. בתבנית מלאה צריך יותר זמן.' : '';
  }
  if (/לסיר|בסיר|הסיר|רתיחה|מרתיחים/.test(told)) return much ? 'סיר גדול יותר. הרתיחה מגיעה לאט, וסופרים את הזמן ממנה.' : little ? 'מעט נוזל מתאדה מהר. בודקים באמצע, ומוסיפים מים אם צריך.' : '';
  return much && /מחבת|מטגנים/.test(told) ? 'בכמה סבבים. מחבת צפופה מתקררת.' : '';
}

/** The pan, time and warning that fit this scale. Cooking time never grows with the amount by itself. */
export function setupFor(recipe: Recipe, scale: number): Setup {
  const rule = recipe.scaling.find(r => scale <= r.upTo + 1e-6) ?? recipe.scaling.at(-1)!;
  // "{n}" is written only where the work is divided, so it is never fewer than two.
  // A tin holds a tenth more than its amount, and not a quarter: what is left over needs a tin of its own.
  const tins = /תבניות/.test(rule.setup), many = Math.max(2, tins ? Math.ceil(scale / 1.1 - 1e-6) : Math.round(scale));
  const fill = (t: string) => t.replaceAll('{n}', String(many));
  // On an oven tray there are pieces, and fewer of them are not lower.
  const low = tins && /\{n\}/.test(rule.setup) && !/תבניות תנור/.test(rule.setup) && scale / many < 0.85 ? 'כל תבנית מלאה פחות מהרגיל, ולכן בודקים כמה דקות קודם.' : '';
  const note = [fill(rule.note ?? ''), low].filter(Boolean).join(' ') || (recipe.scaling.length === 1 ? kindNote(recipe, scale) : '');
  return { setup: fill(rule.setup), time: rule.time, note };
}

/** How long it takes, which is written for the usual amount: a large one takes longer, and nobody measured how much. */
export const timeFor = (recipe: Recipe, scale: number) => (scale > 1.5 ? `${recipe.totalTime} לכמות הרגילה, ובכמות כזאת יותר` : `${recipe.totalTime} סך הכול`);

export function servingsLabel(recipe: Recipe, scale: number): string {
  const n = Math.max(1, Math.round(recipe.servings.amount * scale));
  return n === 1 ? recipe.servings.one : `${n} ${recipe.servings.many}`;
}
