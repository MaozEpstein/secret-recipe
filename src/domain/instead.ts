import { dietName, isSoft, understand, unknowable, type Asked } from './ask';
import { groupDishes } from './book';
import { isMeat, type DietId } from './diet';
import { allowed, fillings, fitsLimits, plainOf, within, type Limits, type Suggestion, type Wish } from './mix/choose';
import { isHome, lacking, mixRecipe, needsOf, TEMPLATES, toggle, uses as used, weight, type Picks, type Template } from './mix/mix';
import type { Recipe } from './recipe';
import { hasWord, itemsOf, missesOf, wordsIn, type Filter } from './search';
import { brings, isAgainst, type TasteId } from './taste';
import { ANYTHING, BASICS, readList, stockItem } from './stock';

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

/** Other names for what a template makes. */
const CALLED: Record<string, string[]> = {
  patties: ['לביבות', 'המבורגר', 'קבב', 'קציצה', 'כדורי בשר'], eggpan: ['חביתה', 'אומלט', 'ביצת עין', 'שקשוקה', 'פריטטה', 'מקושקשת'], pashtida: ['קיש'], cake: ['מאפינס', 'בראוניז', 'קינוח', 'אחרונה'], almondcake: ['עוגה', 'קינוח', 'אחרונה'], pancake: ['פנקייקים', 'פנקייקס', 'חביתיות'], toast: ['כריך', 'כריכים', 'סנדוויץ׳', 'סנדוויץ', 'סנדביץ׳', 'טוסטים'], schnitzel: ['שניצלים', 'שניצלונים', 'נאגטס', 'בציפוי', 'מצופה'], ptitim: ['תוספת', 'קוסקוס ישראלי'], stirfry: ['הקפצה', 'תאי', 'ראמן', 'נודלס', 'סיני', 'תאילנדי', 'אסייתי'],
  ricepot: ['תוספת', 'פילאף', 'מג׳דרה', 'מגדרה'], tray: ['צלוי', 'אנטיפסטי', 'תוספת', 'ירקות'], salad: ['טאבולה', 'תוספת'], stew: ['תבשיל', 'חמין', 'נזיד', 'גולש', 'חריימה', 'צ׳ולנט', 'מרוקאי', 'הודי'], pasta: ['לזניה', 'אלפרדו', 'ספגטי', 'מקרוני', 'בולונז', 'איטלקי'],
};
/** What a dish is made of, when only its name was said. */
const MADE_OF: Record<string, string[]> = { מגדרה: ['lentils'], 'מג׳דרה': ['lentils'], 'מג\'דרה': ['lentils'], המבורגר: ['ground'], קבב: ['ground'], בולונז: ['ground'], חריימה: ['fish'], חמין: ['beef'], אלפרדו: ['cream'], רוזה: ['cream'], טאבולה: ['bulgur'], יווני: ['feta'], בראוניס: ['chocolate'], בראוניז: ['chocolate'], לביבות: ['potato'], פירה: ['potato'], שניצל: ['chickenbreast'], נאגטס: ['chickenbreast'], שווארמה: ['chickenbreast'] };
const MAINS = ['tofu', 'chickpeas', 'lentils', 'fish', 'salmon', 'tuna', 'mushrooms', 'eggplant'];
/** What suits an occasion, when nothing else was said. */
const MEALS: Array<[RegExp, string[]]> = [
  [/(^|\s)ל?ה?ילדים(?=\s|$)/, ['pasta', 'schnitzel', 'ptitim', 'patties', 'pancake', 'toast', 'cake']], [/ארוחת ערב|לערב/, ['eggpan', 'pasta', 'toast', 'salad']], [/ארוחת צהריים|לצהריים/, ['tray', 'ricepot', 'schnitzel', 'patties']], [/ארוחת בוקר|לבוקר/, ['eggpan', 'pancake', 'toast', 'salad']], [/מנה ראשונה/, ['soup', 'salad']], [/לגן|לבית ספר|ארוחת עשר|לעבודה/, ['patties', 'salad', 'pashtida']],
  [/(^|\s)(ו?חמ?[םה]|חולה|לחולים|שפעת)(?=\s|$)/, ['soup', 'stew', 'ricepot']], [/בריא|קיצי|קליל/, ['salad', 'soup', 'stirfry']], [/(^|\s)קרה?(?=\s|$)/, ['salad']], [/(^|\s)ל?(שבת|חג)(?=\s|$)/, ['tray', 'stew', 'ricepot']],
];
/** Near relatives, for a template that does not have the thing itself. */
const LIKE: Record<string, string[]> = { lentils: ['redlentils'], beef: ['ground'], tomato: ['crushedtomatoes'], chickenbreast: ['chickenparts'], chickenparts: ['chickenbreast'], whitecheese: ['yellowcheese', 'feta', 'mozzarella', 'parmesan'] };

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

/** What was asked for, each in its place, before anything is chosen by itself. */
function placed(t: Template, asked: ReadonlyArray<readonly [string, string]>, turn: number): Picks {
  let picks: Picks = Object.fromEntries(t.slots.map(s => [s.id, []]));
  for (const s of t.slots) {
    const here = asked.filter(([slot]) => slot === s.id);
    // Several sauces have garlic, and only one of them goes in: each time another one.
    for (const [slot, id] of s.max === 1 ? here.slice(turn % (here.length || 1)).slice(0, 1) : here.slice(0, s.max)) picks = toggle(t, picks, slot, id);
  }
  return picks;
}

export function whole<T>(work: Generator<void, T>): T { for (;;) { const step = work.next(); if (step.done) return step.value; } }

/** Dishes to improvise with what was asked for, each from another template. Every one fits everything else that was asked. */
export const offers = (...asked: Parameters<typeof offering>): Offer[] => whole(offering(...asked));
/** The same a little at a time, one template after the other: on a phone all of it together would stop the screen for seconds. */
export function* offering(filter: Filter, have: ReadonlySet<string> | null, most = 3, diets: readonly DietId[] = [], foods: readonly string[] = [], said: Asked = understand(filter.text)): Generator<void, Offer[]> {
  const kosher = filter.kosher ?? said.kosher;
  const noMeat = said.noKinds.includes('meat') || kosher === 'חלבי' || kosher === 'פרווה', noMilk = said.noKinds.includes('dairy') || kosher === 'בשרי' || kosher === 'פרווה';
  const limits: Limits = {
    diets: [...new Set<DietId>([...diets, ...filter.diets, ...said.diets, ...(noMeat ? ['meat' as const] : []), ...(noMilk ? ['milk' as const] : [])])],
    ...((filter.maxMinutes ?? said.maxMinutes) && { minutes: Math.min(filter.maxMinutes ?? Infinity, said.maxMinutes ?? Infinity) }), noWays: [...filter.noWays, ...said.noWays], oneVessel: said.oneVessel, foods: [...foods, ...said.without],
  };
  // Somebody who does not eat meat and asks for a schnitzel gets the same idea without it.
  const typed = readList(said.text), dish = said.text.split(/\s+/);
  const named = dish.flatMap(w => (Object.hasOwn(MADE_OF, w) && !(w === 'לביבות' && typed.length) && !(MADE_OF[w]![0] === 'chickenbreast' && typed.some(id => isMeat(stockItem(id)!.name) || MAINS.includes(id))) ? MADE_OF[w]! : []));
  const isPatty = dish.some(w => /^(קציצ|המבורגר|קבב)/.test(w));
  const wanted = [...new Set([...filter.with, ...named, ...typed.map(id => (isPatty && /^chicken/.test(id) ? 'ground' : id))])].filter(id => !BASICS.includes(id)).flatMap(id => (noMeat && isMeat(stockItem(id)!.name) ? ['tofu', 'chickpeas'] : [id]));
  const spoken = said.text.split(/\s+/).filter(w => w.length > 1 && /\p{L}/u.test(w) && !isSoft(w) && !/^ל?(שבת|חג)$/.test(w));
  const meal = MEALS.filter(([say]) => say.test(said.text)).flatMap(([, ids]) => ids);
  const tastes = tastesAsked(filter);
  const nothing = !spoken.length && !filter.with.length;
  // "משהו חריף", "עד 20 דקות": any dish will do, as long as it is so.
  const anything = nothing && !meal.length;
  const words = spoken.filter(w => w !== 'תוספת' && !wanted.some(id => (stockItem(id)!.words ?? [stockItem(id)!.name]).some(n => hasWord(n, w))));
  const wish: Wish = { limits };
  const mayHave = allowed(limits);
  const home = new Set([...(have ?? ANYTHING), ...wanted]);
  // Tags are given by hand, so no improvised dish has one.
  const rest: Filter = { ...filter, with: [], tags: [] };
  const vegetables = spoken.some(w => hasWord('ירקות', w) || w === 'תוספת');

  const possible = TEMPLATES.filter(t => !said.noDishes?.some(w => [t.name, ...(CALLED[t.id] ?? [])].some(n => hasWord(n, w))));
  const best = (template: Template): Array<Offer & { score: number }> => {
    const isNamed = (nothing && meal.includes(template.id)) || spoken.filter(w => !wanted.some(id => id.startsWith('left') && hasWord(stockItem(id)!.name, w))).some(w => [w, w.replace(/ת$/, 'ה'), ...(/^[בל].{3}/.test(w) ? [w.slice(1)] : [])].some(x => [template.name, ...(CALLED[template.id] ?? [])].some(n => hasWord(n, x))));
    const asked = template.slots.flatMap(s => s.options.filter(o => mayHave(o) && (needsOf(o).some(n => wanted.includes(n) || wanted.some(w => LIKE[w]?.includes(n) && !s.options.some(x => needsOf(x).includes(w)))) || words.some(w => hasWord(o.name, w)))).map(o => [s.id, o.id] as const));
    if (!isNamed && !asked.length && !anything) return [];
    let best: (Offer & { score: number }) | undefined;
    const consider = (from: Picks, k: number): boolean => {
      let picks = from;
      // "מגש ירקות": without meat or fish, unless that was asked for as well.
      if (vegetables) for (const s of template.slots) if (s.id === 'main' && !s.min && !asked.some(([slot]) => slot === s.id)) picks = { ...picks, [s.id]: [] };
      if (tastes.length) picks = flavoured(template, picks, tastes, asked, k, have);
      // What was asked for comes first, so that the title names it.
      const first = (slot: string, id: string) => Number(!asked.some(([s, o]) => s === slot && o === id));
      picks = Object.fromEntries(Object.entries(picks).map(([slot, ids]) => [slot, [...ids].sort((a, b) => first(slot, a) - first(slot, b))]));
      const recipe = mixRecipe(template, picks);
      if (!fitsLimits(recipe, limits) || missesOf(recipe, rest, said).length) return false;
      const uses = wanted.filter(id => itemsOf(recipe).has(id)), there = asked.filter(([slot, id]) => picks[slot]?.includes(id)).length;
      if (!isNamed && !uses.length && !there && !anything) return false;
      const missing = have ? lacking(recipe, have) : [];
      const score = uses.length * 3 + (isNamed ? 6 : 0) + Math.min(there, 2) - weight(missing) * 0.2 - plainOf(template, picks) * 0.5;
      if (!best || score > best.score + 0.01) best = { template, picks, recipe, missing, urgent: [], uses, score, by: template.slots.flatMap(s => s.options.filter(o => picks[s.id]?.includes(o.id) && brings(o.tastes, tastes)).map(o => o.name)) };
      return true;
    };
    for (const [k, from] of (have ? [home, ANYTHING] : [home]).entries()) {
      let first: Picks | undefined, fitted = false;
      for (let turn = 0; turn < 4; turn++) for (const p of fillings(template, from, { ...wish, keep: placed(template, asked, turn) }, 4, turn)) { first ??= p; fitted = consider(p, turn) || fitted; }
      // Nothing fits as it is: the same dish with less, or with another sauce.
      const near = !fitted && first && within(template, first, from, r => fitsLimits(r, limits) && !missesOf(r, rest, said).length, wish, asked);
      if (near) consider(near, k);
    }
    return best ? [best] : [];
  };
  const found: Array<Offer & { score: number }> = [];
  for (const t of possible) { found.push(...best(t)); yield; }
  return found.sort((a, b) => b.score - a.score || (have ? used(b.recipe, have) - used(a.recipe, have) : 0)).slice(0, most).map(({ score: _, ...offer }) => offer);
}

const isDishWord = (w: string) => Object.hasOwn(MADE_OF, w) || w === 'תוספת' || hasWord('ירקות', w) || MEALS.some(([say]) => say.test(w)) || TEMPLATES.some(t => hasWord(t.name, w) || (CALLED[t.id] ?? []).some(n => hasWord(n, w)) || t.slots.some(s => s.options.some(o => hasWord(o.name, w))));

/** Words that are not a food, a dish or a wish that is known here, so the offers are without them: "עוגה עם פיסטוק". */
export const strangeIn = (said: Asked): string[] => said.text.split(/\s+/).filter(w => w.length > 1 && /\p{L}/u.test(w) && !isSoft(w) && !readList(w).length && !isDishWord(w));
/** What was asked to be in it, "עוגה עם פיסטוק", and no offer can have. */
export const notThere = (text: string): string[] => { const strange = strangeIn(understand(text)); return [...text.matchAll(/(?:^|\s)(?:ו?עם|שיש בו|שיש בה) ([א-ת׳']+)/g)].map(m => m[1]!).filter(w => strange.includes(w)); };
/** Limits of time that are tried one after the other, until something can be made. */
const TIMES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120, 180];

/**
 * When nothing can be improvised for all that was asked: what comes nearest, and what was given up for it.
 * Only a word that says nothing here, or the time, is ever given up. Never a refusal.
 */
export interface NearOffers { mixes: Offer[]; strange: string[]; fastest?: number; /** Every dish of this kind here has it: "שמן". */ because?: string }
export const nearOffers = (...asked: Parameters<typeof nearOffering>): NearOffers => whole(nearOffering(...asked));
export function* nearOffering(filter: Filter, have: ReadonlySet<string> | null, most = 3, diets: readonly DietId[] = [], foods: readonly string[] = []): Generator<void, NearOffers> {
  const said = understand(filter.text), all = said.text.split(/\s+/).filter(Boolean);
  if (unknowable(filter.text)) return { mixes: [], strange: [] };
  const strange = strangeIn(said);
  const kept = all.filter(w => !strange.includes(w));
  // With nothing left that is a food or a dish, the rest would be a guess: "פיצה" is not any dish at all.
  // "התאומים לא סובלים קישואים": what is refused was understood, and the word is somebody or something about it. "פיצה בלי גלוטן" names the dish itself.
  const isRefusing = said.diets.length + said.without.length + said.noKinds.length + said.noTastes.length + said.noWays.length > 0, asks = filter.text.trim().split(/\s+/).filter(w => !isSoft(w)), isDish = (w: string) => asks[0]?.replace(/[^\p{L}\p{N}]/gu, '') === w.replace(/[^\p{L}\p{N}]/gu, '') && (asks.length === 1 || /^(?:ו?בלי|ללא|עם|שאין|חלבי|בשרי|פרווה|ל-?\d|ב-?\d)/.test(asks[1]!));
  const firm = (isRefusing && !strange.some(isDish)) || kept.some(w => !isSoft(w)) || filter.with.length > 0 || tastesAsked(filter).length > 0 || /משהו|משו|ארוח|אוכל|מה /.test(filter.text);
  const less: Asked = { ...said, text: kept.join(' ') };
  if (strange.length && firm) { const mixes = yield* offering(filter, have, most, diets, foods, less); if (mixes.length) return { mixes, strange }; }
  const limit = filter.maxMinutes ?? said.maxMinutes;
  if (limit && (firm || !strange.length)) {
    // A dish that was named comes first. When none was, the quickest of all come.
    const named = kept.some(w => !isSoft(w)) || filter.with.length > 0;
    const mixes = (yield* offering({ ...filter, maxMinutes: undefined }, have, named ? most : TEMPLATES.length, diets, foods, { ...less, maxMinutes: undefined })).sort((a, b) => (named ? 0 : a.recipe.totalMinutes - b.recipe.totalMinutes)).slice(0, most);
    // The best are not the quickest: the same dish may be quicker with something else in it.
    const quickest = (found: Offer[]) => Math.min(...found.map(m => m.recipe.totalMinutes)), most0 = quickest(mixes);
    // What can be made in 20 minutes can be made in 30, so the first limit that gives something is found by halves.
    const times = TIMES.filter(t => t > limit && t < most0);
    let from = 0, to = mixes.length ? times.length : 0, best: Offer[] | null = null;
    while (from < to) {
      const k = (from + to) >> 1, t = times[k]!, quick = yield* offering({ ...filter, maxMinutes: t }, have, most, diets, foods, { ...less, maxMinutes: t });
      if (quick.length) { best = quick; to = k; } else from = k + 1;
    }
    if (best) return { mixes: best, strange, fastest: quickest(best) };
    if (mixes.length) return { mixes, strange, fastest: most0 };
  }
  // The one thing without which nothing is left. It is only said, and never offered.
  const refused = [...said.without.map(w => ({ name: w, less: { ...less, without: said.without.filter(x => x !== w) } })), ...said.diets.map(d => ({ name: dietName(d), less: { ...less, diets: said.diets.filter(x => x !== d) } }))];
  if (firm && refused.length < 5) for (const r of refused) if ((yield* offering(filter, have, 1, diets, foods, r.less)).length) return { mixes: [], strange, because: r.name };
  return { mixes: [], strange };
}
