import type { Found } from './found';
import { readIngredient } from './ingredient';
import { hasOrder } from './toForm';
import { opensWithQuantity } from './quantity';
import { readText } from './text';

/** Letters and digits alone, so that the same line is the same in both places. */
const bare = (line: string) => line.replace(/&[#\w]+;/g, '').replace(/[^א-תa-z0-9½¼¾⅓⅔]/gi, '').toLowerCase();

/**
 * Some sites describe only the first part of a recipe to a program, and show all of it to people. `text` is what the page shows.
 * The page's own list is taken only when it has every line of the description and says more: names of parts, or whole parts.
 * Otherwise it may be the list of another recipe on the page.
 */
export function complete(found: Found, text?: string): Found {
  const page = text ? readText(text, found.title, true) : null;
  if (!page) return found;
  const facts: Found = { ...found, servings: found.servings || page.servings, minutes: found.minutes || page.minutes, steps: found.steps.some(hasOrder) || !page.steps.length ? found.steps : page.steps };
  const given = new Set(found.parts.flatMap(p => p.lines).filter(l => !/:\s*$/.test(l) && readIngredient(l).length).map(bare));
  const own = (l: string) => given.has(bare(l));
  // Lines before the first name that the description does not know are not of the recipe: "טבלת המרות".
  const parts = page.parts.map((p, k) => (k || p.name ? p : { ...p, lines: p.lines.filter(own) })).filter(p => p.lines.length);
  const shown = parts.flatMap(p => p.lines), named = parts.filter(p => p.name);
  if (given.size < 2 || !named.length || ![...given].every(g => shown.some(l => bare(l) === g))) return facts;
  const more = named.flatMap(p => p.lines).filter(l => !own(l) && opensWithQuantity(l));
  return more.length >= 2 || shown.every(own) ? { ...facts, parts, ...(page.pan && !found.pan && { pan: page.pan }) } : facts;
}
