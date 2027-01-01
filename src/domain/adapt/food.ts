import type { Ingredient, Recipe, Step } from '../recipe';
import { PASTA, type Dish } from './dish';
import type { DirectionId } from './directions';
import { add, changed, gentle, item, newStep, set, swap, tidy, times, work, type Edit } from './edits';
import { gramsOf, isFrying, portionOf } from './nutrition';
import { baking } from './oven';
import { greens, PAN_WATER } from './mixes';
import { addBeside, beside, into, plan, spoonsOf, way, type Rule } from './taste';

const inPot = ['stew', 'soup', 'pan', 'rice', 'pasta', 'eggs', 'tray'];
/** Less oil, and never less than what an onion needs. */
const lessOil = (d: Dish, f: number, why: string) => { const oil = d.all.find(i => /^שמן/.test(i.name) && !isFrying(i) && !/בישול|תבלינים|לרוטב/.test(i.name)), least = oil?.unit === 'tbsp' ? 1 : 0; if (!oil) return null; const to = changed(oil, f); return to && to >= least ? times(oil, f, why) : null; };

/* ---------- from deep oil to the oven ---------- */

/** Balls and patties are baked with a little oil. It is another crust, and that is said. */
export function toOven(d: Dish): Edit | null {
  const fry = d.all.find(isFrying), at = fry && d.at(fry), s = d.step(at);
  if (!fry || !s || d.kind !== 'fried') return null;
  // Raw potato browns only in a very hot oven, and is done sooner.
  const potato = Boolean(d.get('potato')) && !d.meat && !d.get('fish') && !d.mix, flat = /לביבות/.test(`${d.r.title} ${s.short}`) ? 'לביבות' : /קציצות/.test(`${d.r.title} ${s.short}`) ? 'קציצות' : null, degrees = potato ? 220 : 200, minutes = flat && !potato ? '25–30' : '20–25';
  const told: Step = { id: s.id, verb: 'אופים', time: '{time}', short: `${flat ? `${flat} על נייר אפייה, מוברשות` : 'כדורים על נייר אפייה, מוברשים'} ב-{${fry.id}}. ${degrees}°, {time}. להפוך באמצע.`, detailed: `בתנור שהתחמם מראש ל-${degrees} מעלות. מסדרים ${flat ? `${flat} שטוחות` : 'כדורים מעט שטוחים'} על נייר אפייה, עם רווח ביניה${flat ? 'ן' : 'ם'}, ומברישים מכל הצדדים ב-{${fry.id}}. אופים {time} והופכים באמצע.`, doneWhen: 'שחום מבחוץ משני הצדדים, ומבושל לגמרי באמצע.' };
  const n = Math.max(2, Math.round(d.grams / 350));
  return {
    key: 'oven', head: 'בתנור, במקום בשמן', why: `${degrees} מעלות, ${minutes.replace('–', ' עד ')} דקות. בטיגון נספג שמן; בתנור מספיק להבריש, והקרום יוצא דק ופחות פריך.`, ...baking(d, s.id, degrees, `${minutes} דק׳`),
    swap: { id: fry.id, item: { ...item('brush', 'שמן להברשה', n, 'tbsp'), id: fry.id } }, redo: [told],
    scaling: () => [{ upTo: 1.1, setup: 'אופים בתבנית תנור, על נייר אפייה', time: `${minutes} דק׳` }, { upTo: 4, setup: 'אופים ב-{n} תבניות תנור', time: `${minutes} דק׳`, note: 'אופים תבנית אחת או שתיים בכל פעם. זמן האפייה לא מוכפל.' }] satisfies Recipe['scaling'],
  };
}

/* ---------- fat ---------- */

/** Part of the coconut cream becomes water: the taste stays, and the fat does not. */
const lessCoconut = (d: Dish, level: 1 | 2): Edit | null => {
  const c = d.all.find(i => /^(קרם|חלב) קוקוס/.test(i.name)), at = d.at(c), to = c && (level === 1 ? changed(c, 0.67) : changed(c, 0.5)), cup = c?.unit === 'ml' ? 240 : 1;
  return c && at && to ? { key: 'cocowater', set: { id: c.id, to }, items: [item('cocowater', 'מים במקום חלק מהקרם', (c.amount - to) / cup, 'cup', { short: 'מים' })], near: c.id, say: { step: at, text: 'ובנוסף {xcocowater}.' }, why: 'הטעם של הקוקוס נשאר, וחלק מהשומן יורד.' } : null;
};
const skinless = (d: Dish): Edit | null => { const i = d.all.find(x => /^שוקי/.test(x.name)); return i ? { ...swap(i, { ...i, name: `${i.name} בלי עור`, singular: 'שוק עוף בלי עור', short: i.name, shortSingular: 'שוק עוף' }, 'רוב השומן של העוף נמצא בעור.')!, head: 'להוריד את העור מהעוף', say: { step: d.at(i)!, text: 'להוריד את העור מהשוקיים.', first: true } } : null; };
/** The improvised dishes, where the oil is known by what it does. */
function mixFat(d: Dish, level: 1 | 2): Array<Edit | null> | null {
  const oil = d.byId('oil'), small = (why: string) => lessOil(d, level === 1 ? 0.67 : 0.4, why);
  switch (d.mix) {
    case 'patties':
      if (d.step('cook')?.verb === 'מטגנים') return null;
      return level === 2 ? [] : [set(oil, 1, d.step('heat') ? 'מספיק להברשה דקה מכל הצדדים.' : 'הרוטב מקבל את הטעם מהעגבניות, ולא מהשמן.')];
    case 'pashtida': {
      const top = d.byId('cheese'), c = d.byId('creamy'), mayo = c && /^מיונז/.test(c.name), cream = c && /^שמנת/.test(c.name);
      return [small('מספיק כדי לרכך את הירקות.'), top ? set(top, top.amount >= 1 ? (level === 1 ? 0.75 : 0.5) : level === 1 ? 1 / 3 : 0.25, 'פחות גבינה, והירקות מורגשים יותר.') : null, mayo ? times(c, level === 1 ? 0.75 : 0.5, 'הביצים מחזיקות את הפשטידה גם עם פחות מיונז.') : null, cream && level === 2 ? swap(c, { ...item('yogurt', 'יוגורט 3%', c.amount, c.unit), amount: c.amount }, 'אותה חמיצות נעימה, עם הרבה פחות שומן.') : null];
    }
    case 'pasta': {
      const butter = d.byId('butter'), cream = d.byId('cream');
      if (butter) return [set(butter, level === 1 ? 70 : 50, 'מי הבישול של הפסטה משלימים את הרוטב.'), PAN_WATER('חצי כוס', 'העמילן במים נותן תחושה קרמית.')];
      return [d.byId('coconutmilk') ? lessCoconut(d, level) : small('מספיק כדי לצפות את הפסטה, יחד עם מי הבישול.'), times(cream, level === 1 ? 0.75 : 0.5, 'מוסיפים במקומה קצת ממי הבישול.')];
    }
    case 'tray': return [small('מספיק כדי לצפות את הירקות.'), lessOil({ ...d, all: d.all.filter(i => i.id === 'sauceoil').map(i => ({ ...i, name: 'שמן זית' })) }, level === 1 ? 0.67 : 0.4, 'הרוטב נשען על שאר הטעמים.'), level === 2 ? skinless(d) : null];
    case 'eggpan': return [small(d.byId('onion') || greens(d).length ? 'מספיק כדי לרכך את הירקות.' : 'מספיק כדי שהביצים לא יידבקו.'), d.byId('cheese') ? times(d.byId('cheese'), level === 1 ? 0.67 : 0.4, d.byId('water') || d.step('sauce') ? 'שכבה דקה עדיין נותנת טעם.' : 'גם מעט גבינה נותנת טעם.') : null];
    case 'salad': { const t = d.byId('tahini'), feta = d.all.find(i => /^בולגרית/.test(i.name)); return [small('הטעם מגיע מהתיבול, ולא מכמות השמן.'), t ? times(t, level === 1 ? 0.75 : 0.5, 'מדללים במים, והרוטב עדיין קרמי.') : null, feta ? times(feta, level === 1 ? 0.75 : 0.5, 'מפוררים דק, וכל ביס עדיין מלוח.') : null]; }
    case 'stirfry': case 'stew': case 'soup': case 'ricepot': return [small(level === 1 ? 'מספיק כדי לטגן, ולא מרגישים הבדל.' : 'בכלי שלא נדבקים בו. אם מתייבש, מוסיפים כף מים.'), lessCoconut(d, level), level === 2 ? skinless(d) : null];
    case 'toast': { const top = d.byId('cheese'), main = d.byId('main'), cheesy = /גבינה|מוצרלה|בולגרית/.test(main?.name ?? ''); return [times(d.byId('mayo'), level === 1 ? 0.75 : 0.5, 'שכבה דקה מספיקה כדי לחבר הכול.'), times(top, level === 1 ? 0.75 : 0.5, 'גם מעט גבינה מדביקה את הכריך.'), cheesy ? times(main, level === 1 ? 0.75 : 0.6, 'שכבה דקה עדיין נמסה יפה.') : null, times(d.byId('breadoil'), level === 1 ? 0.75 : 0.5, 'מברישים דק. מספיק כדי שהלחם יזהיב.')]; }
    case 'pancake': return [times(d.byId('fat'), level === 1 ? 0.67 : 0.34, level === 1 ? 'הפנקייק נשאר רך.' : 'במחבת שלא נדבקת, ועל אש נמוכה יותר.'), times(d.all.find(i => /^(בולגרית|גבינה צהובה|שמנת חמוצה)/.test(i.name)), level === 1 ? 0.75 : 0.5, 'גם מעט ממנה נותן טעם.')];
    default: return null;
  }
}

const fatEdits = (d: Dish, level: 1 | 2): Array<Edit | null | false | undefined> => {
  const own = d.mix ? mixFat(d, level) : null;
  if (own) return own;
  const f = level === 1 ? 0.67 : 0.4;
  switch (d.kind) {
    case 'stew': case 'soup': case 'pan': case 'rice': case 'pasta': case 'eggs': case 'tray': {
      const cream = d.get('sourcream'), beef = d.all.some(i => /^בשר|לשון|שריר|אסאדו|כבש/.test(i.name));
      return [lessOil(d, f, d.kind === 'tray' && d.bake ? 'מספיק לשכבה דקה על הכול.' : level === 1 ? 'מספיק כדי לטגן, ולא מרגישים הבדל.' : 'בסיר או במחבת שלא נדבקים. אם מתייבש, מוסיפים כף מים.'), lessCoconut(d, level),
        cream && (level === 1 ? times(cream, 0.67, 'השמנת מורגשת גם כשיש ממנה פחות.') : swap(cream, { ...item('yogurt', 'יוגורט 3%', cream.amount, cream.unit), amount: cream.amount }, 'אותה חמיצות נעימה, עם הרבה פחות שומן.')),
        level === 2 && beef && d.kind === 'stew' && work('skim', 'להסיר את השומן שצף', d.lastHot, 'בסוף להסיר בכף את השומן שצף למעלה.', 'הכי קל אחרי לילה במקרר, כשהשומן מתקשה.')];
    }
    case 'fried': {
      const fry = d.all.find(isFrying);
      // A version that was kept from the oven.
      if (!fry) return level === 1 ? [times(d.all.find(i => /^שמן.*להברשה/.test(i.name)), 0.67, 'מספיק להברשה דקה מכל הצדדים.')] : [];
      return level === 1 ? [work('drain', 'שמן חם באמת, ומיד לנייר סופג', d.at(fry), 'השמן צריך להיות חם: פירור שנזרק פנימה מבעבע מיד. להעביר ישר לנייר סופג.', 'בשמן פושר התערובת סופגת. ככה נספג הרבה פחות, והטעם אותו טעם.'), lessOil(d, 0.5, 'השמן בתערובת כמעט לא מורגש.')] : [toOven(d), lessOil(d, 0.5, 'השמן בתערובת כמעט לא מורגש.')];
    }
    case 'salad': case 'mash': case 'spread': {
      const mayo = d.get('mayo'), cream = d.get('sourcream');
      return [d.root !== 'savta-ikra' && lessOil(d, level === 1 ? 0.75 : 0.5, 'הטעם מגיע מהתיבול, ולא מכמות השמן.'), mayo && (level === 1 ? times(mayo, 0.75, 'הסלט פחות כבד, ועדיין קרמי.') : times(mayo, 0.5, 'חצי מהכמות עדיין מחברת את הסלט.')),
        cream && (level === 1 ? times(cream, 0.75, 'הממרח פחות כבד.') : swap(cream, item('yogurt', 'יוגורט 3%, מסונן', cream.amount, cream.unit), 'אותה חמיצות נעימה, עם הרבה פחות שומן. לסנן, כדי שלא ייצא נוזלי.'))];
    }
    case 'pie': { const mayo = d.get('mayo'), cheese = d.get('cheese'); return [times(mayo, level === 1 ? 0.67 : 0.5, 'הביצים מחזיקות את הפשטידה גם עם פחות מיונז.'), lessOil(d, level === 1 ? 0.75 : d.root === 'savta-jerusalem-kugel' ? 0.5 : 0.67, d.root === 'savta-jerusalem-kugel' ? (level === 1 ? 'מספיק לקרמל ולציפוי האטריות.' : 'פחות מזה, והאטריות נדבקות זו לזו.') : 'פחות מזה, והמנה תצא יבשה.'), cheese && times(cheese, level === 1 ? 0.8 : 0.65, 'פחות גבינה, והירקות מורגשים יותר.')]; }
    case 'dumpling': return level === 1 ? [lessOil(d, 0.75, 'פחות מזה, והכדורים יוצאים קשים.')] : [];
    case 'porridge': return [times(d.get('butter'), level === 1 ? 0.7 : 0.4, 'הדייסה קרמית גם מהבישול עצמו.')];
    case 'pizza': return [times(d.byId('sauceoil'), level === 1 ? 0.5 : 0.25, 'רוטב עגבניות צריך רק מעט שמן.'), d.byId('sauceoil') && /מרוכז/.test(d.get('paste')?.name ?? '') ? add(item('saucewater', 'מים לרוטב', level === 1 ? 0.25 : 0.5, 'cup', { short: 'מים' }), d.at(d.byId('sauceoil')), 'ובנוסף {xsaucewater}.', 'השמן דילל את הרסק. בלי משהו במקומו הרוטב לא נמרח ונשרף.', 'sauceoil') : null, times(d.get('cheese'), level === 1 ? 0.8 : 0.65, 'שכבה דקה נמסה יפה וגם פחות כבדה.')];
    case 'batter': {
      const oil = d.get('oil'), butter = d.get('butter');
      if (oil?.unit === 'cup') {
        const to = changed(oil, level === 1 ? 0.75 : 0.5), sauce = to && item('applesauce', 'רסק תפוחים בלי סוכר', oil.amount - to, 'cup', { short: 'רסק תפוחים' }), at = d.at(oil);
        if (!to || !sauce || !at || (level === 2 && d.every('white').length)) return [];
        return [{ key: 'oilsauce', head: undefined, set: { id: oil.id, to }, items: [sauce], near: oil.id, say: { step: at, text: 'עם השמן גם {xapplesauce}.' }, why: 'רסק תפוחים שומר על עסיסיות במקום חלק מהשמן. כמעט לא מרגישים את הטעם.' }];
      }
      return level === 1 ? [times(butter, 0.8, 'פחות מזה, והעוגה תצא יבשה.')] : [];
    }
    case 'cheesecake': { const cream = d.get('sourcream'); return cream && !d.byId('fbutter') ? [swap(cream, { ...item('cream9', 'שמנת חמוצה 9%', cream.amount, cream.unit, { short: 'שמנת חמוצה' }) }, 'אותו טעם, עם כמעט חצי מהשומן.')] : []; }
    case 'filled': { const cream = d.get('sourcream'); return cream ? [swap(cream, item('yogurt', 'יוגורט 3%', cream.amount, cream.unit), 'אותה חמיצות נעימה, עם הרבה פחות שומן.')] : []; }
    case 'bread': return level === 1 ? [lessOil(d, 0.67, 'הבצק נשאר רך ביום האפייה. למחר כדאי להקפיא מה שנשאר.')] : [];
    default: return [];
  }
};
const FAT_OUT: Partial<Record<Dish['kind'], [string, string]>> = {
  fried: ['אותו טיגון, עם פחות שמן בפנים.', 'קרום דק ואפוי. אחר מטיגון, וקל בהרבה.'], batter: ['עוגה עסיסית, ומעט קלה יותר.', 'עוגה לחה ודחוסה מעט יותר.'], salad: ['כמעט לא מרגישים הבדל.', 'סלט קליל, והתיבול מורגש יותר.'], mash: ['כמעט לא מרגישים הבדל.', 'סלט קליל, והחציל מורגש יותר.'],
};
const fat: Rule = d => { const o = d.mix === 'patties' && d.step('cook')?.verb !== 'מטגנים' ? ['אותן קציצות, עם פחות שמן.', 'אותן קציצות, עם פחות שמן.'] as const : d.kind === 'fried' && !d.all.some(isFrying) ? ['אותה מנה, עם פחות שמן.', 'אותה מנה, עם פחות שמן.'] as const : FAT_OUT[d.kind] ?? ['כמעט לא מרגישים הבדל.', 'מנה קלה יותר, ומעט פחות עשירה.']; return way(plan(o[0], ...fatEdits(d, 1)), plan(o[1], ...fatEdits(d, 2))); };

/* ---------- sugar ---------- */

const BAKED = ['batter', 'dough', 'cookies', 'cheesecake', 'cream'];
const sugarEdits = (d: Dish, level: 1 | 2): Array<Edit | null> => {
  const all = d.every('sugar').filter(i => !/^סוכר לקצפת/.test(i.name)), spoons = spoonsOf, now = portionOf(d.r);
  // A little that feeds the yeast is not what makes a dish sweet.
  if (now && now.sugar < 2.5) return [];
  if (BAKED.includes(d.kind)) {
    if (level === 2) return [];
    const foam = (i: Ingredient) => { const s = d.step(d.at(i)); return Boolean(s && /\{\w*whites\}/.test(s.short)); };
    return all.filter(i => spoons(i) >= 3).map(i => (/^אבקת סוכר/.test(i.name) && !/כולל|עם \{/.test(i.name) && spoons(i) <= 4 ? times(i, 0.67, 'מספיק לשכבה דקה.') : gentle(i, foam(i) ? 'פחות מזה, והקצף לא יחזיק.' : 'פחות מזה, והמרקם משתנה.')));
  }
  // Sweet and salty hold each other in these sauces: when one goes, the other is too much.
  const salty = level === 2 && ['tray', 'stirfry'].includes(d.mix ?? '') ? d.byId('soy') ?? d.byId('mustard') : undefined;
  const even = salty ? [times(salty, 0.67, 'בלי המתיקות המליחות הייתה משתלטת.'), d.byId('water') ? null : into(d, 'sauce', item('water', 'מים לרוטב', 2, 'tbsp', { short: 'מים' }), 'לרוטב גם @.', 'כדי שיישאר מספיק רוטב.')] : [];
  const caramel = (i: Ingredient) => /קרמל/.test(d.step(d.at(i))?.short ?? '');
  const yeast = d.all.some(i => /^שמרים/.test(i.name));
  const less = all.filter(i => spoons(i) >= 1).map(i => times(i, caramel(i) ? (level === 1 ? 0.8 : 0.67) : level === 1 ? 0.7 : yeast ? 0.5 : 0.4, caramel(i) ? 'הקרמל נותן את הצבע ואת הטעם, אז מורידים רק מעט.' : yeast ? 'השמרים צריכים רק מעט סוכר.' : d.kind === 'pie' ? 'המלח והפלפל מורגשים יותר.' : 'טועמים בסוף. תמיד אפשר להוסיף, ואי אפשר להוריד.'));
  return [...less, ...(less.some(Boolean) ? even : [])];
};
const sugar: Rule = d => (d.kind === 'liqueur' ? null : way(plan(BAKED.includes(d.kind) ? 'פחות מתוק, עם אותו מרקם.' : 'קצת פחות מתוק. רוב האנשים לא ישימו לב.', ...sugarEdits(d, 1)), plan('המתיקות נשארת ברקע, ושאר הטעמים מורגשים יותר.', ...sugarEdits(d, 2))));

/* ---------- light: all of it together ---------- */

/** Less rice needs less water and less salt, or it comes out as porridge. */
function riceLess(d: Dish) {
  const rice = d.byId('rice'), water = d.byId('water'), salt = d.byId('salt');
  if (!rice || !water || !salt) return null;
  const level = (to: number, f: number) => [set(rice, to, 'פחות אורז, ויותר מקום לשאר.'), set(water, water.amount - (rice.amount - to) * 1.5, 'פחות אורז צריך פחות מים.'), set(salt, salt.amount * f, 'לפי כמות האורז.')];
  return way(plan('אותה מנה, עם פחות קלוריות.', ...level(rice.amount * 0.75, 0.75), ...fatEdits(d, 1)), plan(greens(d).length ? 'פחות אורז, ואותה כמות ירקות.' : 'פחות אורז, ואותו תיבול.', ...level(rice.amount * 0.5, 0.625), ...fatEdits(d, 2)));
}

const light: Rule = d => {
  const pot = d.mix === 'ricepot' ? riceLess(d) : null;
  if (pot) return pot;
  const cake = BAKED.includes(d.kind) || d.kind === 'bread', second = <T,>(f: (d: Dish, l: 1 | 2) => T[]) => { const b = f(d, 2); return b.filter(Boolean).length ? b : f(d, 1); };
  const starch = (f: number) => (['stew', 'soup', 'rice', 'pasta', 'tray'].includes(d.kind) ? [times(d.get('potato') ?? (d.kind === 'stew' ? undefined : d.all.find(i => /^אורז/.test(i.name) || (PASTA.test(i.name) && (d.kind !== 'soup' || /^(פסטה|ספגטי)/.test(i.name))))), f, d.mix === 'pasta' ? 'פחות פסטה, ויותר מקום לשאר.' : 'פחות תוספת, ויותר מקום לשאר.')] : []);
  // Half a dish is not a light one: what leaves the plate leaves room for vegetables. What is boiled for the side grows less with its water.
  const g = d.byId('grain'), gw = d.byId('grainwater'), gs = d.byId('grainsalt');
  const room = [...(d.mix === 'pasta' ? greens(d).slice(0, 3).map(i => times(i, 1.5, 'במקום חלק מהפסטה.')) : []), ...(['stew', 'stirfry'].includes(d.mix ?? '') && g && gw ? [times(g, 0.67, 'פחות תוספת, ויותר מקום לשאר.'), times(gw, 0.67, 'לפי כמות התוספת.'), times(gs, 0.67, 'לפי כמות התוספת.')] : []),
    // Potatoes are what thickens a goulash: half of them with all of the water would be a soup.
    ...(d.kind === 'stew' && d.get('potato') ? [times(d.get('water'), 0.85, 'פחות תפוחי אדמה, אז גם פחות מים.')] : [])];
  const real = (e: Array<Edit | null | false | undefined>) => e.filter(Boolean).length;
  // When there is only one thing to take away, its own name says it better.
  if (Number(real(fatEdits(d, 1)) > 0) + Number(real(sugarEdits(d, 1)) > 0) + Number(real(starch(0.75)) > 0) < 2) return null;
  return way(plan('אותה מנה, עם פחות קלוריות.', ...fatEdits(d, 1), ...sugarEdits(d, 1), ...starch(0.75)), d.kind === 'bread' ? null : plan(cake ? 'פחות מתוק ופחות שמן, וזה עדיין אותו מאפה.' : d.kind === 'pancake' && d.get('sugar') ? 'אותם פנקייקים, פחות מתוקים ועם פחות שמן.' : 'מנה קלה בהרבה. כדאי לתבל בנדיבות.', ...second(fatEdits), ...second(sugarEdits), ...starch(0.5), ...room));
};

/* ---------- protein ---------- */

/** More eggs in a tin set later, and the step says so. */
export const checked = (d: Dish, e: Edit | null): Edit | null => (e && d.bake ? { ...e, say: { step: d.bake, text: 'אם המרכז עוד רועד, לאפות עוד 5 דקות.' } } : e);

/** Salt that is inside the meat cannot be put right at the table, so it grows with it. And 300 grams more need more of what binds. */
export function seasoned(d: Dish, meat: Ingredient, f: number): Array<Edit | null> {
  const at = d.at(meat), s = d.step(at);
  if (!at || !s || !/טחון|טחונה/.test(meat.name)) return [];
  const inside = (i: Ingredient) => d.at(i) === at, why = 'לפי כמות הבשר.', more = (gramsOf(meat) ?? 0) * (f - 1), salt = d.all.find(i => /^מלח/.test(i.name) && inside(i));
  const along = (i: Ingredient) => { const n = i.amount * f, to = i.unit === 'tsp' && n < 3 ? Math.round(n * 4) / 4 : tidy(i, n); return to > i.amount && to < i.amount * f * 1.15 ? set(i, to, why) : null; };
  return [...(salt ? [along(salt)] : /מלח/.test(s.short) && more >= 150 ? [add(item('meatsalt', 'מלח לבשר', more / 800, 'tsp', { short: 'מלח' }), at, 'ובנוסף {xmeatsalt}.', why, meat.id)] : []), ...d.all.filter(i => /^פלפל שחור/.test(i.name) && inside(i)).map(along),
    ...(more >= 300 ? d.all.filter(i => /^(פירורי לחם|קמח מצה)/.test(i.name) && inside(i)).map(i => times(i, 1.25, why)) : [])];
}

const protein: Rule = d => {
  const meat = d.get('meat') && d.all.filter(i => /^(בשר|פרגיות|חזה|שוק|כרע|כנפ|עוף|הודו|שריר|כבד|טחול|לבבות|רצועות|נתחי|אנטריקוט|סינטה|קבב|טלה|כבש|פילה)/.test(i.name)), fish = d.get('fish'), tuna = d.get('tuna'), eggs = d.get('egg'), p = d.portions, potato = d.get('potato');
  if (['stew', 'pan', 'rice', 'pasta', 'tray', 'soup'].includes(d.kind)) {
    const main = d.mix ? d.byId('main') ?? d.byId('body') : undefined, beans = main && /טופו|שעועית לבנה|חומוס|עדשים/.test(main.name) ? main : undefined;
    if (meat?.length) {
      const what = meat.every(i => /^(עוף|שוק|חזה|פרגיות|הודו|כרע|כנפ|רצועות (עוף|הודו)|נתחי עוף|פילה (עוף|הודו))/.test(i.name)) ? 'עוף' : 'בשר', done = meat.some(i => /מבושל/.test(i.name));
      const legs = meat.every(i => /^שוק/.test(i.name)) && d.kind !== 'soup', sear = d.step('sear')?.verb === 'צורבים' ? 'sear' : undefined;
      const why = done ? 'כבר מבושל, אז הוא רק מתחמם.' : d.kind === 'tray' ? 'בשכבה אחת. אם צפוף, מחלקים לשתי תבניות.' : d.kind === 'soup' ? 'צריך סיר גדול יותר. זמן הבישול לא משתנה.' : 'אותו כלי ואותו זמן בישול.', browns = meat.some(i => { const s = d.step(d.at(i)); return !/טחון/.test(i.name) && /צורב|מטגנ|לטגן|מקפיצ|משחימ|להשחים|מזהיב|צולים/.test(`${s?.verb} ${s?.short}`); }), why2 = done || d.kind === 'tray' || d.kind === 'soup' || !browns ? why : 'בשני סבבים, כדי שישחים ולא יתבשל במיץ של עצמו.';
      const two = (e: Edit | null): Edit | null => (e && sear && !done ? { ...e, say: { step: sear, text: 'בשני סבבים.' } } : e);
      return way(plan(`יותר ${what} בכל צלחת.`, ...meat.map(i => times(i, 1.2, why)), ...meat.flatMap(i => seasoned(d, i, 1.2))), plan(`מנה נדיבה של ${what} לכל אחד.`, ...meat.map(i => two(times(i, legs ? 1.5 : 1.35, why2))), ...meat.flatMap(i => seasoned(d, i, 1.35)), times(d.mix ? undefined : potato, 0.75, `מפנה מקום ל${what}.`)));
    }
    if (beans) {
      const what = beans.name.match(/טופו|שעועית|חומוס|עדשים/)![0], seared = what === 'טופו' && d.step('sear') ? 'sear' : undefined, why = seared ? 'בשני סבבים, כדי שיזהיב.' : d.kind === 'tray' ? 'בשכבה אחת. אם צפוף, מחלקים לשתי תבניות.' : 'אותו זמן בישול.';
      // A quarter more of chickpeas is two grams on a plate. Tofu has more in it, and fills the pan.
      const [a, b] = what === 'טופו' ? [1.25, 1.5] : [1.45, 1.85], drink = d.byId('water');
      const thirsty = (f: number) => { const e = times(beans, f, ''); return e && drink && /^עדשים/.test(beans.name) && ['soup', 'rice', 'stew'].includes(d.kind) ? set(drink, tidy(drink, drink.amount + (e.set!.to - beans.amount) * 2), 'העדשים שותות מים.') : null; };
      const two = (e: Edit | null): Edit | null => (e && seared ? { ...e, say: { step: seared, text: 'בשני סבבים.' } } : e);
      return way(plan(`יותר ${what} בכל צלחת.`, two(times(beans, a, why)), thirsty(a)), plan(`הרבה ${what}. מנה משביעה מאוד.`, two(times(beans, b, why)), thirsty(b)));
    }
    if (tuna) return way(plan('יותר דג בכל צלחת.', times(tuna, 1.34, 'אותו רוטב ואותו זמן.')), plan('הרבה דג, והרוטב סמיך סביבו.', times(tuna, 1.67, 'אותו רוטב ואותו זמן.')));
    if (fish) return way(plan('יותר דג בכל צלחת.', times(fish, 1.25, 'חשוב שהדגים יישארו בשכבה אחת.')), plan('מנה וחצי דג לכל אחד.', times(fish, 1.5, 'צריך כלי רחב יותר, כדי שהדגים יישארו בשכבה אחת.')));
    const minute = (e: Edit | null): Edit | null => { const at = d.at(eggs); return e && at ? { ...e, say: { step: at, text: 'יש יותר ביצים, אז עוד דקה או שתיים.' } } : e; };
    if (eggs) return way(plan('יותר ביצים במנה.', times(eggs, 1.17, 'מתבשלת יחד עם השאר.')), plan('ביצים בכל ביס.', minute(times(eggs, 1.34, 'מתבשלות יחד עם השאר. צריך עוד דקה או שתיים.'))));
  }
  if (d.kind === 'soup') {
    // An onion soup is only onions.
    if (/בצל/.test(d.r.title)) return null;
    const have = d.all.find(i => /^עדשים/.test(i.name));
    if (have) { const more = (f: number) => { const e = times(have, f, 'אותן עדשים, רק יותר מהן.'), cups = e ? (e.set!.to - have.amount) / (have.unit === 'gram' ? 200 : 1) : 0, w = d.get('water'); return [e, w && cups ? set(w, tidy(w, w.amount + cups * 3), 'העדשים שותות מים. צריך סיר גדול.') : null]; }; return way(plan('מרק משביע יותר.', ...more(1.25)), plan('מרק שהוא ארוחה.', ...more(1.5))); }
    const water = d.get('water'), at = d.at(water) ?? d.cook, lentils = (n: number) => add(item('lentils', 'עדשים כתומות שטופות', n, 'cup', { short: 'עדשים כתומות' }), at, 'עם המים גם {xlentils}.', 'מתבשלות עד שהן נמסות, וטעמן עדין. המרק יוצא גם סמיך יותר.', water?.id);
    return way(plan('מרק משביע יותר.', lentils(p / 8)), plan('מרק שהוא ארוחה, סמיך יותר.', lentils(p / 4), times(water, 1.2, 'העדשים שותות מים.')));
  }
  if (d.kind === 'sandwich') return way(plan('מילוי משביע יותר.', times(tuna, 1.25, 'אותו מספר של לחמניות, ויותר מילוי.')), plan('מילוי משביע מאוד.', times(tuna, 1.5, 'אותו מספר של לחמניות, ויותר מילוי.'), times(d.all.find(i => /^ביצים קשות/.test(i.name)), 1.34, 'שליש ביצה בכל לחמנייה.')));
  if (d.kind === 'eggs') { const long = (e: Edit | null, minutes: string): Edit | null => (e && d.cook ? { ...e, say: { step: d.cook, text: `יש יותר ביצים, אז עוד ${minutes}, עד שהן יציבות.` } } : e); return way(plan('יותר ביצים לכל אחד.', long(times(eggs, 1.25, 'אותה מחבת, ועוד דקה.'), 'דקה')), plan('שלוש ביצים לכל אחד.', long(times(eggs, 1.5, 'צריך מחבת רחבה יותר, או שתי מחבתות.'), 'דקה או שתיים'))); }
  if (d.mix === 'salad') {
    const main = d.byId('main'), hum = /חומוס/.test(main?.name ?? ''), why = /ביצים/.test(main?.name ?? '') ? 'מתבשלות יחד, באותו זמן.' : /מבושל|טונה|חומוס/.test(main?.name ?? '') ? 'כבר מוכן, אז רק מוסיפים.' : 'אותו זמן צריבה.', why2 = why === 'אותו זמן צריבה.' ? 'צורבים בשני סבבים.' : why;
    return way(plan('סלט משביע יותר.', times(main, hum ? 1.45 : 1.25, why)), plan('סלט שהוא ארוחה שלמה.', times(main, hum ? 1.85 : 1.5, why2), !hum && !d.dairy && into(d, 'join', item('chickpeas', 'גרגרי חומוס מבושלים', 1, 'cup', { short: 'גרגרי חומוס' }), 'ובנוסף @.', 'משביעים, ולא משתלטים על הטעם.')));
  }
  if (d.kind === 'salad' && !d.get('eggplant')) {
    const b = beside(d, ['cabbage', 'salt', 'oil', 'soy']), peas = (n: number) => b && add(item('chickpeas', 'גרגרי חומוס מבושלים', n, 'cup', { short: 'גרגרי חומוס' }), b.step, 'ובנוסף {xchickpeas}.', 'משביעים, ולא משתלטים על הטעם.', b.near);
    if (d.all.some(i => /חומוס/.test(i.name))) return null;
    return way(plan('סלט משביע יותר.', peas(p / 4)), plan('סלט שהוא ארוחה קלה.', peas(p / 2)));
  }
  if (d.kind === 'mash') return way(plan('תוספת משביעה ליד.', newStep('eggs', d.last, { verb: 'מגישים', short: 'עם {xeggs}, חצויות מסביב.', detailed: 'עם {xeggs}, חצויות ומסודרות מסביב. מבשלים אותן 10 דקות מהרתיחה ומקררים במים.', doneWhen: 'החלמון יציב ולא נוזלי.' }, 'חציל וביצה קשה הם זוג ותיק.', { items: [item('eggs', 'ביצים קשות', p / 2, 'piece', { singular: 'ביצה קשה' })] })),
    plan('ארוחה קלה שלמה.', newStep('eggs', d.last, { verb: 'מגישים', short: 'עם {xeggs}, חצויות מסביב.', detailed: 'עם {xeggs}, חצויות ומסודרות מסביב. מבשלים אותן 10 דקות מהרתיחה ומקררים במים.', doneWhen: 'החלמון יציב ולא נוזלי.' }, 'חציל וביצה קשה הם זוג ותיק.', { items: [item('eggs', 'ביצים קשות', p, 'piece', { singular: 'ביצה קשה' })] })));
  if (d.kind === 'pie' && eggs) {
    const soft = d.all.find(i => /^(גבינת )?(קוטג|ריקוטה|גבינה לבנה|גבינה בולגרית|בולגרית)/.test(i.name)), why = 'גבינה רכה מוסיפה חלבון, והבלילה נשארת יציבה.';
    return way(plan(soft ? 'קצת יותר ביצים וגבינה.' : 'קצת יותר ביצים.', times(eggs, 1.17, 'נאפה באותו זמן.'), times(soft, 1.25, why)), eggs.amount >= 4 ? plan('פשטידה גבוהה ומשביעה.', checked(d, times(eggs, 1.34, 'יותר ביצים צריכות עוד כמה דקות.')), times(soft, 1.5, why)) : null);
  }
  if (d.kind === 'filled') return way(plan('מילוי נדיב יותר.', times(d.get('cheese'), 1.2, 'ממלאים מעט יותר, ועדיין אפשר לסגור.')));
  if (d.kind === 'porridge') return way(plan('יותר גבינה בין השכבות.', ...d.every('cheese').map(i => times(i, 1.33, 'הגבינה נמסה לתוך הדייסה.'))), plan('ארוחה שלמה בצלחת.', ...d.every('cheese').map(i => times(i, 1.6, 'הגבינה נמסה לתוך הדייסה.')), times(d.get('salt'), 0.5, 'הגבינה כבר מלוחה.')));
  return null;
};

/* ---------- vegetables ---------- */

const gambas = (n: number) => item('gamba', 'גמבות ברצועות', n, 'piece', { singular: 'גמבה ברצועות', short: 'גמבות', shortSingular: 'גמבה' });
const carrots = (n: number) => item('carrots', 'גזרים פרוסים', n, 'piece', { singular: 'גזר פרוס', short: 'גזרים', shortSingular: 'גזר' });
/** How much more of its own vegetables a dish gets, a little and a lot: half of a portion of vegetables on each plate, and a whole one. A quarter of two carrots is seen by nobody. */
function growth(d: Dish, few: Ingredient[], all = few): [number, number] {
  const grams = (list: Ingredient[]) => list.reduce((n, i) => n + (gramsOf(i) ?? 0), 0) / d.portions, a = grams(few), b = grams(all);
  if (!a) return [1.25, 1.5];
  const little = a * 0.25 >= 40 ? 1.25 : 1.5;
  return [little, b * 0.5 >= 80 && b * 0.5 > a * (little - 1) * 1.4 ? 1.5 : 2];
}
/** More of the vegetables that were chosen, and not another one that nobody asked for. */
function mixVeg(d: Dish) {
  if (!d.mix || ['cake', 'patties'].includes(d.mix)) return null;
  // Potatoes are what fills the plate, and not what is meant by vegetables.
  const all = greens(d).filter(i => !['potato', 'sweetpotato'].includes(i.id)), own = all.slice(0, 2);
  if (!own.length) return null;
  const why = d.mix === 'pashtida' ? 'אותה בלילה, ויותר ירק.' : d.mix === 'tray' ? 'בשכבה אחת. אם צפוף, לוקחים שתי תבניות.' : d.mix === 'salad' ? 'עוד מאותו ירק, לאותה קערה.' : 'אותו חיתוך ואותו זמן.', [little, lot] = growth(d, own, all.slice(0, 3)), why2 = d.mix === 'stirfry' ? 'בשני סבבים, כדי שייצרבו ולא יתאדו.' : why;
  const cucumber = d.mix === 'salad' && !d.byId('cucumber') && into(d, 'cut', item('cucumbers', 'מלפפונים בקוביות', 2, 'piece', { singular: 'מלפפון בקוביות' }), 'לקערה גם @.', 'מרעננים את הסלט, ומוסיפים צבע.');
  return way(plan(d.mix === 'pashtida' ? 'יותר ירק בכל פרוסה.' : 'עוד צבע ועוד ירק, אותה מנה.', ...own.map(i => times(i, little, why))), plan(d.mix === 'pashtida' ? 'פשטידה שרובה ירק. בודקים שהמרכז יציב.' : 'הרבה ירקות, והמרכז של המנה נשאר במקום.', ...all.slice(0, 3).map(i => times(i, i.id === 'mushrooms' && i.unit === 'cup' && i.amount * lot > 8 ? Math.min(lot, 1.5) : lot, i.id === 'peas' ? why : why2)), cucumber,
    ...(d.mix === 'stirfry' ? [times(d.byId('oil'), 1.34, 'כף נוספת לסבב השני.'), times(d.byId('soy') ?? d.byId('salt'), 1.25, 'לפי כמות הירקות.')] : [])));
}

const veg: Rule = d => {
  const mixed = mixVeg(d);
  if (mixed) return mixed;
  const p = d.portions, own = [...d.every('carrot'), ...d.every('celery'), ...d.every('gamba'), ...d.every('zucchini'), ...d.every('mushroom'), ...(d.kind === 'stew' && !d.meat ? d.every('tomato') : [])].filter(i => ['piece', 'cup', 'gram'].includes(i.unit)), [little, lot] = growth(d, own.slice(0, 2));
  if (inPot.includes(d.kind)) {
    const fresh = !d.get('gamba') ? gambas : !d.get('carrot') ? carrots : null, why = !d.get('gamba') ? 'מתוקות ורכות, והולכות עם הכול.' : 'נותן מתיקות לרוטב.';
    const roles = ['carrot', 'onion', 'gamba', 'garlic', 'tomato', 'paste', 'salt'] as const, text = (n: number) => { const b = fresh && beside(d, [...roles]); return b ? add(fresh!(n), b.step, `${b.near === d.get('carrot')?.id ? 'עם הגזרים גם' : /המלח|התבלינים/.test(b.text) ? 'ובנוסף' : b.text} {${fresh!(1).id}}.`, why, b.near) : null; };
    return way(plan('עוד צבע ועוד מתיקות, אותה מנה.', ...(own.length ? own.slice(0, 2).map(i => times(i, little, 'אותו חיתוך ואותו זמן.')) : [text(Math.max(1, p / 4))])),
      plan('הרבה ירקות, והמרכז של המנה נשאר במקום.', ...own.slice(0, 2).map(i => times(i, i.amount <= 1 ? 2 : lot, 'אותו חיתוך ואותו זמן.')), text(Math.max(2, p / 2.5))));
  }
  if (d.kind === 'pie') {
    const main = d.all.find(i => /ברוקולי|כרובית|תרד|^קישוא/.test(i.name)), at = beside(d, ['egg', 'salt', 'onion']);
    const grated = (n: number) => at && add(item('zucchini', 'קישואים מגורדים וסחוטים', n, 'piece', { singular: 'קישוא מגורד וסחוט' }), at.step, 'ובנוסף {xzucchini}.', 'לסחוט היטב, כדי שהמנה לא תצא רטובה.', at.near);
    const [some, much] = main ? growth(d, [main]) : [1, 1];
    if (main) return way(plan('יותר ירק בכל פרוסה.', times(main, some, 'אותה תערובת, ויותר ירק.')), plan('פשטידה שרובה ירק.', times(main, much, 'אותה תערובת, ויותר ירק. בודקים שהמרכז יציב.')));
    return d.get('potato') ? way(plan('מעט ירק, כמעט בלי שמרגישים.', grated(1)), plan('קיגל קליל יותר, עם ירוק בפנים.', grated(2))) : null;
  }
  if (d.kind === 'fried' && d.get('potato')) { const at = beside(d, ['potato', 'egg']); if (!at) return null; const c = (n: number) => at && add(item('carrots', 'גזרים מגורדים', n, 'piece', { singular: 'גזר מגורד' }), at.step, 'ובנוסף {xcarrots}.', 'מתיקות וצבע. לסחוט יחד עם תפוחי האדמה.', at.near); return way(plan('עוד צבע, ואותו טעם.', c(d.mix ? 1 : 2)), plan('הרבה גזר בפנים, והקציצה מתקתקה מעט.', c(d.mix ? 2 : 3), times(d.get('potato'), 0.75, 'מפנה מקום לגזר.'), times(d.byId('sweetpotato'), 0.67, 'מפנה מקום לגזר.'))); }
  if (d.kind === 'salad' && !d.get('eggplant')) {
    const b = beside(d, ['cabbage', 'tomato', 'cucumber', 'salt']), c = (n: number) => b && add(item('carrots', 'גזרים מגורדים', n, 'piece', { singular: 'גזר מגורד' }), b.step, 'ובנוסף {xcarrots}.', 'מתיקות, צבע ופריכות.', b.near), q = (n: number) => b && add(item('cucumbers', 'מלפפונים בקוביות', n, 'piece', { singular: 'מלפפון בקוביות' }), b.step, 'ובנוסף {xcucumbers}.', 'מרעננים את הסלט. מוסיפים קרוב להגשה, כי הם מגירים מים.', b.near);
    return way(plan('סלט צבעוני יותר.', !d.get('carrot') && c(p / 2.5)), plan('סלט גדול ומגוון.', !d.get('carrot') && c(p / 1.5), !d.get('cucumber') && q(p / 2)));
  }
  if (d.kind === 'pizza') { const top = (n: number) => { const at = d.at(d.get('cheese')); return at ? add(gambas(n), at, 'על הגבינה {xgamba}.', 'דקות מאוד, כדי שיתרככו בזמן האפייה הקצר.', d.get('cheese')?.id) : null; }, m = d.at(d.get('cheese')); return way(plan('ירק מעל כל פיצה.', top(p / 6)), plan('פיצה עמוסה בירקות.', top(p / 3), m ? add(item('mushrooms', 'פטריות פרוסות דק', p / 3, 'cup', { short: 'פטריות' }), m, 'ומעל גם {xmushrooms}.', 'מאבדות מים בתנור, אז לא לערום.', d.get('cheese')?.id) : null)); }
  if (d.kind === 'sandwich') return way(plan('יותר ירק בכל ביס.', ...[...d.every('cucumber'), ...d.every('tomato')].map(i => times(i, 1.34, 'נותן פריכות ורעננות.'))));
  return null;
};

export const FOOD: Partial<Record<DirectionId, Rule>> = { light, protein, fat, sugar, veg };
export { addBeside };
