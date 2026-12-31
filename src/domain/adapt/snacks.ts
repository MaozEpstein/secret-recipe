import type { Ingredient, Recipe, Step } from '../recipe';
import type { DirectionId } from './directions';
import type { Dish } from './dish';
import { goal, heatDose } from './dose';
import { item, newStep, set, slower, swap, times, work, type Edit } from './edits';
import { grill } from './mixes';
import { chili, garlic, glaze, heatInto, into, lemon, plan, tart, tarter, way, type Rule } from './taste';

/**
 * The improvised toast, ptitim, schnitzel, pancake and almond cake: what each direction does in them.
 * Null: not offered, because nothing honest can be done. Undefined, or not here at all: the rule that all dishes share.
 */
type Answer = (d: Dish) => ReturnType<Rule> | undefined;
type Answers = Partial<Record<DirectionId, Answer | null>>;

const ALL = 'מתפזר בכל המילוי, אז כל ביס מקבל אותו דבר.';
const wedges = (d: Dish, why: string) => way(plan('כל אחד סוחט לעצמו, והציפוי נשאר פריך.', newStep('wedges', d.last, { verb: 'מגישים', short: 'חם, עם {xwedges} לסחיטה.', detailed: 'חם, עם {xwedges} לסחיטה מעל, ממש לפני שאוכלים.', doneWhen: 'על כל צלחת יש פלח לימון.' }, why, { items: [item('wedges', 'לימונים בפלחים', 1, 'piece', { singular: 'לימון בפלחים' })] })));

/* ---------- a hot sandwich ---------- */

const toast: Answers = {
  hot: d => {
    if (d.every('hot').length) return null;
    const [a, b] = goal(d, heatDose(d)) as [number, number], open = d.step('toast')?.verb === 'אופים';
    const put = (n: number) => (d.step('mix') ? into(d, 'mix', chili(n), 'לתערובת גם @.', ALL) : into(d, 'fill', chili(n), open ? 'מעל המילוי לפזר גם @.' : 'לפני שסוגרים, לפזר על המילוי גם @.', ALL));
    return way(plan('חמימות עדינה בכל ביס.', put(a)), plan('טוסט חריף. לילדים עדיף ״קצת״.', put(b)));
  },
  sour: d => {
    const at = d.step('mix') ? 'mix' : /חזה עוף|טופו/.test(d.byId('main')?.name ?? '') ? 'main' : undefined, [a, b] = tart(d);
    const put = (n: number) => into(d, at, lemon(n), at === 'mix' ? 'לתערובת גם @.' : 'בסוף, אחרי שמכבים, לזלף @.', at === 'mix' ? 'בתוך התערובת, כדי שהלחם לא יירטב.' : 'סופג לתוך המילוי, והלחם נשאר יבש.');
    return at ? way(plan('רענן יותר.', put(a)), plan('חמצמצות ברורה.', put(b))) : null;
  },
  strong: d => {
    const g = d.byId('garlic'), m = d.byId('mustard'), o = d.byId('oregano'), at = d.step('mix') ? 'mix' : 'fill', why = 'טעם חזק בשכבה דקה.';
    if (g) return way(plan('שום ברור יותר.', times(g, 1.5, why)), plan('כמו לחם שום.', times(g, 2.5, why)));
    if (o) return way(plan('רוטב עם יותר ריח.', times(o, 1.5, why)), plan('רוטב כמו בפיצרייה.', times(o, 2, why), into(d, 'fill', garlic(2), 'לרוטב גם @.', 'שום מחזק את העגבניות.')));
    if (m) return way(plan('חרדל מורגש יותר.', times(m, 1.5, why)), plan('חרדל בכל ביס.', times(m, 2, why)));
    if (d.byId('tahini')) return at === 'mix' ? way(plan('מילוי עם ריח של שום.', into(d, at, garlic(1), 'לתערובת גם @.', why)), plan('שום ברור, כמו בחומוס.', into(d, at, garlic(3), 'לתערובת גם @.', why))) : null;
    const put = (n: number) => into(d, at, item('mustard', 'חרדל', n, 'tbsp'), at === 'mix' ? 'לתערובת גם @.' : d.step('toast')?.verb === 'אופים' ? 'על הלחם, מתחת למילוי, גם @.' : 'על הפרוסות העליונות למרוח @.', 'חרדל מחדד כל מילוי.');
    return way(plan('טעם חד ועדין.', put(1.5)), plan('חרדל בכל ביס.', put(3)));
  },
  protein: d => { const m = d.byId('main'), why = 'אותו מספר של פרוסות, ויותר מילוי.'; return way(plan('מילוי משביע יותר.', times(m, 1.25, why)), plan('טוסט שהוא ארוחה.', times(m, 1.5, why))); },
  crisp: d => {
    if (d.step('toast')?.verb === 'אופים') return way(plan('קצוות פריכים ושחומים.', grill(d, 'toast', 'החום מלמעלה מייבש ומשחים את הלחם.')));
    const press = work('press', 'משקולת על הכריך', 'toast', 'להניח על הכריכים סיר כבד, שילחץ אותם.', 'כל הלחם נוגע במחבת, ומשחים באופן שווה.');
    return way(plan('קרום אחיד ופריך.', press), plan('פריך מאוד, כמו מטוסטר לחיצה.', press, times(d.byId('breadoil'), 1.5, 'עוד מעט שמן בחוץ נותן קרום זהוב.')));
  },
  veg: d => {
    if (['tomato', 'cucumber', 'pepper', 'mushrooms', 'corn', 'spinach', 'onion'].some(id => d.byId(id))) return undefined;
    const greens = (n: number) => newStep('greens', d.last, { verb: 'מוסיפים', short: '{xlettuce}, אחרי החימום.', detailed: 'פותחים בזהירות ומכניסים {xlettuce}. רק עכשיו, כדי שיישארו פריכים.', doneWhen: 'חם בחוץ, קר ופריך בפנים.' }, 'רעננות ליד הכול, בלי להרטיב את הלחם.', { items: [item('lettuce', 'עלי חסה', n, 'piece', { singular: 'עלה חסה' })] });
    return way(plan('משהו ירוק בכל כריך.', greens(4)), plan('כריך מלא בירק.', greens(8)));
  },
};
/* ---------- ptitim ---------- */

const ptitim: Answers = {
  sour: d => {
    const acid = d.get('lemon');
    if (acid) { const [a, b] = tarter(d, acid, 'החמיצות כבר חלק מהמנה, אז רק מחזקים אותה.'); return way(plan('חמצמץ בעדינות.', a), plan('חמצמצות ברורה.', b)); }
    const [a, b] = tart(d), put = (n: number) => into(d, 'rest', lemon(n), 'לזלף מעל @, ולערבב.', 'רק אחרי שהכול מוכן. בבישול הלימון היה מאבד את הטעם.');
    return way(plan('חמצמץ בעדינות.', put(a)), plan('חמצמצות ברורה.', put(b)));
  },
  light: d => {
    const grain = d.byId('ptitim'), water = d.byId('water'), salt = d.byId('salt'), oil = d.byId('oil');
    if (!grain || !water || !salt) return null;
    const level = (to: number, f: number) => [set(grain, to, 'פחות פתיתים, ויותר מקום לשאר.'), set(water, water.amount - (grain.amount - to) * 1.75, 'פחות פתיתים צריכים פחות מים.'), set(salt, salt.amount * f, 'לפי כמות הפתיתים.')];
    return way(plan('אותה מנה, עם פחות קלוריות.', ...level(1.5, 0.75), times(oil, 0.67, 'מספיק כדי לקלות, ולא מרגישים הבדל.')), d.all.length > 6 ? plan('פחות פתיתים, ואותה כמות של כל השאר.', ...level(1, 0.5), times(oil, 0.5, 'מספיק כדי לקלות, ולא מרגישים הבדל.')) : null);
  },
};

/* ---------- schnitzel ---------- */

const BAKES: Record<string, string> = { עוף: '18–22 דק׳', דג: '14–18 דק׳', טופו: '20–25 דק׳', חצילים: '25–30 דק׳' };
/** The same pieces on paper, brushed with oil. */
function toOven(d: Dish): Edit | null {
  const fry = d.byId('oil'), time = Object.entries(BAKES).find(([what]) => d.r.title.includes(what))?.[1], s = d.step('cook');
  if (!fry || !time || s?.verb !== 'מטגנים') return null;
  const told: Step = { id: 'cook', verb: 'אופים', time: '{time}', short: 'על נייר אפייה, אחרי שמברישים משני הצדדים ב-{oil}. 210°, {time}. להפוך באמצע.', detailed: 'בתנור שהתחמם מראש ל-210 מעלות. מסדרים בשכבה אחת על נייר אפייה, מברישים משני הצדדים ב-{oil}, אופים {time} והופכים באמצע.', doneWhen: s.doneWhen!, showsScalingNote: true };
  return { key: 'oven', head: 'בתנור, במקום בשמן', why: 'בטיגון הציפוי סופג שמן. בתנור מספיק להבריש, והקרום יוצא מעט פחות פריך.', swap: { id: 'oil', item: { ...item('brush', 'שמן להברשה', 4, 'tbsp'), id: 'oil' } }, redo: [told],
    scaling: () => [{ upTo: 1.1, setup: 'אופים בתבנית תנור אחת', time }, { upTo: 4, setup: 'אופים ב-{n} תבניות', time, note: 'אופים בסבבים, עד שתי תבניות בכל פעם.' }] satisfies Recipe['scaling'] };
}

const schnitzel: Answers = {
  hot: d => {
    if (d.every('hot').length) return null;
    const [a, b] = goal(d, heatDose(d)) as [number, number], put = (i: Ingredient) => into(d, 'dip', i, 'לקערה גם @.', 'נדבק לכל חתיכה מתחת לציפוי, ולא נשרף.');
    return way(plan('חמימות ברורה בכל ביס.', ...heatInto(d, a, put)), plan('שניצל חריף. לילדים עדיף ״קצת״.', ...heatInto(d, b, put)));
  },
  sour: d => (d.byId('lemon') ? way(plan('חמצמץ יותר, ליד השולחן.', times(d.byId('lemon'), 1.67, 'רק בצלחת. בתוך הציפוי הוא היה מרכך אותו.'))) : wedges(d, 'מיץ בתוך הציפוי היה מרכך אותו.')),
  strong: d => {
    const g = d.byId('garlic'), p = d.byId('paprika'), m = d.byId('batterwater') ? undefined : d.byId('mustard'), z = d.byId('zest'), why = 'מתחת לציפוי, אז הטעם נשאר ולא נשרף.';
    if (z) return way(plan('יותר ריח של לימון.', times(z, 2, 'רוב הטעם נמצא בקליפה, ולא במיץ.')), plan('לימון ושום בכל ביס.', times(z, 2, 'רוב הטעם נמצא בקליפה, ולא במיץ.'), into(d, 'dip', garlic(3), 'לקערה גם @.', why)));
    return way(plan('יותר טעם מתחת לציפוי.', g ? times(g, 1.5, why) : into(d, 'dip', garlic(2), 'לקערה גם @.', why), times(p, 1.5, why), times(m, 1.5, why)), plan('שניצל עם אופי.', g ? times(g, 2.5, why) : into(d, 'dip', garlic(4), 'לקערה גם @.', why), times(p, 2.5, why), times(m, 2, why)));
  },
  protein: d => (/חציל/.test(d.byId('main')?.name ?? '') ? null : way(plan('עוד שניצל לחלוקה.', times(d.byId('main'), 1.25, 'הציפוי מספיק. אם הוא נגמר, מוסיפים מעט.')))),
  fat: d => {
    const oil = d.byId('oil');
    if (d.step('cook')?.verb === 'אופים') return way(plan('כמעט לא מרגישים הבדל.', times(oil, 0.75, 'מספיק לשכבה דקה. ציפוי יבש לגמרי נשאר לבן.')), plan('קל יותר, ומעט פחות פריך.', times(oil, 0.5, 'מספיק לשכבה דקה. ציפוי יבש לגמרי נשאר לבן.')));
    return way(plan('אותו טיגון, עם פחות שמן בפנים.', work('drain', 'שמן חם באמת, ומיד לנייר סופג', 'cook', 'השמן צריך להיות חם לפני כל סבב. להעביר ישר לנייר סופג.', 'בשמן פושר הציפוי סופג. ככה נספג הרבה פחות.')), plan('ציפוי דק ואפוי. אחר מטיגון, וקל בהרבה.', toOven(d)));
  },
  crisp: d => {
    const c = d.byId('coat'), dry = /^(פירורי לחם|קמח מצה)/.test(c?.name ?? '');
    if (d.step('cook')?.verb === 'אופים') {
      const rack = work('rack', 'על רשת, מעל התבנית', 'cook', 'לאפות על רשת שמונחת על התבנית.', 'האוויר עובר גם מתחת, והצד התחתון לא נרטב.'), gold = work('gold', 'להזהיב את הפירורים קודם', 'dip', 'את הציפוי לקלות קודם במחבת יבשה, 3 דקות, עד שהוא זהוב.', 'בתנור הציפוי לא תמיד מספיק להשחים לפני שהפנים מוכן.', 'first');
      return way(plan('פריך משני הצדדים.', rack), dry ? plan('הכי קרוב לטיגון.', rack, gold) : null);
    }
    const rounds = work('hotoil', 'פחות יחידות בכל סבב', 'cook', 'לטגן מעט בכל סבב, ולחכות דקה בין הסבבים, שהשמן יחזור לחום.', 'שמן שהתקרר מרכך במקום להפריך.');
    return way(plan('ציפוי פריך יותר.', rounds), plan('פריך מאוד. לאכול מיד.', c && /^פירורי לחם/.test(c.name) ? swap(c, { ...item('panko', 'פירורי פנקו', c.amount, c.unit), amount: c.amount }, 'פירורים גדולים ויבשים. זה הציפוי הכי פריך.') : null, slower(work('rest', 'לנוח 10 דקות לפני הטיגון', 'coat', 'להניח ל-10 דקות במקרר.', 'הציפוי נדבק, ולא נופל בשמן.'), 10), rounds));
  },
  veg: null, moist: null,
};

/* ---------- pancakes ---------- */

const pancake: Answers = {
  hot: d => {
    if (d.byId('sugar')) return null;
    const [a, b] = goal(d, heatDose(d)) as [number, number], put = (n: number) => into(d, 'dry', chili(n), 'לקערה גם @.', 'בכל הבלילה, אז כל פנקייק חריף באותה מידה.');
    return way(plan('חמימות עדינה.', put(a)), plan('פנקייק חריף. לילדים עדיף ״קצת״.', put(b)));
  },
  sour: null,
  sweet: d => { const s = d.byId('sugar'), why = 'יותר סוכר משחים מהר יותר, אז על אש מעט נמוכה.'; return s ? way(plan('מתוק יותר גם בלי תוספות.', times(s, 1.5, why)), plan('מתוק ממש. אולי כבר לא צריך משהו מעל.', times(s, 2.2, why))) : null; },
  strong: d => {
    const s = d.byId('spice'), v = d.byId('vanilla'), z = d.byId('zest'), inAll = 'בתוך הבלילה, אז כל ביס מקבל אותו דבר.';
    if (!d.byId('sugar')) { const powder = (n: number) => into(d, 'dry', item('garlicpowder', 'אבקת שום', n, 'tsp'), 'לקערה גם @.', 'שום טרי נשרף במחבת. אבקה לא.'); return way(plan('יותר טעם בבלילה.', s ? times(s, 1.5, inAll) : powder(1)), plan('פנקייק עם אופי.', s ? times(s, 2, inAll) : null, powder(2))); }
    const name = { name: 'יותר טעם וריח', said: 'יותר טעם וריח' };
    if (z) return way(plan('יותר ריח של לימון.', times(z, 2, 'רוב הטעם נמצא בקליפה, ולא במיץ.')), plan('לימון ברור בכל ביס.', times(z, 3, 'רק החלק הצהוב. החלק הלבן מר.')), name);
    const more = v ? times(v, 2, 'נותן ריח מתוק בלי עוד סוכר.') : into(d, 'wet', item('vanilla', 'תמצית וניל', 1, 'tsp'), 'ובנוסף @.', 'נותנת ריח מתוק בלי עוד סוכר.');
    return way(plan('ריח של וניל.', more), plan('וניל וקינמון בכל ביס.', more, s ? times(s, 2, inAll) : into(d, 'dry', item('cinnamon', 'קינמון', 1, 'tsp'), 'ובנוסף @.', 'חמימות עדינה, שהולכת עם כל תוספת מתוקה.')), name);
  },
  protein: d => { const e = d.byId('eggs'), l = d.byId('water') ?? d.byId('liquid'); return e && l && l.amount >= 0.5 ? way(plan('עוד ביצה בבלילה, ומרקם רך יותר.', set(e, e.amount + 1, 'ביצה נוספת נותנת חלבון ומחזיקה את הפנקייק.'), set(l, l.amount - 0.25, 'במקום הנוזל שבביצה.'))) : null; },
  noeggs: d => {
    const e = d.byId('eggs'), powder = d.byId('powder'), l = d.byId('water') ?? d.byId('liquid');
    if (!e || !powder || !l || d.all.some(i => /^(שיבולת|שקדים טחונים)/.test(i.name))) return null;
    return way(plan('אותו פנקייק, דק ורך יותר. מחכים שיתייצב לפני שהופכים.', swap(e, { ...item('vinegar', 'חומץ', 1, 'tbsp') }, 'עם אבקת האפייה הוא מרים את הבלילה במקום הביצים.'), set(powder, 4, 'בלי ביצים צריך עוד קצת, כדי שיתפח.'), set(l, l.amount + 0.25, 'במקום הנוזל שבביצים.')));
  },
  moist: null,
};

/* ---------- almond cake ---------- */

const almondcake: Answers = {
  sour: d => (/לימון/.test(d.byId('zest')?.name ?? '') ? way(plan('ציפוי לימוני חמצמץ מלמעלה. העוגה עצמה לא משתנה.', glaze(d, 'עוד מיץ בתוך הבלילה היה מכביד עליה. בציפוי הוא מורגש יותר.'))) : null),
  strong: d => { const c = d.byId('chocolate'), v = d.byId('vanilla'); return c && !d.byId('zest') ? way(plan('יותר שוקולד בכל פרוסה.', set(c, 1, 'הבלילה עצמה לא משתנה.')), plan('הרבה שוקולד. נותנים לעוגה להתקרר לפני שחותכים.', set(c, 1.25, 'יותר מזה, והשוקולד שוקע לתחתית.')), { name: 'טעם שוקולד חזק יותר', said: 'יותר טעם של שוקולד' }) : v ? way(plan('יותר ריח של וניל.', times(v, 1.5, 'נותן ריח מתוק בלי עוד סוכר.')), plan('וניל ברור בכל פרוסה.', times(v, 2, 'נותן ריח מתוק בלי עוד סוכר.')), { name: 'טעם וניל חזק יותר', said: 'יותר טעם של וניל' }) : undefined; },
  noeggs: null, nonuts: null,
};

const DISHES: Record<string, Answers> = { toast, ptitim, schnitzel, pancake, almondcake };
/** Undefined: this dish has nothing of its own to say about it. */
export function snackRule(d: Dish, id: DirectionId): ReturnType<Rule> | undefined {
  const own = d.mix ? DISHES[d.mix] : undefined;
  if (!own || !(id in own)) return undefined;
  const rule = own[id];
  return rule ? rule(d) : null;
}
