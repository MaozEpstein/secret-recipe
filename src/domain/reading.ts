import { scaleIngredient } from './amounts';
import type { Recipe } from './recipe';
import { setupFor } from './scaling';
import { renderStepText } from './stepText';

export const QUARTERS = Array.from({ length: 15 }, (_, i) => 0.5 + i / 4);
const strip = (s: string) => s.replace(/[\u2066\u2069]/g, '');

/**
 * What would look broken on the screen at any amount. The publishing checks stop on these, so the form that
 * edits a recipe asks the same questions before it saves.
 */
export function readingProblems(recipe: Recipe): string[] {
  const found = new Set<string>();
  for (const scale of QUARTERS) {
    for (const i of recipe.parts.flatMap(p => p.ingredients)) {
      const s = scaleIngredient(i, scale);
      if (/^0|NaN|undefined/.test(s.amount) || /^0|NaN/.test(s.metric)) found.add(`x${scale} ${i.id}: amount "${s.amount}" "${s.metric}"`);
      if (s.roundedFrom && !/^(\d+[¼½¾]?|[¼⅓½⅔¾])$/.test(s.amount)) found.add(`x${scale} ${i.id}: "${s.amount}" is not a part that can be taken`);
    }
    for (const step of recipe.steps)
      for (const t of [step.short, step.detailed ?? '', step.time ?? '']) {
        const text = strip(renderStepText(t, recipe, scale).map(x => x.text).join(''));
        const bad = text.match(/[{}|#]|undefined|NaN| {2}/);
        if (bad) found.add(`x${scale} step ${step.id}: "${bad[0]}" in "${text}"`);
      }
    const { setup, note } = setupFor(recipe, scale);
    const bad = `${setup} ${note}`.match(/[{}]|[בל]-1 /);
    if (bad) found.add(`x${scale}: "${bad[0]}" in "${setup} ${note}"`);
  }
  if ((recipe.scaling.at(-1)?.upTo ?? 0) < 4) found.add('no rule for the largest scale');
  return [...found];
}
