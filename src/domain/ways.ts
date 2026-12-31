import type { Recipe } from './recipe';

/** What making a dish involves, read from its own instructions, so that nobody has to mark it. */
export const WAYS = [
  { id: 'cold', name: 'רק לחבר, בלי אש' },
  { id: 'pot', name: 'בישול בסיר' },
  { id: 'pan', name: 'מחבת וטיגון' },
  { id: 'oven', name: 'אפייה בתנור' },
  { id: 'grill', name: 'גריל' },
  { id: 'microwave', name: 'מיקרוגל' },
  { id: 'mixer', name: 'מיקסר' },
  { id: 'blender', name: 'בלנדר או מעבד מזון' },
  { id: 'knead', name: 'לישה' },
  { id: 'rise', name: 'התפחה' },
  { id: 'soak', name: 'השריה' },
  { id: 'chill', name: 'קירור' },
] as const;
export type WayId = (typeof WAYS)[number]['id'];

/** What people may want to do without. */
export const AVOIDED = [
  { id: 'oven', name: 'תנור' }, { id: 'pan', name: 'טיגון' }, { id: 'mixer', name: 'מיקסר' }, { id: 'blender', name: 'בלנדר' }, { id: 'rise', name: 'התפחה' }, { id: 'chill', name: 'קירור' },
] as const satisfies ReadonlyArray<{ id: WayId; name: string }>;

/** Whole words, with ו, ב, ה, ל or מה before them: "בסיר" is a pot, "להסיר" and "מסירים" are not. */
const word = (...words: string[]) => new RegExp(`(?<![א-ת])ו?(?:ב|ה|ל|מה|שב)?(?:${words.join('|')})(?![א-ת])`);
const SIGNS: ReadonlyArray<readonly [WayId, RegExp]> = [
  ['oven', word('תנור', 'אופים', 'אפות', 'אפייה בתנור')],
  ['pot', word('סיר', 'סירים', 'סירון', 'קדירה', 'קדרה', 'סוטאז׳')],
  ['pan', word('מחבת', 'מחבתות', 'ווק', 'מטגנים', 'טגן', 'טיגון', 'צורבים')],
  ['grill', word('גריל', 'מנגל', 'גחלים')],
  ['microwave', word('מיקרוגל', 'מיקרו')],
  ['mixer', word('מיקסר')],
  ['blender', word('בלנדר', 'מעבד מזון', 'מעבד', 'מוט')],
  ['knead', word('לוש')],
  ['rise', word('מתפיחים', 'התפיח', 'התפחה', 'תפיחה')],
  ['soak', word('השריה', 'משרים לילה', 'השרות')],
  ['chill', word('מקרר', 'מקפיא')],
];
/** Heat that has no pot, pan or oven named beside it. */
const HEAT = word('אש', 'כיריים', 'רתיחה', 'מרתיחים', 'הרתיח', 'מבשלים', 'בשל', 'מחממים', 'מטוגן');

const known = new WeakMap<Recipe, Set<WayId>>();
/** The instructions, without what is told not to be done and without how to keep what is left over. */
function told(r: Recipe): string {
  // The first scaling rule says what it is cooked in; the others only say how many of them.
  const all = [r.scaling[0]!.setup, ...r.steps.flatMap(s => [s.verb, s.short, s.detailed ?? '', s.doneWhen ?? ''])];
  return all.join(' . ').replace(/\{[^}]*\}/g, ' _ ').replace(/(?<![א-ת])(?:לא|בלי|במקום) ל[א-ת]+/g, ' ').split(/[.:]/).filter(s => !/נשמר|לשמור עד|יום למחרת/.test(s)).join(' . ');
}

export function waysOf(r: Recipe): Set<WayId> {
  let found = known.get(r);
  if (found) return found;
  const text = told(r);
  found = new Set(SIGNS.filter(([, sign]) => sign.test(text)).map(([id]) => id));
  // As a command "לשים" is kneading; inside a sentence it is only putting something somewhere.
  if (r.steps.some(s => s.verb === 'לשים')) found.add('knead');
  // Baking paper is not baking, but every dish that goes into the oven says so in other words as well.
  if (!(['oven', 'pot', 'pan', 'grill', 'microwave'] as const).some(w => found!.has(w))) found.add(HEAT.test(text) ? 'pot' : 'cold');
  known.set(r, found);
  return found;
}
const VESSELS = [/(?<![א-ת])[ובהל]*(סיר|סירים|סירון|קדירה|קדרה)(?![א-ת])/, /(?<![א-ת])[ובהל]*(מחבת|מחבתות|ווק)(?![א-ת])/, /(?<![א-ת])[ובהל]*תנור(?![א-ת])/];
/** Only one thing gets dirty: not a pot and a pan. Told by the nouns, because "מטגנים" may be in the same pot. */
export const isOneVessel = (r: Recipe) => { const text = told(r); return VESSELS.filter(x => x.test(text)).length === 1; };
/** Whether it cannot be made without: "10 דקות ביד, או 7 דקות במיקסר" can. */
export const needsWay = (r: Recipe, id: WayId) => waysOf(r).has(id) && !(id === 'mixer' && /(או|אפשר)[^.]*מיקסר|מיקסר[^.]*(או|אפשר) /.test(told(r)));
export const wayName = (id: WayId) => WAYS.find(w => w.id === id)!.name;
export const avoidedName = (id: WayId) => AVOIDED.find(w => w.id === id)?.name ?? wayName(id);

/** How people say it when they search. */
// Without a prototype: somebody may write "constructor".
const SAID = { __proto__: null, תנור: 'oven', אפייה: 'oven', אפיה: 'oven', אפוי: 'oven', אפויה: 'oven', אפויים: 'oven', אפויות: 'oven', מטוגנת: 'pan', מטוגנים: 'pan', מטוגנות: 'pan', טיגונים: 'pan', מחבת: 'pan', טיגון: 'pan', מטוגן: 'pan', מיקסר: 'mixer', בלנדר: 'blender', גריל: 'grill', מיקרוגל: 'microwave', לישה: 'knead', התפחה: 'rise', קירור: 'chill', השריה: 'soak' } as unknown as Record<string, WayId>;
export const wayFrom = (said: string): WayId | undefined => (said === 'בסיר' ? 'pot' : SAID[said] ?? SAID[said.replace(/^[בה]/, '')]);
