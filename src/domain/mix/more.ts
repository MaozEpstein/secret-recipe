import type { Ingredient } from '../recipe';
import { and, HEAT, heat, ing, onStove, only, refs, step, titled, vegetableSlot, VEGETABLES, vegetables, type Option, type Template } from './kit';
import { cheese, dairy, first, FISH, garlicOf, KEPT, NO_PINK, O, pepper, PLAIN, taking } from './shared';

/* Light meals, what children ask for, and a cake without flour. The same rules as in templates.ts. */

const not = (o: Option, ...except: string[]): Option => ({ ...o, except: [...(o.except ?? []), ...except] });

/* ---------- a hot sandwich ---------- */

const CHEESES = ['yellowcheese', 'mozzarella', 'feta'];
const FILLED: Record<string, string> = { yellowcheese: 'גבינה צהובה', mozzarella: 'מוצרלה', feta: 'בולגרית', eggs: 'חביתה', tuna: 'טונה', chickpeas: 'חומוס', tofu: 'טופו', chickenbreast: 'עוף', leftchicken: 'עוף' };
const toast: Template = {
  id: 'toast', name: 'טוסט', blurb: 'כריך חם, כמעט מכל מה שיש',
  ahead: 'אפשר להרכיב כמה שעות מראש ולשמור במקרר, עטוף. קולים רק לפני שאוכלים.',
  slots: [
    { id: 'main', title: 'מה בפנים', min: 1, max: 1, options: [dairy('yellowcheese', 'גבינה צהובה'), dairy('mozzarella', 'מוצרלה'), { ...dairy('feta', 'בולגרית'), tastes: ['salty'] }, { id: 'eggs', name: 'חביתה' }, O.tuna!, O.chickpeas!, O.tofu!, O.chickenbreast!, O.leftchicken!] },
    { id: 'veg', title: 'ירקות, אם רוצים', min: 0, max: 2, best: 1, options: ['tomato', 'mushrooms', 'onion', 'pepper', 'spinach', 'corn', 'cucumber'].map((id): Option => ({ id, name: VEGETABLES[id]!.title })).concat({ id: 'olives', name: 'זיתים' }) },
    { id: 'sauce', title: 'מה מורחים', min: 0, max: 1, best: 1, options: [{ id: 'mayo', name: 'מיונז' }, { id: 'mustard', name: 'חרדל' }, { id: 'pizza', name: 'רוטב פיצה', needs: ['crushedtomatoes', 'oregano'] }, { id: 'garlic', name: 'שום ושמן זית', needs: ['garlic', 'oliveoil'] }, { id: 'tahini', name: 'טחינה' }, { ...dairy('whitecheese', 'גבינה לבנה'), tastes: ['creamy'] }] },
    { id: 'cheese', title: 'גבינה נמסה, אם רוצים', min: 0, max: 1, best: 1, options: [not(dairy('yellowcheese', 'גבינה צהובה'), 'yellowcheese', 'mozzarella'), not(dairy('mozzarella', 'מוצרלה'), 'yellowcheese', 'mozzarella')] },
    { id: 'way', title: 'איך מחממים', min: 1, max: 1, options: [{ id: 'pan', name: 'במחבת, סגור', needs: [] }, { id: 'oven', name: 'בתנור, פתוח', needs: [] }] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main')!, open = first(p, 'way') === 'oven', s = first(p, 'sauce'), hot = heat(p), top = cheese(first(p, 'cheese'), 1), melts = Boolean(top) || (CHEESES.includes(id) && id !== 'feta'), cheesy = melts || id === 'feta';
    const veg = p.veg!.map(v => ({
      tomato: ing('tomato', 'עגבניות בפרוסות', 2, 'piece', { singular: 'עגבנייה בפרוסות', short: 'עגבניות', shortSingular: 'עגבנייה' }), pepper: ing('pepper', 'פלפלים ברצועות דקות', 1, 'piece', { singular: 'פלפל ברצועות דקות', short: 'פלפלים', shortSingular: 'פלפל' }),
      cucumber: ing('cucumber', 'מלפפונים בפרוסות דקות', 2, 'piece', { singular: 'מלפפון בפרוסות דקות', short: 'מלפפונים', shortSingular: 'מלפפון' }), corn: ing('corn', 'גרגרי תירס', 0.75, 'cup'), olives: ing('olives', 'זיתים פרוסים', 0.5, 'cup'),
      onion: ing('onion', 'בצלים פרוסים', 1, 'piece', { singular: 'בצל פרוס', short: 'בצלים', shortSingular: 'בצל' }), mushrooms: ing('mushrooms', 'פטריות פרוסות', 3, 'cup'), spinach: ing('spinach', 'עלי תרד', 3, 'cup'),
    })[v as 'tomato']);
    const cooked = veg.filter(v => ['onion', 'mushrooms', 'spinach'].includes(v.id)), cold = veg.filter(v => v.id === 'cucumber'), raw = veg.filter(v => !cooked.includes(v) && !cold.includes(v));
    const main = CHEESES.includes(id) ? { ...cheese(id, id === 'feta' ? 1 : 2)!, id: 'main' } : { eggs: ing('main', 'ביצים', 4, 'piece', { singular: 'ביצה' }), tuna: ing('main', 'טונה מסוננת', 280, 'gram'), chickpeas: ing('main', 'גרגרי חומוס מבושלים', 2, 'cup'), tofu: ing('main', 'טופו קשה בפרוסות דקות', 300, 'gram', { short: 'טופו' }), chickenbreast: ing('main', 'חזה עוף ברצועות דקות', 400, 'gram', { short: 'חזה עוף' }), leftchicken: ing('main', 'עוף מבושל מאתמול, קרוע לחתיכות', 300, 'gram', { short: 'עוף מאתמול' }) }[id as 'eggs'];
    const spread: Ingredient[] = s ? { mayo: [ing('mayo', 'מיונז', 4, 'tbsp')], mustard: [ing('mustard', 'חרדל', 2, 'tbsp')], pizza: [ing('tomatoes', 'עגבניות מרוסקות', 0.5, 'cup'), ing('oregano', 'אורגנו יבש', 1, 'tsp')], garlic: [garlicOf(2), ing('sauceoil', 'שמן זית לשום', 2, 'tbsp', { short: 'שמן זית' })], tahini: [ing('tahini', 'טחינה גולמית', 4, 'tbsp', { short: 'טחינה' })], whitecheese: [ing('whitecheese', 'גבינה לבנה', 0.5, 'cup')] }[s as 'mayo'] : [];
    // Tuna and mashed chickpeas need something that holds them, or they fall out of the bread.
    const loose = id === 'tuna' || id === 'chickpeas', holds = loose && s && ['mayo', 'mustard', 'tahini'].includes(s), fries = ['eggs', 'tofu', 'chickenbreast', 'leftchicken'].includes(id), holdOil = loose && !holds && ing('sauceoil2', 'שמן זית לתערובת', 2, 'tbsp', { short: 'שמן זית' });
    const oil = (cooked.length > 0 || fries) && ing('oil', 'שמן', 2, 'tbsp'), again = cooked.length > 0 && fries && ing('oil2', 'שמן לטיגון השני', 1, 'tbsp', { short: 'שמן' }), outside = ing('breadoil', 'שמן זית, להברשה מבחוץ', 2, 'tbsp', { short: 'שמן זית' });
    const saltOn = { eggs: 0.25, chickenbreast: 0.5, leftchicken: 0.25, tofu: 0.5, chickpeas: 0.5 }[id] ?? (cooked.length ? 0.25 : 0), salt = saltOn > 0 && ing('salt', 'מלח', saltOn, 'tsp'), mainSalt = Boolean(salt) && (fries || id === 'chickpeas');
    const bread = ing('bread', 'פרוסות לחם', 8, 'piece', { singular: 'פרוסת לחם' });
    const spreads = holds ? [] : spread, isPizza = s === 'pizza' && cheesy, pan = cooked.length ? 'לאותה מחבת' : 'במחבת', fat = again ? 'oil2' : 'oil';
    // What was cooked before is only named here, with its amount already said.
    const ready = only(fries && (id === 'eggs' ? 'החביתה' : `ה${FILLED[id]!}`), loose && `תערובת ה${FILLED[id]!}`, cooked.length > 0 && 'הירקות מהמחבת');
    const layers = [...ready, ...only(!fries && !loose && main, ...raw, hot && !fries && !loose && hot, top).map(i => `{${i.id}}`)], inside = and(layers).replace(/ ו\{/g, ' ו-{'), where = open ? 'על כל פרוסה' : 'על חצי מהפרוסות';
    const title = isPizza ? titled(`טוסט פיצה${hot ? ' חריף' : ''}`, '', p.veg!.map(v => (v === 'olives' ? 'זיתים' : VEGETABLES[v]!.title))) : hot ? `טוסט חריף עם ${FILLED[id]!}` : titled(`טוסט ${FILLED[id]!}`, '', p.veg!.map(v => (v === 'olives' ? 'זיתים' : VEGETABLES[v]!.title)));
    const withMain = only(main, mainSalt && salt, hot);
    return {
      title, category: O[id]?.kosher === 'בשרי' ? 'meat' : id === 'tuna' ? 'fish' : cheesy || s === 'whitecheese' ? 'dairy' : 'breads', minutes: 20 + (cooked.length ? 5 : 0) + (fries || (loose && !open) ? 5 : 0),
      parts: only({ name: 'לכריכים', ingredients: only(bread, main, ...veg, top) }, { name: 'למריחה ולתיבול', ingredients: only(...spread, holdOil, oil, again, outside, salt, hot) }),
      steps: only(
        open && step('heat', 'מחממים', 'מראש', 'תנור ל-200°. לרפד תבנית.', 'תנור ל-200°. מרפדים תבנית בנייר אפייה.', 'התנור הגיע לחום.'),
        cooked.length > 0 && step('veg', 'מטגנים', '6 דק׳', `${refs(only(...cooked, !mainSalt && salt))} ב-{oil}, אש בינונית.`, `במחבת ${refs(only(...cooked, !mainSalt && salt))} ב-{oil}, על אש בינונית, ומערבבים. מוציאים לצלחת.`, 'הירקות רכים, ואין נוזלים במחבת. כריך רטוב לא נעשה פריך.'),
        fries && step('main', id === 'leftchicken' ? 'מחממים' : id === 'eggs' ? 'מטגנים' : 'צורבים', id === 'eggs' || id === 'leftchicken' ? '4 דק׳' : '6 דק׳', id === 'eggs' ? `חביתה דקה מ-${refs(withMain)} ב-{${fat}}.` : `${refs(withMain)} ב-{${fat}}, אש ${id === 'leftchicken' ? 'בינונית' : 'גבוהה'}.`,
          id === 'eggs' ? `טורפים ${refs(withMain)}, שופכים ${pan} עם {${fat}} חם ומטגנים חביתה דקה על אש בינונית. הופכים, ומחלקים אותה לפי מספר הכריכים.` : `${pan} ${refs(withMain)} ב-{${fat}}, על אש ${id === 'leftchicken' ? 'בינונית' : 'גבוהה'}. ${id === 'leftchicken' ? `מערבבים עד שהכול לוהט.${KEPT}` : 'הופכים כשמזהיב.'}`,
          { eggs: 'החביתה יציבה, ולא נוזלית.', leftchicken: 'העוף לוהט ומהביל.', tofu: 'הטופו זהוב משני הצדדים.', chickenbreast: `העוף זהוב, ו${NO_PINK}.` }[id]!),
        loose && step('mix', id === 'chickpeas' ? 'מועכים' : 'מערבבים', '2 דק׳', `${refs(only(main, ...(holds ? spread : [holdOil]), mainSalt && salt, hot))}.`, `בקערה ${refs(only(main, ...(holds ? spread : [holdOil]), mainSalt && salt, hot))}. ${id === 'chickpeas' ? 'מועכים במזלג, ומשאירים כמה חתיכות.' : 'מפוררים במזלג ומערבבים.'}${s === 'tahini' ? ' סמיך מדי? כף מים.' : ''}`, holds ? 'התערובת אחידה ומחזיקה יחד.' : 'התערובת אחידה ולחה.'),
        step('fill', 'מרכיבים', '4 דק׳', `${open ? 'להבריש {bread} ב-{breadoil}. על כולן' : '{bread}. על חצי מהן'}: ${spreads.length ? `${refs(spreads)}, ואז ` : ''}${inside}.${open ? '' : ' לסגור, ולהבריש מבחוץ ב-{breadoil}.'}`, `${open ? 'מברישים {bread} ב-{breadoil} ומסדרים בתבנית' : 'מסדרים {bread} על קרש'}. ${where} ${spreads.length ? `מורחים ${refs(spreads)}, ומניחים ` : 'מניחים '}${ready.length ? 'את ' : ''}${inside}.${melts && !open ? ' הגבינה צריכה לגעת בלחם, כי היא מדביקה את הכריך.' : ''}${open ? '' : ' מכסים בשאר הפרוסות, ומברישים את הכריכים מבחוץ, משני הצדדים, ב-{breadoil}.'}`, open ? 'הכול בשכבה אחת, ולא גבוה מדי.' : 'הכריכים סגורים, ושום דבר לא נופל.'),
        open ? step('toast', 'אופים', '{time}', '200°, {time}.', '200°, {time}, בחלק העליון של התנור.', `הלחם שחום בקצוות${melts ? ', והגבינה מבעבעת' : cheesy ? ', והבולגרית רכה וחמה' : ', והפנים חם'}.`, { showsScalingNote: true })
          : step('toast', 'קולים', '{time}', 'במחבת, אש בינונית־נמוכה, {time}. להפוך באמצע.', 'במחבת חמה, על אש בינונית־נמוכה, {time} לכל סבב. לוחצים מעט במרית, והופכים באמצע. על אש גבוהה הלחם נשרף לפני שהפנים חם.', `הלחם זהוב ופריך${melts ? ', והגבינה נמסה' : cheesy ? ', והבולגרית רכה וחמה' : ', והפנים חם'}.`, { showsScalingNote: true }),
        cold.length > 0 && step('fresh', 'מוסיפים', '1 דק׳', `${refs(cold)}, אחרי החימום.`, `${open ? 'מניחים מעל' : 'פותחים בזהירות ומכניסים'} ${refs(cold)}. רק עכשיו, כדי שיישארו קרים ופריכים.`, 'חם בחוץ, קר ופריך בפנים.'),
      ),
      scaling: open ? [{ upTo: 1.1, setup: 'אופים בתבנית תנור אחת', time: '8–10 דק׳' }, { upTo: 2.1, setup: 'אופים בשתי תבניות תנור', time: '10–12 דק׳', note: 'שתי תבניות יחד: מחליפים ביניהן באמצע.' }, { upTo: 4, setup: 'אופים ב-{n} תבניות תנור', time: '10–12 דק׳', note: 'אופים בסבבים, עד שתי תבניות בכל פעם.' }]
        : onStove('קולים בשני סבבים, במחבת 28 ס״מ', 'קולים בשתי מחבתות, שני סבבים בכל אחת', 'קולים בשתי מחבתות, ב-{n} סבבים בכל אחת', '6–8 דק׳', 'הזמן הוא לכל סבב. הכריכים לא יושבים זה על זה.', { setup: 'קולים במחבת, 28 ס״מ, בסבב אחד' }, 'הזמן הוא לכל סבב. מה שמוכן נשאר פריך על רשת, ולא בערימה.'),
    };
  },
};

/* ---------- ptitim ---------- */

const ptitim: Template = {
  id: 'ptitim', name: 'פתיתים', blurb: 'סיר אחד וחצי שעה, וילדים אוהבים',
  ahead: 'הכי טוב טרי. מה שנשאר מקררים תוך שעתיים, ומחממים עם מעט מים עד שלוהט.',
  slots: [
    { id: 'main', title: 'העיקר, אם רוצים', min: 0, max: 1, best: 1, options: [O.chickenbreast!, O.ground!, O.chickpeas!, O.leftchicken!] },
    vegetableSlot(['onion', 'mushrooms', 'carrot', 'pepper', 'zucchini', 'peas', 'corn', 'spinach', 'broccoli'], 0, 3, 2),
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [{ id: 'tomato', name: 'עגבניות ופפריקה', needs: ['tomatopaste', 'paprika'] }, { id: 'garlic', name: 'שום ותימין', needs: ['garlic', 'thyme'] }, { id: 'turmeric', name: 'כורכום', needs: ['turmeric'] }, { id: 'curry', name: 'קארי', needs: ['curry'] }, { id: 'lemon', name: 'לימון ושמיר', needs: ['lemon', 'dill'], tastes: ['sour'] }, { id: 'soy', name: 'סויה ושום', needs: ['soy', 'garlic'], tastes: ['salty'] }, PLAIN] },
    { id: 'cheese', title: 'גבינה בסוף, אם רוצים', min: 0, max: 1, best: 0, options: [dairy('parmesan', 'פרמזן'), dairy('feta', 'בולגרית')] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), taste = first(p, 'taste')!, veg = vegetables(p.veg!, 450, 'בקוביות קטנות'), hot = heat(p), top = cheese(first(p, 'cheese'), first(p, 'cheese') === 'parmesan' ? 1.5 : 0.75), seared = id === 'chickenbreast' || id === 'ground';
    const main = id && { chickenbreast: ing('main', 'חזה עוף בקוביות', 500, 'gram', { short: 'חזה עוף' }), ground: ing('main', 'בשר טחון', 400, 'gram'), chickpeas: ing('main', 'גרגרי חומוס מבושלים', 2, 'cup'), leftchicken: ing('main', 'עוף מבושל מאתמול, קרוע לחתיכות', 350, 'gram', { short: 'עוף מאתמול' }) }[id as 'ground'];
    const flavour = { tomato: [ing('paste', 'רסק עגבניות', 3, 'tbsp'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })], garlic: [garlicOf(4), ing('thyme', 'תימין יבש', 1, 'tsp', { short: 'תימין' })], turmeric: [ing('turmeric', 'כורכום', 2, 'tsp')], curry: [ing('curry', 'אבקת קארי', 1, 'tbsp')], lemon: [ing('dill', 'שמיר קצוץ', 0.5, 'cup'), ing('lemon', 'מיץ לימון', 3, 'tbsp')], soy: [ing('soy', 'רוטב סויה', 3, 'tbsp'), garlicOf(3)], plain: [pepper(0.5)] }[taste as 'tomato'];
    const late = taste === 'lemon', wait = veg.soft, start = [...veg.hard, ...veg.mid], soy = taste === 'soy' && flavour[0], early = only(...(late ? [] : soy ? flavour.slice(1) : flavour), hot);
    // Mushrooms and zucchini give half a cup of water of their own.
    const juicy = p.veg!.filter(v => ['mushrooms', 'zucchini'].includes(v)).length * 2 > p.veg!.length ? 0.5 : 0;
    const oil = ing('oil', 'שמן', 3, 'tbsp'), grain = ing('ptitim', 'פתיתים', 2, 'cup'), water = ing('water', 'מים רותחים', 3 - juicy, 'cup'), mainSalt = seared && ing('mainsalt', id === 'ground' ? 'מלח לבשר' : 'מלח לעוף', taste === 'soy' ? 0.25 : 0.5, 'tsp', { short: 'מלח' }), salt = ing('salt', 'מלח', taste === 'soy' ? 0.5 : top ? 1 : 1.5, 'tsp');
    // In a hot dry pot the soy would burn.
    const withWater = only(water, soy, salt, ...wait, !seared && main), atEnd = only(...(late ? flavour : []), top), begun = seared || start.length > 0;
    const the = { chickenbreast: 'בעוף', ground: 'בבשר' }[id ?? ''];
    return {
      title: titled(`פתיתים${hot ? ' חריפים' : ''}`, taking('ptitim', p), only(id && { chickenbreast: 'עוף', leftchicken: 'עוף', ground: 'בשר', chickpeas: 'חומוס' }[id], ...veg.titles), Boolean(id)), category: main && O[id!]!.kosher ? 'meat' : top ? 'dairy' : 'sides', minutes: 30 + (seared ? 5 : 0),
      parts: [{ name: 'לסיר', ingredients: only(grain, main, ...veg.all, water, top) }, { name: 'לטעם', ingredients: only(oil, ...flavour, hot, mainSalt, salt) }],
      steps: only(
        seared && step('sear', 'צורבים', id === 'ground' ? '6 דק׳' : '4 דק׳', '{main} עם {mainsalt} ב-{oil}, אש גבוהה.', `{main} עם {mainsalt} ב-{oil} בסיר רחב, על אש גבוהה. ${id === 'ground' ? 'מפוררים במזלג תוך כדי.' : 'הופכים כשמזהיב.'}`, `${id === 'ground' ? 'הבשר' : 'העוף'} שינה צבע מכל הצדדים.`),
        start.length > 0 && step('veg', seared ? 'מוסיפים' : 'מטגנים', '6 דק׳', `${refs(start)}${seared ? '' : ' ב-{oil}'}, אש בינונית.`, `${seared ? 'לסיר' : 'בסיר רחב'} ${refs(start)}${seared ? '' : ' ב-{oil}'}, על אש בינונית, ומערבבים.`, 'הירקות מתחילים להתרכך ולהזהיב.'),
        step('roast', 'קולים', '3 דק׳', `{ptitim}${early.length ? ` עם ${refs(early)}` : ''}${begun ? '' : ' ב-{oil}'}. לערבב.`, `${begun ? 'לסיר' : 'בסיר רחב'} {ptitim}${early.length ? ` עם ${refs(early)}` : ''}${begun ? '' : ' ב-{oil}'}. מערבבים כל הזמן. קלייה קצרה נותנת טעם, ושומרת שהפתיתים לא יידבקו.`, 'הפתיתים מבריקים, והריח חזק.'),
        step('cook', 'מבשלים', '{time}', `${refs(withWater)}. מכוסה, אש נמוכה, {time}.`, `לסיר ${refs(withWater)}. מביאים לרתיחה, מכסים ומבשלים על אש נמוכה {time}. המים נגמרו והפתיתים עוד קשים? רבע כוס מים רותחים, ועוד שתי דקות.${id === 'leftchicken' ? KEPT : ''}`, `המים נספגו, והפתיתים רכים ולא דביקים.${the ? ` ${the} ${NO_PINK}.` : id === 'leftchicken' ? ' העוף לוהט ומהביל.' : ''}`, { showsScalingNote: true }),
        step('rest', 'מחכים', '5 דק׳', `מכוסה, בלי אש.${atEnd.length ? ` לערבב עם ${refs(atEnd)}.` : ' לפורר במזלג.'}`, `מכבים ומשאירים מכוסה, כדי שהאדים יסיימו את העבודה. ${atEnd.length ? `מערבבים עם ${refs(atEnd)}.` : 'מפוררים במזלג.'}`, 'הפתיתים נפרדים זה מזה.'),
      ),
      scaling: onStove('מבשלים בסיר רחב, 26 ס״מ', 'מבשלים בסיר רחב, 32 ס״מ', 'מבשלים בשני סירים רחבים, 32 ס״מ', '8–10 דק׳', 'בסיר מלא הפתיתים שלמטה נדבקים. עדיף סיר רחב, ולערבב פעם אחת באמצע.', { setup: 'מבשלים בסיר קטן, 20 ס״מ', note: 'בסיר רחב מדי המים מתאדים לפני שהפתיתים רכים.' }),
    };
  },
};

/* ---------- schnitzel ---------- */

const schnitzel: Template = {
  id: 'schnitzel', name: 'שניצל', blurb: 'פריך, מעוף, מדג או מירק',
  ahead: 'אפשר לצפות כמה שעות מראש ולשמור במקרר, בשכבה אחת. מטגנים או אופים לפני שאוכלים.',
  slots: [
    { id: 'main', title: 'ממה', min: 1, max: 1, options: [O.chickenbreast!, FISH, O.tofu!, { id: 'eggplant', name: 'חצילים' }] },
    { id: 'coat', title: 'הציפוי', min: 1, max: 1, options: [{ id: 'breadcrumbs', name: 'פירורי לחם', needs: ['breadcrumbs', 'flour'] }, { id: 'cornflakes', name: 'קורנפלקס', needs: ['cornflakes', 'flour'] }, { id: 'sesame', name: 'שומשום', needs: ['sesame', 'breadcrumbs', 'flour'] }, { id: 'matzomeal', name: 'קמח מצה' }, { id: 'cornflour', name: 'קורנפלור, בלי גלוטן', except: ['oven'] }, { id: 'groundalmonds', name: 'שקדים טחונים, בלי גלוטן', needs: ['groundalmonds', 'cornflour'] }] },
    { id: 'egg', title: 'מה מדביק', min: 1, max: 1, options: [{ id: 'egg', name: 'ביצה', needs: ['eggs'] }, { id: 'noegg', name: 'חרדל, בלי ביצה', needs: ['mustard'], except: ['matzomeal'], plain: true }] },
    { id: 'taste', title: 'תיבול', min: 1, max: 1, options: [{ id: 'mustard', name: 'שום וחרדל', needs: ['garlic', 'mustard'] }, { id: 'paprika', name: 'שום ופפריקה', needs: ['garlic', 'paprika'] }, { id: 'lemon', name: 'לימון', tastes: ['sour'] }, PLAIN] },
    { id: 'way', title: 'איך מכינים', min: 1, max: 1, options: [{ id: 'pan', name: 'במחבת', needs: [] }, { id: 'oven', name: 'בתנור', needs: [] }] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main') as 'chickenbreast' | 'fish' | 'tofu' | 'eggplant', c = first(p, 'coat')!, eggless = first(p, 'egg') === 'noegg', taste = first(p, 'taste')!, oven = first(p, 'way') === 'oven', hot = heat(p), slices = id === 'eggplant';
    const main = { chickenbreast: ing('main', 'חזה עוף בפרוסות דקות', 600, 'gram', { short: 'חזה עוף' }), fish: ing('main', 'פילה דג לבן', 600, 'gram', { short: 'פילה דג' }), tofu: ing('main', 'טופו קשה בפרוסות', 500, 'gram', { short: 'טופו' }), eggplant: ing('main', 'חצילים בפרוסות', 2, 'piece', { singular: 'חציל בפרוסות', short: 'חצילים', shortSingular: 'חציל' }) }[id];
    const coat = { breadcrumbs: [ing('coat', 'פירורי לחם', 1.5, 'cup')], cornflakes: [ing('coat', 'קורנפלקס כתוש גס', 2, 'cup', { short: 'קורנפלקס' })], sesame: [ing('coat', 'פירורי לחם', 1, 'cup'), ing('sesame', 'שומשום', 0.5, 'cup')], matzomeal: [ing('coat', 'קמח מצה', 1.5, 'cup')], cornflour: [ing('coat', 'קורנפלור לציפוי', 1, 'cup', { short: 'קורנפלור' })], groundalmonds: [ing('coat', 'שקדים טחונים', 1.5, 'cup')] }[c as 'sesame'];
    const starch = c === 'cornflour' || c === 'groundalmonds', wheat = ['breadcrumbs', 'cornflakes', 'sesame'].includes(c);
    // A thin batter of mustard holds the crumbs where there is no egg.
    const dredge = !eggless && (wheat ? ing('flour', 'קמח', 0.5, 'cup') : c === 'groundalmonds' && ing('flour', 'קורנפלור', 0.5, 'cup'));
    const salt = ing('salt', 'מלח', 1, 'tsp'), eggs = ing('eggs', 'ביצים', 2, 'piece', { singular: 'ביצה' });
    const zest = taste === 'lemon' && ing('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), juice = taste === 'lemon' && ing('lemon', 'מיץ לימון, להגשה', 3, 'tbsp', { short: 'מיץ לימון' });
    const spice = { mustard: only(garlicOf(2), !eggless && ing('mustard', 'חרדל', 1, 'tbsp')), paprika: [garlicOf(2), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })], lemon: [], plain: [pepper(0.5)] }[taste as 'plain'];
    const sticky = only(...(eggless ? [ing('flour', starch ? 'קורנפלור' : 'קמח', 0.5, 'cup'), ing('batterwater', 'מים לבלילה', starch ? 0.33 : 0.5, 'cup', { short: 'מים' }), ing('mustard', 'חרדל', 2, 'tbsp')] : [eggs]), ...spice, hot, !slices && salt);
    const oil = oven ? ing('oil', 'שמן', 4, 'tbsp') : ing('oil', 'שמן לטיגון', 1, 'cup', { short: 'שמן' });
    const time = (oven ? { chickenbreast: '18–22 דק׳', fish: '14–18 דק׳', tofu: '20–25 דק׳', eggplant: '25–30 דק׳' } : { chickenbreast: '6–8 דק׳', fish: '5–7 דק׳', tofu: '6–8 דק׳', eggplant: '8–10 דק׳' })[id];
    const gentle = c === 'groundalmonds' || c === 'cornflakes', the = { chickenbreast: 'העוף', fish: 'הדג', tofu: 'הטופו', eggplant: 'החציל' }[id];
    const zested = '{zest?מלימון אחד|מ-# לימונים}';
    return {
      title: `שניצל ${{ chickenbreast: 'עוף', fish: 'דג', tofu: 'טופו', eggplant: 'חצילים' }[id]}${hot ? ' חריף' : ''}${{ cornflakes: ' בקורנפלקס', sesame: ' בשומשום', groundalmonds: ' בשקדים' }[c] ?? ''}`, category: id === 'chickenbreast' ? 'meat' : id === 'fish' ? 'fish' : 'sides', minutes: (oven ? 50 : 40) + (slices ? (oven ? 15 : 25) : 0),
      parts: only({ name: 'לשניצל', ingredients: only(main, ...sticky, slices && salt) }, { name: 'לציפוי', ingredients: only(dredge, ...coat, zest) }, { name: oven ? 'לאפייה ולהגשה' : 'לטיגון ולהגשה', ingredients: only(oil, juice) }),
      steps: only(
        oven && step('heat', 'מחממים', 'מראש', 'תנור ל-210°. לרפד תבנית.', 'תנור ל-210°. מרפדים תבנית גדולה בנייר אפייה.', 'התנור הגיע לחום.'),
        slices && step('salt', 'ממליחים', '15 דק׳', '{main}, עם {salt}. לייבש.', 'פורסים {main} לעובי סנטימטר, ומפזרים {salt} משני הצדדים. מחכים, ומייבשים היטב בנייר סופג. ציפוי לא נדבק לחציל רטוב.', 'יצאו טיפות מים, והפרוסות יבשות.'),
        step('dip', 'מסדרים', '4 דק׳', `${dredge ? 'בצלחת {flour}. ' : ''}בקערה ${refs(sticky)}. בצלחת ${refs(coat)}${zest ? ` עם גרידה ${zested}` : ''}.`, `${dredge ? 'בצלחת אחת {flour}. ' : ''}בקערה רחבה ${refs(sticky)}, ${eggless ? 'ומערבבים עד שאין גושים' : 'וטורפים'}. בצלחת ${dredge ? 'שנייה ' : ''}${refs(coat)}${zest ? ` עם גרידה ${zested}` : ''}.`, eggless ? 'הבלילה חלקה, ונוזלת לאט מהכף.' : 'הכול מוכן בשורה, ליד הכיריים.'),
        step('coat', 'מצפים', '10 דק׳', `${slices ? 'את החציל' : '{main}'}: ${dredge ? 'בקמח, ' : ''}${eggless ? 'בבלילה' : 'בביצה'}, ובציפוי. להדק ביד.`.replace('בקמח', wheat ? 'בקמח' : 'בקורנפלור'), `${{ chickenbreast: 'משטחים {main} לעובי סנטימטר, כדי שיהיה מוכן בפנים לפני שהציפוי נשרף. ', fish: 'מייבשים {main} היטב בנייר סופג. ', tofu: 'סוחטים {main} בין שתי מגבות נייר. ', eggplant: '' }[id]}${dredge ? `טובלים כל חתיכה ${wheat ? 'בקמח' : 'בקורנפלור'} ומנערים, אחר כך ` : 'טובלים כל חתיכה '}${eggless ? 'בבלילה' : 'בביצה'}, ובסוף בציפוי. מהדקים ביד משני הצדדים.${id === 'chickenbreast' || id === 'fish' ? ' מה שנשאר מהביצה ומהציפוי זורקים.'.replace('מהביצה', eggless ? 'מהבלילה' : 'מהביצה') : ''}`, 'הציפוי מכסה הכול, ולא נושר.'),
        oven ? step('cook', 'אופים', '{time}', 'להבריש ב-{oil}. 210°, {time}. להפוך באמצע.', `מניחים בתבנית ברווחים, ומברישים משני הצדדים ב-{oil}. 210°, {time}. הופכים באמצע הזמן.`, `הציפוי זהוב ופריך. ${{ chickenbreast: `חותכים את החתיכה העבה: ${NO_PINK}.`, fish: 'הדג לבן ואטום גם במרכז.', tofu: 'הטופו חם גם במרכז.', eggplant: 'החציל רך כשדוקרים אותו.' }[id]}`, { showsScalingNote: true })
          : step('cook', 'מטגנים', '{time}', `ב-{oil}, אש ${gentle ? 'בינונית־נמוכה' : 'בינונית'}, {time}. להפוך באמצע.`, `מחממים {oil} במחבת רחבה, עד שפירור שנופל בו מבעבע. מטגנים על אש ${gentle ? 'בינונית־נמוכה, כי הציפוי הזה נשרף מהר' : 'בינונית'}, {time} לכל סבב, והופכים באמצע. מניחים על נייר סופג.`, `הציפוי זהוב ופריך. ${{ chickenbreast: `חותכים את החתיכה העבה: ${NO_PINK}.`, fish: 'הדג לבן ואטום גם במרכז.', tofu: 'הטופו חם גם במרכז.', eggplant: 'החציל רך כשדוקרים אותו.' }[id]}`, { showsScalingNote: true }),
        juice && step('serve', 'מגישים', '1 דק׳', 'לזלף {lemon} ליד השולחן.', `מזלפים {lemon} רק כשאוכלים, אחרת הציפוי מתרכך.`, `${the} חם, והציפוי עדיין פריך.`),
      ),
      scaling: oven ? [{ upTo: 1.1, setup: 'אופים בתבנית תנור אחת', time }, { upTo: 2.1, setup: 'אופים בשתי תבניות תנור', time, note: 'שתי תבניות יחד: מחליפים ביניהן באמצע האפייה.' }, { upTo: 4, setup: 'אופים ב-{n} תבניות תנור', time, note: 'אופים בסבבים, עד שתי תבניות בכל פעם. מה שמחכה נשאר במקרר.' }]
        : onStove(slices ? 'מטגנים בשלושה סבבים, במחבת 28 ס״מ' : 'מטגנים בשני סבבים, במחבת 28 ס״מ', slices ? 'מטגנים בשתי מחבתות, שלושה סבבים בכל אחת' : 'מטגנים בשתי מחבתות, שני סבבים בכל אחת', slices ? 'מטגנים בשתי מחבתות, בהרבה סבבים' : 'מטגנים בשתי מחבתות, ב-{n} סבבים בכל אחת', time, `הזמן הוא לכל סבב. מחבת צפופה מתקררת, והציפוי סופג שמן.${slices ? ' מוסיפים שמן בין הסבבים, כי חציל שותה אותו.' : ''}`, { setup: slices ? 'מטגנים במחבת, 28 ס״מ, בשני סבבים' : 'מטגנים במחבת, 28 ס״מ, בסבב אחד' }, 'הזמן הוא לכל סבב. מחליפים שמן כשהוא מתכהה, ושומרים את המוכנים בתנור, 100°.'),
    };
  },
};

/* ---------- pancakes ---------- */

const sweet = (id: string, name: string, more: Partial<Option> = {}): Option => ({ id, name, except: ['savory'], ...more }), savory = (o: Option): Option => not(o, 'sweet');
const quarter = (n: number) => Math.round(n * 4) / 4;
const pancake: Template = {
  id: 'pancake', name: 'פנקייק', blurb: 'מתוק לבוקר, או מלוח לערב',
  ahead: 'הבלילה לא מחכה. פנקייקים מוכנים אפשר להקפיא, ולחמם בטוסטר או במחבת.',
  slots: [
    { id: 'style', title: 'מתוק או מלוח', min: 1, max: 1, options: [{ id: 'sweet', name: 'מתוק', needs: [], tastes: ['sweet'] }, { id: 'savory', name: 'מלוח', needs: [] }] },
    { id: 'add', title: 'מה בפנים', min: 0, max: 2, best: 1, options: [sweet('banana', 'בננות'), sweet('apple', 'תפוחים'), sweet('berries', 'פירות יער'), sweet('chocolate', 'שוקולד'), savory({ id: 'corn', name: 'תירס' }), savory({ id: 'zucchini', name: 'קישואים' }), savory({ id: 'springonion', name: 'בצל ירוק' }), savory({ id: 'spinach', name: 'תרד' }), savory(dairy('feta', 'בולגרית')), savory(dairy('yellowcheese', 'גבינה צהובה'))] },
    { id: 'taste', title: 'תיבול, אם רוצים', min: 0, max: 1, best: 1, options: [sweet('vanilla', 'וניל'), sweet('cinnamon', 'קינמון'), sweet('lemon', 'גרידת לימון'), savory({ id: 'oregano', name: 'אורגנו' }), savory({ id: 'paprika', name: 'פפריקה' })] },
    { id: 'flour', title: 'הקמח', min: 1, max: 1, options: [{ id: 'flour', name: 'קמח' }, { id: 'oats', name: 'שיבולת שועל' }, { id: 'groundalmonds', name: 'שקדים טחונים, בלי קמח', plain: true }] },
    { id: 'egg', title: 'הביצים', min: 1, max: 1, options: [{ id: 'egg', name: 'עם ביצים', needs: ['eggs'] }, { id: 'noegg', name: 'בלי ביצים', needs: ['vinegar'], except: ['oats', 'groundalmonds'], plain: true }] },
    { id: 'liquid', title: 'הנוזל', min: 1, max: 1, options: [dairy('milk', 'חלב'), dairy('yogurt', 'יוגורט'), { id: 'coconutmilk', name: 'קרם קוקוס' }, sweet('orange', 'מיץ תפוזים'), { id: 'plain', name: 'מים', needs: [], plain: true }] },
    { id: 'top', title: 'מעל, אם רוצים', min: 0, max: 1, best: 1, options: [sweet('honey', 'דבש'), sweet('silan', 'סילאן'), savory({ ...dairy('sourcream', 'שמנת חמוצה'), tastes: ['creamy'] })] },
  ],
  build: p => {
    const isSweet = first(p, 'style') === 'sweet', eggless = first(p, 'egg') === 'noegg', oats = first(p, 'flour') === 'oats', nutty = first(p, 'flour') === 'groundalmonds', l = first(p, 'liquid')!, taste = first(p, 'taste'), ids = p.add!, over = first(p, 'top');
    // Almonds and oats hold less than wheat flour does: of two fruits, half of each.
    const half = (oats || nutty) && ids.filter(i => ['banana', 'apple', 'berries'].includes(i)).length === 2 ? 0.5 : 1;
    const all = ids.map(id => ({
      banana: ing('banana', 'בננות מעוכות', 2 * half, 'piece', { singular: 'בננה מעוכה' }), apple: ing('apple', 'תפוחים מגוררים', 2 * half, 'piece', { singular: 'תפוח מגורר' }), berries: ing('berries', 'פירות יער', half, 'cup'), chocolate: ing('chocolate', 'שוקולד מריר קצוץ', 0.5, 'cup', { short: 'שוקולד קצוץ' }),
      corn: ing('corn', 'גרגרי תירס', 1, 'cup'), zucchini: ing('zucchini', 'קישואים מגוררים וסחוטים', 2, 'piece', { singular: 'קישוא מגורר וסחוט' }), springonion: ing('springonion', 'בצל ירוק קצוץ', 0.5, 'cup'), spinach: ing('spinach', 'עלי תרד קצוצים דק', 2, 'cup'), feta: { ...cheese('feta', 0.75)!, id: 'feta' }, yellowcheese: { ...cheese('yellowcheese', 1)!, id: 'yellowcheese' },
    })[id as 'banana']);
    const mashed = all.filter(i => i.id === 'banana'), add = all.filter(i => i.id !== 'banana'), moist = Math.ceil(ids.filter(i => ['banana', 'apple', 'zucchini'].includes(i)).length * half);
    // Fruit and grated vegetables bring water of their own. Without eggs the liquid does their part.
    // Ground almonds drink almost nothing, and only eggs hold them: one more when there is fruit in it.
    const cups = nutty ? (moist ? 0.25 : 0.5) : (oats ? 1.25 : 1.75) - 0.25 * moist + (eggless ? 0.25 : 0), thick = l === 'yogurt' || l === 'coconutmilk', part = thick ? quarter(cups * 0.6) : cups;
    const liquid = ing('liquid', { milk: 'חלב', yogurt: 'יוגורט', coconutmilk: 'קרם קוקוס', orange: 'מיץ תפוזים', plain: 'מים' }[l]!, part, 'cup'), water = thick && cups > part && ing('water', 'מים', cups - part, 'cup');
    const eggs = !eggless && ing('eggs', 'ביצים', nutty && moist ? 4 : oats || nutty ? 3 : 2, 'piece', { singular: 'ביצה' }), fat = ing('fat', 'שמן', nutty ? 1 : l === 'coconutmilk' ? 2 : 3, 'tbsp'), panOil = ing('oil', 'שמן למחבת', 1, 'tbsp', { short: 'שמן' }), vinegar = eggless && ing('vinegar', 'חומץ', 1, 'tbsp');
    const vanilla = taste === 'vanilla' && ing('vanilla', 'תמצית וניל', 1, 'tsp'), zest = taste === 'lemon' && ing('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' });
    const spice = taste && { cinnamon: ing('spice', 'קינמון', 1, 'tsp'), oregano: ing('spice', 'אורגנו יבש', 1, 'tsp'), paprika: ing('spice', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' }) }[taste as 'cinnamon'];
    const flour = nutty ? ing('flour', 'שקדים טחונים', 2, 'cup') : oats ? ing('flour', 'שיבולת שועל דקה', 2, 'cup', { short: 'שיבולת שועל' }) : ing('flour', 'קמח לבן', 2, 'cup', { short: 'קמח' });
    const dry = only(flour, isSweet && ing('sugar', 'סוכר', ids.includes('banana') || ids.includes('chocolate') ? 2 : 3, 'tbsp'), ing('powder', 'אבקת אפייה', eggless ? 4 : oats || nutty ? 2 : 3, 'tsp'), spice, ing('salt', 'מלח', isSweet ? 0.25 : ids.includes('feta') || (nutty && ids.includes('yellowcheese')) ? 0.5 : nutty ? 0.75 : 1, 'tsp'));
    const wet = only(eggs, liquid, water, fat, vanilla, vinegar, ...mashed), wetText = zest ? `${wet.map(i => `{${i.id}}`).join(', ')} וגרידה {zest?מלימון אחד|מ-# לימונים}` : refs(wet);
    const top = over && { honey: ing('top', 'דבש', 4, 'tbsp'), silan: ing('top', 'סילאן', 4, 'tbsp'), sourcream: ing('top', 'שמנת חמוצה', 0.5, 'cup') }[over as 'honey'];
    const names: Record<string, string> = { banana: 'בננות', apple: 'תפוחים', berries: 'פירות יער', chocolate: 'שוקולד', corn: 'תירס', zucchini: 'קישואים', springonion: 'בצל ירוק', spinach: 'תרד', feta: 'בולגרית', yellowcheese: 'גבינה צהובה', vanilla: 'וניל', cinnamon: 'קינמון', lemon: 'לימון' };
    const said = only(...ids, isSweet && taste).slice(0, 2).map(i => names[i]!), milky = l === 'milk' || l === 'yogurt' || ids.includes('feta') || ids.includes('yellowcheese') || over === 'sourcream';
    return {
      title: isSweet ? (nutty ? `פנקייק ${and(['שקדים', ...said])}` : said.length ? `פנקייק ${and(said)}` : 'פנקייק פשוט') : titled(nutty ? 'פנקייק שקדים מלוח' : 'פנקייק מלוח', '', said), category: isSweet ? 'cakes' : milky ? 'dairy' : 'sides', minutes: 5 * Math.ceil(((oats ? 40 : 35) + (moist ? 10 : 0) + (!oats && !moist && (ids.length > 0 || eggless) ? 5 : 0)) / 5),
      parts: only({ name: 'לבלילה', ingredients: [...dry, ...wet, ...only(zest)] }, add.length > 0 && { name: 'בפנים', ingredients: add }, { name: 'למחבת ולהגשה', ingredients: only(panOil, top) }),
      steps: only(
        step('dry', 'מערבבים', '1 דק׳', `${refs(dry)}.`, `בקערה גדולה ${refs(dry)}.${oats ? ' מי שרוצה מרקם חלק טוחן קודם את שיבולת השועל.' : ''}`, 'הכול מפוזר באופן שווה.'),
        step('wet', 'טורפים', '2 דק׳', `${wetText}, בקערה נפרדת.`, `בקערה נפרדת ${wetText}. טורפים עד שאחיד.`, mashed.length ? 'התערובת אחידה. מעט גושים של בננה זה בסדר.' : 'התערובת אחידה.'),
        step('join', 'מאחדים', '1 דק׳', 'הנוזלים לתוך היבשים. לערבב קצר.', `שופכים את הנוזלים לתוך היבשים, ומערבבים רק עד שלא רואים ${nutty ? 'שקדים יבשים' : oats ? 'שיבולת שועל יבשה' : 'קמח יבש. ערבוב ארוך עושה פנקייק קשה'}.`, 'הבלילה סמיכה, ונוזלת לאט מהכף. גושים קטנים זה בסדר.'),
        add.length > 0 && step('add', 'מקפלים', '1 דק׳', `${refs(add)}.`, `מוסיפים ${refs(add)}, ומקפלים פעמיים או שלוש.${ids.includes('berries') ? ' קפואים? מפזרים אותם על הפנקייק במחבת, אחרת כל הבלילה נצבעת.' : ''}`, 'התוספת מפוזרת בכל הבלילה.'),
        step('rest', 'מחכים', oats ? '10 דק׳' : '5 דק׳', nutty ? 'הבלילה מתייצבת מעט.' : oats ? 'שיבולת השועל סופחת ומסמיכה.' : 'הבלילה נחה ותופחת מעט.', `משאירים את הבלילה לנוח, ובינתיים מחממים מחבת.${oats ? ' שיבולת השועל סופחת נוזלים. אם נעשה סמיך מדי, מוסיפים כף או שתיים מים.' : nutty ? ' סמיך מדי? כף או שתיים מים.' : ''}`, 'הבלילה הסמיכה מעט, ויש בה בועות קטנות.'),
        step('cook', 'מטגנים', '{time}', nutty ? 'שלוש כפות לכל אחד, ב-{oil}, אש נמוכה, {time}. להפוך בעדינות.' : 'רבע כוס לכל אחד, ב-{oil}, אש בינונית־נמוכה, {time}. להפוך כשיש בועות.', `מושחים מחבת במעט מתוך {oil}, ושופכים ${nutty ? 'שלוש כפות' : 'רבע כוס'} בלילה לכל פנקייק. אש ${nutty ? 'נמוכה' : 'בינונית־נמוכה'}, {time} לכל סבב. ${nutty ? 'שקדים משחימים מהר, ובלי קמח הפנקייק עדין: עושים אותו קטן, והופכים במרית רחבה כשהשוליים יציבים.' : 'הופכים כשעולות בועות והשוליים יבשים.'} מושחים שוב לפני כל סבב.`, 'זהוב משני הצדדים, ובמרכז אין בלילה רטובה.', { showsScalingNote: true }),
        top && step('serve', 'מגישים', '1 דק׳', '{top} מעל.', `עורמים בצלחת, ומחלקים מעל {top}.${over === 'honey' ? ' דבש לא נותנים לתינוק עד גיל שנה.' : ''}`, 'חם ורך.'),
      ),
      scaling: onStove('מטגנים במחבת 28 ס״מ, שלושה בכל סבב', 'מטגנים בשתי מחבתות, שלושה בכל סבב', 'מטגנים בשתי מחבתות, שלושה בכל סבב', '4–5 דק׳', 'הזמן הוא לכל סבב. שומרים את המוכנים חמים בתנור, 100°.', { setup: 'מטגנים במחבת 24 ס״מ, שניים בכל סבב' }, 'הזמן הוא לכל סבב, ויש הרבה סבבים. שומרים את המוכנים חמים בתנור, 100°.'),
    };
  },
};

/* ---------- a cake without flour ---------- */

const almondCake: Template = {
  id: 'almondcake', name: 'עוגת שקדים', blurb: 'בלי קמח, לחה ונשמרת כמה ימים',
  ahead: 'אפשר לאפות יום או יומיים מראש. היא נעשית לחה יותר. שומרים מכוסה, ועם פרי במקרר.',
  slots: [
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [{ id: 'orange', name: 'תפוז' }, { id: 'lemon', name: 'לימון' }, { id: 'vanilla', name: 'וניל' }, { id: 'cinnamon', name: 'קינמון' }] },
    { id: 'add', title: 'מה עוד בפנים', min: 0, max: 1, best: 1, options: [{ id: 'chocolate', name: 'שוקולד' }, { id: 'berries', name: 'פירות יער' }, { id: 'apple', name: 'תפוחים' }, { id: 'coconut', name: 'קוקוס' }, { id: 'raisins', name: 'צימוקים' }] },
    { id: 'fat', title: 'שמן או חמאה', min: 1, max: 1, options: [{ id: 'oil', name: 'שמן' }, dairy('butter', 'חמאה')] },
  ],
  build: p => {
    const taste = first(p, 'taste')!, extra = first(p, 'add'), coconut = extra === 'coconut' && ing('coconut', 'קוקוס טחון', 0.5, 'cup'), fruit = extra === 'apple' || extra === 'berries';
    const add = extra && !coconut && { chocolate: ing('chocolate', 'שוקולד מריר קצוץ', 0.75, 'cup', { short: 'שוקולד קצוץ' }), berries: ing('berries', 'פירות יער', 1, 'cup'), apple: ing('apple', 'תפוחים בקוביות קטנות', 1, 'piece', { singular: 'תפוח בקוביות קטנות', short: 'תפוחים', shortSingular: 'תפוח' }), raisins: ing('raisins', 'צימוקים', 0.5, 'cup') }[extra as 'berries'];
    const eggs = ing('eggs', 'ביצים', 5, 'piece', { singular: 'ביצה' }), sugar = ing('sugar', 'סוכר', 1, 'cup'), fat = ing('fat', first(p, 'fat') === 'butter' ? 'חמאה מומסת' : 'שמן', 0.33, 'cup');
    const citrus = taste === 'orange' || taste === 'lemon', zest = citrus && (taste === 'orange' ? ing('zest', 'תפוזים, רק הגרידה', 1, 'piece', { singular: 'תפוז, רק הגרידה', short: 'תפוזים', shortSingular: 'תפוז' }) : ing('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }));
    const juice = citrus && (taste === 'orange' ? ing('juice', 'מיץ תפוזים', 0.25, 'cup') : ing('juice', 'מיץ לימון', 3, 'tbsp')), vanilla = taste === 'vanilla' && ing('vanilla', 'תמצית וניל', 2, 'tsp');
    const dry = only(ing('almonds', 'שקדים טחונים', coconut ? 2 : 2.5, 'cup'), coconut, taste === 'cinnamon' && ing('cinnamon', 'קינמון', 2, 'tsp'), ing('powder', 'אבקת אפייה', 1, 'tsp'), ing('salt', 'מלח', 0.25, 'tsp'));
    const wetText = citrus ? `{fat}, {juice} וגרידה ${taste === 'orange' ? '{zest?מתפוז אחד|מ-# תפוזים}' : '{zest?מלימון אחד|מ-# לימונים}'}` : refs(only(fat, vanilla));
    const longer = fruit ? 5 : 0, minutes = (from: number, to: number) => `${from + longer}–${to + longer} דק׳`;
    return {
      title: `עוגת ${and(only('שקדים', extra && { chocolate: 'שוקולד', berries: 'פירות יער', apple: 'תפוחים', coconut: 'קוקוס', raisins: 'צימוקים' }[extra], { orange: 'תפוז', lemon: 'לימון', vanilla: 'וניל', cinnamon: 'קינמון' }[taste]))}`, category: 'cakes', minutes: fruit ? 65 : 60, servings: { amount: 10, one: 'פרוסה אחת', many: 'פרוסות' },
      parts: only({ name: 'לבלילה', ingredients: only(eggs, sugar, fat, juice, zest, vanilla, ...dry) }, add && { name: 'בפנים', ingredients: [add] }),
      steps: only(
        step('heat', 'מחממים', 'מראש', 'תנור ל-170°. לרפד תבנית.', 'תנור ל-170°, חום עליון ותחתון. מרפדים את התחתית בנייר אפייה, ומשמנים את הדפנות. העוגה הזאת עדינה ונדבקת בקלות.', 'התנור הגיע לחום.'),
        step('whisk', 'טורפים', '5 דק׳', '{eggs} + {sugar}, עד בהיר ותפוח.', 'בקערה גדולה {eggs} עם {sugar}. טורפים היטב במטרפה ידנית. אין כאן קמח, והאוויר שבביצים הוא שמרים את העוגה.', 'התערובת בהירה, תפוחה ונוזלת לאט.'),
        step('wet', 'מוסיפים', '1 דק׳', `${wetText}.`, `לקערה ${wetText}. מערבבים קצר.`, 'התערובת חלקה.'),
        step('dry', 'מקפלים', '2 דק׳', `${refs(dry)}. בעדינות.`, `מוסיפים ${refs(dry)}. מקפלים בעדינות, מלמטה למעלה, כדי לא להוציא את האוויר. יש רק שקדים שלמים? טוחנים אותם קודם בלחיצות קצרות, שלא יהפכו לממרח.${add ? '' : ' שופכים לתבנית.'}`, 'לא רואים שקדים יבשים.'),
        add && step('add', 'מפזרים', '1 דק׳', fruit ? `לתבנית, ומעל {${add.id}}.` : `{${add.id}}, ולקפל פעמיים.`, fruit ? `שופכים לתבנית, ומפזרים מעל {${add.id}}. פרי שמקפלים לתוך הבלילה הזאת שוקע לתחתית.${extra === 'berries' ? ' קפואים? ישר מהמקפיא, ועוד 5–10 דקות בתנור.' : ''}` : `מוסיפים {${add.id}}, מקפלים פעמיים או שלוש, ושופכים לתבנית.`, 'התוספת מפוזרת בכל העוגה.'),
        step('bake', 'אופים', '{time}', '170°, {time}, עד שקיסם יוצא כמעט יבש.', '170°, {time}, במרכז התנור. משחימה מהר? מכסים בנייר אפייה. מצננים לגמרי בתבנית לפני שמוציאים. חמה היא מתפוררת.', 'המרכז קפיצי, וקיסם יוצא עם מעט פירורים לחים.', { showsScalingNote: true }),
      ),
      scaling: [
        { upTo: 0.6, setup: 'אופים בתבנית עגולה, 18 ס״מ', time: minutes(28, 32), note: 'עוגה קטנה נאפית מהר. בודקים מוקדם.' },
        { upTo: 1.1, setup: 'אופים בתבנית עגולה, 24 ס״מ', time: minutes(35, 40) },
        { upTo: 1.6, setup: 'אופים בתבנית עגולה, 28 ס״מ', time: minutes(38, 43), note: 'הכמות גדולה מדי לתבנית של 24 ס״מ.' },
        { upTo: 2.1, setup: 'אופים בתבנית מלבנית, 25×35 ס״מ', time: minutes(35, 40), note: 'העוגה רחבה ונמוכה יותר, ולכן בודקים מוקדם.' },
        { upTo: 4, setup: 'אופים ב-{n} תבניות עגולות, 24 ס״מ', time: minutes(35, 40), note: 'מחלקים ל-{n} תבניות. זמן האפייה לא מוכפל.' },
      ],
    };
  },
};

export const MORE: Template[] = [toast, ptitim, schnitzel, pancake, almondCake];
