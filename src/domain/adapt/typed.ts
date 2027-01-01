import type { Ingredient, Recipe, Step } from '../recipe';
import { isPotWater, type Dish, type Role } from './dish';
import type { DirectionId } from './directions';
import { item, longerIn, newStep, swap, tidy, times, work, slower, type Edit } from './edits';
import { FEEL } from './feel';
import { checked, FOOD, seasoned } from './food';
import { isFrying } from './nutrition';
import { baking } from './oven';
import { addBeside, atEnd, beside, garlic, heatInto, chili, into, lemon, plan, TASTE, way, type Rule, tart } from './taste';
import { goal, heatDose, kilos } from './dose';

/**
 * Recipes that somebody typed or brought from a link. Nobody read them for this, so what they are is told from their own words,
 * and what is not certain is not offered: `null`. `undefined` leaves it to the rule that all the dishes share.
 */
type Answer = Rule | null | undefined;
type Answers = Partial<Record<DirectionId, Answer>>;

const DIETS: DirectionId[] = ['vegetarian', 'vegan', 'nomilk', 'noeggs', 'nogluten', 'nonuts', 'nosoy', 'nococoa'];
const more = (_: Dish, i: Ingredient | undefined, a: number, b: number, why: string, first: string, second: string) => way(plan(first, times(i, a, why)), plan(second, times(i, b, why)));
/** A sauce that grew by half needs a little more time on the fire. */
const later = (d: Dish, e: Edit | null): Edit | null => (e && d.cook ? { ...e, say: { step: d.cook, text: 'לבשל עוד 5 דקות.' }, longer: 5 } : e);
/** The same dish, as if what is in that step were not there: vegetables belong in the pot, and not inside the meatballs. */
const outside = (d: Dish, step: string | undefined): Dish => { const every = (role: Role) => d.every(role).filter(i => d.at(i) !== step); return { ...d, every, get: role => every(role)[0] }; };
const ground = (d: Dish) => d.all.find(i => /טחון|טחונה/.test(i.name) && /^(בשר|הודו|עוף|פרגיות|כבש|חזה)/.test(i.name));
/** The step in which balls are made, or something is filled. */
const shaping = (d: Dish) => { const at = d.at(ground(d)), s = d.step(at); return s && /קציצות|כדורים|כדור|ממלאים|מגלגלים/.test(s.short) ? at : undefined; };
const coconut = (d: Dish) => d.all.find(i => /^(קרם|חלב) קוקוס/.test(i.name));
/** The shared rule, without some of what it would do. */
const except = (w: ReturnType<Rule>, out: (e: Edit) => boolean, instead?: (e: Edit) => Edit | null) => { const levels = w?.levels.map(l => ({ ...l, edits: l.edits.flatMap(e => { const now = out(e) ? instead?.(e) : e; return now ? [now] : []; }) })) ?? []; return w && levels.every(l => l.edits.length) ? { ...w, levels } : null; };
const says = (s: Step | undefined, re: RegExp) => Boolean(s && re.test(`${s.verb} ${s.short}`));
const blended = (d: Dish) => d.r.steps.some(s => says(s, /בלנדר|טוחנים|לטחון|מעבד מזון/));
const bones = (d: Dish) => d.all.some(i => /^(עוף|שוק|כרע|כנפ|צוואר|עצמות|גרון)/.test(i.name) && !/טחון|מפורק|חזה|פרגי/.test(i.name)) || d.all.some(i => /עצם|עצמות/.test(i.name));
/** What would no longer be good after five more minutes on the fire. */
const delicate = (d: Dish) => { const i = d.get('egg') ?? d.get('fish'), at = d.at(i); return Boolean(at && d.r.steps.findIndex(s => s.id === at) >= d.r.steps.findIndex(s => s.id === d.cook) - 1); };
const overnight = (d: Dish) => d.r.totalMinutes >= 360 && d.kind === 'stew';
/** "אופים 45 דקות" is written in words, and would stand beside another time. */
const timed = (d: Dish) => d.r.steps.some(s => s.time?.includes('{time}') || s.short.includes('{time}'));

/* ---------- dishes of their own ---------- */

const wedges = (d: Dish, out: string, why: string, n: number) => way(plan(out, newStep('wedges', d.last, { verb: 'מגישים', short: 'חם, עם {xwedges} לסחיטה.', detailed: 'חם, עם {xwedges} לסחיטה מעל, ממש לפני שאוכלים.', doneWhen: 'על כל צלחת יש פלח לימון.' }, why, { items: [item('wedges', 'לימונים בפלחים', n, 'piece', { singular: 'לימון בפלחים' })] })));

const breaded = (d: Dish): Answers => {
  const crumbs = d.all.find(i => /פירורי|פנקו|קורנפלקס|ציפוי/.test(i.name)) ?? d.get('flour'), at = d.at(crumbs), main = d.get('meat') ?? d.get('fish') ?? d.get('eggplant') ?? d.get('zucchini'), p = d.portions;
  const fry = d.all.find(isFrying) ?? d.all.filter(i => /^שמן/.test(i.name)).at(-1), fryAt = d.at(fry), s = d.step(fryAt), alone = s && !fry?.name.includes('לאפייה') && [...s.short.matchAll(/\{([a-z0-9]+)[}:?]/g)].every(m => m[1] === fry?.id);
  const inside = 'בתוך הציפוי, כדי שכל ביס יקבל אותו דבר.', rounds = work('hotoil', 'פחות יחידות בכל סבב', fryAt, 'לטגן מעט בכל סבב, ולחכות דקה בין הסבבים, שהשמן יחזור לחום.', 'שמן שהתקרר מרכך במקום להפריך.');
  const oven = (): Edit | null => {
    if (!fry || !s || !alone || s.id === at || !says(s, /מטגנים|לטגן/) || !main) return null;
    const time = d.get('meat') ? '18–20 דק׳' : '15–18 דק׳';
    const told: Step = { id: s.id, verb: 'אופים', time: '{time}', short: `על נייר אפייה, אחרי שמברישים משני הצדדים ב-{${fry.id}}. 200°, {time}. להפוך באמצע.`, detailed: `בתנור שהתחמם מראש ל-200 מעלות. מסדרים בשכבה אחת על נייר אפייה, מברישים משני הצדדים ב-{${fry.id}}, אופים {time} והופכים באמצע.`, doneWhen: 'הציפוי זהוב, והפנים מבושל לגמרי.' };
    return { key: 'oven', head: 'בתנור, במקום בשמן', why: 'בטיגון הציפוי סופג שמן. בתנור מספיק להבריש, והקרום יוצא מעט פחות פריך.', swap: { id: fry.id, item: { ...item('brush', 'שמן להברשה', Math.max(2, p / 2), 'tbsp'), id: fry.id } }, redo: [told],
      ...baking(d, s.id, 200, time), scaling: () => [{ upTo: 1.1, setup: 'אופים בתבנית תנור, על נייר אפייה', time }, { upTo: 4, setup: 'אופים ב-{n} תבניות תנור', time, note: 'אופים תבנית אחת או שתיים בכל פעם. זמן האפייה לא מוכפל.' }] satisfies Recipe['scaling'] };
  };
  const spices = d.all.filter(i => /^(פפריקה(?! חריפה)|כורכום|כמון|אבקת שום|אורגנו|זעתר|שומשום)/.test(i.name)), powder = (n: number) => !d.all.some(i => /^אבקת שום/.test(i.name)) && into(d, at, item('garlicpowder', 'אבקת שום', n, 'tsp'), 'לציפוי גם @.', 'שום טרי נשרף בטיגון. אבקה לא.');
  return {
    hot: () => { const [a, b] = goal(d, heatDose(d)) as [number, number], put = (i: Ingredient) => into(d, at, i, 'לציפוי גם @.', inside); return way(plan('חמימות ברורה בציפוי.', ...heatInto(d, a, put)), plan('ציפוי חריף. לילדים עדיף ״קצת״.', ...heatInto(d, b, put))); },
    sour: d.dairy ? null : () => wedges(d, 'כל אחד סוחט לעצמו, והציפוי נשאר פריך.', 'מיץ בתוך הציפוי היה מרכך אותו.', p / 4),
    strong: () => way(plan('יותר טעם בציפוי.', powder(p / 4), ...spices.map(i => times(i, 1.6, inside))), plan('ציפוי עם אופי.', powder(p / 2), ...spices.map(i => times(i, 2.5, inside)))),
    protein: main && (d.get('meat') || d.get('fish')) ? () => way(plan('עוד מנה לחלוקה.', times(main, 1.25, 'הציפוי מספיק. אם הפירורים נגמרים, מוסיפים מעט.'))) : null,
    fat: () => way(plan('אותו טיגון, עם פחות שמן בפנים.', s && says(s, /מטגנים|לטגן/) && work('drain', 'שמן חם באמת, ומיד לנייר סופג', fryAt, 'השמן צריך להיות חם: פירור שנזרק פנימה מבעבע מיד. להעביר ישר לנייר סופג.', 'בשמן פושר הציפוי סופג. ככה נספג הרבה פחות.')), plan('ציפוי דק ואפוי. אחר מטיגון, וקל בהרבה.', oven())),
    crisp: fry && says(s, /מטגנים|לטגן/) ? () => way(plan('ציפוי פריך יותר.', rounds), plan('פריך מאוד. לאכול מיד.', crumbs && /^פירורי לחם/.test(crumbs.name) ? swap(crumbs, { ...item('panko', 'פירורי פנקו', crumbs.amount, crumbs.unit), amount: crumbs.amount }, 'פירורים גדולים ויבשים. זה הציפוי הכי פריך.') : null, at !== fryAt && slower(work('rest', 'לנוח 10 דקות לפני הטיגון', at, 'להניח ל-10 דקות לפני הטיגון.', 'הציפוי נדבק, ולא נופל.'), 10), rounds)) : null,
    sugar: undefined, nogluten: undefined, noeggs: undefined, nomilk: undefined, nonuts: undefined, nosoy: undefined,
  };
};

const burger = (d: Dish): Answers => {
  const cook = d.step(d.cook), meat = ground(d), at = d.at(meat), kg = meat ? (meat.unit === 'gram' ? meat.amount : 800) / 1000 : 0.8, p = d.portions, inside = 'בתוך הבשר, אז כל ביס מקבל אותו דבר.';
  const paprika = d.get('paprika'), sweet = (n: number) => (paprika ? times(paprika, 1 + n, inside) : into(d, at, item('paprika', 'פפריקה מתוקה', n * kg * 3, 'tsp'), 'לתערובת גם @.', 'נותנת צבע ועומק, בלי חריפות.'));
  // Raw meat inside must be done too, so the minutes are in the step and not only in the reason.
  const minute = cook && /מכל צד/.test(cook.short) ? longerIn(cook, 1) : null, thicker = (e: Edit | null): Edit | null => !e || !cook ? null : (minute?.retell ? { ...e, retell: minute.retell } : { ...e, say: { step: cook.id, text: 'הבשר עבה יותר, אז עוד דקה מכל צד.' } });
  // A pita that is filled and grilled is served as it is: nothing is laid in it after that.
  const stuffed = d.last === d.cook;
  return {
    hot: () => { const put = (i: Ingredient) => into(d, at, i, 'לתערובת גם @.', inside), [a, b] = heatDose(d); return way(plan('חמימות ברורה אחרי הביס.', ...heatInto(d, kg * a, put)), plan('חריף, ועדיין מרגישים את הבשר.', ...heatInto(d, kg * b, put))); },
    sour: () => stuffed ? wedges(d, 'כל אחד סוחט לעצמו, והבשר נשאר עסיסי.', 'חומץ בתוך הבשר היה מייבש אותו.', p / 4) : way(plan('חמצמצות בלחמנייה, והבשר נשאר עסיסי.', into(d, d.last, item('pickles', 'מלפפונים חמוצים פרוסים', p / 2, 'piece', { singular: 'מלפפון חמוץ פרוס' }), 'ובנוסף @.', 'חומץ בתוך הבשר היה מייבש אותו.'))),
    strong: () => way(plan('יותר טעם בבשר.', d.get('garlic') ? times(d.get('garlic'), 1.6, inside) : into(d, at, garlic(kg * 2), 'לתערובת גם @.', inside)), plan('בשר מתובל ונוכח.', d.get('garlic') ? times(d.get('garlic'), 2.5, inside) : into(d, at, garlic(kg * 4), 'לתערובת גם @.', inside), sweet(1))),
    protein: () => way(plan(stuffed ? 'שכבת בשר עבה יותר.' : 'קציצה גדולה יותר.', thicker(times(meat, 1.25, 'עבה יותר, אז עוד דקה מכל צד.')), ...(meat ? seasoned(d, meat, 1.25) : []))),
    veg: () => stuffed ? null : way(plan('פריכות ורעננות בכל ביס.', into(d, d.last, item('lettuce', 'עלי חסה', p, 'piece', { singular: 'עלה חסה' }), 'ובנוסף @.', 'נכנסת רק בסוף, כדי שלא תתרכך.')), d.get('tomato') ? plan('לחמנייה עמוסה בירק.', into(d, d.last, item('lettuce', 'עלי חסה', p * 1.5, 'piece', { singular: 'עלה חסה' }), 'ובנוסף @.', 'נכנסת רק בסוף, כדי שלא תתרכך.'), times(d.get('tomato'), 1.5, 'פרוסות עבות יותר.')) : null),
    moist: undefined, nogluten: undefined, noeggs: undefined, nosoy: undefined, nomilk: undefined,
  };
};

const pancake = (d: Dish): Answers => {
  const sugar = d.get('sugar'), wet = d.at(d.all.find(i => /^(חלב|ביצ|יוגורט|לבן|מים)/.test(i.name))), dry = d.at(d.get('flour') ?? sugar), vanilla = d.get('vanilla'), v = vanilla ? times(vanilla, 1.5, 'נותן ריח מתוק בלי עוד סוכר.') : into(d, wet, item('vanilla', 'תמצית וניל', 1, 'tsp'), 'ובנוסף @.', 'נותנת ריח מתוק בלי עוד סוכר.');
  return {
    sweet: () => more(d, sugar, 1.35, 1.8, 'יותר סוכר משחים מהר יותר, אז על אש מעט נמוכה.', 'מתוק יותר גם בלי תוספות.', 'מתוק ממש. אולי כבר לא צריך סירופ.'),
    // Vanilla belongs where there is sugar, and not beside feta.
    strong: !sugar || sugar.unit === 'tsp' || sugar.unit === 'pinch' || d.all.some(i => /^(בצל|שום|קישוא|פלפל|עשבי|פטרוזיל|שמיר|תרד|תירס|בולגרית|פטה|גבינת (פטה|עיזים|עזים)|גבינה (בולגרית|צהובה|מלוחה))/.test(i.name)) ? null : () => { const w = way(plan('ריח של וניל.', v), d.all.some(i => /קינמון/.test(i.name)) ? null : plan('וניל וקינמון בכל ביס.', v, into(d, dry, item('cinnamon', 'קינמון', 1, 'tsp'), 'ובנוסף @.', 'חמימות עדינה, שהולכת עם כל תוספת מתוקה.'))); return w && { ...w, name: 'יותר טעם וריח', said: 'יותר טעם וריח' }; },
    sugar: undefined, nomilk: undefined, nogluten: undefined, nonuts: undefined, nococoa: undefined,
  };
};

/** The fattest cheese is the one to take from, and not the first that is written. */
function lessCheese(d: Dish) {
  const i = d.all.find(x => /^(גבינה צהובה|גבינת? .*(28|3\d)%|פרמזן|קשקבל|גאודה|אמנטל|צ׳דר|מוצרלה)/.test(x.name)) ?? d.get('cheese') ?? d.all.find(x => /^שמנת/.test(x.name)) ?? d.get('mayo');
  return more(d, i, 0.75, 0.5, 'שכבה דקה עדיין נותנת טעם.', 'כמעט לא מרגישים הבדל.', 'קל יותר, ומעט פחות עשיר.');
}

const quiche = (d: Dish): Answers => {
  // Eggs of the filling, and not the one that is in the dough.
  const eggs = d.every('egg').filter(i => { const s = d.step(d.at(i)); return s && !/בצק|מרדדים/.test(s.short); }).sort((a, b) => b.amount - a.amount)[0];
  return {
    ...Object.fromEntries((['hot', 'strong', 'creamy', 'veg', 'mild', 'sweet', 'sugar', 'crisp'] as const).map(id => [id, () => (TASTE[id] ?? FOOD[id] ?? FEEL[id])!({ ...d, kind: 'pie' })])),
    fat: () => { const w = lessCheese(d), cream = d.all.find(i => /^שמנת מתוקה/.test(i.name)), at = d.at(cream), to = cream && tidy(cream, cream.amount / 2), l = w?.levels[1]; if (!w || !l || !cream || !at || !to) return w; const milk: Edit = { key: 'creammilk', set: { id: cream.id, to }, items: [item('milk', 'חלב', cream.amount - to, cream.unit)], near: cream.id, say: { step: at, text: 'ובנוסף {xmilk}.' }, why: 'חלב במקום חצי מהשמנת. הביצים עדיין מייצבות את המילוי.' }; return { ...w, levels: [w.levels[0]!, { ...l, edits: [...l.edits, milk] }] }; }, protein: eggs ? () => way(plan('מילוי יציב ומשביע יותר.', checked(d, times(eggs, 1.34, 'במילוי בלבד. יותר ביצים צריכות עוד כמה דקות.')), d.dairy && !d.meat && !d.all.some(i => /קוטג/.test(i.name)) ? into(d, d.at(eggs), item('cottage', 'גבינת קוטג׳', 150, 'gram', { short: 'קוטג׳' }), 'ובנוסף @.', 'הרבה חלבון ומעט שומן, והמילוי נשאר רך.') : null)) : null,
  };
};

const baked = (d: Dish): Answers => {
  const red = d.get('crushed') ?? d.get('paste') ?? d.get('tomato'), meat = d.get('meat'), greens = d.all.filter(i => /^(תרד|פטריות|קישוא|חציל|ברוקולי|גזר|גמב|בטט)/.test(i.name)), cheese = d.every('cheese').concat(d.all.filter(i => /^(פרמזן|מוצרלה)/.test(i.name))).filter((i, k, a) => a.indexOf(i) === k);
  const cream = d.all.find(i => /^שמנת/.test(i.name)), fried = says(d.step(d.at(d.get('onion'))), /מטגנים/), oil = d.get('oil'), inSauce = 'בתוך הרוטב, כדי שכל ביס יקבל אותו דבר.', oregano = d.all.find(i => /^אורגנו/.test(i.name)), herb = (n: number) => (oregano ? times(oregano, 1 + n, inSauce) : addBeside(d, item('oregano', 'אורגנו יבש', kilos(d) * 1.8 * n, 'tsp'), ['crushed', 'paste', 'tomato'], inSauce));
  return {
    hot: red ? () => way(plan('רוטב עם עקצוץ קל.', addBeside(d, chili(kilos(d) * 0.55), ['crushed', 'paste', 'tomato'], inSauce)), plan('חריפות ברורה בכל שכבה.', addBeside(d, chili(kilos(d) * 1.2), ['crushed', 'paste', 'tomato'], inSauce))) : null,
    strong: red ? () => way(plan('רוטב עם יותר ריח.', herb(0.5)), plan('רוטב חזק, עם שום ואורגנו.', herb(1), d.get('garlic') ? times(d.get('garlic'), 2, inSauce) : addBeside(d, garlic(kilos(d) * 2.2), ['crushed', 'paste', 'tomato'], 'נאפה עם הרוטב ומתעדן.'))) : null,
    veg: greens.length ? () => way(plan('עוד ירק בכל שכבה.', ...greens.slice(0, 2).map(i => times(i, 1.25, 'אותה הכנה, ויותר ממנו.'))), plan('הרבה ירק בכל ביס.', ...greens.slice(0, 2).map(i => times(i, 1.6, 'אותה הכנה. לסחוט היטב, כדי שלא יצא מימי.')))) : fried ? () => FOOD.veg!({ ...d, kind: 'pasta' }) : null,
    protein: () => { const i = meat ?? [...cheese].sort((a, b) => b.amount - a.amount)[0]; return more(d, i, 1.25, 1.5, meat ? 'אותו רוטב, ויותר בשר.' : 'שכבה עבה יותר.', 'משביע יותר.', 'משביע מאוד.'); },
    fat: () => way(plan('כמעט לא מרגישים הבדל.', ...cheese.map(i => times(i, 0.8, 'שכבה דקה עדיין נמסה יפה.')), times(cream, 0.8, 'הרוטב עדיין קרמי.'), oil?.unit === 'tbsp' && oil.amount >= 2 && times(oil, 0.67, 'מספיק כדי לטגן, ולא מרגישים הבדל.')), plan('מנה קלה יותר, ומעט פחות עשירה.', ...cheese.map(i => times(i, 0.65, 'שכבה דקה עדיין נמסה יפה.')), times(cream, 0.6, 'הרוטב עדיין קרמי.'), oil?.unit === 'tbsp' && oil.amount >= 3 && times(oil, 0.4, 'בסיר או במחבת שלא נדבקים.'))),
    sauce: d.get('crushed') ? () => more(d, d.get('crushed'), 1.25, 1.5, 'הבצק שותה נוזלים בתנור.', 'עסיסי יותר בין השכבות.', 'הרבה רוטב. לתת לנוח 10 דקות לפני שחותכים.') : null,
    creamy: cream && !d.meat ? () => more(d, cream, 1.25, 1.6, 'יותר שמנת, ואותו זמן אפייה.', 'עשיר יותר.', 'קרמי מאוד.') : null,
    sugar: undefined, nogluten: undefined, nonuts: undefined, vegetarian: undefined,
  };
};

const puree = (d: Dish): Answers => {
  const potato = d.get('potato') ?? d.all.find(i => /^(בטט|כרובית|דלעת)/.test(i.name)), at = d.at(potato), butter = d.get('butter') ?? d.get('oil'), milk = d.all.find(i => /^(חלב|שמנת|משקה)/.test(i.name)), why = 'מתרכך במים ונמעך עם הכול, אז הטעם עדין.', g = (n: number) => (d.get('garlic') ? times(d.get('garlic'), n, 'יותר שום, ויותר אופי.') : into(d, at, item('garlic', 'שום קלוף, שלם', n, 'clove', { short: 'שום' }), 'לאותו סיר גם @.', why));
  return {
    strong: says(d.step(at), /מבשלים/) ? () => way(plan('פירה עם ריח עדין של שום.', g(d.get('garlic') ? 1.6 : kilos(d) * 4)), plan('פירה שום.', g(d.get('garlic') ? 2.5 : kilos(d) * 8))) : null,
    creamy: milk ? () => way(plan('רך ואוורירי יותר.', times(milk, 1.25, 'מוסיפים חם ובהדרגה, עד המרקם שאוהבים.')), plan('פירה חלק ועשיר.', times(milk, 1.5, 'מוסיפים חם ובהדרגה, עד המרקם שאוהבים.'), times(d.get('butter'), 1.25, 'נותנת עושר וברק.'))) : null,
    fat: butter ? () => way(plan('כמעט לא מרגישים הבדל.', times(butter, 0.67, 'מספיק לטעם.')), plan('פירה קל. כדאי לתבל בנדיבות.', times(butter, 0.4, 'מספיק לטעם.'), times(milk, 1.25, 'שומר על הרכות.'))) : null,
    thick: milk ? () => way(plan('פירה שעומד בצלחת.', times(milk, 0.67, 'פחות נוזל, ומרקם יציב יותר.'))) : null,
    nomilk: undefined,
  };
};

const drink = (d: Dish): Answers => ({
  sweet: () => more(d, d.get('sugar'), 1.25, 1.5, 'טועמים בסוף. קור מחליש מתיקות.', 'מתוק יותר.', 'מתוק ממש.'),
  sour: d.get('lemon') ? () => more(d, d.get('lemon'), 1.25, 1.5, 'אותה חמיצות של המתכון, רק יותר ממנה.', 'חמצמץ ומרענן יותר.', 'חמוץ ממש.') : null,
  sugar: undefined, nomilk: undefined, nonuts: undefined,
});

const OWN_KINDS: Partial<Record<Dish['kind'], (d: Dish) => Answers>> = { breaded, burger, pancake, quiche, baked, puree, drink };

/* ---------- what all the dishes share, where a typed recipe needs more care ---------- */

/** Vegetables that lie around something that is baked. */
function around(d: Dish): Answer {
  const s = d.bake ?? d.cook, k = d.r.steps.findIndex(x => x.id === s), prev = d.r.steps[Math.max(0, k - 1)], under = k > 1 && says(prev, /מכסים|לכסות|מכוסה/), at = s && (under ? d.r.steps[k - 2]! : prev!).id, long = d.r.totalMinutes >= 55, p = d.portions;
  // Nothing lies around a pot, or around what is baked in foil.
  if (!at || !s || !d.r.steps.some(x => /תבנית|תבניות|מגש/.test(x.detailed ?? x.short))) return null;
  const what = (n: number) => (long ? item('carrots', 'גזרים במקלות', n * p / 2, 'piece', { singular: 'גזר במקלות', short: 'גזרים', shortSingular: 'גזר' }) : item('cherry', 'עגבניות שרי', n * p / 4, 'cup'));
  const put = (n: number) => { const i = what(n); return newStep('around', at, under ? { verb: 'מפזרים', short: `{${i.id}} בתבנית, בשכבה אחת.`, detailed: `{${i.id}} בכל התבנית, בשכבה אחת, לפני שמכסים.`, doneWhen: 'הירק מפוזר בכל התבנית.' } : { verb: 'מפזרים', short: `{${i.id}} מסביב, בשכבה אחת.`, detailed: `{${i.id}} מסביב, בשכבה אחת, ומערבבים אותם במעט מהרוטב או השמן שבתבנית.`, doneWhen: 'הירק מסביב ולא מתחת.' }, long ? 'מתרככים באותו זמן, וסופגים את הרוטב.' : 'מתרככות בדיוק בזמן הזה, ומוסיפות עסיסיות.', { items: [i] }); };
  return () => way(plan('תוספת ירק באותה תבנית.', put(1)), plan('ארוחה שלמה בתבנית אחת.', put(2)));
}

const SHARED: Partial<Record<DirectionId, (d: Dish) => Answer>> = {
  hot: d => { if (!overnight(d) || d.every('hot').length) return undefined; const [a, b] = goal(d, heatDose(d)) as [number, number], put = (n: number) => addBeside(d, chili(n), ['paprika', 'pepper', 'salt'], 'בבישול ארוך החריפות לא נעלמת. היא מתפזרת בכל הסיר, ולכן צריך מספיק ממנה.'); return () => way(plan('חריפות עדינה, שמתפזרת לאורך הלילה.', put(a)), plan('חריף ברור.', put(b))); },
  sour: d => {
    if (overnight(d)) return null;
    const acid = d.get('lemon') ?? d.get('vinegar');
    if (acid) return undefined;
    const [some, much] = tart(d);
    if (coconut(d) && d.kind === 'stew') return () => way(plan('חמצמץ בעדינות.', atEnd(d, lemon(some), 'בסוף. חמיצות מאזנת את הקוקוס.', 0)), plan('חמצמצות ברורה.', much && atEnd(d, lemon(much), 'בסוף. חמיצות מאזנת את הקוקוס.', 0)));
    // Eggs that are not in a sauce have nowhere to be sour in.
    if (d.get('egg') && ['pan', 'eggs'].includes(d.kind) && !d.get('crushed') && !(d.get('tomato') && d.get('tomato')!.amount >= 3)) return null;
    if (d.kind === 'rice') return () => way(plan('רענן יותר, טוב ליד דג.', atEnd(d, lemon(some), 'בסוף, כדי שהטעם יישאר רענן.', 0)), plan('חמצמצות ברורה.', much && atEnd(d, lemon(much), 'בסוף, כדי שהטעם יישאר רענן.', 0)));
    if (['stew', 'pan', 'eggs'].includes(d.kind) && delicate(d)) { const put = (n: number) => addBeside(d, lemon(n), ['crushed', 'tomato', 'paste'], 'עם הרוטב ולא בסוף, כדי לא לבשל את השאר יותר מדי.'); return () => way(plan('חמצמץ בעדינות.', put(some)), plan('חמצמצות ברורה.', much && put(much))); }
    return undefined;
  },
  sweet: d => (d.kind === 'bread' && !/חלה|חלות/.test(d.r.title) ? () => more(d, d.get('sugar'), 1.5, 2, 'יותר מזה היה מאט את השמרים.', 'בצק מתקתק.', 'מתוק ממש. בודקים את הצבע כמה דקות קודם.') : undefined),
  // Half of the rice with all of its water is porridge.
  light: d => (d.kind === 'rice' || (d.all.some(i => /^(אורז|בורגול|קוסקוס|פתיתים|קינואה)/.test(i.name)) && d.kind !== 'soup') || (d.kind === 'tray' && !d.get('meat') && !d.get('fish')) ? null : undefined),
  protein: d => {
    if (d.kind === 'soup' && d.all.some(i => /שלם|שלמה/.test(i.name) && /^(עוף|הודו)/.test(i.name))) return null;
    const own = d.kind === 'salad' && (d.get('tuna') ?? d.get('meat') ?? d.get('fish') ?? d.all.find(i => /^(ביצים קשות|טונה)/.test(i.name)));
    return own ? () => more(d, own, 1.34, 1.67, 'אותו תיבול, ויותר ממנו.', 'סלט משביע יותר.', 'סלט שהוא ארוחה.') : undefined;
  },
  veg: d => {
    if (overnight(d)) return null;
    if (d.kind === 'soup' && d.meat) { const own = d.all.filter(i => (['carrot', 'celery', 'zucchini'] as const).some(r => d.every(r).includes(i))); return own.length ? () => way(plan('עוד ירק בכל קערה.', ...own.slice(0, 2).map(i => times(i, 1.25, 'אותו חיתוך ואותו זמן.'))), plan('מרק עמוס בירקות.', ...own.map(i => times(i, 1.5, 'אותו חיתוך ואותו זמן. צריך סיר גדול.')))) : null; }
    if (d.kind === 'tray' && !d.all.some(i => /^(תפוח.? אדמה|בטט|גזר|גמב|קישוא|כרובית|ברוקולי|חציל|עגבני|פלפל(?! שחור)|פטריות|שומר|דלעת)/.test(i.name))) return around(d);
    const s = shaping(d), out = s ? outside(d, s) : d;
    return s && !beside(out, ['carrot', 'onion', 'gamba', 'garlic', 'tomato', 'paste']) ? null : s ? () => FOOD.veg!(out) : undefined;
  },
  sauce: d => {
    const milk = coconut(d), water = d.get('water'), soy = d.get('soy');
    if (milk && d.kind === 'stew') return () => way(plan('יותר רוטב לאורז.', times(milk, 1.25, 'הקוקוס הוא הרוטב עצמו.')), plan('שוחה ברוטב.', times(milk, 1.5, 'הקוקוס הוא הרוטב עצמו.'), times(water, 1.5, 'אותו זמן בישול.'), times(d.get('salt'), 1.25, 'לפי כמות הנוזלים. טועמים לפני הסוף.')));
    if (d.kind === 'pan' && soy) { const thin = (n: number) => into(d, d.at(soy), item('saucewater', 'מים לרוטב', n, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', 'יותר רוטב, בלי יותר מליחות.'); return () => way(plan('יותר רוטב לאורז.', times(soy, 1.25, 'טועמים לפני שמוסיפים מלח.'), thin(d.portions * 0.75)), plan('הרבה רוטב.', times(soy, 1.25, 'יותר מזה, והמנה רק מלוחה.'), times(d.get('sugar'), 1.25, 'שומר על האיזון מול הסויה.'), thin(d.portions * 1.5))); }
    const red = d.get('crushed') ?? d.get('tomato');
    if (['stew', 'pan', 'pasta'].includes(d.kind) && d.r.parts.every(p => !/רוטב/.test(p.name)) && !(d.kind === 'stew' && d.get('water'))) {
      const wet = red && (red.unit !== 'piece' || red.amount >= 3) ? red : d.kind === 'pasta' ? d.all.find(i => /^שמנת/.test(i.name)) : undefined;
      return wet ? () => way(plan('יותר רוטב לנגב עם לחם.', times(wet, 1.25, 'זה הרוטב עצמו. אותו זמן בישול.')), plan('הרבה רוטב.', later(d, times(wet, 1.5, 'זה הרוטב עצמו. הוא צריך עוד 5 דקות.')), times(d.get('paste'), 1.5, 'כדי שהרוטב לא ייצא מימי.'), times(d.get('salt'), 1.25, 'לפי כמות הרוטב. טועמים לפני הסוף.'))) : null;
    }
    const s = shaping(d);
    return s ? () => FEEL.sauce!(outside(d, s)) : undefined;
  },
  thick: d => {
    if (overnight(d)) return null;
    const water = d.all.find(isPotWater);
    if (d.kind === 'soup' && blended(d)) return () => more(d, water, 0.85, 0.7, 'פחות מים, ויותר טעם.', 'מרק סמיך יותר.', 'סמיך וקטיפתי.');
    if (d.kind === 'soup' && (bones(d) || d.meat)) return null;
    if (d.kind === 'stew' && (delicate(d) || d.all.some(i => /^(קוסקוס|אורז|בורגול|פתיתים|קינואה)/.test(i.name)) && !shaping(d))) return null;
    return undefined;
  },
  creamy: d => {
    if (d.kind !== 'soup' || !blended(d)) return undefined;
    const cream = d.all.find(i => /^(שמנת|קרם קוקוס|חלב קוקוס)/.test(i.name));
    return cream ? () => more(d, cream, 1.25, 1.6, 'נותנת עושר, בלי לשנות את הטעם.', 'מרק קרמי יותר.', 'מרק קרמי ועשיר.') : null;
  },
  crisp: d => {
    if (d.kind !== 'fried' || !d.get('potato')) return undefined;
    const p = d.at(d.get('potato')), dry = d.at(d.get('flour') ?? d.get('egg') ?? d.get('salt'));
    // The starch goes in after the potatoes were squeezed, and not into their water.
    return dry === p ? undefined : () => { const w = FEEL.crisp!(d); return w && { ...w, levels: w.levels.map(l => ({ ...l, edits: l.edits.map(e => (e.items?.some(i => i.id === 'xstarch') && dry ? { ...e, say: { step: dry, text: e.say!.text } } : e)) })) }; };
  },
  moist: d => (/בראוני/.test(d.r.title) && d.bake ? () => way(plan('רך ולח באמצע.', work('shorter', '3 דקות פחות בתנור', d.bake, 'להוציא 3 דקות קודם, כשהמרכז עדיין רך.', 'בראוניז ממשיכים להתייצב גם מחוץ לתנור.'))) : undefined),
  quick: d => (timed(d) ? undefined : null),
  strong: d => {
    const sugar = d.get('sugar'), pepper = d.get('pepper');
    // Garlic does not belong in a kugel that is sweet.
    if (d.kind === 'pie' && sugar && (sugar.unit === 'cup' || sugar.amount >= 3)) return pepper ? () => more(d, pepper, 1.5, 2, 'הפלפל מאזן את המתיקות.', 'יותר אופי.', 'מתוק ופלפלי.') : null;
    if (d.kind === 'stew' && d.meat) return () => except(TASTE.strong!(d), e => (/^addxpaste/.test(e.key) && Boolean(d.get('crushed') || coconut(d) || shaping(d))) || (/^addxbay/.test(e.key) && Boolean(coconut(d))));
    // Crushed garlic is burnt long before a potato is done.
    if (d.kind === 'tray' && !d.get('water') && !d.get('fish')) return () => except(TASTE.strong!(d), e => e.key === 'addxgarlic', e => { const at = e.say!.step, n = e.items![0]!.amount; if (says(d.step(at), /מטגנים|לטגן|מבשלים|מאדים/)) return { ...e, items: [garlic(n / 2)] }; return into(d, at, item('garlic', 'שיני שום שלמות, בקליפה', n * 1.2, 'piece', { singular: 'שן שום שלמה, בקליפה', short: 'שיני שום בקליפה', shortSingular: 'שן שום בקליפה' }), 'ובנוסף @.', 'בקליפה הן לא נשרפות. יוצאות רכות ומתוקות, ואפשר למרוח אותן.'); });
    return undefined;
  },
  fat: d => (d.kind === 'pie' && d.all.filter(i => /^(גבינ|קוטג|ריקוטה|מוצרלה|פרמזן)/.test(i.name)).length > 1 ? () => lessCheese(d) : undefined),
};

/** What a typed recipe answers to a direction. */
export function typedRule(d: Dish, id: DirectionId): Answer {
  if (!d.typed) return undefined;
  const own = OWN_KINDS[d.kind]?.(d);
  if (own) return id in own || DIETS.includes(id) ? own[id] : null;
  return SHARED[id]?.(d);
}

