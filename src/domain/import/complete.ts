import type { Found } from './found';
import { readIngredient } from './ingredient';
import { opensWithQuantity } from './quantity';
import { hasOrder } from './steps';
import { alike, readText } from './text';

/** Letters and digits alone, so that the same line is the same in both places. */
const bare = (line: string) => line.replace(/&[#\w]+;/g, '').replace(/[^א-תa-z0-9½¼¾⅓⅔]/gi, '').toLowerCase();

/** The description of some pages is cut in the middle ("עד שהירקות…"), or has the whole method glued into one piece. The page itself tells it all. */
const isCut = (steps: string[], page: string[]) => page.length > 1 && steps.length > 0 && /[א-ת]/.test(page[0]!) && (/(?:…|\.{3})\s*$/.test(steps.at(-1)!) || (steps.length === 1 && page.length > 2)) && bare(steps.join('')).includes(bare(page[0]!).slice(0, 25));

/** What stands in brackets is often in one of the two places only. */
const core = (line: string) => bare(line.replace(/\([^()]*\)/g, ' '));
/**
 * The description has the list of the page, and spoiled: all its lines in one piece ("קוביות200 גרם חמאה1/2 כוס סוכר"),
 * or without what each line opens with ("גרם גבינה" for "100 גרם גבינה", "5 כוסות" for "3.5 כוסות"). Then the page is right.
 */
function unspoiled(found: Found, page: Found): Found['parts'] | null {
  const given = found.parts.flatMap(p => p.lines).filter(l => bare(l)), all = bare(given.join('')), keep = (fits: (l: string) => boolean) => page.parts.map(p => ({ ...p, lines: p.lines.filter(fits) })).filter(p => p.lines.length);
  const inside = new Set(page.parts.flatMap(p => p.lines).filter(l => bare(l) && all.includes(bare(l)))), aside = (page.left ?? []).filter(l => bare(l).length > 5 && all.includes(bare(l)));
  if (inside.size > 2 && inside.size >= given.length * 1.5 && [...new Set([...inside, ...aside].map(bare))].join('').length > all.length * 0.75) return [...keep(l => inside.has(l)), ...(aside.length ? [{ name: '', lines: aside }] : [])];
  const lines = page.parts.flatMap(p => p.lines);
  // Or only one of its lines is such a piece: then only that one is taken from the page.
  const apart = given.map(g => { const within = [...new Map(lines.filter(l => bare(l).length > 5 && bare(g).includes(bare(l))).map(l => [bare(l), l])).values()]; return within.length > 2 && within.map(bare).join('').length > bare(g).length * 0.75 ? within : [g]; });
  if (apart.some(a => a.length > 1)) return [{ name: '', lines: apart.flat() }];
  if (given.length < 4 || lines.length < given.length || lines.length > given.length + 3) return null;
  let at = 0, lost = 0;
  for (const g of given) {
    const k = lines.findIndex((l, n) => n >= at && core(g) !== '' && (bare(l).endsWith(bare(g)) || core(l).endsWith(core(g))));
    if (k < 0) return null;
    const before = core(lines[k]!).slice(0, -core(g).length);
    // Only an amount, or one short word, may be what was lost.
    if (before.length > 8) return null;
    // "1/212 כוס" is what a page makes of a half that it draws. Only a point may have been lost between two numbers.
    if (/\d$/.test(before) && /^\d/.test(core(g)) && !new RegExp(String.raw`^\D*${before}[.,]\d`).test(lines[k]!)) return null;
    if (before && opensWithQuantity(lines[k]!)) lost++;
    at = k + 1;
  }
  return lost ? page.parts : null;
}

/**
 * Some sites describe only the first part of a recipe to a program, and show all of it to people. `text` is what the page shows.
 * The page's own list is taken only when it has every line of the description and says more: names of parts, or whole parts.
 * Otherwise it may be the list of another recipe on the page.
 */
export function complete(found: Found, text?: string): Found {
  const page = text ? readText(text, found.title, true) : null;
  if (!page) return found;
  const facts: Found = { ...found, servings: found.servings || page.servings, minutes: found.minutes || page.minutes, steps: (found.steps.some(hasOrder) && !isCut(found.steps, page.steps)) || !page.steps.length ? found.steps : page.steps };
  const right = unspoiled(found, page);
  const rest = (page.left ?? []).filter(l => !right?.some(p => p.lines.includes(l)));
  if (right) return { ...facts, parts: right, ...(rest.length && { left: [...(facts.left ?? []), ...rest] }), ...(page.headed && { headed: page.headed }) };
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
