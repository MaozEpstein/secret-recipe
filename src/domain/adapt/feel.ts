import type { Ingredient, Recipe, Step } from '../recipe';
import { timeText } from '../mix/mix';
import { durationsIn } from '../import/text';
import { isPotWater, type Dish } from './dish';
import type { DirectionId } from './directions';
import { add, item, longerIn, LITTLE, LOT, newStep, reduce, set, slower, swap, tidy, times, uncovered, work, type Edit } from './edits';
import { grill } from './mixes';
import { addBeside, beside, plan, way, type Rule } from './taste';
import { gramsOf, weightOf } from './nutrition';

/* ---------- thick ---------- */

const thick: Rule = d => {
  const water = d.all.find(i => isPotWater(i) && i.amount >= 0.5 && d.at(i) !== undefined), at = d.kind === 'stew' ? d.sauce : d.lastHot;
  if (d.kind === 'stew' && d.cook) {
    const own = durationsIn(d.step(at)?.time ?? '')[0], short = d.r.totalMinutes < 65 || d.sauce !== d.cook || (own !== undefined && own.to < 40), whole = d.r.steps.some(s => /קציצות|כדורים|ממלאים|מגלגלים/.test(`${s.verb} ${s.short}`)) || Boolean(d.get('fish')), lid = (level: 1 | 2) => (short ? reduce(at, level * 5, level === 1 ? LITTLE : LOT, d.step('fish') && d.sauce !== d.cook ? 'לפני שהדג נכנס' : '') : uncovered(at, level === 1 ? 20 : 30, undefined, whole));
    const mash = d.get('potato') && work('mash', 'למעוך כמה קוביות תפוח אדמה', at, 'בסוף למעוך כמה קוביות תפוח אדמה לתוך הרוטב.', 'מסמיך בלי קמח.');
    const slurry = (n: number, unit: 'tbsp' | 'tsp') => newStep('starch', at, { verb: 'מסמיכים', time: '2 דק׳', short: 'עם {xstarch}: להמיס במעט מים קרים, לצקת פנימה ולבשל עד שמסמיך.', detailed: 'עם {xstarch}: ממיסים בכוס קטנה עם מעט מים קרים, יוצקים לתוך הרוטב הרותח ומערבבים בעדינות עוד 2 דקות.', doneWhen: 'הרוטב מצפה את הכף.' }, 'מסמיך תוך דקה, בלי טעם ובלי גושים. במים חמים הוא היה נהיה גושי.', { items: [item('starch', 'קורנפלור', n, unit)] });
    // Boiling alone thickens only what has something in it to thicken with.
    const thin = Boolean(water) && !d.get('fish') && !d.get('tuna') && !d.all.some(i => /^(קמח|קורנפלור|תפוח.? אדמה|עגבניות מרוסקות|רוטב עגבניות|שעועית|חומוס|גרגרי|עדשים|אורז)/.test(i.name));
    return way(plan('רוטב שנדבק מעט לכף.', lid(1), thin && slurry(water!.amount > 3 ? 2 : 1.5, 'tsp')), plan('רוטב סמיך שעוטף את המנה.', lid(2), times(water, 0.75, 'פחות מים מההתחלה. בודקים באמצע שלא התייבש.'), mash || times(d.byId('cornflour'), 1.67, 'הוא כבר מסמיך כאן, אז רק מוסיפים ממנו.') || times(d.get('flour'), 1.5, 'הקמח כבר מסמיך כאן, אז רק מוסיפים ממנו.') || slurry(Math.min(1.5, d.portions / 5), 'tbsp')));
  }
  if (d.kind === 'soup') return way(plan('מרק סמיך יותר, ועדיין עם חתיכות.', work('blend', 'לטחון שליש מהמרק', at, 'בסוף לטחון שליש מהמרק בבלנדר מוט, ולערבב.', 'הירקות עצמם מסמיכים. אין צורך בקמח או בשמנת.')), plan('מרק סמיך וקטיפתי.', work('blend', 'לטחון את רוב המרק', at, 'בסוף לטחון את רוב המרק בבלנדר מוט, ולהשאיר מעט חתיכות.', 'הירקות עצמם מסמיכים. אין צורך בקמח או בשמנת.'), times(water, 0.88, 'פחות מים, ויותר טעם.')));
  if (d.kind === 'compote') return way(plan('נוזל סירופי יותר.', uncovered(d.cook, 20, 'המים מתאדים, והסירופ מתרכז.')), plan('קומפוט סמיך, כמעט כמו ריבה דלילה.', uncovered(d.cook, 30, 'המים מתאדים, והסירופ מתרכז.'), times(water, 0.75, 'פחות מים מההתחלה.')));
  if (d.kind === 'porridge') return way(plan('דייסה שעומדת על הצלחת.', times(water, 0.85, 'פחות נוזל לאותה כמות קמח.')), plan('סמיכה מאוד. אפשר לחתוך אותה כשהיא מתקררת.', times(water, 0.7, 'פחות נוזל לאותה כמות קמח. מערבבים בלי הפסקה.')));
  if (d.kind === 'mash') return way(plan('סלט יציב, שלא מגיר נוזלים.', slower(work('drain', 'לסנן יותר זמן', d.at(d.get('salt')), 'לסנן את החציל עוד חצי שעה במסננת.', 'רוב הנוזל נמצא בחציל, והוא גם מריר.', 'first'), 30)));
  if (d.kind === 'spread' && d.get('cheese')) return way(plan('ממרח יציב יותר.', times(d.get('sourcream'), 0.75, 'השמנת היא מה שמדלל.')), plan('סמיך כמו גבינה למריחה.', times(d.get('sourcream'), 0.5, 'השמנת היא מה שמדלל.'), slower(work('strain', 'לסנן את הגבינה', d.at(d.get('cheese')), 'לסנן את הגבינה שעה, במסננת עם נייר סופג.', 'יוצא ממנה נוזל, והיא נהיית סמיכה.', 'first'), 60)));
  if (d.kind === 'pizza' && d.get('paste')) return null;
  return null;
};

/* ---------- sauce ---------- */

const sauce: Rule = d => {
  if (d.kind === 'eggs') return null;
  const water = d.all.find(isPotWater), few = Boolean(water && water.amount < 1.6), paste = d.get('paste'), crushed = d.get('crushed'), p = d.portions;
  if (d.kind === 'stew') {
    const base = paste ? times(paste, 1.25, 'כדי שהרוטב לא ייצא מימי.') : crushed || d.get('tomato') ? null : null, more = (n: number) => !paste && !crushed && water && addBeside(d, item('paste', 'רסק עגבניות', n, 'tbsp'), ['garlic', 'paprika', 'onion', 'pepper'], 'כדי שהרוטב לא ייצא מימי.');
    const spice = d.get('paprika');
    if (water) return way(plan('נשאר רוטב לאורז או ללחם.', times(water, few ? 1.5 : 1.25, 'יותר נוזל, ואותו זמן בישול.'), base, more(p / 6)),
      plan('המנה שוחה ברוטב. כדאי להגיש בצלחת עמוקה.', times(water, few ? 2 : 1.5, 'הרבה רוטב. כדאי לבחור כלי גדול יותר.'), paste && times(paste, 1.5, 'כדי שהרוטב לא ייצא מימי.'), more(p / 3), times(spice, 1.4, 'שומרת על הטעם כשיש יותר נוזלים.'), times(d.get('salt'), 1.25, 'לפי כמות הנוזלים. טועמים לפני הסוף.')));
    const tomato = crushed ?? d.get('tomato');
    if (!tomato) return null;
    return way(plan('יותר רוטב לנגב עם לחם.', times(tomato, 1.25, 'הרוטב כאן הוא העגבניות עצמן.')), plan('הרבה רוטב.', times(tomato, 1.5, 'הרוטב כאן הוא העגבניות עצמן.'), times(d.get('salt'), 1.25, 'לפי כמות העגבניות. טועמים לפני הסוף.')));
  }
  const dressing = d.r.parts.find(x => /רוטב/.test(x.name))?.ingredients ?? [];
  if (['salad', 'pasta', 'pan', 'tray'].includes(d.kind) && dressing.length > 1) {
    const all = (n: number) => dressing.filter(i => !/^מלח/.test(i.name) || d.kind === 'pasta').map(i => times(i, /סויה|^מלח/.test(i.name) ? Math.min(n, 1.25) : n, 'כל הרוטב גדל יחד, כדי שהטעם יישאר מאוזן.'));
    return way(plan('יותר רוטב בכל ביס.', ...all(1.3)), plan('שוחה ברוטב.', ...all(1.75)));
  }
  if (d.kind === 'filled') return way(plan('יותר להגשה ליד.', times(d.get('sourcream'), 1.5, 'מוגשת בקערית, וכל אחד לוקח כמה שהוא רוצה.')), plan('הרבה שמנת לטבילה.', times(d.get('sourcream'), 2, 'מוגשת בקערית, וכל אחד לוקח כמה שהוא רוצה.')));
  return null;
};

/* ---------- creamy ---------- */

/** Without milk, so they are good with meat too: more of the coconut that is there, or the vegetables of the pot themselves. */
const pareve: Rule = d => {
  if (!['stew', 'pan'].includes(d.kind) || !d.cook || d.r.totalMinutes >= 360) return null;
  const coconut = d.all.find(i => /^(קרם|חלב) קוקוס/.test(i.name)), water = d.all.find(i => isPotWater(i) && i.id !== 'grainwater');
  if (coconut && d.at(coconut)) {
    const level = (f: number) => { const more = times(coconut, f, 'קרם הקוקוס נותן קרמיות, והוא גם בלי חלב.'), cups = more ? (more.set!.to - coconut.amount) / (coconut.unit === 'ml' ? 240 : 1) : 0; return [more, water && d.at(water) ? set(water, tidy(water, Math.max(water.amount / 4, water.amount - cups)), 'את מקומם תופס הקוקוס.') : null]; };
    return way(plan('רוטב רך ועשיר יותר.', ...level(1.33)), plan('רוטב קרמי מאוד, עם הרבה קוקוס.', ...level(1.67)));
  }
  const soft = d.all.find(i => /^(תפוח.? אדמה|דלעת|קוביות דלעת|בטט|שעועית לבנה|גרגרי חומוס|עדשים)/.test(i.name) && d.at(i)), order = (id: string | undefined) => d.r.steps.findIndex(s => s.id === id);
  // Fish does not like to be stirred: there it is done before it goes in, if there is something soft by then.
  const at = d.get('fish') || d.get('tuna') ? (d.step('fish') && d.step('veg') ? 'veg' : d.sauce) : d.cook;
  return d.kind === 'stew' && soft && order(d.at(soft)) <= order(at) ? way(plan('רוטב רך וקטיפתי, בלי חלב.', work('cupful', 'לטחון כוס אחת מהירקות', at, 'בסוף לטחון כוס אחת מהירקות עם מעט רוטב, ולהחזיר לסיר.', 'הירקות הטחונים נותנים קרמיות בעצמם.'))) : null;
};
/** Nothing that is dairy is offered to a dish with meat, and nothing makes a pareve dish dairy without saying so. */
const creamy: Rule = d => {
  const own = pareve(d);
  if (own || d.meat) return own;
  const mayo = d.get('mayo'), cream = d.get('sourcream') ?? d.all.find(i => /^שמנת/.test(i.name) && !/קצפת/.test(i.name));
  if ((d.kind === 'salad' || d.kind === 'mash') && mayo) return way(plan('סלט רך ועוטף יותר.', times(mayo, 1.5, 'המיונז מחבר את הכול.')), plan('סלט קרמי ממש.', times(mayo, 2, 'המיונז מחבר את הכול. טועמים לפני שמוסיפים מלח.')));
  if (d.kind === 'soup') return way(plan('מרק רך, עם מרקם קטיפתי.', work('blend', 'לטחון חצי מהמרק', d.lastHot, 'בסוף לטחון חצי מהמרק בבלנדר מוט, ולערבב.', 'הירקות הטחונים נותנים קרמיות בעצמם.'), cream && times(cream, 1.33, 'מוסיפים בצלחת, אחרי שהמרק ירד מהאש.')), cream ? plan('מרק קרמי ועשיר.', work('blend', 'לטחון את כל המרק', d.lastHot, 'בסוף לטחון את כל המרק בבלנדר מוט, עד שהוא חלק.', 'הירקות הטחונים נותנים קרמיות בעצמם.'), times(cream, 1.6, 'מוסיפים בצלחת, אחרי שהמרק ירד מהאש.')) : null);
  if (d.kind === 'porridge') { const milk = d.all.find(i => /^חלב/.test(i.name)), water = d.get('water'); return milk && water ? way(plan('דייסה רכה יותר.', { key: 'milkwater', set: { id: milk.id, to: milk.amount + 0.5 }, why: 'חצי כוס חלב במקום חצי כוס מים.' }, set(water, water.amount - 0.5, 'את מקומם תופס חלב.')), plan('דייסה קרמית, כמעט כמו פירה.', { key: 'milkwater', set: { id: milk.id, to: milk.amount + 1 }, why: 'הדייסה מתבשלת בעיקר בחלב. מערבבים כל הזמן, כי חלב נתפס בתחתית.' }, set(water, water.amount - 1, 'את מקומם תופס חלב.'))) : null; }
  if (d.kind === 'spread' && cream && d.dairy) return way(plan('רך וקל יותר למריחה.', times(cream, 1.25, 'השמנת מרככת את הגבינה.')), plan('ממרח רך ועשיר.', times(cream, 1.25, 'השמנת מרככת את הגבינה.'), addBeside(d, item('creamcheese', 'גבינת שמנת', 100, 'gram'), ['salt', 'pepper', 'paprika'], 'נותנת קרמיות בלי לדלל.')));
  if (d.kind === 'pie' && cream) return way(plan('פשטידה רכה ועשירה יותר.', times(cream, 1.25, 'השמנת מרככת את המילוי.')), plan('פשטידה רכה מאוד. חותכים אותה רק אחרי שנחה.', times(cream, 1.6, 'השמנת מרככת את המילוי.'), slower(work('longer', 'עוד 5 עד 10 דקות בתנור', d.bake, 'לאפות עוד 5 עד 10 דקות, עד שהמרכז יציב.', 'יותר שמנת צריכה יותר זמן כדי להתייצב.'), 10)));
  if (d.kind === 'pasta' && cream) return way(plan('רוטב עשיר יותר.', times(cream, 1.25, 'יותר שמנת, ואותו זמן בישול.')), plan('קרמי מאוד.', times(cream, 1.6, 'יותר שמנת, ואותו זמן בישול.')));
  if (d.kind === 'filled' && d.get('cheese')) { const at = d.at(d.get('cheese')); return at ? way(plan('מילוי רך יותר.', add(item('fillcream', 'שמנת חמוצה למילוי', 2, 'tbsp', { short: 'שמנת חמוצה' }), at, 'ובנוסף {xfillcream}.', d.cook === d.at(d.all.find(i => /טיגון/.test(i.name))) ? 'רק מעט, כדי שהמילוי לא ייזל כשמגלגלים.' : 'רק מעט, כדי שהמילוי לא יברח בזמן הבישול.', d.get('cheese')!.id))) : null; }
  return null;
};

/* ---------- crisp ---------- */

const DEGREES = /(1[5-9]\d|2[0-4]\d)(?=°| מעלות)/;
/** The oven of the recipe, hotter, in every step that names it. Null when no step does, or when it is that hot already. */
const hotter = (d: Dish, to: number, at: string | undefined, text: string, why: string): Edit | null => {
  const from = Math.max(0, ...d.r.steps.flatMap(s => [s.short, s.detailed ?? ''].map(t => Number(t.match(DEGREES)?.[0] ?? 0)))), now = (t: string) => t.replace(new RegExp(`${from}(?=°| מעלות)`, 'g'), String(to));
  const e = from && from < to ? work('hotoven', `${to} מעלות, במקום ${from}`, at, text, why) : null;
  return e && { ...e, retell: s => ({ ...s, short: now(s.short), ...(s.detailed !== undefined && { detailed: now(s.detailed) }) }) };
};
const TOP = 'החום מלמעלה מפריך, והפנים נשאר רך.';
/** What lies in a tin in the oven: potatoes by themselves, or chicken with its skin. */
const crispTray: Rule = d => {
  const meat = d.get('meat'), potato = d.get('potato'), covered = d.r.steps.some(s => /מכסים|לכסות|מכוסה|נייר כסף/.test(`${s.verb} ${s.short}`));
  if (!d.bake || covered || d.get('fish') || d.all.some(i => /^אורז/.test(i.name))) return null;
  if (potato && !meat) {
    const hot = hotter(d, 220, d.bake, 'בשכבה אחת עם רווחים. להפוך פעם אחת.', 'בחום גבוה הקצוות משחימים לפני שהפנים מתייבש.'), at = d.at(potato), cut = /^(\{[^}]+\}) (ל\S+) ומערבבים(?= )/, s = d.step(at), shape = s?.verb === 'חותכים' ? s.short.match(cut)?.[2] : undefined;
    const soda = item('soda', 'סודה לשתייה', 0.5, 'tsp');
    const boil: Edit | null = at ? { key: 'addxsoda', head: 'לבשל 8 דקות לפני התנור, עם ½ כפית סודה לשתייה', items: [soda], near: potato.id, longer: 15, why: 'הסודה מפוררת מעט את הקצוות, והם אלה שנעשים פריכים.',
      say: { step: at, first: true, text: `לחתוך את תפוחי האדמה${shape ? ` ${shape}` : ''}, ולבשל 8 דקות במים רותחים עם {xsoda}. לסנן, לייבש ולנער בסיר, עד שהקצוות מתפוררים מעט.` },
      // They are cut before they are boiled, and not once more.
      ...(shape && { retell: (x: Step) => (x.id === at ? { ...x, verb: 'מערבבים', short: x.short.replace(cut, '$1'), ...(x.detailed !== undefined && { detailed: x.detailed.replace(cut, '$1') }) } : x) }) } : null;
    return hot ? way(plan('קצוות שחומים ופריכים.', hot), plan('קרום פריך ופנים רך, כמו במסעדה.', hot, boil)) : null;
  }
  if (!meat || !/^(כרע|שוק|ירכ|כנפ|עוף)/.test(meat.name) || /בלי עור|מפורק|טחון/.test(meat.name)) return null;
  // Honey burns long before that.
  if (d.get('sugar')) return way(plan('יותר שחום בקצוות.', grill(d, d.bake, TOP)));
  return way(plan('עור שחום ופריך.', work('dryskin', 'לייבש את העור', d.at(meat), 'לייבש את העור של העוף במגבת נייר.', 'עור רטוב מתאדה ולא משחים.', 'first'), work('hotend', '10 הדקות האחרונות ב-220 מעלות', d.bake, 'ב-10 הדקות האחרונות להעלות ל-220°.', 'רוב השומן שבעור כבר נמס, והחום מפריך אותו.')));
};

/** Three minutes more, and a rack: on a hot tin they would soften again. */
export const crispBake = (s: Step | undefined): Edit | null => { const more = longerIn(s, 3), e = work('longer', 'עוד 3 דקות בתנור', s?.id, 'לקרר על רשת ולא על התבנית.', 'רוב הפריכות מגיעה מייבוש איטי, ולא מעוד סוכר.'); return e && more && { ...e, ...more }; };
const crisp: Rule = d => {
  if (d.kind === 'fried') {
    const at = d.at(d.all.find(i => /טיגון/.test(i.name))), potato = d.get('potato'), mix = beside(d, ['potato', 'salt', 'pepper']);
    const starch = (n: number) => mix && add(item('starch', 'קורנפלור', n, 'tbsp'), mix.step, 'ובנוסף {xstarch}.', 'סופח נוזלים, ויוצר קרום פריך.', mix.near);
    // The recipe may ask for it once already.
    const into = d.step(mix?.step), grated = /מגרר|לגרר/.test(`${into?.verb} ${into?.short}`), once = (t: string) => t.replace(/ ?קודם לסחוט היטב את תפוחי האדמה\./, '').replace(/^סוחטים היטב את תפוחי האדמה ומערבבים /, '');
    // Where they meet the eggs in that step, it is too late for squeezing after it.
    const squeeze = work('squeeze', 'לסחוט פעמיים', mix?.step, grated ? 'את תפוחי האדמה לסחוט במגבת, לחכות 5 דקות, ולסחוט שוב.' : 'לסחוט את תפוחי האדמה, לחכות 5 דקות, ולסחוט שוב במגבת.', 'מים הם מה שמונע פריכות.', grated ? undefined : 'first');
    const twice = squeeze && { ...squeeze, retell: (s: Step) => (s.id !== mix?.step ? s : { ...s, short: once(s.short), ...(s.detailed !== undefined && { detailed: once(s.detailed) }) }) };
    return at ? way(plan('קרום פריך יותר.', potato ? twice : work('hotoil', 'פחות יחידות בכל סבב', at, 'לטגן מעט בכל סבב, ולחכות דקה בין הסבבים, שהשמן יחזור לחום.', 'שמן שהתקרר מרכך במקום להפריך.')),
      plan('פריך מאוד. לאכול מיד.', starch(Math.max(2, d.grams / 500)), potato && twice, work('hotoil', 'פחות יחידות בכל סבב', at, 'לטגן מעט בכל סבב, ולחכות דקה בין הסבבים, שהשמן יחזור לחום.', 'שמן שהתקרר מרכך במקום להפריך.'))) : null;
  }
  if (d.kind === 'pie' && d.bake) {
    const under = grill(d, d.bake, 'החום מלמעלה מפריך את הקרום, והפנים נשאר רך.'), matzo = /לפסח/.test(d.r.title) || d.all.some(i => /^קמח מצה/.test(i.name));
    const top = beside(d, ['egg', 'salt']), k = d.grams < 900 ? 6 : d.grams > 2200 ? 12 : 8;
    // Where only the baking step moves it into the tin, there is nothing to spread on before it.
    const from = d.r.steps.findIndex(s => s.id === d.bake), inTin = d.r.steps.slice(0, from).some(s => s.verb !== 'מחממים' && /תבנית|תבניות/.test(`${s.short} ${s.detailed ?? ''}`));
    const spread = (t: string) => { const now = t.replace(/((?:תבנית|תבניות|רבעים)[^.]*?),? ו?אופים/, '$1, מפזרים מעל את הפירורים ואופים'); return now === t ? `עם הפירורים מעל. ${t}` : now; };
    const steps = inTin ? { short: '{xcrumbs} עם {xcrumboil}, ולפזר מעל.', detailed: '{xcrumbs} עם {xcrumboil}, ומפזרים בשכבה אחידה מעל, לפני שנכנס לתנור.', doneWhen: 'כל השטח מכוסה בשכבה דקה.' } : { short: '{xcrumbs} עם {xcrumboil}, בקערית.', detailed: '{xcrumbs} עם {xcrumboil}, בקערית. מפזרים אותם מעל, ממש לפני שנכנס לתנור.', doneWhen: 'כל הפירורים לחים מעט.' };
    return way(plan('קרום זהוב ופריך מלמעלה.', under), plan('קרום עבה ופריך.', top && d.bake && !/(?:ללא|בלי) (?:גלוטן|קמח)/.test(d.r.title) && !d.all.some(i => /אטריות/.test(i.name)) ? newStep('crumbs', prev(d, d.bake), { verb: 'מערבבים', ...steps }, 'נצלים בשמן ונותנים שכבה פריכה. בלי גריל, כי הם נשרפים מהר.', { items: [item('crumbs', matzo ? 'קמח מצה לציפוי' : 'פירורי לחם לציפוי', k, 'tbsp', { short: matzo ? 'קמח מצה' : 'פירורי לחם' }), item('crumboil', matzo ? 'שמן לקמח המצה' : 'שמן לפירורים', k / 4, 'tbsp', { short: 'שמן' })], ...(!inTin && { retell: s => (s.id === d.bake ? { ...s, short: spread(s.short), ...(s.detailed !== undefined && { detailed: spread(s.detailed) }) } : s) }) }) : null));
  }
  if (d.kind === 'salad' && d.get('cabbage')) { const nuts = d.all.find(i => /פקאן|אגוז|שקדים/.test(i.name)); return way(plan('כל ביס נשאר פריך.', work('late', 'את הרוטב רק לפני ההגשה', d.last, 'לערבב עם הרוטב רק ברגע האחרון.', 'מלח וחומץ מרככים כרוב תוך רבע שעה.')), nuts ? plan('פריך ואגוזי.', work('late', 'את הרוטב רק לפני ההגשה', d.last, 'לערבב עם הרוטב רק ברגע האחרון.', 'מלח וחומץ מרככים כרוב תוך רבע שעה.'), times(nuts, 1.5, 'נותן פריכות גם כשהכרוב מתרכך.')) : null); }
  if (d.kind === 'cookies' && d.bake) return way(plan('עוגיות פריכות יותר, גם למחרת.', crispBake(d.step(d.bake))));
  if (d.kind === 'pizza') { const own = work('stone', 'תבנית חמה מראש', d.r.steps.find(s => s.verb === 'מחממים')?.id, 'לחמם בתוכו גם את התבנית. את הפיצה להכין על נייר אפייה, ולהחליק אותה עם הנייר אל התבנית הלוהטת.', 'הבצק מתחיל להיאפות מלמטה מיד, במקום להירטב מהרוטב.');
    // The recipe may say half of it already.
    const stone = own && { ...own, retell: (s: Step) => (s.detailed ? { ...s, detailed: s.detailed.replace(/, עם התבנית בפנים אם אפשר: תבנית חמה עושה בסיס פריך/, '') } : s) }, roll = d.r.steps.find(s => s.verb === 'מרדדים')?.id; return way(plan('תחתית פריכה.', stone), plan('פיצה דקה ופריכה.', stone, work('thin', 'לרדד דק מאוד', roll, 'לרדד דק ככל האפשר, ולנעוץ מזלג בכל הבצק.', 'בצק דק מתייבש מהר ונהיה פריך.'), hotter(d, 230, d.bake, 'לבדוק אחרי 8 דקות.', 'בחום גבוה התחתית נאפית לפני שהבצק מתייבש כולו.'))); }
  if (d.kind === 'tray') return d.bake ? crispTray(d) : d.cook ? way(plan('יותר שחום בקצוות.', grill(d, d.lastHot, TOP))) : null;
  return null;
};
/** The step before one. */
const prev = (d: Dish, id: string) => d.r.steps[Math.max(0, d.r.steps.findIndex(s => s.id === id) - 1)]!.id;

/* ---------- moist ---------- */

const kiloOf = (i: Ingredient) => (gramsOf(i) ?? 800) / 1000;
/** Meat that dries in the pan: bread and water inside what is ground, and a thin coat of starch around strips. Water, and never milk. No salt water: kosher meat is salted already. */
export const moistMeat: Rule = d => {
  const minced = d.all.find(i => /טחון/.test(i.name) && /^(בשר|הודו|עוף|פרגיות|כבש|חזה)/.test(i.name)), at = d.at(minced);
  if (minced && at) {
    const crumbs = d.all.find(i => /^(פירורי לחם|קמח מצה)/.test(i.name)), other = d.all.some(i => /^(פרוס|לחם|שיבולת|קמח(?! מצה)|קורנפלור|אורז|חלה|תפוח.? אדמה)/.test(i.name)), n = Math.round(kiloOf(minced) * 6);
    if (!['fried', 'burger', 'stew'].includes(d.kind) || other || (crumbs && d.at(crumbs) !== at) || !/קציצות|כדורים|מערבבים/.test(`${d.step(at)!.verb} ${d.step(at)!.short}`)) return null;
    const water = item('panwater', 'מים לפירורים', n, 'tbsp', { short: 'מים' }), why = 'הפירורים שותים מים, ומחזיקים אותם בתוך הבשר.', out = 'רך ועסיסי, גם כשהוא עשוי עד הסוף.';
    if (crumbs) return way(plan(out, { key: 'addxpanwater', items: [water], near: crumbs.id, why, say: { step: at, first: true, text: `להשרות את ${crumbs.name.startsWith('קמח') ? 'קמח המצה' : 'פירורי הלחם'} 5 דקות ב-{xpanwater}.` } }));
    return way(plan(out, { key: 'addxpanade', items: [item('panade', 'פירורי לחם', n, 'tbsp'), water], near: minced.id, why, say: { step: at, first: true, text: 'להשרות {xpanade} ב-{xpanwater}, 5 דקות.' }, more: [{ step: at, text: 'לתערובת גם את הפירורים הספוגים.' }] }));
  }
  const strips = d.all.find(i => /^(חזה (עוף|הודו)|רצועות (עוף|הודו|בקר|בשר|חזה)|אנטריקוט|סינטה|פילה בקר|בשר בקר ברצועות)/.test(i.name)), pan = d.step(d.at(strips));
  if (d.kind !== 'pan' || !strips || !pan || d.all.some(i => /^קורנפלור/.test(i.name) && d.at(i) === pan.id)) return null;
  const n = kiloOf(strips) * 2, what = /עוף|הודו/.test(strips.name) ? 'העוף' : 'הבשר';
  return way(plan('רך ועסיסי, לא יבש.', { key: 'addxcoat', items: [item('coat', 'קורנפלור לבשר', n, 'tbsp', { short: 'קורנפלור' }), item('coatwater', 'מים לבשר', n, 'tbsp', { short: 'מים' })], near: strips.id, longer: 15, why: 'שכבה דקה של עמילן שומרת על המיצים בפנים.', say: { step: pan.id, first: true, text: `לערבב את ${what} עם {xcoat} ו-{xcoatwater}, ולחכות 15 דקות.` } }));
};
const moist: Rule = d => {
  const meat = moistMeat(d);
  if (meat) return meat;
  if (d.kind !== 'batter' || !d.bake) return null;
  // By the flour: four cups of it need twice what two of them do.
  const orange = d.all.some(i => /^מיץ תפוזים|^תפוז/.test(i.name)) && !/לימון/.test(d.byId('zest')?.name ?? ''), flour = d.get('flour'), n = (flour?.unit === 'cup' ? flour.amount : 2) / 8;
  // Two tins or four: each gets its part.
  const share = /תבניות/.test(d.r.scaling.find(s => s.upTo >= 1)!.setup) ? ' לחלק בין התבניות.' : '';
  // It is poured on while the cake is hot, so the cake cools only after it.
  const cools = /[.,] ?(לקרר|ומקררים|ומצננים|לצנן)\.?$/, late = [d.step(d.bake)?.short, d.step(d.bake)?.detailed].some(t => t && cools.test(t)), hot = (t: string) => t.replace(cools, '.');
  const batter = d.r.parts.find(p => p.ingredients.some(i => i === flour))?.ingredients.at(-1)?.id;
  const syrup = (cups: number, spoons: number): Edit | null => newStep('syrup', d.bake, {
    verb: 'מערבבים', time: '3 דק׳', short: `{xsyrup} עם {xsyrupsugar}, ולצקת לאט על העוגה החמה.${share}${late ? ' לקרר.' : ''}`, detailed: `{xsyrup} עם {xsyrupsugar}${orange ? ' ומחממים בעדינות, בלי להרתיח,' : ''} עד שהסוכר נמס. נועצים קיסם בכמה מקומות ויוצקים לאט על העוגה, מיד כשהיא יוצאת מהתנור.${share}${late ? ' מקררים אחרי שהנוזל נספג.' : ''}`, doneWhen: 'הנוזל נספג, ואין שלולית למעלה.',
  }, 'עוגה חמה שותה נוזל, והוא נשאר בפנים גם אחרי שהיא מתקררת.', { near: batter, ...(late && { retell: (s: Step) => (s.id !== d.bake ? s : { ...s, short: hot(s.short), ...(s.detailed !== undefined && { detailed: hot(s.detailed) }) }) }), items: [item('syrup', orange ? 'מיץ תפוזים לסירופ' : 'מים חמים לסירופ', cups, 'cup', { short: orange ? 'מיץ תפוזים' : 'מים חמים' }), item('syrupsugar', 'סוכר לסירופ', spoons, 'tbsp', { short: 'סוכר' })] });
  return way(plan('פרוסה לחה יותר.', syrup(n, n * 6)), plan('עוגה לחה מאוד, טובה גם ביום השלישי.', syrup(n * 2, n * 12)));
};

/* ---------- quick ---------- */

/** Another time for the long cooking, at every amount. */
const faster = (time: string, setup?: (s: string) => string) => (rules: Recipe['scaling']): Recipe['scaling'] => rules.map(r => ({ ...r, time, ...(setup && { setup: setup(r.setup) }) }));
/** What was said of a cake is said of muffins. */
export const onMuffins = (t: string) => t.replace('על העוגה החמה', 'על המאפינס החמים').replace('על העוגה, מיד כשהיא יוצאת', 'על המאפינס, מיד כשהם יוצאים').replace('על העוגה הקרה', 'על המאפינס הקרים').replace('על העוגה אחרי שהתקררה לגמרי', 'על המאפינס אחרי שהתקררו לגמרי').replace(' לחלק בין התבניות.', '');
/** No tin any more: every step that spoke of one speaks of the small cups. */
const inCups = (s: Step): Step => {
  const now = (t: string) => onMuffins(t).replace(/(לרפד|לשמן) [^.]*?תבני(ת|ות)[^.]*\./, 'לשמן היטב שקעים של מאפינס.').replace(/ו?(מרפדים|משמנים) [^.]*?תבני(ת|ות)[^.]*\./, w => `${w.startsWith('ו') ? 'ו' : ''}משמנים היטב שקעים של מאפינס.`)
    .replace('ומיד לתבנית ולתנור', 'ומיד לשקעים, עד שלושה רבעים, ולתנור').replace('ושופכים מיד לתבנית', 'וממלאים מיד את השקעים עד שלושה רבעים').replace('והכול לתבנית', 'ולמלא את השקעים עד שלושה רבעים').replace('שופכים לתבנית ומיישרים', 'וממלאים את השקעים עד שלושה רבעים').replace('שופכים לתבנית', 'ממלאים את השקעים עד שלושה רבעים')
    .replace(/מחלקים לתבניות ואופים|מעבירים לתבנית, מיישרים ואופים|מעבירים לתבנית ואופים/, 'ממלאים את השקעים עד שלושה רבעים ואופים').replace(' לא פותחים את הדלת בחצי השעה הראשונה.', '').replace('מצננים רבע שעה בתבנית לפני שמוציאים', 'מצננים 5 דקות לפני שמוציאים מהשקעים');
  return { ...s, short: now(s.short), ...(s.detailed !== undefined && { detailed: now(s.detailed) }) };
};
/** A cup of a muffin tin takes about 80 grams of batter, and more of vegetables that were pressed into it. */
const cupsFor = (d: Dish, grams: number) => Math.max(6, Math.round(grams / (d.kind === 'pie' ? 100 : 80)));
/** Twelve cups in a tin, two tins in an oven. */
const tinsOf = (n: number, time: string): Recipe['scaling'] => {
  const setup = 'שקעים של מאפינס', tins = [1, 2, 3].map(t => ({ upTo: Math.min(4, Math.round(t * 13.2 / n * 100) / 100), setup: t === 1 ? `אופים בתבנית ${setup}` : `אופים ב${t === 2 ? 'שתי' : 'שלוש'} תבניות ${setup}`, time, ...(t > 1 && { note: `אם יש רק תבנית אחת, אופים בסבבים. כל סבב עוד ${time.match(/\d+(?=\D*$)/)![0]} דקות.` }) }));
  return [...tins.filter(t => t.upTo >= 0.5 && t.upTo < 4), { upTo: 4, setup: `אופים בכמה תבניות ${setup}`, time, note: 'אופים תבנית אחת או שתיים בכל פעם. זמן האפייה לא מוכפל.' }];
};
/** `grams`: other changes may have made it bigger. */
export const quick = (d: Dish, grams = weightOf(d.r)): ReturnType<Rule> => {
  const total = d.r.totalMinutes;
  const saves = (minutes: number, out: string, ...e: Array<Edit | null>) => (total - minutes >= 15 ? way(plan(`${out} ${timeText(minutes)} במקום ${d.r.totalTime}.`, ...e)) : null);
  if (d.kind === 'soup' && /שעה/.test(d.r.scaling[0]!.time)) { const at = d.at(d.get('potato') ?? d.get('carrot') ?? d.get('water')); return at ? saves(total - 35, 'אותו מרק.', { key: 'small', head: 'קוביות קטנות ומים רותחים', say: { step: at, text: 'לחתוך את הירקות לקוביות של 1 ס״מ, ולהרתיח את המים בקומקום.', first: true }, scaling: faster('25 דק׳'), minutes: total - 35, why: 'קובייה קטנה מתרככת בחצי מהזמן, והמים לא צריכים להתחמם בסיר.' }) : null; }
  if (d.kind === 'compote') { const at = d.r.steps[0]!.id; return saves(total - 25, 'אותו קומפוט, בחתיכות קטנות.', { key: 'small', head: 'קוביות קטנות', say: { step: at, text: 'לחתוך את הפרי לקוביות של 1 ס״מ.', first: true }, scaling: faster('35 דק׳'), minutes: total - 25, why: 'קובייה קטנה מתרככת מהר יותר. בודקים אחרי חצי שעה.' }); }
  if ((d.kind === 'pie' || d.kind === 'batter') && d.bake && total >= 60 && !d.all.some(i => /אטריות/.test(i.name)) && !['savta-maayan-cake', 'savta-birthday-cake'].includes(d.root)) {
    const pie = d.kind === 'pie', long = d.r.scaling.find(s => s.upTo >= 1)!.time, hour = long.includes('שעה'), cool = d.mix === 'cake', time = pie ? (hour ? '35–40 דק׳' : '20–25 דק׳') : cool ? '25–30 דק׳' : '20–25 דק׳', n = cupsFor(d, grams), rounds = Math.ceil(n / 24), less = total - (hour ? 25 : pie ? 20 : /^5/.test(long) ? 30 : 20) + (rounds - 1) * 25;
    const full = /שלושה רבעים/, tells = (of: (s: Step) => string) => d.r.steps.some(s => full.test(of(inCups(s))));
    // Where no step says that it goes into a tin, the baking says that it goes into the cups.
    const inShort = tells(s => s.short), inDetailed = tells(s => s.detailed ?? ''), start = 'בשקעים, מלאים עד שלושה רבעים. ';
    const cups = (s: Step): Step => { const t = inCups(s); return s.id !== d.bake ? t : { ...t, short: inShort ? t.short : start + t.short, ...(t.detailed !== undefined && { detailed: inDetailed ? t.detailed : start + t.detailed }) }; };
    return saves(less, pie ? 'מנות אישיות, עם יותר קרום.' : 'מאפינס במקום עוגה.', { key: 'cups', head: 'בשקעים של מאפינס', retell: cups, say: { step: d.bake, text: `בכמות הרגילה יוצאים בערך ${n}.` }, scaling: () => tinsOf(n, time), minutes: less, why: 'כמות קטנה בכל שקע נאפית הרבה יותר מהר.' });
  }
  return null;
};

export const FEEL: Partial<Record<DirectionId, Rule>> = { thick, sauce, creamy, crisp, moist, quick: d => quick(d) };
export { swap };
