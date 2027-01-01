import { exactEgg, inStep, isolate } from './amounts';
import type { Ingredient, Recipe } from './recipe';
import { setupFor } from './scaling';

/**
 * Step texts carry references in braces, so that every amount follows the scale:
 *   {flour}                          "2½ כוסות קמח"
 *   {flour:amount}                   "2½ כוסות"
 *   {zest?מלימון אחד|מ-# לימונים}    first form for exactly one, second otherwise; # is the amount
 *   {time}                           the cooking time that fits the scale
 */
const TOKEN = /\{([a-z][a-z0-9-]*)(?::(amount)|\?([^|{}]*)\|([^{}]*))?\}/g;

export interface Segment {
  text: string;
  /** True for amounts that follow the scale; they are emphasised on screen. */
  live: boolean;
}

export function referencedIds(text: string): string[] {
  return [...text.matchAll(TOKEN)].map(m => m[1]!).filter(id => id !== 'time');
}

/** An amount that somebody wrote in words does not follow the scale, and is not multiplied for them: it may be for each piece. */
/** A spoon to work with, and the palm of a hand. */
const TOOL = /(?<![א-ת])(?:(?:בעזרת|באמצעות|תחתית(?: של)?) (?:כוס|כף|כפית)|ו?(?:עם )?כף (?:היד|מחוררת|מסננת|חורים|עיגולים|גלידה)|(?:מערבבים|מכסים|ו?עם) (?:ב|עם )?כף (?=כדי|מכסים|ומ|את ))(?![א-ת])/g;
const WRITTEN = /(\d|[½¼¾⅓⅔]|חצי|רבע|שליש|שתי|שני|שלוש|ארבע|חמש)[ -]*(כוס|כוסות|כף|כפות|כפית|כפיות|גרם|מ״ל|ליטר|ק״ג|ביצים)(?![א-ת])|(?<![א-ת])ו?(כוס|כף|כפית)( וחצי| ורבע)? (?!עץ|גדולה|קטנה|אחרי|בכל|אחת אחרי)[א-ת]/;
/** What has to be said under a step when the amount is not the usual one. */
export function stepAsides(recipe: Recipe, step: Recipe['steps'][number], text: string, scale: number): string[] {
  if (scale === 1) return [];
  const all = recipe.parts.flatMap(p => p.ingredients), at = (id: string) => recipe.steps.find(s => referencedIds(s.short + (s.detailed ?? '')).includes(id))?.id;
  const eggs = referencedIds(text).flatMap(id => { const i = all.find(x => x.id === id); return i && at(id) === step.id ? [exactEgg(i, scale)] : []; }).filter(Boolean);
  // The app's own recipes are written with references, and what is written in words there is meant to stay.
  const own = recipe.id.startsWith('own-') && !/^(אלתור|גרסה)/.test(recipe.source.story ?? '');
  const written = own && text.replace(TOKEN, '').replace(TOOL, ' ').split(/[.?!]/).some(s => WRITTEN.test(s) && !/לכל |כל אח|של כ?-?\d|בגובה/.test(s));
  return [...new Set(eggs), ...(written ? ['הכמות שכתובה בשלב הזה היא למתכון הרגיל.'] : [])];
}

export function renderStepText(text: string, recipe: Recipe, scale: number): Segment[] {
  const byId = new Map<string, Ingredient>(recipe.parts.flatMap(p => p.ingredients.map(i => [i.id, i] as const)));
  const out: Segment[] = [];
  const push = (t: string, live: boolean) => { if (t) out.push({ text: isolate(t), live }); };
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    push(text.slice(at, m.index), false);
    at = m.index + m[0].length;
    const [, id, amountOnly, one, many] = m;
    if (id === 'time') { push(setupFor(recipe, scale).time, false); continue; }
    const said = inStep(byId.get(id!)!, scale);
    if (one !== undefined) push(said.value <= 1 ? (said.value < 0.99 ? one.replace(/^מ(\S+) אחד$/, `מ-${said.amount} $1`) : one) : many!.replace('#', said.amount), true);
    else push(amountOnly ? said.amount : said.full, true);
  }
  push(text.slice(at), false);
  return out;
}
