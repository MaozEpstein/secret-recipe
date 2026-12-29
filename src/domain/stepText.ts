import { inStep, isolate } from './amounts';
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
    if (one !== undefined) push(said.value === 1 ? one : many!.replace('#', said.amount), true);
    else push(amountOnly ? said.amount : said.full, true);
  }
  push(text.slice(at), false);
  return out;
}
