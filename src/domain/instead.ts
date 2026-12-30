import { understand } from './ask';
import { groupDishes } from './book';
import { breaksDiet, isDairy, isMeat } from './diet';
import { choose, isHome, lacking, mixRecipe, needsOf, TEMPLATES, toggle, weight, type Picks, type Suggestion, type Template } from './mix/mix';
import type { Recipe } from './recipe';
import { hasWord, itemsOf, missesOf, wordsIn, type Filter } from './search';
import { brings, isAgainst, type TasteId } from './taste';
import { BASICS, readList, STOCK, stockItem } from './stock';

/* What to offer when nothing fits: the recipes that are nearly right, and dishes to improvise. */

export interface Near { recipe: Recipe; /** How it differs from what was asked, beside the words that all of them lack. */ differs: string[] }
export interface Nearest { rows: Near[]; /** Asked words that none of them has. */ lost: string[] }

/** The tastes that were asked for, typed or chosen. */
export const tastesAsked = (filter: Filter): TasteId[] => [...new Set([...filter.tastes, ...understand(filter.text).tastes])];

/** The recipes that lack the least of what was asked. Never one with something that was asked to be left out. */
export function nearest(recipes: Recipe[], filter: Filter, most = 4): Nearest {
  const said = understand(filter.text);
  const all = recipes.flatMap(recipe => {
    const misses = missesOf(recipe, filter, said), words = wordsIn(recipe, filter);
    // With words, at least one has to be there: a cake that is quick is not nearly a quick soup.
    if (misses.some(m => m.kind === 'never') || (words.lost.length && !words.found.length)) return [];
    return [{ recipe, words, misses, count: misses.length + words.lost.length }];
  });
  // Without words something else has to fit, or else every recipe would be "near".
  const asked = [...tastesAsked(filter), ...filter.ways, ...said.ways, ...filter.with, ...filter.tags].length + Number(Boolean(filter.category)) + Number(Boolean(filter.maxMinutes ?? said.maxMinutes) || filter.spans.length > 0);
  const fits = all.filter(a => a.words.found.length || a.misses.length < asked);
  const least = Math.min(...fits.map(a => a.count));
  const late = (r: Recipe) => (fits.find(a => a.recipe === r)!.misses.some(m => m.kind === 'time') ? r.totalMinutes : 0);
  const wrong = (r: Recipe) => Number(isAgainst(r, tastesAsked(filter)));
  const best = fits.filter(a => a.count === least).sort((a, b) => b.words.score - a.words.score || wrong(a.recipe) - wrong(b.recipe) || late(a.recipe) - late(b.recipe));
  const rows = groupDishes(best.map(a => a.recipe)).map(d => best.find(a => d.versions.includes(a.recipe))!).sort((a, b) => best.indexOf(a) - best.indexOf(b)).slice(0, most);
  const lost = (rows[0]?.words.lost ?? []).filter(w => rows.every(r => r.words.lost.includes(w)));
  return {
    rows: rows.map(({ recipe, misses, words }) => ({ recipe, differs: [...words.lost.filter(w => !lost.includes(w)).map(w => `בלי ״${w}״`), ...misses.map(m => m.text).filter(Boolean)] })),
    lost,
  };
}

/** The same "random" choices every time, so that the offers do not change under one's finger. */
const steady = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Other names for what a template makes. */
const CALLED: Record<string, string[]> = { patties: ['המבורגר', 'קבב', 'קציצה'], eggpan: ['חביתה', 'אומלט'], pashtida: ['קיש'], cake: ['מאפינס'], stirfry: ['הקפצה'], ricepot: ['פילאף'] };

/** Changes a sauce or adds something, until the dish has every taste that was asked for. Never in place of what was asked for by name. */
function flavoured(t: Template, picks: Picks, tastes: TasteId[], keep: ReadonlyArray<readonly [string, string]>, turn: number, have: ReadonlySet<string> | null): Picks {
  const free = t.slots.filter(s => s.max > 1 || !keep.some(([slot, id]) => slot === s.id && picks[slot]?.includes(id)));
  const all = free.flatMap(s => s.options.filter(o => brings(o.tastes, tastes)).map(o => ({ slot: s.id, o })));
  const ways = all.map((_, i) => all[(i + turn) % all.length]!).sort((a, b) => brings(b.o.tastes, tastes) - brings(a.o.tastes, tastes) || (have ? Number(isHome(b.o, have)) - Number(isHome(a.o, have)) : 0));
  const lacks = (p: Picks) => tastes.filter(x => !t.slots.some(s => s.options.some(o => p[s.id]?.includes(o.id) && o.tastes?.includes(x) && brings(o.tastes, tastes))));
  for (const { slot, o } of ways) if (lacks(picks).some(x => o.tastes!.includes(x)) && !picks[slot]?.includes(o.id)) picks = toggle(t, picks, slot, o.id);
  return picks;
}

export interface Offer extends Suggestion { /** The kitchen items that were asked for and are in it. */ uses: string[]; /** What gives it the taste that was asked for: "סויה ושום". */ by: string[] }

/** Dishes to improvise with what was asked for, each from another template. Every one fits everything else that was asked. */
export function offers(filter: Filter, have: ReadonlySet<string> | null, most = 3): Offer[] {
  const said = understand(filter.text), diets = [...filter.diets, ...said.diets];
  const wanted = [...new Set([...filter.with, ...readList(said.text)])].filter(id => !BASICS.includes(id));
  const spoken = said.text.split(/\s+/).filter(Boolean);
  const tastes = tastesAsked(filter);
  // "משהו חריף": any dish will do, as long as it is hot.
  const anything = tastes.length > 0 && !spoken.length && !filter.with.length;
  const words = spoken.filter(w => !wanted.some(id => (stockItem(id)!.words ?? [stockItem(id)!.name]).some(n => hasWord(n, w))));
  const allowed = (name: string) => !breaksDiet(name, diets) && !(said.noKinds.includes('meat') && isMeat(name)) && !(said.noKinds.includes('dairy') && isDairy(name)) && !said.without.some(w => hasWord(name, w))
    && !(isDairy(name) && (filter.kosher === 'בשרי' || filter.kosher === 'פרווה')) && !(isMeat(name) && (filter.kosher === 'חלבי' || filter.kosher === 'פרווה'));
  const all = STOCK.filter(i => allowed(i.name)).map(i => i.id);
  const home = new Set([...(have ? all.filter(id => have.has(id)) : all), ...wanted.filter(id => all.includes(id))]), any = new Set(all);
  // Tags are given by hand, so no improvised dish has one.
  const rest: Filter = { ...filter, with: [], tags: [] };

  return TEMPLATES.flatMap((template): Array<Offer & { score: number }> => {
    const isNamed = spoken.some(w => [template.name, ...(CALLED[template.id] ?? [])].some(n => hasWord(n, w)));
    const asked = template.slots.flatMap(s => s.options.filter(o => needsOf(o).some(n => wanted.includes(n)) || words.some(w => hasWord(o.name, w))).map(o => [s.id, o.id] as const));
    if (!isNamed && !asked.length && !anything) return [];
    let best: (Offer & { score: number }) | undefined;
    for (let k = 0; k < 10; k++) {
      let picks = choose(template, k < 5 ? home : any, k % 5 ? steady(k * 7919) : undefined);
      for (const [slot, id] of asked) if (!picks[slot]?.includes(id)) picks = toggle(template, picks, slot, id);
      if (tastes.length) picks = flavoured(template, picks, tastes, asked, k, have);
      // What was asked for comes first, so that the title names it.
      const first = (slot: string, id: string) => Number(!asked.some(([s, o]) => s === slot && o === id));
      picks = Object.fromEntries(Object.entries(picks).map(([slot, ids]) => [slot, [...ids].sort((a, b) => first(slot, a) - first(slot, b))]));
      const recipe = mixRecipe(template, picks);
      if (missesOf(recipe, rest, said).length) continue;
      const uses = wanted.filter(id => itemsOf(recipe).has(id));
      const said2 = asked.filter(([slot, id]) => picks[slot]?.includes(id)).length;
      if (!isNamed && !uses.length && !said2 && !anything) continue;
      const missing = have ? lacking(recipe, have) : [];
      const score = uses.length * 3 + (isNamed ? 4 : 0) + Math.min(said2, 2) - weight(missing) * 0.2;
      if (!best || score > best.score + 0.01) best = { template, picks, recipe, missing, uses, score, by: template.slots.flatMap(s => s.options.filter(o => picks[s.id]?.includes(o.id) && brings(o.tastes, tastes)).map(o => o.name)) };
    }
    return best ? [best] : [];
  }).sort((a, b) => b.score - a.score).slice(0, most).map(({ score: _, ...offer }) => offer);
}
