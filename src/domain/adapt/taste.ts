import type { Ingredient } from '../recipe';
import { isPotWater, NAMES, type Dish } from './dish';
import { garlicDose, goal, heatDose, heatOf, isCleaned, kilos, sourDose, spiceTimes, sugarOf, sweetDose } from './dose';
import type { DirectionId } from './directions';
import { gramsOf } from './nutrition';
import { add, drop, item, list, newStep, set, sourer, swap, tidy, times, two, work, type Edit } from './edits';

/** One level of a direction: what changes, and what it will be like. */
export interface Plan { edits: Edit[]; out: string }
export interface Way { levels: Plan[]; /** Better than the usual name, for this dish: "טעם תפוז חזק יותר". */ name?: string; said?: string }
export type Rule = (d: Dish) => Way | null;

export const plan = (out: string, ...edits: Array<Edit | null | undefined | false | 0>): Plan => ({ out, edits: list(...edits) });
/** A level that changes nothing is not there, and a lot that is the same as a little is not there either. */
export const way = (first: Plan, second?: Plan | null, names: Pick<Way, 'name' | 'said'> = {}): Way | null => {
  const same = (a: Plan, b: Plan) => JSON.stringify(a.edits.map(e => [e.key, e.set, e.items, e.say, e.swap, e.step])) === JSON.stringify(b.edits.map(e => [e.key, e.set, e.items, e.say, e.swap, e.step]));
  const levels = [first, ...(second && (!first.edits.length || !same(first, second)) ? [second] : [])].filter(p => p.edits.length);
  return levels.length ? { levels, ...names } : null;
};

/* ---------- things that many dishes take ---------- */

/** The heat is in the white membranes, so they stay in: without them it would only be another pepper. */
export const hotPepper = (n: number) => item('hotpepper', 'פלפלים חריפים קצוצים דק, עם הקרומים הלבנים', n, 'piece', { singular: 'פלפל חריף קצוץ דק, עם הקרומים הלבנים', short: 'פלפלים חריפים', shortSingular: 'פלפל חריף' });
const spoons = (id: string, name: string, tsp: number) => (tsp >= 2.75 ? item(id, name, tsp / 3, 'tbsp') : item(id, name, tsp, 'tsp'));
export const chili = (tsp: number) => spoons('chili', 'צ׳ילי גרוס', tsp);
export const hotPaprika = (tsp: number) => spoons('hotpaprika', 'פפריקה חריפה', tsp);
/** A third of a cup, when that is what it is. Seven spoons are seven spoons, and not half a cup. */
export const lemon = (tbsp: number) => { const cup = item('lemon', 'מיץ לימון', tbsp / 16, 'cup'); return tbsp >= 3.5 && Math.abs(cup.amount * 16 - tbsp) <= tbsp * 0.1 ? cup : item('lemon', 'מיץ לימון', tbsp, 'tbsp'); };
export const garlic = (n: number) => item('garlic', 'שום כתוש', n, 'clove', { short: 'שום' });

/** "עם הבצל גם …": said by the thing that is already in the step. */
const WITH: ReadonlyArray<readonly [role: keyof typeof NAMES, text: string]> = [['onion', 'עם הבצל גם'], ['gamba', 'עם הגמבות גם'], ['garlic', 'עם השום גם'], ['paprika', 'עם התבלינים גם'], ['cumin', 'עם התבלינים גם'], ['pepper', 'עם התבלינים גם'], ['salt', 'עם המלח גם'], ['tomato', 'עם העגבניות גם'], ['crushed', 'עם העגבניות גם'], ['soy', 'לרוטב גם'], ['egg', 'עם הביצים גם'], ['paste', 'לרוטב גם'], ['cabbage', 'עם הכרוב גם']];
/** In an improvised dish the steps are known: where a taste goes in, so that it is not boiled away with the pasta and does not burn in the oven. */
const PLACES: Record<string, string[]> = { stirfry: ['early'], tray: ['sauce'], pasta: ['veg', 'sauce'], ricepot: ['veg', 'rice'], stew: ['open', 'veg'], soup: ['veg', 'boil'], eggpan: ['sauce', 'veg', 'beat'], patties: ['mix'], pashtida: ['mix'], salad: ['dress'], toast: ['mix', 'fill'], ptitim: ['roast'], schnitzel: ['dip'], pancake: ['dry'] };
const WHERE: Record<string, string> = { early: 'עם הירקות גם', veg: 'עם הירקות גם', onion: 'עם הבצל גם', open: 'עם הבצל גם', sauce: 'לרוטב גם', dress: 'לרוטב גם', mix: 'לתערובת גם', beat: 'עם הביצים גם', boil: 'עם המים גם', rice: 'עם האורז גם', roast: 'עם הפתיתים גם', dip: 'לקערה גם', dry: 'לקערה גם', fill: 'על המילוי גם', cut: 'לקערה גם', join: 'ובנוסף' };
/** The last thing that a step puts in. The water that covers a pot, the oil on the outside of a sandwich and the crumbs on the next plate are not what a taste is mixed with. */
const lastIn = (d: Dish, step: string) => { const all = [...(d.step(step)?.short ?? '').matchAll(/\{([a-z0-9]+)[}:?]/g)].map(m => m[1]!).filter(id => d.byId(id)); return all.filter(id => !(/^מים/.test(d.byId(id)!.name) || (step === 'fill' && id === 'breadoil') || (step === 'dip' && ['coat', 'sesame'].includes(id)))).at(-1) ?? all.at(-1); };
/** A sauce that is one thing, as on a pizza. What goes into it goes in before the cheese. */
const sauceIn = (d: Dish, step: string) => d.all.find(i => (d.kind === 'pizza' ? /^(רוטב|רסק)/ : /^רוטב/).test(i.name) && d.step(step)!.short.includes(`{${i.id}}`))?.id;
/** "@" stands for the thing itself. */
export const into = (d: Dish, at: string | undefined, i: Ingredient, text: string, why: string, first?: 'first'): Edit | null => { const e = at && d.step(at) ? add(i, at, text.replace('@', `{${i.id}}`), why, (text.startsWith('לרוטב') ? sauceIn(d, at) : undefined) ?? lastIn(d, at)) : null; return e && first ? { ...e, say: { ...e.say!, first: true } } : e; };

/** Salted water that something is boiled in and that is then poured away takes the taste with it. */
const isPouredAway = (d: Dish, at: string | undefined) => { const k = d.r.steps.findIndex(s => s.id === at), say = (n: number) => { const s = d.r.steps[n]; return s ? `${s.verb} ${s.detailed ?? s.short}` : ''; }; return Boolean(d.typed) && k >= 0 && (/במסננת/.test(say(k)) || d.kind !== 'soup' && /סיר/.test(say(k)) && /מים|מי /.test(say(k)) && /רתיחה|מרתיחים|רותחים|מבשלים/.test(say(k)) && /מסננ|סוננ|לסנן/.test([say(k), say(k + 1), say(k + 2)].join(' '))); };

/** Where something comes in, beside one of those. */
export function beside(d: Dish, roles: Array<keyof typeof NAMES>, part?: string): { step: string; text: string; near: string } | null {
  const known = PLACES[d.mix ?? '']?.find(s => d.step(s));
  if (known) { const near = lastIn(d, known); return near ? { step: known, text: known === 'open' && !d.get('onion') ? 'עם התבלינים גם' : d.mix === 'pashtida' ? 'לבלילה גם' : WHERE[known]!, near } : null; }
  // Where a stew has a sauce of its own, the taste belongs there, and not in the water that the meat is boiled in.
  const own = part ?? (d.kind === 'stew' && d.r.parts.length > 1 ? 'רוטב' : undefined), inPart = (x: Ingredient) => !own || d.r.parts.some(p => p.name.includes(own) && p.ingredients.includes(x));
  for (const only of own && !part ? [true, false] : [Boolean(part)]) for (const role of roles) {
    const i = d.every(role).find(x => (!only || inPart(x)) && !isPouredAway(d, d.at(x)) && !(role === 'oil' && d.typed && /מחממים|מטגנים|לטגן/.test(`${d.step(d.at(x))?.verb} ${d.step(d.at(x))?.short}`)));
    const step = i && d.at(i);

    if (i && step) return { step, text: WITH.find(w => w[0] === role)?.[1] ?? 'ובנוסף', near: i.id };
  }
  return null;
}
export const addBeside = (d: Dish, i: Ingredient, roles: Array<keyof typeof NAMES>, why: string, part?: string) => { const b = beside(d, roles, part); return b && add(i, b.step, `${b.text} {${i.id}}.`, why, b.near); };
/** Lemons differ, and so do pots. */
const TWICE = 'קודם שני שלישים, מערבבים וטועמים, ואז את השאר,';
/** A soup that is ground after it was boiled goes back to the fire, and that is its end. */
const lastWork = (d: Dish) => d.r.steps.filter((s, k) => k > d.r.steps.findIndex(x => x.id === d.lastHot) && /טוחנ|לטחון|בלנדר|מחממ|לחמם|רתיחה|מחזירים/.test(`${s.verb} ${s.short}`) && !/מגישים|להגיש/.test(`${s.verb} ${s.short}`)).at(-1)?.id;
/** At the end, when it is still on the fire. */
export const atEnd = (d: Dish, i: Ingredient, why: string, minutes = 5) => {
  const verb = 'מוסיפים';
  // In an improvised stew the rice for the side is boiled after it.
  const stew = d.mix === 'stew' ? d.step('veg')?.id : undefined;
  // What is served in the plates comes after it, and what was put in last is not cooked longer than it should be.
  const after = (d.root === 'savta-lecho' ? d.sauce : undefined) ?? stew ?? (d.typed && d.kind === 'soup' ? lastWork(d) : undefined) ?? d.lastHot ?? d.last;
  if (!minutes) return newStep(i.id.slice(1), after, { verb, time: '1 דק׳', short: `{${i.id}}, לערבב ולטעום.`, detailed: `{${i.id}} לסיר, ${TWICE} ומכבים את האש.`, doneWhen: 'הטעם מאוזן, ולא רק חמוץ.' }, why, { items: [i] });
  return newStep(i.id.slice(1), after, { verb, time: `${minutes} דק׳`, short: `{${i.id}}, ולבשל עוד ${minutes} דקות. לטעום.`, detailed: `{${i.id}} לסיר, ${TWICE} ומבשלים עוד ${minutes} דקות על אש נמוכה.`, doneWhen: 'הטעם מאוזן, ולא רק חמוץ.' }, why, { items: [i] });
};

/** Garlic goes in when there is something soft around it, and only for a minute: burnt garlic is bitter. */
const GARLIC = 'נכנס אחרי הבצל ורק לדקה, כדי שלא יישרף.';
export function garlicInto(d: Dish, n: number, why = GARLIC): Edit | null {
  const i = garlic(n), fries = (x: Ingredient) => d.step(d.at(x))?.verb === 'מטגנים', onion = d.mix === 'stew' ? d.get('onion') : d.every('onion').find(fries), at = d.at(onion);
  // Where the onion is fried until it is golden, garlic that comes when it is only soft would burn.
  const soft = /זהיב|זהוב|הזהב|השחמ/.test(d.step(at)?.short ?? '') ? 'כשהבצל מזהיב' : 'כשהבצל רך';
  switch (d.mix) {
    case 'ptitim': return into(d, 'roast', i, 'עם הפתיתים גם @.', 'נקלה רק שלוש דקות, ולכן לא נשרף.');
    case 'stirfry': return into(d, 'sauce', i, 'לרוטב גם @.', 'ברוטב, כי במחבת לוהטת שום נשרף מהר.');
    case 'tray': return into(d, 'sauce', i, 'לרוטב גם @.', 'ברוטב, כדי שלא יישרף בתנור.');
    case 'soup': return into(d, d.step('veg') ? 'veg' : 'boil', i, `${d.step('veg') ? 'עם הירקות' : 'עם המים'} גם @.`, 'מתבשל עם המרק ומתעדן.');
    case 'stew': return into(d, 'open', i, onion ? `${soft}, להוסיף @ ולטגן דקה.` : 'עם התבלינים גם @.', why);
    case 'pasta': case 'ricepot': case 'eggpan': return d.step('veg') ? into(d, 'veg', i, 'בדקה האחרונה להוסיף @.', 'רק לדקה, כדי שלא יישרף.') : d.mix === 'pasta' ? into(d, 'sauce', i, 'לרוטב גם @.', 'ברוטב, על אש בינונית, כדי שלא יישרף.') : null;
    case 'salad': return into(d, 'dress', i, 'לרוטב גם @.', 'נשאר חי, אז מעט מספיק.');
    default: break;
  }
  if (onion && at) return add(i, at, `${soft}, להוסיף {${i.id}} ולטגן דקה.`, why, onion.id);
  // Salt may be there to draw the water out of vegetables, and what goes in then is squeezed out with it.
  const b = beside(d, d.kind === 'fried' ? ['pepper', 'egg', 'onion', 'salt'] : ['onion', 'pepper', 'salt']);
  return b && add(i, b.step, d.step(b.step)?.verb === 'מטגנים' ? `בדקה האחרונה להוסיף {${i.id}}.` : `${b.text} {${i.id}}.`, d.step(b.step)?.verb === 'מטגנים' ? 'רק לדקה, כדי שלא יישרף.' : why === GARLIC ? 'מתפזר בכל המנה.' : why, b.near);
}

/** Garlic that simmers for an hour is sweet and hides. What is felt is the part that comes in the last minutes. */
export function garlicLast(d: Dish, n: number): Edit | null {
  if (!['stew', 'soup'].includes(d.kind) || d.get('fish') || d.get('tuna') || d.get('egg') || d.r.totalMinutes >= 360 || d.all.some(i => /^(קוסקוס|אורז|בורגול|פתיתים|קינואה)/.test(i.name))) return null;
  const after = (d.mix === 'stew' ? d.step('veg')?.id : undefined) ?? d.lastHot ?? d.last;
  return newStep('garliclast', after, { verb: 'מוסיפים', time: '2 דק׳', short: '{xgarliclast}, לערבב, ולבשל עוד 2 דקות. לטעום גם מלח.', detailed: '{xgarliclast} לסיר, מערבבים ומבשלים עוד 2 דקות על אש נמוכה. טועמים, ומתקנים מלח אם חסר: בלי מספיק מלח שום טעם לא בולט.', doneWhen: 'ריח של שום עולה מהסיר.' }, 'שום שמתבשל שעה נעשה מתוק ועדין. זה שנכנס בסוף הוא זה שמרגישים.', { items: [item('garliclast', 'שום כתוש לסיום', n, 'clove', { short: 'שום' })] });
}

const inPot = (d: Dish) => ['stew', 'soup', 'pan', 'rice', 'pasta', 'eggs', 'tray'].includes(d.kind);
export const mixing = (d: Dish) => d.at(d.get('salt')) ?? d.at(d.get('pepper')) ?? d.at(d.get('egg'));

/* ---------- hot ---------- */

/** So much heat, in teaspoons of chili, where it is mixed into the whole mass: hot paprika as long as it is not dusty, and chili for the rest. */
export function heatInto(d: Dish, heat: number, put: (i: Ingredient) => Edit | null): Array<Edit | null> {
  const paprika = Math.min(heat * 3, Math.max(1, kilos(d) * 3.3)), rest = heat - paprika / 3;
  return [put(hotPaprika(paprika)), rest >= Math.max(0.35, heat * 0.12) ? put(chili(rest)) : null];
}
/** A dish that is hot already: more of what makes it so, and chili when that is not enough. */
function hotter(d: Dish, have: Ingredient[], to: number, level: 0 | 1): Array<Edit | null> {
  const why = 'כבר יש כאן חריפות, אז מוסיפים ממנה עצמה.', stays = have.some(i => i.unit !== 'piece' && heatOf(i));
  let now = 0;
  const edits = have.map(i => {
    // The peppers were cleaned. To leave them as they are is three times as hot, and not one more pepper to chop.
    if (level && isCleaned(i)) { now += i.amount; const as = (s: string) => s.replace(/,? ?(בלי ה?גרעינים|מנוקים|מנוקה|ללא גרעינים)/, ', עם הקרומים הלבנים'); return swap(i, { ...i, name: as(i.name), ...(i.singular && { singular: as(i.singular) }) }, 'רוב החריפות נמצאת בקרומים הלבנים שבתוך הפלפל. כאן משאירים אותם.'); }
    const e = times(i, i.unit === 'piece' ? (level ? 2 : 1.35) : level ? 2.5 : stays ? 1.8 : 1.5, why);
    now += heatOf({ ...i, amount: e?.set?.to ?? i.amount });
    return e;
  });
  const rest = to - now;
  return [...edits, rest >= Math.max(0.4, to * 0.15) ? addBeside(d, chili(rest), ['paprika', 'cumin', 'pepper', 'salt', 'garlic'], 'צ׳ילי גרוס נותן חריפות אחידה, גם כשהפלפלים יוצאים עדינים.') : null];
}

const hot: Rule = d => {
  const have = d.every('hot').filter(i => !/מתוק/.test(i.name)), kg = kilos(d);
  if (have.length && !['batter', 'dough', 'cookies', 'cream', 'cheesecake'].includes(d.kind)) {
    const to = goal(d, heatDose(d), have.reduce((n, i) => n + heatOf(i), 0), [1.6, 2.8]);
    return to && way(plan('עוד דרגה אחת. המנה הזו חריפה גם במקור.', ...hotter(d, have, to[0], 0)), to[1] ? plan('חריף מאוד. כדאי שיהיה ליד גם משהו עדין.', ...hotter(d, have, to[1], 1)) : null);
  }
  const roles = ['onion', 'garlic', 'gamba', 'paprika', 'cumin', 'soy', 'pepper', 'salt'] as const, spices = ['paprika', 'cumin', 'pepper', 'salt', 'garlic'] as const;
  // Meatballs and a filling get their part of it, and the sauce around them gets the rest.
  const minced = inPot(d) ? d.all.find(i => /טחון|טחונה/.test(i.name)) : undefined, bowl = d.step(d.at(minced)), inBowl = minced && bowl && (d.r.steps.some(s => /ממלאים/.test(`${s.verb} ${s.short}`)) || (/מערבבים|לשים|קציצות|כדורים/.test(`${bowl.verb} ${bowl.short}`) && bowl.verb !== 'מטגנים')) && [roles, spices].some(x => beside(d, [...x])?.step === bowl.id);
  const [a, b] = goal(d, heatDose(d)) as [number, number];
  if (inBowl) {
    const mass = d.all.filter(i => d.at(i) === bowl.id && !/^(פלפלים|גמב|כרוב|עלי|קישוא|חציל)/.test(i.name)).reduce((n, i) => n + (gramsOf(i) ?? 0) * (/^(אורז|בורגול)/.test(i.name) ? 2.5 : 1), 0), part = Math.min(1, mass / d.grams), around = d.all.find(i => (isPotWater(i) || /^(עגבני|רוטב עגבניות|רסק|ציר)/.test(i.name)) && d.at(i) && d.at(i) !== bowl.id);
    const inside = (i: Ingredient) => addBeside(d, i, d.get('paprika') ? [...spices] : [...roles], i.unit === 'piece' ? 'רוב החריפות בקרומים הלבנים. טועמים פיסה קטנה לפני שמוסיפים הכול.' : 'בכל התערובת, אז כל ביס חריף באותה מידה.'), sauce = (n: number) => around && add(item('saucechili', 'צ׳ילי גרוס לרוטב', n >= 2.75 ? n / 3 : n, n >= 2.75 ? 'tbsp' : 'tsp', { short: 'צ׳ילי גרוס' }), d.at(around), 'לרוטב גם {xsaucechili}.', 'חלק לתערובת וחלק לרוטב, כדי שהכול יהיה חריף באותה מידה.', around.id);
    return way(plan('חריפות עדינה שמרגישים בכל ביס.', inside(chili(a * part)), sauce(a * (1 - part))), plan('חריפות ברורה שנשארת אחרי הביס. לילדים עדיף ״קצת״.', inside(hotPepper(Math.max(1, Math.round(b * part)))), sauce(b * (1 - part))));
  }
  if (inPot(d)) {
    // Peppers differ ten times over, also when they look the same. So a half of the heat is a spice, which does not.
    const n = Math.max(1, Math.round(b / 2)), rest = Math.max(0.5, b - n), spice = (heat: number) => (d.get('paprika') && heat <= 2 ? hotPaprika(heat * 3) : chili(heat));
    const put = (heat: number) => (d.mix === 'stirfry' ? into(d, 'sauce', chili(heat), 'לרוטב גם @.', 'ברוטב, כי על אש גבוהה פתיתי חריף נשרפים.') : addBeside(d, spice(heat), [...(d.kind === 'tray' || d.get('paprika') ? spices : roles)], d.get('paprika') && heat <= 2 ? 'נותנת חריפות עמוקה, ולא רק עוקצת.' : 'מתפזר בכל המנה, אז כל ביס חריף באותה מידה.'));
    return way(plan('חריפות עדינה שמרגישים בכל ביס.', put(a)),
      plan('חריפות ברורה שנשארת אחרי הביס. לילדים עדיף ״קצת״.', addBeside(d, hotPepper(n), [...roles], 'רוב החריפות בקרומים הלבנים. טועמים פיסה קטנה: פלפלים שנראים אותו דבר יכולים להיות עדינים או שורפים.'), put(rest)));
  }
  if (d.kind === 'fried') { const put = (i: Ingredient) => addBeside(d, i, ['paprika', 'pepper', 'salt'], 'בכל התערובת, אז כל יחידה חריפה באותה מידה.'); return way(plan('חמימות ברורה אחרי הביס.', ...heatInto(d, a, put)), plan('חריף, ועדיין מרגישים את הטעם של התערובת.', ...heatInto(d, b, put))); }
  if (d.kind === 'pie') { const pepper = d.get('pepper'), c = (n: number) => addBeside(d, chili(n), ['salt', 'egg', 'onion'], pepper ? 'מוסיף חריפות שהפלפל השחור לבד לא נותן.' : 'מתפזר בכל הבלילה, אז כל ביס חריף באותה מידה.');
    return way(plan(pepper ? 'פלפלי יותר, בלי להשתלט.' : 'חריפות עדינה, בלי להשתלט.', times(pepper, 2, 'הפלפל השחור הוא החריפות הטבעית של המנה.') ?? c(a)),
      plan(pepper ? 'פלפלי וחריף.' : 'חריפות ברורה.', times(pepper, 2, 'הפלפל השחור הוא החריפות הטבעית של המנה.'), c(pepper ? b * 0.75 : b))); }
  if (d.kind === 'dumpling') return way(plan('קצת יותר עקצוץ בכל ביס.', times(d.get('pepper'), 2, 'חריפות אחרת הייתה מסתירה את הטעם העדין.')));
  if (d.kind === 'salad' || d.kind === 'mash') {
    const roles = ['garlic', 'soy', 'onion', 'pepper', 'salt', 'lemon'] as const, put = (n: number) => addBeside(d, hotPepper(Math.max(0.5, n)), [...roles], 'רוב החריפות בקרומים הלבנים. קוצצים דק, וטועמים פיסה קטנה לפני שמוסיפים הכול.');
    return way(plan('עקצוץ ברור ורענן.', put(a)), plan('סלט חריף, שמתאים ליד מנה עיקרית עדינה.', put(Math.max(1, b))));
  }
  if (d.kind === 'spread') { const put = (i: Ingredient) => addBeside(d, i, ['paprika', 'pepper', 'salt'], 'בכל הממרח, בלי חתיכות. החריפות מתחזקת אחרי שעה במקרר.'); return way(plan('עקצוץ ברור בסוף.', ...heatInto(d, a, put)), plan('ממרח חריף.', ...heatInto(d, b, put))); }
  if (d.kind === 'pizza') { const put = (n: number) => addBeside(d, chili(n), ['paste', 'crushed', 'garlic'], 'בתוך הרוטב, כדי שכל ביס יהיה חריף באותה מידה.'); return way(plan('רוטב עם עקצוץ.', put(kg * 0.55)), plan('פיצה חריפה.', put(kg * 1.2))); }
  return null;
};

/* ---------- sour ---------- */

/** The lemon is mashed with the eggplant, and not with what is served beside it. */
const soured = (d: Dish): Dish => { const own = d.kind === 'mash' ? d.every('eggplant').reduce((n, i) => n + (gramsOf(i) ?? 0), 0) : 0; return own ? { ...d, grams: Math.min(d.grams, own) } : d; };
/** How many spoons of lemon or vinegar for a dish that has none. No second amount where a heavy pot is for few people, and more would be too much for each. */
export const tart = (d: Dish) => goal(soured(d), sourDose(soured(d))) as [little: number, lot: number | null];
/** The same for a dish that is sour already. */
export function tarter(d: Dish, acid: Ingredient, why: string): [Edit | null, Edit | null] {
  const was = spoonsOf(acid) || acid.amount * 3, of = soured(d), to = goal(of, sourDose(of), was, was / kilos(of) > 4 ? [1.3, 1.6] : [1.5, 2.2]);
  if (!to) return [null, null];
  const [a, b] = sourer(acid, to[0] / was, (to[1] ?? to[0]) / was, why);
  return [a, to[1] ? b : null];
}

const sour: Rule = d => {
  const acid = [...d.every('lemon'), ...d.every('vinegar')][0];
  if (['stew', 'pan', 'soup', 'rice', 'eggs'].includes(d.kind)) {
    if (acid) { const [a, b] = tarter(d, acid, 'החמיצות כבר חלק מהמנה, אז רק מחזקים אותה.'); return way(plan('חמצמץ בעדינות.', a), plan('חמצמצות ברורה.', b)); }
    const from = (tbsp: number) => (d.meat ? item('vinegar', 'חומץ', tbsp, 'tbsp') : lemon(tbsp)), soup = d.kind === 'soup', fatty = d.all.some(i => /^בשר (בקר|לבישול)|^לשון|אסאדו|כבש/.test(i.name));
    const why = d.meat ? 'בסוף, כדי שהחמיצות תישאר מורגשת.' : 'בסוף, כי לימון שמתבשל הרבה מאבד את הטעם הרענן.';
    // Five more minutes take the edge off vinegar. Lemon goes in when the fire is off, and beef in a pan is not cooked again.
    const put = (n: number) => atEnd(d, from(n), why, (soup || !d.meat || d.kind === 'pan') && d.root !== 'savta-lecho' ? 0 : 5), [a, b] = tart(d);
    return way(plan('חמצמץ בעדינות.', put(a)), plan(fatty ? 'חמצמצות ברורה, שחותכת את השומן של הבשר.' : 'חמצמצות ברורה.', b ? put(b) : null));
  }
  if (d.kind === 'salad' || d.kind === 'mash') {
    const fresh = d.kind === 'mash' ? 'מבליט את הטעם המעושן של החציל.' : 'נותן חמיצות ומחזיק את הירקות רעננים.';
    if (acid) { const [a, b] = tarter(d, acid, 'אותה חמיצות של המתכון, רק יותר ממנה.'); return way(plan('חמצמץ יותר ורענן.', a), plan('סלט חמוץ ממש.', b)); }
    const [a, b] = tart(d);
    return way(plan('רענן יותר.', addBeside(d, lemon(a), ['salt', 'oil', 'onion'], fresh)), plan('חמיצות ברורה.', b ? addBeside(d, lemon(b), ['salt', 'oil', 'onion'], fresh) : null));
  }
  if (d.kind === 'spread' && acid) { const [a, b] = two(acid, 1.25, 1.6, 'אותה חמיצות של המתכון, רק יותר ממנה.'); return way(plan('חמצמץ יותר.', a), plan('חמוץ ממש.', b)); }
  if (d.kind === 'spread') return way(plan('ממרח רענן יותר.', addBeside(d, lemon(d.grams / 500), ['salt', 'pepper'], 'מוסיפים לאט, כדי שהממרח לא ייצא נוזלי.')), plan('חמיצות ברורה.', addBeside(d, lemon(d.grams / 350), ['salt', 'pepper'], 'מוסיפים לאט, כדי שהממרח לא ייצא נוזלי.')));
  if (d.kind === 'fried' && !d.dairy && !d.get('potato')) return way(plan(d.step(d.cook)?.verb === 'אופים' ? 'כל אחד סוחט לעצמו, כמה שהוא אוהב.' : 'כל אחד סוחט לעצמו, והקרום נשאר פריך.', newStep('wedges', d.last, { verb: 'מגישים', short: 'חם, עם {xwedges} לסחיטה.', detailed: 'חם, עם {xwedges} לסחיטה מעל, ממש לפני שאוכלים.', doneWhen: 'על כל צלחת יש פלח לימון.' }, 'מיץ בתוך התערובת היה מפרק אותה. בצלחת הוא עושה את אותה עבודה.', { items: [item('wedges', 'לימונים בפלחים', d.grams / 600, 'piece', { singular: 'לימון בפלחים' })] })));
  if (d.kind === 'cheesecake') {
    if (acid) return way(plan('חמצמץ ורענן יותר.', times(acid, 1.5, 'לימון חותך את המתיקות של הגבינה.')));
    const at = d.at(d.get('cheese') ?? d.get('sourcream')), near = d.get('cheese') ?? d.get('sourcream');
    return at && near ? way(plan('חמצמץ עדין, כמו עוגת גבינה ולימון.', add(lemon(kilos(d) * 2), at, 'ובנוסף {xlemon}.', 'לא יותר מזה, כדי שהמילוי יישאר יציב.', near.id))) : null;
  }
  if (d.kind === 'compote') { const l = d.byId('lemon') ?? acid; return way(plan('חמצמץ ופחות מתקתק.', times(l, 1.5, 'הלימון גם שומר על הצבע של הפרי.')), plan('חמוץ־מתוק ממש.', times(l, 2, 'הלימון גם שומר על הצבע של הפרי.'))); }
  return null;
};

/* ---------- sweet ---------- */

/** How many spoons of it, for comparing a cup with a teaspoon. */
export const spoonsOf = (i: Ingredient) => i.amount * (i.unit === 'cup' ? 16 : i.unit === 'tbsp' ? 1 : i.unit === 'tsp' ? 1 / 3 : i.unit === 'gram' ? 1 / 12 : 0);
const sugars = (d: Dish) => d.every('sugar').filter(i => !/לקצף/.test(i.name));
const dust = (d: Dish, n: number) => newStep('dust', d.last, { verb: 'מפזרים', time: '2 דק׳', short: '{xicing} מעל, כשהכול קר.', detailed: '{xicing} דרך מסננת קטנה, רק אחרי שהתקרר לגמרי. על מאפה חם הסוכר נמס ונעלם.', doneWhen: 'יש שכבה לבנה ודקה.' }, 'מתיקות מבחוץ. סוכר נוסף בפנים היה משנה את המרקם.', { items: [item('icing', 'אבקת סוכר', n, 'tbsp')] });

const isLemon = (d: Dish) => /לימון/.test(`${d.r.title} ${d.byId('zest')?.name ?? ''}`), isOrange = (d: Dish) => !isLemon(d) && d.all.some(i => /^מיץ תפוזים|^תפוז/.test(i.name));
export const glaze = (d: Dish, why: string) => { const n = Math.max(0.5, d.r.servings.amount / 40); return newStep('glaze', d.last, { verb: 'מערבבים', time: '5 דק׳', short: '{xicing} עם {xglazewater}, ולזלף על העוגה הקרה.', detailed: '{xicing} עם {xglazewater} לציפוי חלק וסמיך, ומזלפים על העוגה אחרי שהתקררה לגמרי. סמיך מדי? מוסיפים עוד כמה טיפות.', doneWhen: 'הציפוי התייבש ונהיה מט.' }, why, {
  items: [item('icing', 'אבקת סוכר', n, 'cup'), item('glazewater', isLemon(d) ? 'מיץ לימון' : isOrange(d) ? 'מיץ תפוזים' : 'מים', n * 2, 'tbsp')] }); };

/** So many grams of it, and in spoons when teaspoons are too many to count. */
function sugared(i: Ingredient, grams: number, why: string): Edit | null {
  if (i.unit === 'cup' || i.unit === 'gram') return times(i, grams / sugarOf(i), why);
  const tbsp = grams / sugarOf({ ...i, amount: 1, unit: 'tbsp' });
  return tbsp < 1 ? times(i, grams / sugarOf(i), why) : set(i, tidy({ unit: 'tbsp', name: i.name }, tbsp), why, 'tbsp');
}
const sweet: Rule = d => {
  const s = sugars(d), main = [...s].sort((a, b) => spoonsOf(b) - spoonsOf(a))[0];
  if (d.kind === 'batter') return way(plan('ציפוי מתוק דק מלמעלה. העוגה עצמה לא משתנה.', glaze(d, 'עוד סוכר בתוך הבלילה היה מוריד את גובה העוגה. ציפוי לא משנה אותה.')));
  if (['cookies', 'dough'].includes(d.kind)) return way(plan('מתיקות עדינה מבחוץ, והבצק נשאר כמו שהוא.', d.r.steps.at(-1)!.short.includes('{icing}') || /\{icing\} מעל/.test(d.r.steps.map(x => x.short).join()) ? times(d.byId('icing'), 1.6, 'מתיקות מבחוץ. סוכר נוסף בפנים היה משנה את המרקם.') : dust(d, Math.min(4, Math.max(2, d.r.servings.amount / 6)))));
  if (d.kind === 'cheesecake') return way(plan('מתוק יותר, עם אותו מרקם.', times(d.byId('fsugar') ?? main, 1.2, 'יותר מזה, והעוגה יוצאת רכה מדי.')));
  if (d.kind === 'compote') return way(plan('מתוק יותר, והפרי עדיין במרכז.', times(main, 1.33, 'הסוכר נמס בנוזל, אז אפשר גם להוסיף אותו בהדרגה ולטעום.')), plan('מתוק כמו קינוח.', times(main, 1.8, 'הסוכר נמס בנוזל, אז אפשר גם להוסיף אותו בהדרגה ולטעום.')));
  if (d.kind === 'liqueur') return way(plan('ליקר מתוק וסמיך מעט יותר.', times(main, 1.17, 'הסוכר גם מסמיך, אז מוסיפים ממנו מעט.')), plan('ליקר מתוק מאוד.', times(main, 1.34, 'הסוכר גם מסמיך, אז לא יותר מזה.')));
  if (d.kind === 'bread' && main) return way(plan('בצק מתקתק.', times(main, 1.5, 'הסוכר גם עוזר לקרום להזהיב.')), plan('חלה מתוקה ממש. בודקים את הצבע כמה דקות קודם.', times(main, 2, 'יותר מזה היה מאט את השמרים.')));
  if (['salad', 'spread', 'pan', 'stew', 'tray', 'poached', 'filled', 'pie'].includes(d.kind) && main) {
    const why = 'המתיקות כבר חלק מהמתכון, אז רק מחזקים אותה.';
    if (['pan', 'stew', 'tray'].includes(d.kind)) { const to = goal(d, sweetDose(), sugarOf(main), [1.5, 2.2]); return to && way(plan('מתקתק יותר, ומרגישים.', sugared(main, to[0], why)), to[1] ? plan('מתיקות ברורה.', sugared(main, to[1], why)) : null); }
    const [a, b] = two(main, 1.4, 2, why);
    return way(plan('מתקתק יותר.', a), plan('מתיקות ברורה.', b));
  }
  return null;
};

/* ---------- strong ---------- */

const SPICE = /^(פפריקה|אבקת קארי|רוזמרין|ג׳ינג׳ר|כמון|כורכום|קינמון|בהרט|קארי|כוסברה טחונה|אורגנו|תימין|זעתר|ראס אל|פלפל אנגלי)/;
const strong: Rule = d => {
  const spices = d.all.filter(i => SPICE.test(i.name) && !/לבישול|חריפ/.test(i.name)), p = d.portions, kg = kilos(d), g = d.get('garlic');
  // Inside meatballs or a filling, what counts is the meat and not the whole pot.
  const meat = d.all.find(i => /טחון|טחונה/.test(i.name)), within = (at: string | undefined) => Boolean(meat && at && d.at(meat) === at), mass = meat ? (meat.unit === 'gram' ? meat.amount / 1000 : 0.6) * 1.5 : 0;
  const held = g ? (g.unit === 'tsp' ? g.amount * 0.7 : g.amount) : 0, cloves = within(d.at(g)) ? goal({ ...d, grams: mass * 1000 }, [2.5, 5, 9], held, [1.5, 2]) : goal(d, garlicDose(d), held, [1.5, 2]);
  const fried = (i: Ingredient) => d.step(d.at(i))?.verb === 'מטגנים', NEEDS = 'התבלינים נותנים את האופי. בסיר שלם תוספת קטנה הולכת לאיבוד.', wet = ['stew', 'soup'].includes(d.kind);
  const more = (level: 0 | 1) => { const to = cloves?.[level] ?? cloves?.[0]; return [...spices.map(i => { const f = spiceTimes(d, i, level); return f > 1 && times(i, f, wet && !fried(i) ? NEEDS : 'התבלינים נותנים את האופי. המלח נשאר כמו שהוא.'); }), g && to ? times(g, to / g.amount, 'יותר שום, ויותר עומק.') : null]; };
  /** For a dish that has no garlic. */
  const new_ = (level: 0 | 1, why?: string) => { const e = !g && cloves ? garlicInto(d, cloves[level]!, why) : null; return e && within(e.say?.step) ? garlicInto(d, mass * [2.5, 5][level]!, 'מתפזר בכל התערובת.') : e; }, last = () => garlicLast(d, Math.max(1, kg * 1.2));
  /** Spices that go straight into the water hardly open. Half a minute in the fat that is in the pot already is worth more than another spoon. */
  const bloom = () => { const i = spices.find(x => !/לרוטב/.test(x.name)), at = d.at(i), k = d.r.steps.findIndex(s => s.id === at), liquid = d.all.some(x => /^(מים|עגבניות|רוטב עגבניות|ציר)/.test(x.name) && d.at(x) === at); return wet && i && at && liquid && !within(at) && d.r.steps.slice(0, k).some(s => s.verb === 'מטגנים') ? work('bloom', 'לטגן את התבלינים לפני הנוזלים', at, 'לטגן את התבלינים לבד, חצי דקה בשומן שכבר בסיר, ואז להוסיף את השאר.', 'בשמן חם התבלינים נפתחים. במים רוב הטעם נשאר סגור.', 'first') : null; };
  if (d.kind === 'stew' && d.meat) {
    const brown = d.at(d.all.find(i => NAMES.meat.test(i.name))), beef = d.all.some(i => /^בשר (בקר|לבישול)|שריר|אסאדו|כבש/.test(i.name)), browned = Boolean(beef && brown && /מטגנים|מוסיפים|צורבים/.test(d.step(brown)!.verb) && brown !== d.cook), before = browned && d.get('onion') && d.r.steps.findIndex(s => s.id === d.at(d.get('onion'))) < d.r.steps.findIndex(s => s.id === brown);
    const brownIt = browned && work('brown', 'להשחים את הבשר יותר', brown, before ? 'לטגן בשני סבבים, עד שהבשר חום ולא רק אפור, ולהחזיר את הבצל.' : 'לטגן בשני סבבים, עד שהבשר חום ולא רק אפור.', 'משם מגיע רוב הטעם של תבשיל. בסיר צפוף הבשר מתבשל במיץ של עצמו ולא משחים.');
    if (brownIt && brown && before) brownIt.more = [{ step: brown, text: 'להוציא את הבצל לצלחת, כדי שיהיה מקום לבשר.', first: true }];
    const depth = 'מוסיף עומק וצבע, בלי להפוך את התבשיל לרוטב עגבניות.', paste = item('paste', 'רסק עגבניות', kg * 1.2, 'tbsp');
    return way(plan(browned ? 'רוטב כהה יותר, עם יותר טעם של בשר.' : 'אותה מנה, עם יותר אופי.', brownIt, ...more(0), new_(0)),
      plan(browned ? 'רוטב כהה, עמוק ומרוכז.' : 'טעם מלא ונוכח.', brownIt, ...more(1), bloom(), new_(1), last(),
        !d.get('paste') && (d.mix === 'stew' && !d.get('garlic') && d.get('onion') ? into(d, 'open', paste, 'אחרי השום גם @, לעוד דקה.', depth) : addBeside(d, paste, ['garlic', 'paprika', 'onion'], depth)), !d.all.some(i => /דפנה/.test(i.name)) && addBeside(d, item('bay', 'עלי דפנה', Math.max(2, p / 3), 'piece'), ['water', 'garlic', 'pepper'], 'נותנים טעם לאורך כל הבישול. מוציאים לפני ההגשה.')));
  }
  // On a high flame paprika burns and is bitter. Ginger goes into the sauce, and belongs with soy.
  const lone = (n: number) => d.get('garlic') && !spices.length && (d.mix === 'stirfry' ? into(d, 'sauce', item('ginger', 'ג׳ינג׳ר טרי מגורר', n, 'tsp', { short: 'ג׳ינג׳ר' }), 'לרוטב גם @.', 'רענן ומעט חריף, והולך עם שום.') : addBeside(d, item('paprika', 'פפריקה מתוקה', n, 'tsp'), ['pepper', 'salt'], 'נותנת צבע ועומק, בלי חריפות.'));
  if (['stew', 'pan', 'rice', 'pasta', 'eggs', 'tray', 'soup'].includes(d.kind)) return way(
    plan('אותה מנה, עם יותר אופי.', ...more(0), new_(0), lone(kg)),
    plan('טעם מלא ונוכח.', ...more(1), bloom(), new_(1), last(), d.get('herb') ? times(d.get('herb'), 2, 'עשבי תיבול בסוף נותנים ריח וצבע.') : null, lone(kg * 2)));
  // There may be enough garlic already, and then it is only the herbs.
  const named = (out: string, ...e: Parameters<typeof list>) => plan(spices.length || list(...e).some(x => x.set?.id === g?.id || /garlic/.test(x.key)) ? out : 'יותר ריח של עשבי תיבול.', ...e);
  if (['fried', 'salad', 'mash', 'spread'].includes(d.kind)) return way(
    named(spices.length ? 'יותר תבלין בכל ביס.' : 'יותר טעם של שום.', ...more(0), !spices.length && new_(0, 'מתפזר בכל התערובת.')),
    named(spices.length ? 'טעם חזק וברור.' : 'שום ברור בכל ביס.', ...more(1), !spices.length && new_(1, d.kind === 'fried' ? 'מתפזר בכל התערובת.' : 'שום חי הוא חזק, אז לא יותר מזה.'), times(d.get('herb'), 1.6, 'עשבי תיבול נותנים ריח וצבע.')));
  if (d.kind === 'pie') return way(plan('יותר טעם, ואותו מרקם.', addBeside(d, garlic(kg * 2), ['pepper', 'salt', 'egg', 'onion'], 'נאפה עם הכול ומתעדן.')), plan(d.get('pepper') ? 'טעם ברור של שום ופלפל.' : 'טעם ברור של שום.', addBeside(d, garlic(kg * 4), ['pepper', 'salt', 'egg', 'onion'], 'נאפה עם הכול ומתעדן.'), times(d.get('pepper'), 2, 'הפלפל מחזק את כל שאר הטעמים.')));
  if (d.kind === 'pizza') return way(plan('רוטב עם ריח של פיצרייה.', addBeside(d, item('oregano', 'אורגנו יבש', p / 6, 'tsp'), ['paste', 'crushed'], 'התבלין שעושה רוטב פיצה.')), plan('רוטב חזק, עם שום ואורגנו.', addBeside(d, item('oregano', 'אורגנו יבש', p / 3, 'tsp'), ['paste', 'crushed'], 'התבלין שעושה רוטב פיצה.'), addBeside(d, garlic(kg * 2.2), ['paste', 'crushed'], 'מתבשל עם הרוטב ומתעדן.')));
  // In what is sweet, there is one taste that the dish is named for.
  if (['batter', 'dough', 'cookies', 'cheesecake', 'cream', 'liqueur', 'compote', 'filled'].includes(d.kind)) return flavour(d);
  return null;
};

/** The one taste a sweet dish is known by, made stronger with what gives it. */
function flavour(d: Dish): Way | null {
  const zest = d.byId('zest') ?? d.all.find(i => /הגרידה/.test(i.name)), sour = d.get('lemon'), cinnamon = d.all.find(i => /^קינמון|קינמון$/.test(i.name)), title = d.r.title;
  const called = (what: string) => ({ name: `טעם ${what} חזק יותר`, said: `יותר טעם של ${what}` });
  // Nine lemons are not more lemon, only more bitter.
  if (zest?.unit === 'piece' && d.kept && zest.amount * 2 > Math.max(3, kilos(d) * 3.5)) return null;
  if (zest) return way(plan(`יותר ריח וטעם של ${/תפוז/.test(zest.name) ? 'תפוז' : 'לימון'}.`, set(zest, zest.amount * 2, 'רוב הטעם נמצא בקליפה, ולא במיץ.')), plan('טעם ברור, עם מעט מרירות נעימה.', set(zest, zest.amount * 3, 'רק החלק הצבעוני. החלק הלבן מר.')), called(/תפוז/.test(zest.name) ? 'תפוז' : 'לימון'));
  if (/לימון/.test(title) && sour) { const peel = (n: number) => add(item('zest', 'לימונים, רק הגרידה', n, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), d.at(sour), 'ובנוסף, גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'רוב הטעם נמצא בקליפה, ולא במיץ. רק החלק הצהוב, כי הלבן מר.', sour.id); return way(plan('יותר ריח וטעם של לימון.', peel(1)), plan('לימון ברור בכל ביס.', peel(2)), called('לימון')); }
  const coffee = d.get('coffee'), cocoa = d.get('cocoa'), chocolate = d.get('chocolate');
  if (/קפה/.test(title) && coffee) return way(plan('יותר קפה, ואותה מתיקות.', times(coffee, 1.35, 'אבקת קפה לא משנה את המרקם.')), plan('קפה חזק, לאוהבי אספרסו.', times(coffee, 2, 'אבקת קפה לא משנה את המרקם.')), called('קפה'));
  if (/מוקה/.test(title) && cocoa && coffee) return way(plan('יותר קפה ליד השוקולד.', times(coffee, 2, 'הקפה גם מחזק את הטעם של הקקאו.')), plan('מוקה חזק.', times(coffee, 3, 'הקפה גם מחזק את הטעם של הקקאו.'), times(cocoa, 1.5, 'קקאו מוסיף עומק בלי מתיקות.')), called('מוקה'));
  if (chocolate && !d.get('cheese')) {
    const at = d.at(cocoa ?? chocolate);
    return way(plan('השוקולד מורגש יותר. לא מרגישים קפה.', coffee ? times(coffee, 1.5, 'מעט קפה מחזק שוקולד, בלי שמרגישים אותו.') : add(item('coffee', 'אבקת נס קפה', 1, 'tsp'), at, 'עם השוקולד גם {xcoffee}.', 'מעט קפה מחזק שוקולד, בלי שמרגישים אותו.', (cocoa ?? chocolate).id)),
      cocoa ? plan('שוקולדי ומריר יותר.', coffee ? times(coffee, 1.5, 'מעט קפה מחזק שוקולד, בלי שמרגישים אותו.') : add(item('coffee', 'אבקת נס קפה', 1, 'tsp'), at, 'עם השוקולד גם {xcoffee}.', 'מעט קפה מחזק שוקולד, בלי שמרגישים אותו.', cocoa.id), times(cocoa, 1.5, 'קקאו מוסיף עומק בלי מתיקות.')) : null, called('שוקולד'));
  }
  if (cinnamon) { const why = d.all.some(i => /^(תפוח(?!.? ?אדמה)|תפוחי(?! אדמה)|חבוש|אגס|שזיפ|תמר|פירות|אפרסק|משמש|צימוק)/.test(i.name)) ? 'הקינמון הוא הטעם שמלווה את הפרי.' : 'קינמון נותן חמימות, בלי עוד סוכר.'; return way(plan('יותר חמימות וריח.', times(cinnamon, 1.6, why)), plan('קינמון ברור בכל ביס.', times(cinnamon, 2.4, why)), called('קינמון')); }
  const v = d.all.find(i => /וניל/.test(i.name) && !/פודינג/.test(i.name)), cheese = d.kind === 'cheesecake' || d.kind === 'filled', at = d.at(cheese ? d.get('cheese') ?? d.byId('cream') ?? v : v);
  if (cheese && at) { const peel = (n: number) => add(item('zest', 'לימונים, רק הגרידה', Math.max(1, n), 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), at, 'ובנוסף, גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'גרידת לימון מבליטה את הטעם של הגבינה. רק החלק הצהוב, כי הלבן מר.', (d.get('cheese') ?? v)?.id);
    return way(plan('יותר ריח, והגבינה עדיין במרכז.', peel(kilos(d) * 0.9)), plan('ריח ברור של לימון בכל ביס.', peel(kilos(d) * 1.6), v && times(v, 1.6, 'הווניל נותן ריח מתוק בלי הרבה סוכר.')), { name: 'יותר טעם וריח', said: 'יותר טעם וריח' }); }
  return null;
}

/* ---------- mild ---------- */

/** Strips where there are vegetables in a pot or a tin. In a mixture they would break it, so there it is chopped, and a coating needs none. */
function sweetPepper(d: Dish, i: Ingredient): Edit | null {
  const why = 'אותו טעם של פלפל, בלי החריפות.', meat = d.all.find(x => /טחון|טחונה/.test(x.name));
  if (d.kind === 'breaded') return drop(i, 'הציפוי טעים גם בלי החריפות.');
  return ['stew', 'soup', 'pan', 'rice', 'pasta', 'tray'].includes(d.kind) && !(meat && d.at(meat) === d.at(i) && d.step(d.at(i))?.verb !== 'מטגנים') ? swap(i, item('sweetpepper', 'גמבות ברצועות', Math.max(1, i.amount / 3), 'piece', { singular: 'גמבה ברצועות' }), why) : swap(i, item('sweetpepper', 'גמבות קצוצות דק', Math.max(0.5, i.amount / 3), 'piece', { singular: 'גמבה קצוצה דק' }), why);
}
const mild: Rule = d => {
  if (['batter', 'dough', 'cookies', 'cheesecake', 'cream', 'compote', 'filled', 'bread', 'dumpling'].includes(d.kind)) return null;
  const heat = d.every('hot'), pepper = d.get('pepper'), g = d.get('garlic'), acid = [...d.every('lemon'), ...d.every('vinegar')].filter(() => ['salad', 'mash', 'spread', 'tray', 'soup', 'pasta', 'pan'].includes(d.kind)), raw = d.kind === 'mash' || d.kind === 'spread' ? d.get('onion') : undefined;
  const strongGarlic = g && g.amount >= 3 && g.amount / d.portions >= 0.5;
  /** An eighth of a teaspoon has no measure of its own. */
  const faint = (i: Ingredient | undefined, f: number, why: string) => (i?.unit === 'tsp' && i.amount * f < 0.19 ? set(i, 1, why, 'pinch') : times(i, f, why));
  // A pinch of pepper in a whole pot is not something to be saved from.
  if (!heat.length && !strongGarlic && !acid.length && !raw && !(pepper && pepper.unit === 'tsp' && pepper.amount / d.portions >= 0.14)) return null;
  const peppery = pepper && pepper.unit === 'tsp' && pepper.amount / d.portions >= 0.14, [g1, g2] = two(g, 0.67, 0.4, 'פחות שום, ועדיין מרגישים אותו.'), sours = acid.map(i => two(i, 0.67, 0.5, 'פחות חמיצות, והמנה נשארת רעננה.'));
  if (!heat.length && !acid.length && !raw && !peppery) return way(plan('טעם שום עדין יותר.', times(g, 0.5, 'פחות שום, ועדיין מרגישים אותו.')));
  return way(plan('פחות עוקץ, ואותה מנה.', ...heat.map(i => times(i, 0.5, 'חצי מהחריפות, והריח נשאר.')), !heat.length && faint(pepper, 0.5, 'הפלפל הוא מה שעוקץ כאן.'), !heat.length && strongGarlic && g1, ...sours.map(s => s[0])),
    plan(d.all.some(i => !heat.includes(i) && /חריפ|חריף|[צ][׳']ילי|סחוג|ה?ריסה|פלפלצ|קאיין|שאטה|[גח][׳']?לפ?ניו|טבסקו|סרירצ/.test(i.name) && !/(?:לא|בלי|ללא) חריפ?ף?/.test(i.name)) || heat.some(i => i.unit !== 'piece' && i.unit !== 'pinch' && i.amount * (i.unit === 'tbsp' ? 3 : 1) * 0.25 / d.portions > 0.1) ? 'עדין בהרבה, ועדיין מעט חריף.' : 'טעם עדין ונעים. מתאים גם לילדים קטנים.',
      ...heat.map(i => (i.unit === 'piece' ? sweetPepper(d, i) : times(i, 0.25, 'נשאר רק ריח של התבלין.'))),
      faint(pepper, 0.25, 'כמעט בלי. מי שרוצה מוסיף בצלחת.'), strongGarlic ? g2 ?? g1 : null, ...sours.map(s => s[1] ?? s[0]), raw && times(raw, 0.5, 'בצל חי הוא חריף. חצי ממנו מספיק.')));
};

export const TASTE: Partial<Record<DirectionId, Rule>> = { hot, sour, sweet, strong, mild };
