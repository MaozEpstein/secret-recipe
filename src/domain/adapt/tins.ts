import type { Recipe } from '../recipe';
import { setupFor } from '../scaling';
import { dishOf } from './dish';
import { gramsOf, isFrying } from './nutrition';

type Rules = Recipe['scaling'];
/** Without water: it is measured for the pot, and most of it is gone before the tin. */
const loadOf = (r: Recipe) => r.parts.flatMap(p => p.ingredients).filter(i => !isFrying(i) && !/^מים/.test(i.name)).reduce((n, i) => n + (gramsOf(i) ?? 0), 0);

/** The same rules for food that grew: each tin is full at a smaller amount of the recipe. */
function shifted(rules: Rules, ratio: number): Rules {
  const out: Rules = [];
  for (const r of rules) {
    const top = out.at(-1)?.upTo ?? 0, fill = (t: string, n: number) => t.replaceAll('{n}', String(n));
    // How many tins there are is counted from the amount of the recipe, so here each number has a rule of its own.
    if (/\{n\} תבניות/.test(r.setup)) { for (let n = Math.max(2, Math.ceil(top * ratio / 1.1 + 1e-6)), at = 0; at < r.upTo; n++) { at = Math.min(r.upTo, n * 1.1 / ratio); out.push({ ...r, upTo: at, setup: fill(r.setup, n), ...(r.note && { note: fill(r.note, n) }) }); } }
    else out.push({ ...r, upTo: r.upTo / ratio });
  }
  const last = out.at(-1)!, end = rules.at(-1)!.upTo;
  if (last.upTo < end) { if (/בשתי תבניות/.test(last.setup)) out.push({ ...last, upTo: end, setup: last.setup.replace('בשתי תבניות', 'בשלוש תבניות') }); else last.upTo = end; }
  return out.map(r => ({ ...r, upTo: Math.round(r.upTo * 100) / 100 }));
}
const longest = (t: string) => Number(t.match(/\d+(?=\D*$)/)?.[0] ?? 0);

/** A pie that grew by half is not baked in the same tin: the one that is meant for that amount is taken, with its time. */
export function inBigger(before: Recipe, after: Recipe): { recipe: Recipe; told: string } {
  const same = { recipe: after, told: '' }, ratio = loadOf(after) / (loadOf(before) || 1);
  if (!['pie', 'tray', 'quiche', 'baked'].includes(dishOf(before).kind) || after.scaling !== before.scaling || after.scaling.length < 2 || !after.scaling.some(s => /תבני/.test(s.setup)) || ratio <= 1.12) return same;
  const recipe = { ...after, scaling: shifted(after.scaling, ratio) }, was = setupFor(before, 1), now = setupFor(recipe, 1), rounds = /סבבים/.test(now.setup) && !/סבבים/.test(was.setup), more = longest(now.time) - (rounds ? 0 : longest(was.time));
  // A second round is another half hour. For a little more than two full trays, nobody waits for it.
  if (rounds && ratio <= 1.3) return same;
  return { recipe: { ...recipe, totalMinutes: after.totalMinutes + (more > 0 ? Math.ceil(more / 5) * 5 : 0) }, told: now.setup === was.setup ? '' : `עכשיו ${now.setup}.` };
}
