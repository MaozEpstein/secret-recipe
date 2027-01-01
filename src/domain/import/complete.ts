import type { Found } from './found';
import { readIngredient } from './ingredient';
import { opensWithQuantity } from './quantity';
import { hasOrder } from './steps';
import { alike, readText } from './text';

/** Letters and digits alone, so that the same line is the same in both places. */
const bare = (line: string) => line.replace(/&[#\w]+;/g, '').replace(/[^א-תa-z0-9½¼¾⅓⅔]/gi, '').toLowerCase();

/** The description of some pages is cut in the middle ("עד שהירקות…"), or has the whole method glued into one piece. The page itself tells it all. */
const isCut = (steps: string[], page: string[]) => page.length > 1 && steps.length > 0 && /[א-ת]/.test(page[0]!) && (/(?:…|\.{3})\s*$/.test(steps.at(-1)!) || (steps.length === 1 && page.length > 2)) && bare(steps.join('')).includes(bare(page[0]!).slice(0, 25));

/**
 * Some sites describe only the first part of a recipe to a program, and show all of it to people. `text` is what the page shows.
 * The page's own list is taken only when it has every line of the description and says more: names of parts, or whole parts.
 * Otherwise it may be the list of another recipe on the page.
 */
export function complete(found: Found, text?: string): Found {
  const page = text ? readText(text, found.title, true) : null;
  if (!page) return found;
  const facts: Found = { ...found, servings: found.servings || page.servings, minutes: found.minutes || page.minutes, steps: (found.steps.some(hasOrder) && !isCut(found.steps, page.steps)) || !page.steps.length ? found.steps : page.steps };
  const given = new Set(found.parts.flatMap(p => p.lines).filter(l => !/:\s*$/.test(l) && readIngredient(l).length).map(bare));
  const own = (l: string) => given.has(bare(l));
  // Lines before the first name that the description does not know are not of the recipe: "טבלת המרות".
  const like = (l: string) => own(l) || found.parts.some(p => p.lines.some(g => alike(g, l)));
  // But when it is clearly the same list, a line with an amount is one that the description forgot.
  const parts = page.parts.map((p, k) => { const known = p.lines.filter(like); return k || p.name ? p : { ...p, lines: known.length > 4 && known.length >= p.lines.length - 2 ? p.lines.filter(l => like(l) || opensWithQuantity(l)) : p.lines.filter(own) }; }).filter(p => p.lines.length);
  const shown = parts.flatMap(p => p.lines), named = parts.filter(p => p.name);
  if (given.size < 2 || !named.length) return facts;
  // The same list, a little differently: every line of the description is there, and then the page has more.
  const lines = found.parts.flatMap(p => p.lines).filter(l => given.has(bare(l))), exact = [...given].every(g => shown.some(l => bare(l) === g));
  const close = !exact && lines.length > 4 && shown.length >= lines.length && shown.length <= lines.length + 3 && lines.every(g => shown.some(l => alike(l, g)));
  if (!exact && !close) return facts;
  const more = named.flatMap(p => p.lines).filter(l => !own(l) && opensWithQuantity(l));
  // What the description has and the list of the page has not: "תבנית מלבנית".
  const gone = found.parts.flatMap(p => p.lines).filter(l => !/:\s*$/.test(l) && !shown.some(s => bare(s) === bare(l) || alike(s, l))), left = [...(facts.left ?? []), ...gone];
  return close || more.length >= 2 || shown.every(own) ? { ...facts, parts, ...(left.length && { left }), ...(page.headed && { headed: page.headed }), ...(page.pan && !found.pan && { pan: page.pan }) } : facts;
}
