import type { Ingredient } from '../recipe';
import { NAMES, type Dish } from './dish';
import type { DirectionId } from './directions';
import { add, item, list, newStep, set, sourer, swap, times, two, work, type Edit } from './edits';

/** One level of a direction: what changes, and what it will be like. */
export interface Plan { edits: Edit[]; out: string }
export interface Way { levels: Plan[]; /** Better than the usual name, for this dish: "טעם תפוז חזק יותר". */ name?: string; said?: string }
export type Rule = (d: Dish) => Way | null;

export const plan = (out: string, ...edits: Array<Edit | null | undefined | false>): Plan => ({ out, edits: list(...edits) });
/** A level that changes nothing is not there, and a lot that is the same as a little is not there either. */
export const way = (first: Plan, second?: Plan | null, names: Pick<Way, 'name' | 'said'> = {}): Way | null => {
  const same = (a: Plan, b: Plan) => JSON.stringify(a.edits.map(e => [e.key, e.set, e.items, e.say, e.swap, e.step])) === JSON.stringify(b.edits.map(e => [e.key, e.set, e.items, e.say, e.swap, e.step]));
  const levels = [first, ...(second && (!first.edits.length || !same(first, second)) ? [second] : [])].filter(p => p.edits.length);
  return levels.length ? { levels, ...names } : null;
};

/* ---------- things that many dishes take ---------- */

export const hotPepper = (n: number, seeds: boolean) => { const end = seeds ? '' : ', בלי גרעינים'; return item('hotpepper', `פלפלים חריפים קצוצים דק${end}`, n, 'piece', { singular: `פלפל חריף קצוץ דק${end}`, short: 'פלפלים חריפים', shortSingular: 'פלפל חריף' }); };
export const chili = (tsp: number) => item('chili', 'צ׳ילי גרוס', tsp, 'tsp');
export const hotPaprika = (tsp: number) => item('hotpaprika', 'פפריקה חריפה', tsp, 'tsp');
/** A third of a cup, when that is what it is. Seven spoons are seven spoons, and not half a cup. */
export const lemon = (tbsp: number) => { const cup = item('lemon', 'מיץ לימון', tbsp / 16, 'cup'); return tbsp >= 3.5 && Math.abs(cup.amount * 16 - tbsp) <= tbsp * 0.1 ? cup : item('lemon', 'מיץ לימון', tbsp, 'tbsp'); };
export const garlic = (n: number) => item('garlic', 'שום כתוש', n, 'clove', { short: 'שום' });

/** "עם הבצל גם …": said by the thing that is already in the step. */
const WITH: ReadonlyArray<readonly [role: keyof typeof NAMES, text: string]> = [['onion', 'עם הבצל גם'], ['gamba', 'עם הגמבות גם'], ['garlic', 'עם השום גם'], ['paprika', 'עם התבלינים גם'], ['cumin', 'עם התבלינים גם'], ['pepper', 'עם התבלינים גם'], ['salt', 'עם המלח גם'], ['tomato', 'עם העגבניות גם'], ['crushed', 'עם העגבניות גם'], ['soy', 'לרוטב גם'], ['egg', 'עם הביצים גם'], ['paste', 'לרוטב גם'], ['cabbage', 'עם הכרוב גם']];
/** In an improvised dish the steps are known: where a taste goes in, so that it is not boiled away with the pasta and does not burn in the oven. */
const PLACES: Record<string, string[]> = { stirfry: ['early'], tray: ['sauce'], pasta: ['veg', 'sauce'], ricepot: ['veg', 'rice'], stew: ['open', 'veg'], soup: ['veg', 'boil'], eggpan: ['sauce', 'veg', 'beat'], patties: ['mix'], pashtida: ['mix'], salad: ['dress'] };
const WHERE: Record<string, string> = { early: 'עם הירקות גם', veg: 'עם הירקות גם', onion: 'עם הבצל גם', open: 'עם הבצל גם', sauce: 'לרוטב גם', dress: 'לרוטב גם', mix: 'לתערובת גם', beat: 'עם הביצים גם', boil: 'עם המים גם', rice: 'עם האורז גם', cut: 'לקערה גם', join: 'ובנוסף' };
/** The last thing that a step puts in. */
const lastIn = (d: Dish, step: string) => [...(d.step(step)?.short ?? '').matchAll(/\{([a-z0-9]+)[}:?]/g)].map(m => m[1]!).filter(id => d.byId(id)).at(-1);
/** "@" stands for the thing itself. */
export const into = (d: Dish, at: string | undefined, i: Ingredient, text: string, why: string, first?: 'first'): Edit | null => { const e = at && d.step(at) ? add(i, at, text.replace('@', `{${i.id}}`), why, lastIn(d, at)) : null; return e && first ? { ...e, say: { ...e.say!, first: true } } : e; };

/** Where something comes in, beside one of those. */
export function beside(d: Dish, roles: Array<keyof typeof NAMES>, part?: string): { step: string; text: string; near: string } | null {
  const known = PLACES[d.mix ?? '']?.find(s => d.step(s));
  if (known) { const near = lastIn(d, known); return near ? { step: known, text: known === 'open' && !d.get('onion') ? 'עם התבלינים גם' : d.mix === 'pashtida' ? 'לבלילה גם' : WHERE[known]!, near } : null; }
  // Where a stew has a sauce of its own, the taste belongs there, and not in the water that the meat is boiled in.
  const own = part ?? (d.kind === 'stew' && d.r.parts.length > 1 ? 'רוטב' : undefined), inPart = (x: Ingredient) => !own || d.r.parts.some(p => p.name.includes(own) && p.ingredients.includes(x));
  for (const only of own && !part ? [true, false] : [Boolean(part)]) for (const role of roles) {
    const i = d.every(role).find(x => !only || inPart(x));
    const step = i && d.at(i);

    if (i && step) return { step, text: WITH.find(w => w[0] === role)?.[1] ?? 'ובנוסף', near: i.id };
  }
  return null;
}
export const addBeside = (d: Dish, i: Ingredient, roles: Array<keyof typeof NAMES>, why: string, part?: string) => { const b = beside(d, roles, part); return b && add(i, b.step, `${b.text} {${i.id}}.`, why, b.near); };
/** At the end, when it is still on the fire. */
export const atEnd = (d: Dish, i: Ingredient, why: string, minutes = 5) => {
  const verb = 'מוסיפים';
  // In an improvised stew the rice for the side is boiled after it.
  const stew = d.mix === 'stew' ? d.step('veg')?.id : undefined;
  // What is served in the plates comes after it, and what was put in last is not cooked longer than it should be.
  const after = (d.r.id === 'savta-lecho' ? d.sauce : undefined) ?? stew ?? d.lastHot ?? d.last;
  if (!minutes) return newStep(i.id.slice(1), after, { verb, time: '1 דק׳', short: `{${i.id}}, לערבב ולטעום.`, detailed: `{${i.id}} לסיר, מערבבים ומכבים את האש. טועמים, ומוסיפים עוד מעט רק אם חסר.`, doneWhen: 'הטעם מאוזן, ולא רק חמוץ.' }, why, { items: [i] });
  return newStep(i.id.slice(1), after, { verb, time: `${minutes} דק׳`, short: `{${i.id}}, ולבשל עוד ${minutes} דקות. לטעום.`, detailed: `{${i.id}} לסיר, מערבבים ומבשלים עוד ${minutes} דקות על אש נמוכה. טועמים, ומוסיפים עוד מעט רק אם חסר.`, doneWhen: 'הטעם מאוזן, ולא רק חמוץ.' }, why, { items: [i] });
};

/** Garlic goes in when there is something soft around it, and only for a minute: burnt garlic is bitter. */
const GARLIC = 'נכנס אחרי הבצל ורק לדקה, כדי שלא יישרף.';
export function garlicInto(d: Dish, n: number, why = GARLIC): Edit | null {
  const i = garlic(n), fries = (x: Ingredient) => d.step(d.at(x))?.verb === 'מטגנים', onion = d.mix ? d.get('onion') : d.every('onion').find(fries), at = d.at(onion);
  // Where the onion is fried until it is golden, garlic that comes when it is only soft would burn.
  const soft = /מזהיב|זהוב/.test(d.step(at)?.short ?? '') ? 'כשהבצל מזהיב' : 'כשהבצל רך';
  switch (d.mix) {
    case 'stirfry': return into(d, 'sauce', i, 'לרוטב גם @.', 'ברוטב, כי במחבת לוהטת שום נשרף מהר.');
    case 'tray': return into(d, 'sauce', i, 'לרוטב גם @.', 'ברוטב, כדי שלא יישרף בתנור.');
    case 'soup': return into(d, d.step('veg') ? 'veg' : 'boil', i, `${d.step('veg') ? 'עם הירקות' : 'עם המים'} גם @.`, 'מתבשל עם המרק ומתעדן.');
    case 'stew': return into(d, 'open', i, onion ? `${soft}, להוסיף @ ולטגן דקה.` : 'עם התבלינים גם @.', why);
    case 'pasta': case 'ricepot': case 'eggpan': return d.step('veg') ? into(d, 'veg', i, 'בדקה האחרונה להוסיף @.', 'רק לדקה, כדי שלא יישרף.') : d.mix === 'pasta' ? into(d, 'sauce', i, 'לרוטב גם @.', 'ברוטב, על אש בינונית, כדי שלא יישרף.') : null;
    case 'salad': return into(d, 'dress', i, 'לרוטב גם @.', 'נשאר חי, אז מעט מספיק.');
    default: break;
  }
  if (onion && at) return add(i, at, `${soft}, להוסיף {${i.id}} ולטגן דקה.`, why, onion.id);
  const b = beside(d, ['onion', 'pepper', 'salt']);
  return b && add(i, b.step, d.step(b.step)?.verb === 'מטגנים' ? `בדקה האחרונה להוסיף {${i.id}}.` : `${b.text} {${i.id}}.`, d.step(b.step)?.verb === 'מטגנים' ? 'רק לדקה, כדי שלא יישרף.' : why === GARLIC ? 'מתפזר בכל המנה.' : why, b.near);
}

const inPot = (d: Dish) => ['stew', 'soup', 'pan', 'rice', 'pasta', 'eggs', 'tray'].includes(d.kind);
export const mixing = (d: Dish) => d.at(d.get('salt')) ?? d.at(d.get('pepper')) ?? d.at(d.get('egg'));

/* ---------- hot ---------- */

const SEEDS = 'עם הגרעינים והקרומים הלבנים, שבהם רוב החריפות.';

const hot: Rule = d => {
  const have = d.every('hot').filter(i => !/מתוק/.test(i.name)), kilos = d.grams / 1000;
  // A pepper that is felt in a pan is lost in a big pot, so it goes by the portions and by the weight, whichever is more.
  const little = Math.max(1, Math.round(d.portions / 6), Math.round(kilos / 2.4)), lot = Math.max(2, Math.round(d.portions / 3), Math.round(kilos / 1.2)), dose = Math.max(d.portions / 6, kilos * 0.35);
  if (have.length && !['batter', 'dough', 'cookies', 'cream', 'cheesecake'].includes(d.kind)) {
    const whole = have.filter(i => i.unit === 'piece');
    return way(plan('עוד דרגה אחת. המנה הזו חריפה גם במקור.', ...(whole.length ? whole : have).map(i => times(i, 1.35, 'כבר יש כאן חריפות, אז מוסיפים ממנה עצמה.'))),
      plan('חריף מאוד. כדאי שיהיה ליד גם משהו עדין.', ...have.map(i => times(i, 1.75, 'כבר יש כאן חריפות, אז מוסיפים ממנה עצמה.'))));
  }
  if (inPot(d)) {
    const roles = ['onion', 'garlic', 'gamba', 'paprika', 'cumin', 'soy', 'pepper', 'salt'] as const, spice = d.get('paprika') ? hotPaprika : chili;
    return way(plan('עקצוץ קל. מתאים גם למי שאוהב רק קצת חריף.', addBeside(d, hotPepper(little, false), [...roles], d.kind === 'tray' ? 'ברוטב, כדי שהחריפות תגיע לכל התבנית ולא תישרף.' : 'מתפזר בכל המנה, ולא רק בביס אחד.')),
      plan('חריפות ברורה שנשארת אחרי הביס. לילדים עדיף ״קצת״.', addBeside(d, hotPepper(lot, true), [...roles], SEEDS), d.mix === 'stirfry' ? into(d, 'sauce', spice(dose), 'לרוטב גם @.', 'ברוטב, כי על אש גבוהה פתיתי חריף נשרפים.') : addBeside(d, spice(dose), ['paprika', 'cumin', 'pepper', 'salt', 'garlic'], d.get('paprika') ? 'נותנת חריפות עמוקה, ולא רק עוקצת.' : 'נותן חריפות אחידה בכל המנה.')));
  }
  if (d.kind === 'fried') return way(plan('חמימות קלה אחרי הביס.', addBeside(d, hotPaprika(d.grams / 1000), ['paprika', 'pepper', 'salt'], 'מתערבבת בכל התערובת, אז כל יחידה חריפה באותה מידה.')),
    plan('חריף, ועדיין מרגישים את הטעם של התערובת.', addBeside(d, hotPaprika(d.grams / 650), ['paprika', 'pepper', 'salt'], 'מתערבבת בכל התערובת, אז כל יחידה חריפה באותה מידה.'), addBeside(d, hotPepper(1, true), ['paprika', 'pepper', 'salt'], 'קצוץ דק מאוד, כדי שהתערובת תישאר יציבה.')));
  if (d.kind === 'pie') return way(plan(d.get('pepper') ? 'פלפלי יותר, בלי להשתלט.' : 'חריפות עדינה, בלי להשתלט.', times(d.get('pepper'), 1.5, 'הפלפל השחור הוא החריפות הטבעית של המנה.') ?? addBeside(d, chili(0.5), ['salt', 'egg', 'onion'], 'מתפזר בכל הבלילה, אז כל ביס חריף באותה מידה.')),
    plan(d.get('pepper') ? 'פלפלי וחריף.' : 'חריפות ברורה.', times(d.get('pepper'), 2, 'הפלפל השחור הוא החריפות הטבעית של המנה.'), addBeside(d, chili(d.get('pepper') ? d.portions / 9 : 1), ['salt', 'egg', 'onion'], d.get('pepper') ? 'מוסיף חריפות שהפלפל השחור לבד לא נותן.' : 'מתפזר בכל הבלילה, אז כל ביס חריף באותה מידה.')));
  if (d.kind === 'dumpling') return way(plan('קצת יותר עקצוץ בכל ביס.', times(d.get('pepper'), 2, 'חריפות אחרת הייתה מסתירה את הטעם העדין.')));
  if (d.kind === 'salad' || d.kind === 'mash') {
    const roles = ['garlic', 'soy', 'onion', 'pepper', 'salt', 'lemon'] as const;
    return way(plan('עקצוץ קל ורענן.', addBeside(d, hotPepper(Math.max(0.5, d.portions / 8), false), [...roles], 'קצוץ דק, כדי שאף אחד לא יקבל חתיכה גדולה.')),
      plan('סלט חריף, שמתאים ליד מנה עיקרית עדינה.', addBeside(d, hotPepper(Math.max(1, d.portions / 4), true), [...roles], SEEDS)));
  }
  if (d.kind === 'spread') return way(plan('עקצוץ קל בסוף.', addBeside(d, hotPaprika(d.grams / 900), ['paprika', 'pepper', 'salt'], 'מתערבבת בממרח ולא משאירה חתיכות.')), plan('ממרח חריף.', addBeside(d, hotPaprika(d.grams / 450), ['paprika', 'pepper', 'salt'], 'מתערבבת בממרח ולא משאירה חתיכות.')));
  if (d.kind === 'pizza') return way(plan('רוטב עם עקצוץ קל.', addBeside(d, chili(d.portions / 9), ['paste', 'crushed', 'garlic'], 'בתוך הרוטב, כדי שכל ביס יהיה חריף באותה מידה.')), plan('פיצה חריפה.', addBeside(d, chili(d.portions / 4), ['paste', 'crushed', 'garlic'], 'בתוך הרוטב, כדי שכל ביס יהיה חריף באותה מידה.')));
  return null;
};

/* ---------- sour ---------- */

/**
 * How many spoons of lemon it takes to be tasted. Three spoons are a lot in a salad and vanish in a big pot, so it goes by what the
 * dish weighs: about a spoon for each kilo is a hint, and two and a half are plainly sour. Vinegar bites more than lemon.
 */
export function tart(d: Dish, vinegar = false): [little: number, lot: number] {
  const kilos = d.grams / 1000, a = Math.max(1, kilos * (vinegar ? 1 : 1.2)), b = Math.min(kilos * (vinegar ? 2 : 2.5), d.portions * (vinegar ? 1.25 : 2));
  return [Math.min(a, d.portions * 0.7), Math.max(2, b, Math.min(a, d.portions * 0.7) * 1.6)];
}
/** The same for a dish that is sour already: half as much again and twice as much, or more when the pot is big. */
export function tarter(d: Dish, acid: Ingredient, why: string): [Edit | null, Edit | null] {
  const was = spoonsOf(acid) || acid.amount * 3, kilos = d.grams / 1000, to = (by: number, more: number) => Math.max(by, Math.min(was + kilos * more, kilos * 3.5) / was);
  // One that is mostly lemon already has nowhere far to go.
  if (was / kilos > 4) return sourer(acid, 1.3, 1.6, why);
  const a = to(1.5, 0.8);
  return sourer(acid, a, Math.max(to(2, 1.7), a * 1.3), why);
}

const sour: Rule = d => {
  const acid = [...d.every('lemon'), ...d.every('vinegar')][0];
  if (['stew', 'pan', 'soup', 'rice', 'eggs'].includes(d.kind)) {
    if (acid) { const [a, b] = tarter(d, acid, 'החמיצות כבר חלק מהמנה, אז רק מחזקים אותה.'); return way(plan('חמצמץ בעדינות.', a), plan('חמצמצות ברורה.', b)); }
    const from = (tbsp: number) => (d.meat ? item('vinegar', 'חומץ', tbsp, 'tbsp') : lemon(tbsp)), soup = d.kind === 'soup', fatty = d.all.some(i => /^בשר (בקר|לבישול)|^לשון|אסאדו|כבש/.test(i.name));
    const why = d.meat ? 'בסוף, כדי שהחמיצות תישאר מורגשת.' : 'בסוף, כי לימון שמתבשל הרבה מאבד את הטעם הרענן.';
    // Five more minutes take the edge off vinegar. Lemon goes in when the fire is off, and beef in a pan is not cooked again.
    const put = (n: number) => atEnd(d, from(n), why, (soup || !d.meat || d.kind === 'pan') && d.r.id !== 'savta-lecho' ? 0 : 5), [a, b] = tart(d, d.meat);
    return way(plan('חמצמץ בעדינות.', put(a)), plan(fatty ? 'חמצמצות ברורה, שחותכת את השומן של הבשר.' : 'חמצמצות ברורה.', put(b)));
  }
  if (d.kind === 'salad' || d.kind === 'mash') {
    const fresh = d.kind === 'mash' ? 'מבליט את הטעם המעושן של החציל.' : 'נותן חמיצות ומחזיק את הירקות רעננים.';
    // One that is mostly lemon already has nowhere far to go.
    if (acid) { const full = spoonsOf(acid) / d.grams * 1000 > 4, [a, b] = sourer(acid, full ? 1.3 : 1.4, full ? 1.5 : 1.9, 'אותה חמיצות של המתכון, רק יותר ממנה.'); return way(plan('חמצמץ יותר ורענן.', a), plan('סלט חמוץ ממש.', b)); }
    const [a, b] = tart(d);
    return way(plan('רענן יותר.', addBeside(d, lemon(a), ['salt', 'oil', 'onion'], fresh)), plan('חמיצות ברורה.', addBeside(d, lemon(b), ['salt', 'oil', 'onion'], fresh)));
  }
  if (d.kind === 'spread' && acid) { const [a, b] = two(acid, 1.25, 1.6, 'אותה חמיצות של המתכון, רק יותר ממנה.'); return way(plan('חמצמץ יותר.', a), plan('חמוץ ממש.', b)); }
  if (d.kind === 'spread') return way(plan('ממרח רענן יותר.', addBeside(d, lemon(d.grams / 500), ['salt', 'pepper'], 'מוסיפים לאט, כדי שהממרח לא ייצא נוזלי.')), plan('חמיצות ברורה.', addBeside(d, lemon(d.grams / 350), ['salt', 'pepper'], 'מוסיפים לאט, כדי שהממרח לא ייצא נוזלי.')));
  if (d.kind === 'fried' && !d.dairy && !d.get('potato')) return way(plan(d.step(d.cook)?.verb === 'אופים' ? 'כל אחד סוחט לעצמו, כמה שהוא אוהב.' : 'כל אחד סוחט לעצמו, והקרום נשאר פריך.', newStep('wedges', d.last, { verb: 'מגישים', short: 'חם, עם {xwedges} לסחיטה.', detailed: 'חם, עם {xwedges} לסחיטה מעל, ממש לפני שאוכלים.', doneWhen: 'על כל צלחת יש פלח לימון.' }, 'מיץ בתוך התערובת היה מפרק אותה. בצלחת הוא עושה את אותה עבודה.', { items: [item('wedges', 'לימונים בפלחים', d.grams / 600, 'piece', { singular: 'לימון בפלחים' })] })));
  if (d.kind === 'cheesecake') {
    if (acid) return way(plan('חמצמץ ורענן יותר.', times(acid, 1.5, 'לימון חותך את המתיקות של הגבינה.')));
    const at = d.at(d.get('cheese') ?? d.get('sourcream')), near = d.get('cheese') ?? d.get('sourcream');
    return at && near ? way(plan('חמצמץ עדין, כמו עוגת גבינה ולימון.', add(lemon(d.grams / 1000), at, 'ובנוסף {xlemon}.', 'רק מעט, כדי שהמילוי יישאר יציב.', near.id))) : null;
  }
  if (d.kind === 'compote') { const l = d.byId('lemon') ?? acid; return way(plan('חמצמץ ופחות מתקתק.', times(l, 1.5, 'הלימון גם שומר על הצבע של הפרי.')), plan('חמוץ־מתוק ממש.', times(l, 2, 'הלימון גם שומר על הצבע של הפרי.'))); }
  return null;
};

/* ---------- sweet ---------- */

/** How many spoons of it, for comparing a cup with a teaspoon. */
export const spoonsOf = (i: Ingredient) => i.amount * (i.unit === 'cup' ? 16 : i.unit === 'tbsp' ? 1 : i.unit === 'tsp' ? 1 / 3 : i.unit === 'gram' ? 1 / 12 : 0);
const sugarOf = (d: Dish) => d.every('sugar').filter(i => !/לקצף/.test(i.name));
const dust = (d: Dish, n: number) => newStep('dust', d.last, { verb: 'מפזרים', time: '2 דק׳', short: '{xicing} מעל, כשהכול קר.', detailed: '{xicing} דרך מסננת קטנה, רק אחרי שהתקרר לגמרי. על מאפה חם הסוכר נמס ונעלם.', doneWhen: 'יש שכבה לבנה ודקה.' }, 'מתיקות מבחוץ. סוכר נוסף בפנים היה משנה את המרקם.', { items: [item('icing', 'אבקת סוכר', n, 'tbsp')] });

const isLemon = (d: Dish) => /לימון/.test(`${d.r.title} ${d.byId('zest')?.name ?? ''}`), isOrange = (d: Dish) => !isLemon(d) && d.all.some(i => /^מיץ תפוזים|^תפוז/.test(i.name));
export const glaze = (d: Dish, why: string) => { const n = Math.max(0.5, d.r.servings.amount / 40); return newStep('glaze', d.last, { verb: 'מערבבים', time: '5 דק׳', short: '{xicing} עם {xglazewater}, ולזלף על העוגה הקרה.', detailed: '{xicing} עם {xglazewater} לציפוי חלק וסמיך, ומזלפים על העוגה אחרי שהתקררה לגמרי. סמיך מדי? מוסיפים עוד כמה טיפות.', doneWhen: 'הציפוי התייבש ונהיה מט.' }, why, {
  items: [item('icing', 'אבקת סוכר', n, 'cup'), item('glazewater', isLemon(d) ? 'מיץ לימון' : isOrange(d) ? 'מיץ תפוזים' : 'מים', n * 2, 'tbsp')] }); };

const sweet: Rule = d => {
  const s = sugarOf(d), main = [...s].sort((a, b) => spoonsOf(b) - spoonsOf(a))[0];
  if (d.kind === 'batter') return way(plan('ציפוי מתוק דק מלמעלה. העוגה עצמה לא משתנה.', glaze(d, 'עוד סוכר בתוך הבלילה היה מוריד את גובה העוגה. ציפוי לא משנה אותה.')));
  if (['cookies', 'dough'].includes(d.kind)) return way(plan('מתיקות עדינה מבחוץ, והבצק נשאר כמו שהוא.', d.r.steps.at(-1)!.short.includes('{icing}') || /\{icing\} מעל/.test(d.r.steps.map(x => x.short).join()) ? times(d.byId('icing'), 1.6, 'מתיקות מבחוץ. סוכר נוסף בפנים היה משנה את המרקם.') : dust(d, Math.min(4, d.r.servings.amount / 6))));
  if (d.kind === 'cheesecake') return way(plan('מתוק יותר, עם אותו מרקם.', times(d.byId('fsugar') ?? main, 1.2, 'יותר מזה, והעוגה יוצאת רכה מדי.')));
  if (d.kind === 'compote') return way(plan('מתוק יותר, והפרי עדיין במרכז.', times(main, 1.33, 'הסוכר נמס בנוזל, אז אפשר גם להוסיף אותו בהדרגה ולטעום.')), plan('מתוק כמו קינוח.', times(main, 1.8, 'הסוכר נמס בנוזל, אז אפשר גם להוסיף אותו בהדרגה ולטעום.')));
  if (d.kind === 'liqueur') return way(plan('ליקר מתוק וסמיך מעט יותר.', times(main, 1.17, 'הסוכר גם מסמיך, אז מוסיפים ממנו מעט.')), plan('ליקר מתוק מאוד.', times(main, 1.34, 'הסוכר גם מסמיך, אז לא יותר מזה.')));
  if (d.kind === 'bread' && main) return way(plan('בצק מתקתק.', times(main, 1.5, 'הסוכר גם עוזר לקרום להזהיב.')), plan('חלה מתוקה ממש. בודקים את הצבע כמה דקות קודם.', times(main, 2, 'יותר מזה היה מאט את השמרים.')));
  if (['salad', 'spread', 'pan', 'stew', 'tray', 'poached', 'filled', 'pie'].includes(d.kind) && main) { const was = spoonsOf(main), few = was <= 2.01, kilos = ['pan', 'stew', 'tray'].includes(d.kind) ? d.grams / 1000 : 0, by = (f: number, more: number) => (was ? Math.max(f, Math.min(3, 1 + kilos * more / was)) : f), [a, b] = two(main, by(few ? 1.5 : 1.35, 0.35), by(few ? 2 : 1.7, 0.75), 'המתיקות כבר חלק מהמתכון, אז רק מחזקים אותה.'); return way(plan('מתקתק יותר.', a), plan('מתיקות ברורה.', b)); }
  return null;
};

/* ---------- strong ---------- */

const SPICE = /^(פפריקה|אבקת קארי|רוזמרין|ג׳ינג׳ר|כמון|כורכום|קינמון|בהרט|קארי|כוסברה טחונה|אורגנו|תימין|זעתר|ראס אל|פלפל אנגלי)/;
const strong: Rule = d => {
  const spices = d.all.filter(i => SPICE.test(i.name) && !/לבישול|חריפ/.test(i.name)), p = d.portions, kilos = d.grams / 1000;
  /** Cloves for a dish that has none: two in a big pot of soup are not felt. */
  const cloves = (k: 1 | 2) => Math.max(p / 2, kilos * 0.9) * k;
  const more = (f: number, g: number) => [...spices.map(i => times(i, /^כורכום/.test(i.name) ? Math.min(f, 1.25) : f, 'התבלינים נותנים את האופי. המלח נשאר כמו שהוא.')), ...(d.get('garlic') ? [times(d.get('garlic'), g, 'יותר שום, ויותר עומק.')] : [])];
  if (d.kind === 'stew' && d.meat) {
    const brown = d.at(d.all.find(i => NAMES.meat.test(i.name))), beef = d.all.some(i => /^בשר (בקר|לבישול)|שריר|אסאדו|כבש/.test(i.name)), browned = Boolean(beef && brown && /מטגנים|מוסיפים|צורבים/.test(d.step(brown)!.verb) && brown !== d.cook), before = browned && d.get('onion') && d.r.steps.findIndex(s => s.id === d.at(d.get('onion'))) < d.r.steps.findIndex(s => s.id === brown);
    const brownIt = browned && work('brown', 'להשחים את הבשר יותר', brown, before ? 'לטגן בשני סבבים, עד שהבשר חום ולא רק אפור, ולהחזיר את הבצל.' : 'לטגן בשני סבבים, עד שהבשר חום ולא רק אפור.', 'משם מגיע רוב הטעם של תבשיל. בסיר צפוף הבשר מתבשל במיץ של עצמו ולא משחים.');
    if (brownIt && brown && before) brownIt.more = [{ step: brown, text: 'להוציא את הבצל לצלחת, כדי שיהיה מקום לבשר.', first: true }];
    const depth = 'מוסיף עומק וצבע, בלי להפוך את התבשיל לרוטב עגבניות.', paste = item('paste', 'רסק עגבניות', p / 3, 'tbsp');
    return way(plan(browned ? 'רוטב כהה יותר, עם יותר טעם של בשר.' : 'אותה מנה, עם יותר אופי.', brownIt, ...more(1.25, 1.25), !d.get('garlic') && garlicInto(d, cloves(1))),
      plan(browned ? 'רוטב כהה, עמוק ומרוכז.' : 'טעם מלא ונוכח.', brownIt, ...more(1.5, 1.5), !d.get('garlic') && garlicInto(d, cloves(2)),
        !d.get('paste') && (d.mix === 'stew' && !d.get('garlic') && d.get('onion') ? into(d, 'open', paste, 'אחרי השום גם @, לעוד דקה.', depth) : addBeside(d, paste, ['garlic', 'paprika', 'onion'], depth)), !d.all.some(i => /דפנה/.test(i.name)) && addBeside(d, item('bay', 'עלי דפנה', Math.max(2, p / 3), 'piece'), ['water', 'garlic', 'pepper'], 'נותנים טעם לאורך כל הבישול. מוציאים לפני ההגשה.')));
  }
  // On a high flame paprika burns and is bitter. Ginger goes into the sauce, and belongs with soy.
  const lone = (n: number) => d.get('garlic') && !spices.length && (d.mix === 'stirfry' ? into(d, 'sauce', item('ginger', 'ג׳ינג׳ר טרי מגורר', n, 'tsp', { short: 'ג׳ינג׳ר' }), 'לרוטב גם @.', 'רענן ומעט חריף, והולך עם שום.') : addBeside(d, item('paprika', 'פפריקה מתוקה', n, 'tsp'), ['pepper', 'salt'], 'נותנת צבע ועומק, בלי חריפות.'));
  if (['stew', 'pan', 'rice', 'pasta', 'eggs', 'tray', 'soup'].includes(d.kind)) return way(
    plan('אותה מנה, עם יותר אופי.', ...more(1.35, 1.35), !d.get('garlic') && garlicInto(d, cloves(1)), lone(p / 4)),
    plan('טעם מלא ונוכח.', ...more(1.75, 1.6), !d.get('garlic') && garlicInto(d, cloves(2)), d.get('herb') ? times(d.get('herb'), 1.5, 'עשבי תיבול בסוף נותנים ריח וצבע.') : null, lone(p / 2)));
  if (['fried', 'salad', 'mash', 'spread'].includes(d.kind)) return way(
    plan(spices.length ? 'יותר תבלין בכל ביס.' : 'יותר טעם של שום.', ...more(1.35, 1.35), !spices.length && !d.get('garlic') && (garlicInto(d, p / 4, 'שן אחת משנה הרבה, אז מתחילים במעט.'))),
    plan(spices.length ? 'טעם חזק וברור.' : 'שום ברור בכל ביס.', ...more(1.75, 1.7), !spices.length && !d.get('garlic') && (garlicInto(d, p / 2, 'שום חי הוא חזק, אז לא יותר מזה.')), times(d.get('herb'), 1.4, 'עשבי תיבול נותנים ריח וצבע.')));
  if (d.kind === 'pie') return way(plan('יותר טעם, ואותו מרקם.', addBeside(d, garlic(d.mix ? 2 : p / 3), ['pepper', 'salt', 'egg', 'onion'], 'נאפה עם הכול ומתעדן.')), plan(d.get('pepper') ? 'טעם ברור של שום ופלפל.' : 'טעם ברור של שום.', addBeside(d, garlic(d.mix ? 4 : p / 2), ['pepper', 'salt', 'egg', 'onion'], 'נאפה עם הכול ומתעדן.'), times(d.get('pepper'), 1.5, 'הפלפל מחזק את כל שאר הטעמים.')));
  if (d.kind === 'pizza') return way(plan('רוטב עם ריח של פיצרייה.', addBeside(d, item('oregano', 'אורגנו יבש', p / 6, 'tsp'), ['paste', 'crushed'], 'התבלין שעושה רוטב פיצה.')), plan('רוטב חזק, עם שום ואורגנו.', addBeside(d, item('oregano', 'אורגנו יבש', p / 3, 'tsp'), ['paste', 'crushed'], 'התבלין שעושה רוטב פיצה.'), addBeside(d, garlic(p / 2), ['paste', 'crushed'], 'מתבשל עם הרוטב ומתעדן.')));
  // In what is sweet, there is one taste that the dish is named for.
  if (['batter', 'dough', 'cookies', 'cheesecake', 'cream', 'liqueur', 'compote', 'filled'].includes(d.kind)) return flavour(d);
  return null;
};

/** The one taste a sweet dish is known by, made stronger with what gives it. */
function flavour(d: Dish): Way | null {
  const zest = d.byId('zest') ?? d.all.find(i => /הגרידה/.test(i.name)), sour = d.get('lemon'), cinnamon = d.all.find(i => /^קינמון|קינמון$/.test(i.name)), title = d.r.title;
  const called = (what: string) => ({ name: `טעם ${what} חזק יותר`, said: `יותר טעם של ${what}` });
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
  if (cinnamon) return way(plan('יותר חמימות וריח.', times(cinnamon, 1.5, 'הקינמון הוא הטעם שמלווה את הפרי.')), plan('קינמון ברור בכל ביס.', times(cinnamon, 2, 'הקינמון הוא הטעם שמלווה את הפרי.')), called('קינמון'));
  const v = d.all.find(i => /וניל/.test(i.name) && !/פודינג/.test(i.name)), cheese = d.kind === 'cheesecake' || d.kind === 'filled', at = d.at(cheese ? d.get('cheese') ?? d.byId('cream') ?? v : v);
  if (cheese && at) return way(plan('יותר ריח, והגבינה עדיין במרכז.', add(item('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), at, 'ובנוסף, גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'גרידת לימון מבליטה את הטעם של הגבינה.', (d.get('cheese') ?? v)?.id)),
    v && plan('ריח של לימון ווניל בכל ביס.', add(item('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), at, 'ובנוסף, גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'גרידת לימון מבליטה את הטעם של הגבינה.', (d.get('cheese') ?? v)?.id), times(v, 1.6, 'הווניל נותן ריח מתוק בלי הרבה סוכר.')), { name: 'יותר טעם וריח', said: 'יותר טעם וריח' });
  return null;
}

/* ---------- mild ---------- */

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
    plan('טעם עדין ונעים. מתאים גם לילדים קטנים.',
      ...heat.map(i => (i.unit === 'piece' ? swap(i, item('sweetpepper', 'גמבות ברצועות', Math.max(1, i.amount / 3), 'piece', { singular: 'גמבה ברצועות' }), 'אותו טעם של פלפל, בלי החריפות.') : times(i, 0.25, 'נשאר רק ריח של התבלין.'))),
      faint(pepper, 0.25, 'כמעט בלי. מי שרוצה מוסיף בצלחת.'), strongGarlic ? g2 ?? g1 : null, ...sours.map(s => s[1] ?? s[0]), raw && times(raw, 0.5, 'בצל חי הוא חריף. חצי ממנו מספיק.')));
};

export const TASTE: Partial<Record<DirectionId, Rule>> = { hot, sour, sweet, strong, mild };
