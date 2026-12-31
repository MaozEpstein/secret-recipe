import type { Step } from '../recipe';
import { durationsIn } from '../import/text';
import type { Dish } from './dish';
import { preheat, work, type Edit } from './edits';

/* What was fried and is baked instead: the oven is hot in time, the recipe says how long it takes now, and nothing speaks of hot oil any more. */

const longestIn = (text: string) => Math.max(0, ...durationsIn(text).map(x => x.to));
/** So many minutes a step takes at the least; five when it says nothing, and none for what is done beforehand. */
export const minutesOf = (s: Step, time: string) => (/מראש|לילה/.test(`${s.time ?? ''} ${s.short}`) ? 0 : longestIn((s.time ?? s.short).replace('{time}', time)) || 5);

/** When the oven is lit, and how long the whole takes. The recipe counted the frying, and baking takes longer than two rounds in a pan. */
export function baking(d: Dish, step: string, degrees: number, time: string): Pick<Edit, 'heat' | 'minutes'> {
  const at = d.r.steps.findIndex(s => s.id === step), before = d.r.steps[at - 1];
  const all = d.r.steps.reduce((n, s) => n + (s.id === step ? longestIn(time) + (/יוצרים/.test(s.verb) ? 5 : 0) : minutesOf(s, time)), 0);
  // Half an hour in the refrigerator is too long for an oven that is on.
  return { heat: preheat(before && minutesOf(before, time) > 0 && minutesOf(before, time) < 25 ? before.id : step, degrees), minutes: Math.max(d.r.totalMinutes, Math.ceil(all / 5) * 5) };
}

const CRUMBS = /^(פירורי לחם|פירורי פנקו|קמח מצה)/;
/** Where the step says paper, it says a rack instead: nothing lies on both. */
export const rack = (at: string | undefined, short = '') => { const e = work('rack', 'על רשת, מעל התבנית', at, 'לאפות על רשת שמונחת על התבנית.', 'האוויר עובר גם מתחת, והצד התחתון לא נרטב.'), now = (t: string) => t.replace('על נייר אפייה', 'על רשת שמונחת על התבנית'); return e && now(short) !== short ? { ...e, say: undefined, retell: (s: Step) => (s.id !== at ? s : { ...s, short: now(s.short), ...(s.detailed !== undefined && { detailed: now(s.detailed) }) }) } : e; };
export const gold = (at: string | undefined) => work('gold', 'להזהיב את הפירורים קודם', at, 'לקלות את הפירורים במחבת יבשה, 3 דקות, עד שהם זהובים.', 'בתנור הציפוי לא תמיד מספיק להשחים לפני שהפנים מוכן.', 'first');
const inOven = (t: string) => t.replace('לפני הטיגון', 'לפני האפייה');
/** What was asked for a pan, when the dish goes into the oven: the same wish, done the way an oven does it. The keys stay, so that what was taken out stays out. */
export function forOven(d: Dish, all: Edit[]): Edit[] {
  const told = all.find(e => e.key === 'oven')?.redo?.[0], at = told?.id, coat = d.kind === 'breaded' ? d.all.find(i => CRUMBS.test(i.name)) : undefined;
  return all.flatMap((e): Edit[] => {
    if (e.key === 'dodrain') return [];
    // Balls and patties are soft until they are baked, and a rack would cut into them. What has a coating stands on it.
    if (e.key === 'dohotoil') { const r = d.kind === 'breaded' ? rack(at, told?.short) : null, g = coat && all.some(x => x.key === 'dorest') ? gold(d.at(coat)) : null; return [...(r ? [{ ...r, key: e.key, from: e.from }] : []), ...(g ? [{ ...g, from: e.from }] : [])]; }
    return [e.key === 'dorest' ? { ...e, head: inOven(e.head!), say: { ...e.say!, text: inOven(e.say!.text) } } : e];
  });
}
