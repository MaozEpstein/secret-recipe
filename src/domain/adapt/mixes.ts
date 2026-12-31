import { VEGETABLES } from '../mix/kit';
import type { DirectionId } from './directions';
import type { Dish } from './dish';
import { item, LITTLE, newStep, reduce, set, slower, times, two, uncovered, work, type Edit } from './edits';
import { glaze, into, lemon, plan, TASTE, way, type Rule, tart, tarter, heatInto } from './taste';
import { goal, heatDose } from './dose';
import { snackRule } from './snacks';

/** What the improvised dishes do in their own way. Their steps are known by name, so each thing goes exactly where it belongs. Undefined: the rule for the kind of dish is good enough. */
type MixRule = (d: Dish) => ReturnType<Rule> | undefined;

const partOf = (d: Dish, name: string) => d.r.parts.find(p => p.name === name)?.ingredients ?? [];
/** The vegetables that were chosen, without the onion that is there for the taste. */
export const greens = (d: Dish) => d.all.filter(i => i.id in VEGETABLES && i.id !== 'onion' && !i.id.startsWith('left'));
const shakshuka = (d: Dish) => d.mix === 'eggpan' && Boolean(d.step('sauce'));
const inSauce = (d: Dish) => d.mix === 'patties' && Boolean(d.byId('saucegarlic'));
/** The step already takes a little of the pasta water: the amount is said there, and not once more. */
export const PAN_WATER = (cups: string, why = 'העמילן במים מחבר את הרוטב, בלי שהוא נעשה מימי.'): Edit => ({ key: 'dopanwater', head: `${cups} ממי הבישול`, why, retell: s => (s.id !== 'join' ? s : { ...s, short: s.short.replace('מעט ממי הבישול.', `${cups} ממי הבישול.`), detailed: s.detailed?.replace('מוסיפים ממי הבישול לאט', `מוסיפים ${cups} ממי הבישול לאט`) }) });

/* ---------- hot ---------- */

const hot: MixRule = d => {
  if (d.every('hot').some(i => !/מתוק/.test(i.name)) || !inSauce(d)) return undefined;
  const p = (n: number) => heatInto(d, n, i => into(d, 'mix', i, 'לתערובת גם @.', 'בכל התערובת, אז כל קציצה חריפה באותה מידה.')), [a, b] = goal(d, heatDose(d)) as [number, number];
  return way(plan('חמימות ברורה אחרי הביס.', ...p(a)), plan('חריף, ועדיין מרגישים את הטעם של הקציצה.', ...p(b)));
};

/* ---------- sour ---------- */

/** Fish in a sauce is not stirred: a part goes into the sauce before it, and the rest is poured over it at the end, where it stays fresh. */
export function overFish(d: Dish, sauce: string, last: string) {
  const [, much] = tart(d), n = Math.max(3, Math.round(much ?? 3)), over = into(d, last, item('lemonend', 'מיץ לימון לסיום', 2, 'tbsp', { short: 'מיץ לימון' }), 'כשהאש כבויה, לזלף @ מעל ולנענע את הסיר.', 'טרי ובסוף, כי בבישול הריח הרענן של הלימון נעלם. לא מערבבים, כדי שהדג לא יתפרק.');
  return way(plan('חמצמץ בעדינות.', over), plan('חמצמצות ברורה, גם ברוטב וגם מעל הדג.', into(d, sauce, lemon(n - 2), 'לרוטב גם @.', 'ברוטב, לפני הדג, כדי שהחמיצות תהיה בכל המנה.'), over));
}

const sour: MixRule = d => {
  const acid = d.get('lemon') ?? d.get('vinegar'), little = 'חמצמץ בעדינות.', lot = 'חמצמצות ברורה.';
  const both = (at: string | undefined, text: string, why: string, a: number, b: number | null, first?: 'first') => way(plan(little, into(d, at, lemon(a), text, why, first)), plan(lot, b && into(d, at, lemon(b), text, why, first)));
  if (d.mix === 'cake') return /לימון/.test(d.byId('zest')?.name ?? '') ? way(plan('ציפוי לימוני חמצמץ מלמעלה. העוגה עצמה לא משתנה.', glaze(d, 'לימון בתוך הבלילה היה מפריע לה לתפוח. בציפוי הוא מורגש, והעוגה נשארת גבוהה.'))) : undefined;
  if (d.mix === 'patties') return inSauce(d) ? both('sauce', 'לרוטב גם @.', 'ברוטב, כדי שהקציצות יישארו יציבות.', 1.5, 3) : undefined;
  if (d.mix === 'pashtida') return undefined;
  const [some, much] = tart(d), end = 'בסוף, כי לימון שמתבשל הרבה מאבד את הטעם הרענן.';
  if (acid) { const [a, b] = tarter(d, acid, 'החמיצות כבר חלק מהמנה, אז רק מחזקים אותה.'); return way(plan(little, a), plan(lot, b)); }
  switch (d.mix) {
    case 'stirfry': return both('sauce', 'לרוטב גם @.', 'ברוטב, שנכנס רק בסוף, כדי שהטעם יישאר רענן.', some, much);
    case 'tray': return both('sauce', 'לרוטב גם @.', 'ברוטב, כדי שיגיע לכל התבנית.', some, much);
    case 'pasta': return both('join', 'בסוף גם @.', 'רק בסוף, כדי שהטעם יישאר רענן.', some, much);
    case 'ricepot': return both('rest', 'לזלף מעל @, ולערבב במזלג.', 'רק אחרי שהאורז מוכן. בבישול הלימון היה מאבד את הטעם.', some, much);
    case 'soup': return both('taste', 'לסיום @, ולטעום.', end, some, much);
    case 'salad': return both('dress', 'לרוטב גם @.', 'נותן חמיצות ומחזיק את הירקות רעננים.', some, much);
    case 'eggpan': return shakshuka(d) ? both('sauce', 'לרוטב גם @.', 'ברוטב, לפני הביצים. אחר כך כבר לא מערבבים.', some, much)
      : way(plan('רענן יותר.', newStep('lemon', d.cook, { verb: 'מכבים', short: 'את האש, ולזלף {xlemon} מעל.', detailed: 'את האש, מזלפים {xlemon} מעל ומגישים מיד.', doneWhen: 'הביצים רכות ומבריקות.' }, 'רק אחרי שמכבים את האש. לימון בתוך הביצים היה עושה אותן גרגיריות.', { items: [lemon(1)] })));
    case 'stew': return d.step('fish') ? overFish(d, 'veg', 'finish') : d.meat ? undefined : both('finish', 'להוסיף @.', end, some, much, 'first');
    default: return undefined;
  }
};

/* ---------- strong ---------- */

const strong: MixRule = d => {
  const chocolate = d.byId('chocolate');
  if (d.mix !== 'cake' || !chocolate) return undefined;
  return way(plan('יותר שוקולד בכל פרוסה.', set(chocolate, 1.25, 'הבלילה עצמה לא משתנה, אז העוגה תופחת אותו דבר.')), plan('הרבה שוקולד. נותנים לעוגה להתקרר לפני שחותכים.', set(chocolate, 1.5, 'יותר מזה, והשוקולד שוקע לתחתית.')), { name: 'טעם שוקולד חזק יותר', said: 'יותר טעם של שוקולד' });
};

/* ---------- mild ---------- */

const mild: MixRule = d => {
  const sweet = d.byId('chilisauce'), water = d.byId('water');
  if (d.mix !== 'stirfry' || !sweet) return undefined;
  // It is most of the sauce, and what makes it sweet. Without it only salty soy is left.
  const body = (n: number) => [into(d, 'sauce', item('silan', 'סילאן', n, 'tbsp'), 'לרוטב גם @.', 'הצ׳ילי המתוק הוא רוב הרוטב. הסילאן מחזיר את המתיקות ואת הסמיכות.'), water ? set(water, water.amount + n, 'כדי שיישאר מספיק רוטב.') : into(d, 'sauce', item('water', 'מים לרוטב', n, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', 'כדי שיישאר מספיק רוטב.')];
  const rest = (k: 0 | 1) => TASTE.mild!({ ...d, every: r => d.every(r).filter(i => i !== sweet) })?.levels[k]?.edits.filter(e => e.set?.id !== 'soy') ?? [];
  return way(plan('פחות עוקץ, ואותה מנה.', set(sweet, 2.5, 'חצי מהחריפות, והריח נשאר.'), ...body(1), ...rest(0)), plan('טעם עדין ונעים. מתאים גם לילדים קטנים.', set(sweet, 1.5, 'נשאר רק הריח של הצ׳ילי.'), ...body(2), ...rest(1)));
};

/* ---------- thick ---------- */

const REMIX = { step: 'join', text: 'לערבב שוב את הרוטב לפני ששופכים, כי הקורנפלור שוקע.', first: true } as const;
/** It sinks to the bottom while everything else is fried. */
const starchIn = (d: Dish, n: number, why: string): Edit | null => { const has = d.byId('cornflour'); if (has) return set(has, has.amount + n, why); const e = into(d, 'sauce', item('starch', 'קורנפלור', n, 'tsp'), 'ולהמיס ברוטב @.', why); return e && { ...e, more: [REMIX] }; };

const thick: MixRule = d => {
  const water = d.byId('water');
  if (d.mix === 'eggpan') {
    if (!shakshuka(d)) return null;
    const lid = (n: number, done: string) => reduce('sauce', n, done, 'לפני שהביצים נכנסות');
    return way(plan('רוטב שנדבק ללחם.', lid(5, LITTLE)), plan('רוטב סמיך מאוד, שמחזיק את הביצים.', lid(10, 'כף משאירה שביל רחב, והביצים לא ישקעו.'), d.byId('potato') ? work('mash', 'למעוך כמה קוביות תפוח אדמה', 'sauce', 'למעוך כמה קוביות תפוח אדמה לתוך הרוטב.', 'מסמיך בלי קמח.') : into(d, 'sauce', item('paste', 'רסק עגבניות', 2, 'tbsp'), 'לרוטב גם @.', 'מסמיך ומעמיק את הטעם.')));
  }
  if (d.mix === 'stirfry') {
    // Four cups of rice drink whatever is poured over them.
    if (d.byId('coconutmilk') || d.byId('rice')) return null;
    const starch = (n: number) => starchIn(d, n, 'ברוטב קר הוא נמס בלי גושים. במחבת הרוטב מסמיך תוך דקה.'), thin = 'כדי שהרוטב ייצא מבריק, ולא דבק.';
    return way(plan('רוטב שמצפה את הירקות.', starch(1)), plan('רוטב מבריק וסמיך, כמו במסעדה.', starch(2), water ? set(water, water.amount + 1, thin) : into(d, 'sauce', item('water', 'מים לרוטב', 3, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', thin)));
  }
  if (d.mix === 'soup' && d.step('blend')) { const [a, b] = two(water, 0.92, 0.83, 'פחות מים, ויותר טעם. אחרי הטחינה תמיד אפשר לדלל.'); return way(plan('מרק חלק וסמיך יותר.', a), plan('סמיך מאוד, ועדיין חלק.', b)); }
  if (d.mix === 'soup') {
    const bones = d.byId('body')?.name.includes('שוקי') ? 'להוציא את העוף לצלחת, ' : '', back = bones ? ', ולהחזיר את העוף' : '';
    const blend = (what: string, head: string) => work('blend', head, d.step('soft') ? 'soft' : 'boil', `בסוף ${bones}לטחון ${what} בבלנדר מוט${back}.`, 'הירקות עצמם מסמיכים. אין צורך בקמח או בשמנת.');
    return way(plan('מרק סמיך יותר, ועדיין עם חתיכות.', blend('שליש מהמרק', 'לטחון שליש מהמרק')), plan('מרק סמיך וקטיפתי.', blend('את רוב המרק', 'לטחון את רוב המרק'), times(water, 0.88, 'פחות מים, ויותר טעם.')));
  }
  if (d.mix === 'stew' && /שעועית|חומוס|עדשים/.test(d.byId('main')?.name ?? '')) {
    const what = /שעועית/.test(d.byId('main')!.name) ? 'שעועית' : /חומוס/.test(d.byId('main')!.name) ? 'חומוס' : 'עדשים';
    return way(plan('רוטב שנדבק מעט לכף.', uncovered('veg', 10)), plan('רוטב סמיך שעוטף את המנה.', uncovered('veg', 15), work('mash', `למעוך חצי כוס ${what}`, 'veg', `בסוף למעוך חצי כוס ${what} לתוך הרוטב.`, 'מסמיך בלי קמח.')));
  }
  return undefined;
};

/* ---------- sauce ---------- */

const SALT = 'לפי כמות הרוטב. טועמים לפני שמוסיפים עוד.', GROWS = 'כל הרוטב גדל יחד, כדי שהטעם יישאר מאוזן.';
const sauce: MixRule = d => {
  const salt = (id: string, f: number) => times(d.byId(id), f, SALT);
  if (d.mix === 'eggpan' && !shakshuka(d)) return null;
  if (d.mix === 'patties') {
    if (!inSauce(d)) return null;
    return way(plan('נשאר רוטב לנגב עם לחם.', times(d.byId('tomatoes'), 1.3, 'יותר רוטב, ואותו זמן בישול.'), salt('saucesalt', 1.5)), plan('הקציצות שוחות ברוטב.', times(d.byId('tomatoes'), 1.5, 'יותר רוטב, ואותו זמן בישול.'), set(d.byId('water'), 1, 'כדי שיישאר נוזל עד הסוף.'), times(d.byId('saucepaprika'), 1.5, 'שומרת על הטעם כשיש יותר נוזלים.'), salt('saucesalt', 1.5)));
  }
  if (d.mix === 'pasta') {
    const lot = 'הרבה רוטב, עד הפסטה האחרונה.', little = 'יותר רוטב בכל ביס.', butter = d.byId('butter'), cream = d.byId('coconutmilk') ?? d.byId('cream'), red = d.byId('tomatoes');
    if (butter) return way(plan(little, set(butter, 120, 'מעט יותר חמאה נותנת לרוטב גוף.'), set(d.byId('lemon'), 4, GROWS), PAN_WATER('חצי כוס')), plan(lot, set(butter, 130, 'יותר מזה, והמנה כבדה.'), set(d.byId('lemon'), 5, GROWS), PAN_WATER('¾ כוס')));
    if (cream) return way(plan(little, times(cream, 1.33, 'רק הנוזלים גדלים. הירקות והשמן נשארים.')), plan(lot, times(cream, 1.5, 'רק הנוזלים גדלים. הירקות והשמן נשארים.'), PAN_WATER('חצי כוס')));
    if (red) return way(plan(little, times(red, 1.25, 'הרוטב כאן הוא העגבניות עצמן.')), plan(lot, times(red, 1.5, 'הרוטב כאן הוא העגבניות עצמן.'), salt('saucesalt', 1.5)));
    return way(plan(little, PAN_WATER('חצי כוס')), plan(lot, times(d.byId('sauceoil') ?? d.byId('oil'), 1.25, 'השמן והמים נהיים יחד רוטב.'), PAN_WATER('¾ כוס')));
  }
  if (d.mix === 'stirfry') {
    const all = partOf(d, 'לרוטב'), soy = d.byId('soy'), water = d.byId('water');
    const more = (f: number) => all.filter(i => !['soy', 'water', 'salt', 'hot'].includes(i.id)).map(i => times(i, f, GROWS));
    if (!soy) return way(plan('יותר רוטב בכל ביס.', ...more(1.3), times(water, 2, GROWS)), plan('הרבה רוטב, גם לתוספת שליד.', ...more(1.6), times(water, 3, GROWS), salt('salt', 1.5)));
    const wet = (n: number): Edit | null => (water ? set(water, n, 'מים, ולא עוד סויה: ככה יש יותר רוטב והוא לא מלוח.') : into(d, 'sauce', item('water', 'מים לרוטב', n, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', 'מים, ולא עוד סויה: ככה יש יותר רוטב והוא לא מלוח.'));
    const starch = (n: number) => starchIn(d, n, 'כדי שהרוטב יעטוף את הירקות ולא ייצא מימי.');
    if (d.byId('rice')) return way(plan('אורז לח יותר, עם טעם בכל גרגר.', ...more(1.3), wet(water ? 4 : 2)));
    return way(plan('יותר רוטב בכל ביס.', ...more(1.3), wet(water ? 5 : 3), d.byId('cornflour') ? null : starch(0.5)), plan('הרבה רוטב, גם לתוספת שליד.', times(soy, 1.25, 'רק מעט יותר, כדי שלא יהיה מלוח.'), ...more(1.6), wet(water ? 7 : 6), d.byId('cornflour') ? null : starch(1)));
  }
  if (d.mix === 'tray') {
    const all = partOf(d, 'לרוטב'), soy = d.byId('soy'), more = (f: number) => all.filter(i => !['soy', 'saucesalt', 'hot'].includes(i.id)).map(i => times(i, f, GROWS)), out = 'נשאר רוטב בתחתית התבנית.';
    const wet = into(d, 'sauce', item('water', 'מים לרוטב', 3, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', 'שומרים שהרוטב לא ייחרך על התבנית.');
    return way(plan('יותר רוטב בכל ביס.', ...more(1.3)), plan(out, ...more(1.6), times(soy, 1.25, 'רק מעט יותר, כדי שלא יהיה מלוח.'), wet, salt('saucesalt', 1.3)));
  }
  if (d.mix === 'salad') { const all = partOf(d, 'לרוטב').filter(i => i.id !== 'hot'), more = (f: number, s: number) => all.map(i => (i.id === 'salt' ? salt('salt', s) : times(i, f, GROWS))); return way(plan('יותר רוטב בכל ביס.', ...more(1.3, 1.25)), plan('הרבה רוטב, גם לבסיס שלמטה.', ...more(1.7, 1.5))); }
  if (d.mix === 'stew') {
    const water = d.byId('water'), salt2 = salt('salt', 1.25), rich = d.byId('paste') ?? d.byId('tomatoes') ?? d.byId('coconutmilk'), small = (water?.amount ?? 0) < 1.6, side = partOf(d, 'לצד')[0]?.name.split(' ')[0];
    const thin = 'כדי שהרוטב לא ייצא מימי.', spice = d.byId('cumin') ?? d.byId('paprika') ?? d.byId('curry') ?? d.byId('oregano');
    return way(plan(side ? `נשאר רוטב ל${side}.` : 'נשאר רוטב לנגב עם לחם.', times(water, small ? 1.5 : 1.25, 'יותר נוזל, ואותו זמן בישול.'), times(rich, 1.25, thin), times(d.byId('cornflour'), 1.33, thin)),
      plan('המנה שוחה ברוטב. כדאי להגיש בצלחת עמוקה.', times(water, small ? 2 : 1.5, 'הרבה רוטב. כדאי לבחור כלי גדול יותר.'), times(rich, 1.5, thin), times(d.byId('cornflour'), 1.67, thin), times(spice, 1.35, /^פפריקה/.test(spice?.name ?? '') ? 'שומרת על הטעם כשיש יותר נוזלים.' : 'שומר על הטעם כשיש יותר נוזלים.'), salt2));
  }
  return undefined;
};

/* ---------- creamy, crisp ---------- */

const creamy: MixRule = d => {
  if (d.mix !== 'soup' || d.meat) return undefined;
  if (d.byId('coconutmilk')) return way(plan('מרק רך ועשיר יותר.', times(d.byId('coconutmilk'), 1.25, 'נכנס בסוף, בלי לרתוח.')), plan('מרק קרמי מאוד.', times(d.byId('coconutmilk'), 1.5, 'נכנס בסוף, בלי לרתוח.')));
  if (!d.step('blend')) return way(plan('מרק רך, עם מרקם קטיפתי.', work('blend', 'לטחון חצי מהמרק', 'boil', 'בסוף לטחון חצי מהמרק בבלנדר מוט, ולערבב.', 'הירקות הטחונים נותנים קרמיות בעצמם.')));
  const tahini = (n: number) => into(d, 'blend', item('tahini', 'טחינה גולמית', n, 'cup', { short: 'טחינה' }), 'להוסיף @.', 'נטחנת עם הירקות ונותנת קרמיות בלי חלב.', 'first');
  return way(plan('מרק קטיפתי, עם טעם עדין של שומשום.', tahini(0.25)), plan('מרק עשיר וקרמי מאוד.', tahini(0.5)));
};

const GRILL = 'את 2–3 הדקות האחרונות לעשות בגריל, ולא להתרחק.', PAPER = ' נייר אפייה נשרף בגריל, אז לא להשאיר קצוות בולטים.';
export const grill = (d: Dish, at: string | undefined, why: string) => work('grill', 'גריל ל-2–3 דקות בסוף', at, d.r.steps.some(s => s.short.includes('לרפד') || (d.mix !== 'pashtida' && /נייר אפייה/.test(s.detailed ?? ''))) ? GRILL + PAPER : GRILL, why);
const crisp: MixRule = d => {
  if (d.mix === 'tray') return way(plan('יותר שחום בקצוות.', grill(d, 'roast', 'החום מלמעלה מפריך, והפנים נשאר רך.')));
  if (d.mix === 'stirfry') return /טופו/.test(d.byId('main')?.name ?? '') ? way(plan('קוביות טופו עם קרום פריך.', into(d, 'sear', item('crust', 'קורנפלור לציפוי', 2, 'tbsp', { short: 'קורנפלור' }), 'לגלגל את הטופו ב-@.', 'העמילן סופח את המים, ונהיה קרום דק ופריך.', 'first'),
    d.byId('coconutmilk') ? { key: 'dotop', head: 'את הטופו מעל, ולא בתוך הרוטב', why: 'ברוטב קוקוס הקרום היה מתרכך תוך דקה.', retell: s => (s.id !== 'join' ? s : { ...s, short: s.short.replace(/^להחזיר את הטופו ו/, '').replace(/\.$/, ', ולהניח את הטופו מעל בהגשה.'), detailed: s.detailed?.replace(/^מחזירים את הטופו, /, '').replace(/$/, ' את הטופו מניחים מעל, ממש לפני שאוכלים.') }) } : null)) : null;
  if (d.mix === 'salad') {
    const base = partOf(d, 'לבסיס')[0]?.name.split(' ')[0], pasta = base === 'פסטה', hot = d.step('main')?.verb === 'צורבים' ? slower(work('rest', 'לצנן את העוף 10 דקות', 'main', 'להעביר לצלחת, ולצנן 10 דקות לפני שמערבבים.', 'עוף חם מרכך את הירקות ואת מה שפריך.'), 10) : null, cool = base && d.step('grain') ? (pasta ? work('shake', 'לנער את המים מהפסטה', 'grain', 'לנער היטב, שלא יישארו מים.', 'מים שנשארים מדללים את הרוטב, והירקות מתרככים.') : work('cool', `לקרר את ה${base}`, 'grain', 'לפזר על צלחת רחבה, ולקרר לגמרי לפני שמערבבים.', 'אדים חמים מרככים את הירקות ואת מה שפריך.')) : null, crunch = d.byId('crunch');
    return cool || crunch ? way(plan('הירקות נשארים פריכים.', hot, cool || work('late', 'את הרוטב רק לפני ההגשה', 'join', 'לערבב עם הרוטב רק ברגע האחרון.', 'מלח ולימון מרככים ירקות תוך רבע שעה.')), crunch ? plan('משהו פריך בכל ביס.', hot, cool, times(crunch, 1.34, 'להוסיף ממש בסוף, כדי שהפריכות תישמר.')) : null) : null;
  }
  if (d.mix === 'patties') {
    if (d.step('cook')?.verb !== 'מטגנים') return null;
    const roll = (n: number) => into(d, 'shape', item('starch', 'קורנפלור לציפוי', n, 'tbsp', { short: 'קורנפלור' }), 'לגלגל כל קציצה ב-@, ולנער.', 'שכבה דקה שסופחת נוזלים, ויוצרת קרום פריך.');
    return way(plan('קרום דק ופריך.', roll(2)), plan('פריך מאוד. לאכול מיד.', roll(4), work('hotoil', 'פחות יחידות בכל סבב', 'cook', 'לטגן מעט בכל סבב, ולחכות דקה בין הסבבים, שהשמן יחזור לחום.', 'שמן שהתקרר מרכך במקום להפריך.')));
  }
  return undefined;
};

const RULES: Partial<Record<DirectionId, MixRule>> = { hot, sour, strong, mild, thick, sauce, creamy, crisp };
export const mixRule = (d: Dish, id: DirectionId): Rule | null | undefined => {
  const own = snackRule(d, id), found = own !== undefined ? own : d.mix ? RULES[id]?.(d) : undefined;
  return found === undefined ? undefined : () => found;
};
