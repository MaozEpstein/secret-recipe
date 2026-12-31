/** Where a dish can be taken. Every direction has a little and a lot, except where a lot would make it another dish. */
export const GROUPS = [
  { id: 'taste', name: 'טעם' },
  { id: 'food', name: 'תזונה' },
  { id: 'feel', name: 'אופי' },
  { id: 'not', name: 'מה לא אוכלים' },
] as const;
export type GroupId = (typeof GROUPS)[number]['id'];

/** `said`: how it reads after "קצת" and "הרבה": "הרבה יותר חריף". A direction of what is not eaten has no amount. */
interface Direction { id: string; group: GroupId; name: string; said: string }
export const DIRECTIONS = [
  { id: 'hot', group: 'taste', name: 'חריף יותר', said: 'יותר חריף' },
  { id: 'sour', group: 'taste', name: 'חמוץ יותר', said: 'יותר חמוץ' },
  { id: 'sweet', group: 'taste', name: 'מתוק יותר', said: 'יותר מתוק' },
  { id: 'strong', group: 'taste', name: 'טעמים חזקים יותר', said: 'יותר טעם' },
  { id: 'mild', group: 'taste', name: 'עדין יותר', said: 'יותר עדין' },
  { id: 'light', group: 'food', name: 'קל יותר', said: 'יותר קל' },
  { id: 'protein', group: 'food', name: 'יותר חלבון', said: 'יותר חלבון' },
  { id: 'fat', group: 'food', name: 'פחות שומן', said: 'פחות שומן' },
  { id: 'sugar', group: 'food', name: 'פחות סוכר', said: 'פחות סוכר' },
  { id: 'veg', group: 'food', name: 'יותר ירקות', said: 'יותר ירקות' },
  { id: 'thick', group: 'feel', name: 'סמיך יותר', said: 'יותר סמיך' },
  { id: 'sauce', group: 'feel', name: 'עם יותר רוטב', said: 'יותר רוטב' },
  { id: 'creamy', group: 'feel', name: 'קרמי יותר', said: 'יותר קרמי' },
  { id: 'crisp', group: 'feel', name: 'פריך יותר', said: 'יותר פריך' },
  { id: 'moist', group: 'feel', name: 'עסיסי יותר', said: 'יותר עסיסי' },
  { id: 'quick', group: 'feel', name: 'מהיר יותר', said: 'יותר מהיר' },
  { id: 'vegetarian', group: 'not', name: 'צמחוני', said: 'צמחוני' },
  { id: 'vegan', group: 'not', name: 'טבעוני', said: 'טבעוני' },
  { id: 'nomilk', group: 'not', name: 'בלי חלב', said: 'בלי חלב' },
  { id: 'noeggs', group: 'not', name: 'בלי ביצים', said: 'בלי ביצים' },
  { id: 'nogluten', group: 'not', name: 'בלי גלוטן', said: 'בלי גלוטן' },
  { id: 'nonuts', group: 'not', name: 'בלי אגוזים', said: 'בלי אגוזים' },
  { id: 'nosoy', group: 'not', name: 'בלי סויה', said: 'בלי סויה' },
  { id: 'nococoa', group: 'not', name: 'בלי קקאו', said: 'בלי קקאו' },
] as const satisfies readonly Direction[];
export type DirectionId = (typeof DIRECTIONS)[number]['id'];
export const directionOf = (id: DirectionId): Direction & { id: DirectionId } => DIRECTIONS.find(d => d.id === id)!;

/** A little or a lot. */
export type Level = 1 | 2;
/** In the order they were chosen. */
export type Picks = ReadonlyArray<readonly [DirectionId, Level]>;

/** Two that pull to opposite sides. The one that was chosen last stays. */
const OPPOSITE: ReadonlyArray<readonly [DirectionId, DirectionId]> = [
  ['hot', 'mild'], ['strong', 'mild'], ['sour', 'mild'], ['thick', 'sauce'], ['sweet', 'sugar'], ['sweet', 'light'], ['creamy', 'fat'], ['creamy', 'light'],
];
/** One that has the whole of another in it: whoever chose vegan does not need "without milk" as well. */
const WITHIN: Partial<Record<DirectionId, readonly DirectionId[]>> = { light: ['fat', 'sugar'], vegan: ['vegetarian', 'nomilk', 'noeggs'] };

export interface Chosen { picks: Picks; /** What left because of it, and why. */ left: DirectionId[]; why: 'opposite' | 'within' | null }
/** A press on a level: puts the direction in, changes its level, or takes it out. */
export function press(picks: Picks, id: DirectionId, level: Level): Chosen {
  if (picks.some(([p, l]) => p === id && l === level)) return { picks: picks.filter(([p]) => p !== id), left: [], why: null };
  const against = OPPOSITE.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  const same: DirectionId[] = [...(WITHIN[id] ?? []), ...(Object.keys(WITHIN) as DirectionId[]).filter(k => WITHIN[k]!.includes(id))];
  const left = picks.map(([p]) => p).filter(p => against.includes(p) || same.includes(p));
  const rest = picks.filter(([p]) => p !== id && !left.includes(p));
  const at = picks.findIndex(([p]) => p === id);
  const next = [...rest];
  next.splice(at < 0 ? next.length : Math.min(at, next.length), 0, [id, level]);
  return { picks: next, left, why: left.some(l => against.includes(l)) ? 'opposite' : left.length ? 'within' : null };
}

/** "הרבה יותר חריף, קצת יותר רוטב" */
export const pickedText = (picks: Picks, has: (id: DirectionId) => { said?: string; levels: number } | undefined) =>
  picks.map(([id, level]) => { const d = directionOf(id), h = has(id), said = h?.said ?? d.said; return d.group === 'not' ? said : `${level === 2 ? 'הרבה' : 'קצת'} ${said}`; }).join(', ');
