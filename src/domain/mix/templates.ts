import type { Ingredient } from '../recipe';
import { and, HEAT, heat, ing, onStove, only, PORTIONS, refs, step, titled, vegetables, vegetableSlot, type Option, type Picks, type Template } from './kit';

/** Common kitchen ratios, written so that anything that can be chosen gives a dish that works. See docs/mix.md. */

const first = (p: Picks, slot: string) => p[slot]?.[0];
const NO_PINK = 'אין ורוד במרכז';

const RAW: Record<string, () => Ingredient> = {
  chickenbreast: () => ing('main', 'חזה עוף ברצועות', 500, 'gram', { short: 'חזה עוף' }),
  ground: () => ing('main', 'בשר טחון', 400, 'gram'),
  tuna: () => ing('main', 'טונה מסוננת', 280, 'gram'),
  chickpeas: () => ing('main', 'גרגרי חומוס מבושלים', 2, 'cup'),
  tofu: () => ing('main', 'טופו קשה בקוביות', 400, 'gram', { short: 'טופו' }),
  eggs: () => ing('main', 'ביצים', 4, 'piece', { singular: 'ביצה' }),
};
const MAIN: Record<string, { title: string; the: string }> = {
  chickenbreast: { title: 'עוף', the: 'העוף' }, chickenparts: { title: 'עוף', the: 'העוף' }, ground: { title: 'בשר', the: 'הבשר' }, tuna: { title: 'טונה', the: 'הטונה' },
  chickpeas: { title: 'חומוס', the: 'החומוס' }, tofu: { title: 'טופו', the: 'הטופו' }, eggs: { title: 'ביצים', the: 'הביצים' }, feta: { title: 'בולגרית', the: 'הבולגרית' }, fish: { title: 'דג', the: 'הדג' },
};
const O: Record<string, Option> = {
  chickenbreast: { id: 'chickenbreast', name: 'חזה עוף', kosher: 'בשרי' }, chickenparts: { id: 'chickenparts', name: 'שוקי עוף', kosher: 'בשרי' }, ground: { id: 'ground', name: 'בשר טחון', kosher: 'בשרי' },
  tuna: { id: 'tuna', name: 'טונה' }, chickpeas: { id: 'chickpeas', name: 'חומוס' }, tofu: { id: 'tofu', name: 'טופו' }, eggs: { id: 'eggs', name: 'ביצים' },
};
const dairy = (id: string, name: string): Option => ({ id, name, kosher: 'חלבי' });
const CHEESE: Option[] = [dairy('yellowcheese', 'גבינה צהובה'), dairy('mozzarella', 'מוצרלה'), { ...dairy('feta', 'בולגרית'), tastes: ['salty'] }, { ...dairy('parmesan', 'פרמזן'), tastes: ['salty'] }];
const cheese = (id: string | undefined, cups: number): Ingredient | undefined => {
  const name = { yellowcheese: 'גבינה צהובה מגוררת', mozzarella: 'מוצרלה מגוררת', feta: 'בולגרית מפוררת', parmesan: 'פרמזן מגורר' }[id ?? ''];
  return name ? ing('cheese', name, id === 'parmesan' ? cups / 2 : cups, 'cup') : undefined;
};

/** Rice and the like, cooked beside the pan. */
const GRAINS: Option[] = [{ id: 'rice', name: 'אורז' }, { id: 'pasta', name: 'פסטה או אטריות' }, { id: 'couscous', name: 'קוסקוס' }, { id: 'bulgur', name: 'בורגול' }];
function grain(id: string | undefined, cups: number) {
  if (!id) return null;
  if (id === 'pasta') {
    const items = [ing('grain', 'פסטה או אטריות', Math.round(cups * 4) * 50, 'gram', { short: 'פסטה' })];
    return { items, minutes: 12, step: step('grain', 'מבשלים', '10 דק׳', '{grain} במים רותחים ומלוחים. לסנן.', '{grain} בסיר גדול עם מים רותחים ומלוחים, לפי הזמן שעל האריזה. מסננים.', 'הפסטה רכה, ועדיין מעט נגיסה.') };
  }
  const [name, ratio, minutes] = ({ rice: ['אורז', 1.5, 18], couscous: ['קוסקוס', 1, 5], bulgur: ['בורגול', 1.5, 20] } as const)[id as 'rice' | 'couscous' | 'bulgur'];
  const items = [ing('grain', name, cups, 'cup'), ing('grainwater', id === 'rice' ? 'מים לאורז' : 'מים רותחים', cups * ratio, 'cup', { short: 'מים' })];
  return {
    items, minutes: minutes + 5,
    step: id === 'rice'
      ? step('grain', 'מבשלים', `${minutes} דק׳`, '{grain} + {grainwater}, מכוסה, אש נמוכה.', `{grain} עם {grainwater} בסיר קטן. מביאים לרתיחה, מכסים, מנמיכים ומבשלים ${minutes} דקות. מכבים ומשאירים מכוסה.`, 'המים נספגו והאורז רך.')
      : step('grain', 'משרים', `${minutes} דק׳`, '{grain} + {grainwater}, מכוסה. לפורר במזלג.', `{grain} עם {grainwater} בקערה, מכסים ומחכים ${minutes} דקות. מפוררים במזלג.`, 'המים נספגו והגרגרים נפרדים.'),
  };
}

const stirFry: Template = {
  id: 'stirfry', name: 'מוקפץ', blurb: 'ירקות פריכים ורוטב, במחבת אחת',
  slots: [
    { id: 'main', title: 'העיקר, אם רוצים', min: 0, max: 1, best: 1, options: [O.chickenbreast!, O.tofu!, O.eggs!] },
    vegetableSlot(['pepper', 'carrot', 'cabbage', 'broccoli', 'zucchini', 'mushrooms', 'onion', 'cauliflower', 'peas'], 2, 4, 3),
    { id: 'taste', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'soy', name: 'סויה ודבש', needs: ['soy', 'honey', 'garlic'], tastes: ['sweet', 'salty'] }, { id: 'chili', name: 'צ׳ילי מתוק', needs: ['chilisauce', 'soy'], tastes: ['sweet', 'salty'] },
      { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic', 'honey'], tastes: ['sour'] }, { id: 'coconut', name: 'קוקוס וקארי', needs: ['coconutmilk', 'curry'], tastes: ['creamy'] },
      { id: 'soygarlic', name: 'סויה ושום', needs: ['soy', 'garlic'], tastes: ['salty'] }, { id: 'sweetsour', name: 'חמוץ־מתוק', needs: ['vinegar', 'sugar', 'tomatopaste', 'soy'], tastes: ['sweet', 'sour'] }] },
    { id: 'grain', title: 'על מה מגישים', min: 0, max: 1, best: 1, options: GRAINS.slice(0, 3) },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), main = id ? RAW[id]!() : null, veg = vegetables(p.veg!, 700, 'ברצועות'), g = grain(first(p, 'grain'), 1.5);
    const hot = heat(p), sauce = only(...{
      soy: [ing('soy', 'רוטב סויה', 4, 'tbsp'), ing('honey', 'דבש', 2, 'tbsp'), ing('garlic', 'שום כתוש', 3, 'clove', { short: 'שום' })],
      chili: [ing('chilisauce', 'רוטב צ׳ילי מתוק', 5, 'tbsp', { short: 'צ׳ילי מתוק' }), ing('soy', 'רוטב סויה', 2, 'tbsp')],
      lemon: [ing('lemon', 'מיץ לימון', 3, 'tbsp'), ing('honey', 'דבש', 1, 'tbsp'), ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' }), ing('salt', 'מלח', 1, 'tsp')],
      coconut: [ing('coconutmilk', 'קרם קוקוס', 1, 'cup'), ing('curry', 'אבקת קארי', 2, 'tsp'), ing('salt', 'מלח', 1, 'tsp')],
      soygarlic: [ing('soy', 'רוטב סויה', 4, 'tbsp'), ing('garlic', 'שום כתוש', 5, 'clove', { short: 'שום' }), ing('water', 'מים', 2, 'tbsp')],
      sweetsour: [ing('vinegar', 'חומץ', 3, 'tbsp'), ing('sugar', 'סוכר', 3, 'tbsp'), ing('paste', 'רסק עגבניות', 2, 'tbsp'), ing('soy', 'רוטב סויה', 1, 'tbsp')],
    }[first(p, 'taste') as 'soy' | 'chili' | 'lemon' | 'coconut' | 'soygarlic' | 'sweetsour'], hot);
    const oil = ing('oil', 'שמן', 3, 'tbsp');
    const early = veg.hard.length ? veg.hard : veg.mid.length ? veg.mid : veg.soft;
    const late = veg.all.filter(v => !early.includes(v));
    const inOil = main ? '' : ' ב-{oil}';
    return {
      title: titled(`${id ? `מוקפץ ${MAIN[id]!.title}` : 'מוקפץ ירקות'}${hot ? ' חריף' : ''}`, veg.titles), category: id === 'chickenbreast' ? 'meat' : 'salads', minutes: g ? 35 : 25,
      parts: only({ name: 'למוקפץ', ingredients: only(main, ...veg.all, oil) }, { name: 'לרוטב', ingredients: sauce }, g && { name: 'לצד', ingredients: g.items }),
      steps: only(
        g?.step,
        step('sauce', 'מערבבים', '2 דק׳', `${refs(sauce)}, בקערית.`, `בקערית ${refs(sauce)}. הכול מוכן ליד הכיריים, כי ההקפצה מהירה.`, 'הרוטב אחיד.'),
        id === 'chickenbreast' && step('sear', 'צורבים', '6 דק׳', '{main} ב-{oil}, אש גבוהה. להוציא לצלחת.', '{main} ב-{oil} במחבת רחבה חמה מאוד, בשכבה אחת. לא מזיזים בדקה הראשונה, כדי שיזהיב. מוציאים לצלחת.', `העוף זהוב, ו${NO_PINK}.`),
        id === 'tofu' && step('sear', 'צורבים', '8 דק׳', '{main} ב-{oil}, אש גבוהה. להוציא לצלחת.', '{main} ב-{oil} במחבת רחבה. מייבשים את הטופו היטב לפני הטיגון, ומסובבים עד שמזהיב. מוציאים לצלחת.', 'הטופו זהוב ופריך מכל הצדדים.'),
        id === 'eggs' && step('sear', 'מקשקשים', '2 דק׳', '{main} ב-{oil}. להוציא לצלחת.', '{main} ב-{oil}, תוך כדי ערבוב. מוציאים לצלחת.', 'הביצים יציבות ולא נוזליות.'),
        step('early', 'מקפיצים', '4 דק׳', `${refs(early)}${inOil}, אש גבוהה.`, `${main ? 'באותה מחבת ' : 'במחבת רחבה וחמה '}${refs(early)}${inOil}, על אש גבוהה, ומערבבים כל הזמן. מחבת צפופה מאדה במקום לצרוב.`, 'הירקות מבריקים, מתחילים להתרכך ועדיין פריכים.'),
        late.length > 0 && step('late', 'מוסיפים', '4 דק׳', `${refs(late)}. להמשיך לערבב.`, `למחבת ${refs(late)}, וממשיכים לערבב על אש גבוהה.`, 'הצבע עז, והירקות רכים-פריכים.'),
        step('join', 'מאחדים', '2 דק׳', `${id ? `להחזיר את ${MAIN[id]!.the} ו` : ''}לשפוך את הרוטב.`, `${id ? `מחזירים את ${MAIN[id]!.the}, ` : ''}שופכים את הרוטב ומערבבים על אש גבוהה. טועמים ומתקנים מלח.`, 'הרוטב מבעבע ומצפה את הכול.'),
      ),
      scaling: onStove('מקפיצים במחבת רחבה, 28 ס״מ', 'מקפיצים בשתי מחבתות, או בשני סבבים', 'מקפיצים ב-{n} סבבים', '4 דק׳', 'כמות גדולה במחבת אחת מתאדה ולא נצרבת. עדיף שני סבבים.'),
    };
  },
};

const soup: Template = {
  id: 'soup', name: 'מרק', blurb: 'גם לירקות שצריך כבר לגמור',
  slots: [
    vegetableSlot(['onion', 'carrot', 'pumpkin', 'sweetpotato', 'potato', 'zucchini', 'cauliflower', 'broccoli', 'tomato', 'cabbage', 'mushrooms', 'spinach', 'peas', 'corn'], 2, 5, 4),
    { id: 'body', title: 'שיהיה משביע', min: 0, max: 1, best: 1, options: [{ id: 'redlentils', name: 'עדשים כתומות' }, { id: 'chickpeas', name: 'חומוס' }, { id: 'beans', name: 'שעועית' }, { id: 'rice', name: 'אורז' }, { id: 'ptitim', name: 'פתיתים' }] },
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [
      { id: 'cumin', name: 'כמון וכורכום', needs: ['cumin', 'turmeric'] }, { id: 'tomato', name: 'עגבניות ופפריקה', needs: ['tomatopaste', 'paprika'] },
      { id: 'thyme', name: 'שום ותימין', needs: ['garlic', 'thyme'] }, { id: 'coconut', name: 'ג׳ינג׳ר וקוקוס', needs: ['ginger', 'coconutmilk'], tastes: ['creamy'] }, { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic'], tastes: ['sour'] }] },
    { id: 'texture', title: 'המרקם', min: 1, max: 1, options: [{ id: 'chunky', name: 'עם חתיכות', needs: [] }, { id: 'smooth', name: 'טחון וחלק', needs: [] }] },
    HEAT,
  ],
  build: p => {
    const veg = vegetables(p.veg!, 900, 'בקוביות'), body = first(p, 'body');
    const onion = veg.all.find(v => v.id === 'onion'), rest = veg.all.filter(v => v !== onion);
    const extra = body && {
      redlentils: ing('body', 'עדשים כתומות', 1, 'cup'), chickpeas: ing('body', 'גרגרי חומוס מבושלים', 2, 'cup'), beans: ing('body', 'שעועית לבנה מבושלת', 2, 'cup'), rice: ing('body', 'אורז', 0.5, 'cup'), ptitim: ing('body', 'פתיתים', 0.5, 'cup'),
    }[body as 'rice'];
    const hot = heat(p), taste = only(...{
      cumin: [ing('cumin', 'כמון', 2, 'tsp'), ing('turmeric', 'כורכום', 1, 'tsp')], tomato: [ing('paste', 'רסק עגבניות', 3, 'tbsp'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })],
      thyme: [ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' }), ing('thyme', 'תימין יבש', 1, 'tsp')], coconut: [ing('ginger', 'ג׳ינג׳ר מגורר', 1, 'tbsp'), ing('coconutmilk', 'קרם קוקוס', 1, 'cup')],
      lemon: [ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' })],
    }[first(p, 'taste') as 'cumin' | 'tomato' | 'thyme' | 'coconut' | 'lemon'], hot);
    // Lemon that boils for long loses its freshness, so it goes in last.
    const lemon = first(p, 'taste') === 'lemon' && ing('lemon', 'מיץ לימון', 4, 'tbsp');
    const named = { redlentils: 'עדשים', chickpeas: 'חומוס', beans: 'שעועית' }[body ?? ''];
    const names = rest.map(v => veg.titles[veg.all.indexOf(v)]!);
    const smooth = first(p, 'texture') === 'smooth';
    return {
      title: named || hot ? titled(`מרק${named ? ` ${named}` : ''}${hot ? ' חריף' : ''}`, names) : `מרק ${and(names.slice(0, 2))}`, category: 'soups', minutes: smooth ? 50 : 45,
      parts: [{ name: 'למרק', ingredients: only(...veg.all, extra, ing('oil', 'שמן זית', 3, 'tbsp'), ing('water', 'מים', 6, 'cup')) }, { name: 'לטעם', ingredients: only(...taste, lemon, ing('salt', 'מלח', 2, 'tsp')) }],
      steps: only(
        onion && step('onion', 'מטגנים', '6 דק׳', '{onion} ב-{oil}, אש בינונית.', '{onion} ב-{oil} בסיר גדול, על אש בינונית, ומערבבים מדי פעם.', 'הבצל רך ושקוף, ומתחיל להזהיב.'),
        step('veg', 'מוסיפים', '4 דק׳', `${refs([...rest, ...taste])}${onion ? '' : ', יחד עם {oil}'}. לערבב.`, `${onion ? 'לסיר ' : 'לסיר גדול {oil}, '}${refs([...rest, ...taste])}. מערבבים כמה דקות, כי תבלינים שמתחממים בשמן נותנים יותר טעם.`, 'הירקות מצופים בתבלינים והריח חזק.'),
        step('boil', 'מבשלים', '{time}', `${refs(only('water', extra && 'body', 'salt'))}. להביא לרתיחה ולהנמיך. {time}.`, `מוסיפים ${refs(only('water', extra && 'body', 'salt'))}. מביאים לרתיחה, מנמיכים, מכסים חלקית ומבשלים {time}.`, `הירקות רכים כשנועצים בהם סכין${body === 'redlentils' ? ', והעדשים התפרקו' : body === 'rice' ? ', והאורז רך' : ''}.`),
        smooth && step('blend', 'טוחנים', '3 דק׳', 'בבלנדר מוט, עד שחלק.', 'מכבים את האש וטוחנים בבלנדר מוט בתוך הסיר. סמיך מדי? מוסיפים מעט מים רותחים.', 'המרק חלק, בלי גושים.'),
        lemon ? step('taste', 'מסיימים', '2 דק׳', '{lemon}, ולתקן מלח.', 'מכבים את האש, מוסיפים {lemon}, טועמים ומתקנים מלח. לימון שמתבשל זמן רב מאבד מהרעננות, ולכן הוא נכנס רק עכשיו.', 'הטעם חמצמץ ומאוזן.') : step('taste', 'טועמים', '2 דק׳', 'לתקן מלח. מעט לימון מרענן.', 'טועמים ומתקנים מלח. אם הטעם שטוח, מעט מיץ לימון או חומץ מעורר אותו.', 'הטעם מאוזן.'),
      ),
      scaling: onStove('מבשלים בסיר של 4 ליטר', 'מבשלים בסיר של 7 ליטר', 'מבשלים ב-{n} סירים', '25–30 דק׳', 'סיר מלא מגיע לרתיחה לאט. זמן הבישול נספר רק מהרתיחה.'),
    };
  },
};

const pasta: Template = {
  id: 'pasta', name: 'פסטה', blurb: 'ארוחה ברבע שעה של עבודה',
  slots: [
    { id: 'sauce', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'tomato', name: 'עגבניות', needs: ['crushedtomatoes', 'garlic'] }, { id: 'cream', name: 'שמנת', needs: ['cream', 'garlic'], kosher: 'חלבי', tastes: ['creamy'] },
      { id: 'garlic', name: 'שום ושמן זית', needs: ['garlic', 'oliveoil'] }, { id: 'butter', name: 'לימון וחמאה', needs: ['lemon', 'butter'], kosher: 'חלבי', tastes: ['sour'] },
      { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic', 'oliveoil'], tastes: ['sour'] }, { id: 'olives', name: 'זיתים ושום', needs: ['olives', 'garlic', 'oliveoil'], tastes: ['salty'] }] },
    { id: 'main', title: 'תוספת משביעה', min: 0, max: 1, best: 1, options: [O.tuna!, O.ground!, O.chickenbreast!, O.chickpeas!] },
    vegetableSlot(['mushrooms', 'zucchini', 'spinach', 'pepper', 'eggplant', 'broccoli', 'tomato', 'onion', 'peas'], 0, 3, 2),
    { id: 'cheese', title: 'גבינה מעל', min: 0, max: 1, best: 1, options: [CHEESE[3]!, CHEESE[1]!, CHEESE[2]!, CHEESE[0]!] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), main = id ? RAW[id]!() : null, veg = vegetables(p.veg ?? [], 450, 'בקוביות'), top = cheese(first(p, 'cheese'), 1), kind = first(p, 'sauce') as 'tomato' | 'cream' | 'garlic' | 'butter' | 'lemon' | 'olives', hot = heat(p), inOil = kind === 'garlic' || kind === 'lemon' || kind === 'olives';
    const garlic = (n: number) => ing('garlic', 'שום כתוש', n, 'clove', { short: 'שום' });
    const sauce = only(...{ tomato: [garlic(4), ing('tomatoes', 'עגבניות מרוסקות', 3, 'cup')], cream: [garlic(2), ing('cream', 'שמנת מתוקה', 1.5, 'cup')], garlic: [garlic(6)], butter: [ing('butter', 'חמאה', 100, 'gram'), ing('lemon', 'מיץ לימון', 3, 'tbsp')], lemon: [garlic(4), ing('lemon', 'מיץ לימון', 4, 'tbsp')], olives: [garlic(4), ing('olives', 'זיתים פרוסים', 0.75, 'cup')] }[kind], hot);
    const sauceTime = { tomato: '12 דק׳', cream: '4 דק׳', garlic: '2 דק׳', butter: '2 דק׳', lemon: '2 דק׳', olives: '3 דק׳' }[kind];
    const seared = id === 'ground' || id === 'chickenbreast';
    const early = seared || veg.all.length > 0;
    const oil = ing('oil', 'שמן זית', kind === 'garlic' ? 8 : inOil ? 6 : 2, 'tbsp');
    const late = only(!seared && main, top);
    return {
      title: titled(`פסטה${hot ? ' חריפה' : ''} ${{ tomato: 'ברוטב עגבניות', cream: 'בשמנת', garlic: 'בשום ושמן זית', butter: 'בלימון וחמאה', lemon: 'בלימון ושום', olives: 'בזיתים ושום' }[kind]}`, id ? [MAIN[id]!.title] : veg.titles.slice(0, 1)),
      category: seared ? 'meat' : 'sides', minutes: kind === 'tomato' || seared ? 35 : 25,
      parts: only({ name: 'לפסטה', ingredients: only(ing('pasta', 'פסטה', 500, 'gram'), ing('salt', 'מלח', 1, 'tbsp'), main, top) }, { name: 'לרוטב', ingredients: [oil, ...sauce, ...veg.all] }),
      steps: only(
        step('pasta', 'מבשלים', '10 דק׳', '{pasta} במים רותחים עם {salt}. לשמור כוס ממי הבישול.', '{pasta} בסיר גדול עם מים רותחים ו-{salt}, דקה פחות ממה שכתוב על האריזה. לפני שמסננים שומרים כוס ממי הבישול.', 'הפסטה כמעט רכה. היא תסיים להתבשל ברוטב.'),
        seared && step('sear', 'מטגנים', '8 דק׳', '{main} ב-{oil}, אש גבוהה.', `{main} ב-{oil} במחבת רחבה, על אש גבוהה. ${id === 'ground' ? 'מפוררים במזלג תוך כדי.' : 'לא מצופפים, כדי שיזהיב.'}`, `${MAIN[id!]!.the} שינה צבע לגמרי, ו${NO_PINK}.`),
        veg.all.length > 0 && step('veg', 'מרככים', '8 דק׳', `${refs(veg.all)}${seared ? '' : ' ב-{oil}'}, אש בינונית.`, `${seared ? 'לאותה מחבת ' : 'במחבת רחבה '}${refs(veg.all)}${seared ? '' : ' ב-{oil}'}. מפזרים מעט מלח, כדי שיוציאו נוזלים.`, 'הירקות רכים, ורוב הנוזלים התאדו.'),
        step('sauce', early ? 'מוסיפים' : 'מחממים', sauceTime, `${refs(sauce)}${early ? '' : ' ב-{oil}'}. אש בינונית.`, `${early ? 'למחבת ' : 'במחבת רחבה '}${refs(sauce)}${early ? '' : ' ב-{oil}'}, על אש בינונית, ומערבבים.${inOil ? ' שום שרוף מר, אז לא עוזבים.' : ''}`, { tomato: 'הרוטב מבעבע והסמיך.', cream: 'הרוטב מבעבע בעדינות ומצפה את הכף.', garlic: 'השום ריחני ורק מתחיל להזהיב.', butter: 'החמאה נמסה והרוטב מבריק.', lemon: 'השום ריחני ורק מתחיל להזהיב.', olives: 'השום ריחני והזיתים חמים.' }[kind]),
        step('join', 'מאחדים', '2 דק׳', `הפסטה והרוטב${late.length ? `, עם ${refs(late)}` : ''}. מעט ממי הבישול.`, `מעבירים את הפסטה למחבת${late.length ? `, מוסיפים ${refs(late)}` : ''} ומערבבים על האש. מוסיפים ממי הבישול לאט, עד שהרוטב נצמד.`, 'הרוטב מצפה את הפסטה ולא עומד בתחתית.'),
      ),
      scaling: onStove('מבשלים בסיר גדול ובמחבת רחבה', 'מבשלים בסיר של 8 ליטר', 'מבשלים ב-{n} סירים', '10 דק׳', 'פסטה בסיר קטן נדבקת. צריך הרבה מים, ומחבת רחבה לרוטב.'),
    };
  },
};

const pashtida: Template = {
  id: 'pashtida', name: 'פשטידה', blurb: 'ביצים, משהו קרמי וירקות, לתנור',
  slots: [
    vegetableSlot(['zucchini', 'broccoli', 'mushrooms', 'onion', 'cauliflower', 'spinach', 'sweetpotato', 'potato', 'corn', 'cabbage', 'pumpkin', 'carrot'], 1, 3, 2),
    { id: 'creamy', title: 'משהו קרמי', min: 1, max: 1, options: [...[dairy('cottage', 'קוטג׳'), dairy('whitecheese', 'גבינה לבנה'), dairy('ricotta', 'ריקוטה'), dairy('sourcream', 'שמנת חמוצה'), dairy('yogurt', 'יוגורט')].map((o): Option => ({ ...o, tastes: ['creamy'] })), { id: 'mayo', name: 'מיונז, לפרווה' }] },
    { id: 'binder', title: 'מה מחזיק', min: 1, max: 1, options: [{ id: 'flour', name: 'קמח' }, { id: 'breadcrumbs', name: 'פירורי לחם' }, { id: 'matzomeal', name: 'קמח מצה' }, { id: 'oats', name: 'שיבולת שועל' }] },
    { id: 'cheese', title: 'גבינה, אם רוצים', min: 0, max: 1, best: 1, options: CHEESE.map(o => ({ ...o, tastes: undefined })) },
  ],
  build: p => {
    const veg = vegetables(p.veg!, 750, 'בקוביות'), top = cheese(first(p, 'cheese'), 1), c = first(p, 'creamy')!, b = first(p, 'binder')!;
    const creamy = ing('creamy', { cottage: 'קוטג׳', whitecheese: 'גבינה לבנה', ricotta: 'גבינת ריקוטה', sourcream: 'שמנת חמוצה', yogurt: 'יוגורט', mayo: 'מיונז' }[c]!, c === 'mayo' ? 0.5 : 1, 'cup');
    const binder = ing('binder', { flour: 'קמח', breadcrumbs: 'פירורי לחם', matzomeal: 'קמח מצה', oats: 'שיבולת שועל דקה' }[b]!, 0.5, 'cup');
    const mix = only(ing('eggs', 'ביצים', 4, 'piece', { singular: 'ביצה' }), creamy, binder, top, ing('salt', 'מלח', 1, 'tsp'));
    return {
      title: `פשטידת ${and(veg.titles.slice(0, 2))}`, category: c === 'mayo' && !top ? 'sides' : 'dairy', minutes: 75, servings: { amount: 8, one: 'פרוסה אחת', many: 'פרוסות' },
      parts: [{ name: 'למילוי', ingredients: [...veg.all, ing('oil', 'שמן', 2, 'tbsp')] }, { name: 'לבלילה', ingredients: mix }],
      steps: [
        step('heat', 'מחממים', 'מראש', 'תנור ל-180°. לשמן תבנית.', 'תנור ל-180°, חום עליון ותחתון. משמנים תבנית או מרפדים בנייר אפייה.', 'התנור הגיע לחום.'),
        step('veg', 'מרככים', '12 דק׳', `${refs(veg.all)} ב-{oil}. לסנן נוזלים.`, `במחבת רחבה ${refs(veg.all)} ב-{oil}. ירקות קשים מכסים ל-5 הדקות הראשונות. בסוף מסננים את הנוזלים, אחרת הפשטידה רטובה.`, 'מזלג נכנס לירקות בקלות, והמחבת כמעט יבשה.'),
        step('mix', 'טורפים', '3 דק׳', `${refs(mix)}.`, `בקערה גדולה ${refs(mix)}. טורפים עד שהבלילה אחידה.`, 'אין גושים של קמח.'),
        step('join', 'מאחדים', '2 דק׳', 'הירקות לבלילה, והכול לתבנית.', 'מוסיפים את הירקות לבלילה, מערבבים, שופכים לתבנית ומיישרים.', 'הירקות מפוזרים באופן שווה.'),
        step('bake', 'אופים', '{time}', '180°, {time}. לתת לה לנוח 10 דקות.', '180°, {time}, במרכז התנור. נותנים לה לנוח 10 דקות לפני שחותכים, כדי שתתייצב.', 'הפשטידה זהובה, והמרכז יציב ולא רועד.', { showsScalingNote: true }),
      ],
      scaling: [
        { upTo: 0.75, setup: 'אופים בתבנית עגולה, 20 ס״מ', time: '30–35 דק׳', note: 'תבנית קטנה נאפית מהר. בודקים אחרי 30 דקות.' },
        { upTo: 1.1, setup: 'אופים בתבנית עגולה, 26 ס״מ', time: '40–45 דק׳' },
        { upTo: 2.1, setup: 'אופים בתבנית גדולה, 30×40 ס״מ', time: '45–50 דק׳', note: 'צריך תבנית גדולה. בתבנית קטנה המרכז נשאר נוזלי.' },
        { upTo: 4, setup: 'אופים ב-{n} תבניות עגולות, 26 ס״מ', time: '40–45 דק׳', note: 'מחלקים ל-{n} תבניות. זמן האפייה לא מוכפל.' },
      ],
    };
  },
};

const eggPan: Template = {
  id: 'eggpan', name: 'ביצים במחבת', blurb: 'שקשוקה או פריטטה, מכל ירק',
  slots: [
    { id: 'style', title: 'באיזה סגנון', min: 1, max: 1, options: [{ id: 'shakshuka', name: 'שקשוקה', needs: ['crushedtomatoes', 'paprika', 'garlic'] }, { id: 'frittata', name: 'פריטטה', needs: [] }] },
    vegetableSlot(['pepper', 'onion', 'tomato', 'mushrooms', 'spinach', 'zucchini', 'eggplant', 'potato', 'corn'], 1, 3, 2),
    { id: 'cheese', title: 'גבינה, אם רוצים', min: 0, max: 1, best: 1, options: [CHEESE[2]!, CHEESE[0]!, CHEESE[1]!] },
    HEAT,
  ],
  build: p => {
    const shak = first(p, 'style') === 'shakshuka', veg = vegetables(p.veg!, 450, 'בקוביות קטנות'), top = cheese(first(p, 'cheese'), 0.75);
    const eggs = ing('eggs', 'ביצים', 8, 'piece', { singular: 'ביצה' }), salt = ing('salt', 'מלח', 1, 'tsp'), oil = ing('oil', 'שמן זית', 3, 'tbsp'), hot = heat(p);
    const slow = p.veg!.some(v => v === 'potato' || v === 'eggplant');
    const sauce = only(ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' }), ing('tomatoes', 'עגבניות מרוסקות', 3, 'cup'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' }), hot, salt);
    const soften = step('veg', 'מרככים', slow ? '12 דק׳' : '8 דק׳', `${refs(veg.all)} ב-{oil}, אש בינונית.`, `במחבת רחבה ${refs(veg.all)} ב-{oil}, על אש בינונית.${slow ? ' מכסים, כדי שהירקות הקשים יתרככו.' : ''}`, 'הירקות רכים, והקצוות מתחילים להזהיב.');
    return {
      title: titled(`${shak ? 'שקשוקה' : 'פריטטה'}${hot ? ' חריפה' : ''}`, veg.titles), category: top ? 'dairy' : 'salads', minutes: shak ? 35 : 30,
      parts: only({ name: 'למחבת', ingredients: only(...veg.all, oil, eggs, top, !shak && salt, !shak && hot) }, shak && { name: 'לרוטב', ingredients: sauce }),
      steps: shak ? only(
        soften,
        step('sauce', 'מבשלים', '10 דק׳', `${refs(sauce)}. בלי מכסה.`, `למחבת ${refs(sauce)}. מביאים לרתיחה, מנמיכים ומבשלים בלי מכסה.`, 'הרוטב סמיך, וכף שעוברת בו משאירה שביל.'),
        step('eggs', 'שוברים', '{time}', `{eggs} לתוך גומות ברוטב${top ? ', {cheese} מעל' : ''}. מכוסה, אש נמוכה, {time}.`, `עושים גומות ברוטב ושוברים לתוכן {eggs}.${top ? ' מפזרים {cheese}.' : ''} מכסים ומבשלים על אש נמוכה {time}.`, 'החלבון לבן ויציב. לחלמון קשה מחכים עוד 2–3 דקות.', { showsScalingNote: true }),
      ) : [
        soften,
        step('beat', 'טורפים', '2 דק׳', `${refs(only(eggs, salt, top, hot))}.`, `בקערה ${refs(only(eggs, salt, top, hot))}. טורפים קצר, רק עד שהצבע אחיד.`, 'אין חלבון נפרד.'),
        step('eggs', 'מבשלים', '{time}', 'לשפוך על הירקות. מכוסה, אש נמוכה, {time}.', 'שופכים את הביצים על הירקות, מכסים ומבשלים על אש נמוכה {time}, בלי לערבב.', 'המרכז יציב ולא נוזלי, והשוליים נפרדים מהמחבת.', { showsScalingNote: true }),
      ],
      scaling: onStove('מבשלים במחבת, 28 ס״מ, עם מכסה', 'מבשלים בשתי מחבתות עם מכסה', 'מבשלים ב-{n} מחבתות עם מכסה', shak ? '6–8 דק׳' : '10–12 דק׳', 'שכבה עבה מדי נשרפת למטה לפני שהמרכז מוכן. עדיף שתי מחבתות.'),
    };
  },
};

const patties: Template = {
  id: 'patties', name: 'קציצות', blurb: 'מבשר, מדג או מקטניות',
  slots: [
    { id: 'base', title: 'ממה', min: 1, max: 1, options: [O.ground!, O.tuna!, { id: 'fish', name: 'דג לבן' }, O.chickpeas!] },
    { id: 'veg', title: 'ירק בפנים, אם רוצים', min: 0, max: 2, best: 1, options: ['onion', 'carrot', 'zucchini', 'potato', 'sweetpotato', 'spinach'].map(id => ({ id, name: { onion: 'בצל', carrot: 'גזר', zucchini: 'קישוא', potato: 'תפוח אדמה', sweetpotato: 'בטטה', spinach: 'תרד' }[id]! })) },
    { id: 'binder', title: 'מה מחזיק', min: 1, max: 1, options: [{ id: 'breadcrumbs', name: 'פירורי לחם' }, { id: 'matzomeal', name: 'קמח מצה' }, { id: 'oats', name: 'שיבולת שועל' }, { id: 'flour', name: 'קמח' }] },
    { id: 'herb', title: 'עשב', min: 0, max: 1, best: 1, options: [{ id: 'parsley', name: 'פטרוזיליה' }, { id: 'coriander', name: 'כוסברה' }, { id: 'dill', name: 'שמיר' }] },
    { id: 'taste', title: 'תיבול', min: 1, max: 1, options: [{ id: 'cumin', name: 'כמון ופפריקה', needs: ['cumin', 'paprika'] }, { id: 'mustard', name: 'שום וחרדל', needs: ['garlic', 'mustard'] }, { id: 'plain', name: 'מלח ופלפל', needs: ['blackpepper'] }] },
    { id: 'way', title: 'איך מכינים', min: 1, max: 1, options: [{ id: 'oven', name: 'בתנור', needs: [] }, { id: 'sauce', name: 'ברוטב עגבניות', needs: ['crushedtomatoes'], except: ['chickpeas'] }, { id: 'pan', name: 'במחבת', needs: [] }] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'base')!, way = first(p, 'way') as 'oven' | 'sauce' | 'pan', veg = vegetables(p.veg ?? [], 220, 'grated'), b = first(p, 'binder')!, h = first(p, 'herb');
    const base = { ground: ing('base', 'בשר טחון', 500, 'gram'), tuna: ing('base', 'טונה מסוננת', 480, 'gram'), fish: ing('base', 'פילה דג לבן, טחון', 500, 'gram', { short: 'דג טחון' }), chickpeas: ing('base', 'גרגרי חומוס מבושלים', 3, 'cup') }[id as 'ground'];
    const binder = ing('binder', { flour: 'קמח', breadcrumbs: 'פירורי לחם', matzomeal: 'קמח מצה', oats: 'שיבולת שועל דקה' }[b]!, id === 'chickpeas' ? 0.75 : 0.5, 'cup');
    const herb = h && ing('herb', { parsley: 'פטרוזיליה קצוצה', coriander: 'כוסברה קצוצה', dill: 'שמיר קצוץ' }[h]!, 0.25, 'cup');
    const hot = heat(p), taste = only(...{ cumin: [ing('cumin', 'כמון', 1, 'tsp'), ing('paprika', 'פפריקה מתוקה', 1, 'tsp', { short: 'פפריקה' })], mustard: [ing('garlic', 'שום כתוש', 3, 'clove', { short: 'שום' }), ing('mustard', 'חרדל', 1, 'tbsp')], plain: [ing('pepper', 'פלפל שחור', 0.5, 'tsp')] }[first(p, 'taste') as 'cumin' | 'mustard' | 'plain'], hot);
    const mix = only(base, ing('eggs', 'ביצים', id === 'ground' ? 1 : 2, 'piece', { singular: 'ביצה' }), binder, ...veg.all, herb, ...taste, ing('salt', 'מלח', 1, 'tsp'));
    const oil = way === 'pan' ? ing('oil', 'שמן לטיגון', 6, 'tbsp') : ing('oil', 'שמן זית', 2, 'tbsp');
    const sauce = [ing('tomatoes', 'עגבניות מרוסקות', 3, 'cup'), ing('water', 'מים', 0.5, 'cup'), ing('saucesalt', 'מלח לרוטב', 0.5, 'tsp', { short: 'מלח' })];
    const done = { ground: `קציצה שחותכים באמצע מבושלת לגמרי, ו${NO_PINK}.`, fish: 'הדג לבן ואטום גם במרכז, ומתפורר במזלג.', tuna: 'הקציצות זהובות ויציבות.', chickpeas: 'הקציצות זהובות, ומחזיקות כשמרימים אותן.' }[id]!;
    const times = { oven: '20–25 דק׳', sauce: '25–30 דק׳', pan: '8–10 דק׳' }[way];
    return {
      title: titled(`קציצות ${MAIN[id]!.title}${hot ? ' חריפות' : ''}${{ oven: '', sauce: ' ברוטב', pan: '' }[way]}`, veg.titles), category: id === 'ground' ? 'meat' : id === 'chickpeas' ? 'sides' : 'fish', minutes: way === 'pan' ? 45 : 60,
      parts: only({ name: 'לקציצות', ingredients: mix }, { name: { oven: 'לאפייה', sauce: 'לרוטב', pan: 'לטיגון' }[way], ingredients: way === 'sauce' ? [oil, ...sauce] : [oil] }),
      steps: only(
        way === 'oven' && step('heat', 'מחממים', 'מראש', 'תנור ל-200°. לרפד תבנית.', 'תנור ל-200°. מרפדים תבנית גדולה בנייר אפייה.', 'התנור הגיע לחום.'),
        step('mix', 'מערבבים', '5 דק׳', `${refs(mix)}.${id === 'chickpeas' ? ' למעוך היטב.' : ''}`, `בקערה גדולה ${refs(mix)}. ${id === 'chickpeas' ? 'מועכים את החומוס במזלג עד שנשארות רק חתיכות קטנות, ומערבבים.' : 'מערבבים רק עד שאחיד, כי לישה ארוכה מקשה את הקציצות.'}`, 'התערובת אחידה. אם היא נדבקת מאוד, מוסיפים כף מהקמח או מהפירורים.'),
        step('rest', 'מצננים', '15 דק׳', 'במקרר, עד שהתערובת מתייצבת.', 'מכסים ומכניסים למקרר, כדי שהתערובת תתייצב ויהיה קל לגלגל.', 'התערובת קרה ומחזיקה צורה.'),
        way === 'sauce' && step('sauce', 'מרתיחים', '8 דק׳', `${refs([oil, ...sauce])}, בסיר רחב.`, `בסיר רחב ${refs([oil, ...sauce])}. מביאים לרתיחה ומנמיכים.`, 'הרוטב מבעבע בעדינות.'),
        step('shape', 'מגלגלים', '10 דק׳', `קציצות בגודל אגוז גדול${way === 'sauce' ? '. להניח ברוטב' : way === 'oven' ? '. לתבנית, ולהבריש ב-{oil}' : ''}.`, `בידיים לחות מגלגלים קציצות בגודל אגוז גדול${way === 'sauce' ? ' ומניחים ברוטב, בשכבה אחת' : way === 'oven' ? ', מניחים בתבנית עם רווחים ומברישים ב-{oil}' : ' ומשטחים מעט'}.`, 'כל הקציצות באותו גודל, כדי שיהיו מוכנות יחד.'),
        way === 'oven' && step('cook', 'אופים', '{time}', '200°, {time}. להפוך באמצע.', '200°, {time}. הופכים אותן באמצע הזמן.', done, { showsScalingNote: true }),
        way === 'sauce' && step('cook', 'מבשלים', '{time}', '{time}, מכוסה, אש נמוכה.', 'על אש נמוכה עם מכסה, {time}. לא מערבבים בהתחלה, רק מנענעים את הסיר.', done, { showsScalingNote: true }),
        way === 'pan' && step('cook', 'מטגנים', '{time}', 'ב-{oil}, אש בינונית, {time}. להפוך באמצע.', 'ב-{oil} חם, על אש בינונית, {time}. הופכים באמצע. על אש גבוהה הן משחימות לפני שהמרכז מוכן.', done, { showsScalingNote: true }),
      ),
      scaling: way === 'oven'
        ? [{ upTo: 1.1, setup: 'אופים בתבנית תנור אחת', time: times }, { upTo: 2.1, setup: 'אופים בשתי תבניות תנור', time: times, note: 'שתי תבניות יחד: מחליפים ביניהן באמצע האפייה.' }, { upTo: 4, setup: 'אופים ב-{n} תבניות', time: times, note: 'אופים בסבבים, עד שתי תבניות בכל פעם.' }]
        : onStove(way === 'sauce' ? 'מבשלים בסיר רחב, 26 ס״מ' : 'מטגנים במחבת, 28 ס״מ', way === 'sauce' ? 'מבשלים בסיר רחב מאוד, 32 ס״מ' : 'מטגנים בשני סבבים', way === 'sauce' ? 'מבשלים ב-{n} סירים רחבים' : 'מטגנים ב-{n} סבבים', times, 'הקציצות צריכות להיות בשכבה אחת, עם מעט רווח.'),
    };
  },
};

const cake: Template = {
  id: 'cake', name: 'עוגה בחושה', blurb: 'קערה אחת, בלי מיקסר',
  slots: [
    { id: 'add', title: 'מה בפנים', min: 0, max: 2, best: 1, options: [{ id: 'chocolate', name: 'שוקולד' }, { id: 'apple', name: 'תפוחים' }, { id: 'banana', name: 'בננות' }, { id: 'carrot', name: 'גזר' }, { id: 'berries', name: 'פירות יער' }, { id: 'nuts', name: 'אגוזים' }, { id: 'raisins', name: 'צימוקים' }, { id: 'coconut', name: 'קוקוס' }] },
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [{ id: 'vanilla', name: 'וניל' }, { id: 'lemon', name: 'לימון' }, { id: 'cinnamon', name: 'קינמון' }, { id: 'cocoa', name: 'קקאו' }] },
    { id: 'fat', title: 'שמן או חמאה', min: 1, max: 1, options: [{ id: 'oil', name: 'שמן' }, dairy('butter', 'חמאה')] },
    { id: 'liquid', title: 'הנוזל', min: 1, max: 1, options: [{ id: 'orange', name: 'מיץ תפוזים' }, dairy('milk', 'חלב'), dairy('yogurt', 'יוגורט'), { id: 'coconutmilk', name: 'קרם קוקוס' }, { id: 'plain', name: 'מים', needs: [] }] },
  ],
  build: p => {
    const taste = first(p, 'taste')!, fat = first(p, 'fat') === 'butter' ? ing('fat', 'חמאה מומסת', 0.75, 'cup') : ing('fat', 'שמן', 0.75, 'cup');
    const liquid = ing('liquid', { orange: 'מיץ תפוזים', milk: 'חלב', yogurt: 'יוגורט', coconutmilk: 'קרם קוקוס', plain: 'מים' }[first(p, 'liquid')!]!, 0.75, 'cup');
    const add = (p.add ?? []).map(id => ({
      chocolate: ing('chocolate', 'שוקולד קצוץ', 1, 'cup'), apple: ing('apple', 'תפוחים בקוביות', 2, 'piece', { singular: 'תפוח בקוביות', short: 'תפוחים', shortSingular: 'תפוח' }), banana: ing('banana', 'בננות מעוכות', 2, 'piece', { singular: 'בננה מעוכה' }),
      carrot: ing('carrot', 'גזרים מגוררים', 3, 'piece', { singular: 'גזר מגורר' }), berries: ing('berries', 'פירות יער', 1, 'cup'), nuts: ing('nuts', 'אגוזים קצוצים', 0.75, 'cup'), raisins: ing('raisins', 'צימוקים', 0.5, 'cup'), coconut: ing('coconut', 'קוקוס טחון', 0.5, 'cup'),
    })[id as 'apple']);
    const wet = taste === 'vanilla' ? ing('vanilla', 'תמצית וניל', 1, 'tsp') : taste === 'lemon' ? ing('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }) : null;
    const dry = only(ing('flour', 'קמח לבן', taste === 'cocoa' ? 1.75 : 2, 'cup', { short: 'קמח' }), taste === 'cocoa' && ing('cocoa', 'קקאו', 0.33, 'cup'), taste === 'cinnamon' && ing('cinnamon', 'קינמון', 2, 'tsp'), ing('powder', 'אבקת אפייה', 2, 'tsp'));
    const names = { chocolate: 'שוקולד', apple: 'תפוחים', banana: 'בננות', carrot: 'גזר', berries: 'פירות יער', nuts: 'אגוזים', raisins: 'צימוקים', coconut: 'קוקוס', vanilla: 'וניל', lemon: 'לימון', cinnamon: 'קינמון', cocoa: 'קקאו' } as Record<string, string>;
    const wetText = taste === 'lemon' ? '{fat}, {liquid} וגרידה {zest?מלימון אחד|מ-# לימונים}' : refs(only(fat, liquid, wet));
    return {
      title: `עוגת ${and([...(p.add ?? []), taste].slice(0, 2).map(id => names[id]!))}`, category: 'cakes', minutes: 70, servings: { amount: 10, one: 'פרוסה אחת', many: 'פרוסות' },
      parts: only({ name: 'לבלילה', ingredients: only(ing('eggs', 'ביצים', 3, 'piece', { singular: 'ביצה' }), ing('sugar', 'סוכר', 1, 'cup'), fat, liquid, wet, ...dry) }, add.length > 0 && { name: 'בפנים', ingredients: add }),
      steps: only(
        step('heat', 'מחממים', 'מראש', 'תנור ל-170°. לרפד תבנית.', 'תנור ל-170°, חום עליון ותחתון. מרפדים תבנית בנייר אפייה.', 'התנור הגיע לחום.'),
        step('whisk', 'טורפים', '3 דק׳', '{eggs} + {sugar}, עד בהיר.', 'בקערה גדולה {eggs} עם {sugar}. טורפים במטרפה ידנית עד שהצבע מתבהר.', 'התערובת בהירה ומעט תפוחה.'),
        step('wet', 'מוסיפים', '1 דק׳', `${wetText}.`, `לקערה ${wetText}. מערבבים עד שאחיד.`, 'התערובת חלקה ומבריקה.'),
        step('dry', 'מקפלים', '1 דק׳', `${refs(dry)}. לא לערבב יותר מדי.`, `מוסיפים ${refs(dry)}. מערבבים בעדינות, רק עד שהקמח נעלם. ערבוב ארוך עושה עוגה קשה.${add.length ? '' : ' שופכים לתבנית.'}`, 'לא רואים קמח. כמה גושים קטנים זה בסדר.'),
        add.length > 0 && step('add', 'מפזרים', '1 דק׳', `${refs(add)}, ולקפל פעמיים.`, `מוסיפים ${refs(add)} ומקפלים פעמיים או שלוש. שופכים לתבנית.`, 'התוספת מפוזרת בכל הבלילה.'),
        step('bake', 'אופים', '{time}', '170°, {time}, עד שקיסם יוצא יבש.', '170°, {time}, במרכז התנור. לא פותחים את הדלת בחצי השעה הראשונה. אם העוגה משחימה מהר, מכסים בנייר אפייה.', 'קיסם שנועצים במרכז יוצא יבש.', { showsScalingNote: true }),
      ),
      scaling: [
        { upTo: 0.75, setup: 'אופים בתבנית קטנה, 20 ס״מ', time: '30–35 דק׳', note: 'עוגה קטנה נאפית מהר. בודקים אחרי 30 דקות.' },
        { upTo: 1.1, setup: 'אופים בתבנית אינגליש קייק, 30 ס״מ', time: '45–50 דק׳' },
        { upTo: 1.6, setup: 'אופים בתבנית עגולה, 26 ס״מ', time: '45–50 דק׳', note: 'הכמות גדולה מדי לתבנית אינגליש קייק. עוברים לעגולה.' },
        { upTo: 2.1, setup: 'אופים בתבנית מלבנית, 25×35 ס״מ', time: '40–45 דק׳', note: 'העוגה רחבה ונמוכה יותר, ולכן בודקים מוקדם יותר.' },
        { upTo: 4, setup: 'אופים ב-{n} תבניות אינגליש קייק, 30 ס״מ', time: '45–50 דק׳', note: 'מחלקים ל-{n} תבניות. זמן האפייה לא מוכפל.' },
      ],
    };
  },
};

const ricePot: Template = {
  id: 'ricepot', name: 'סיר אורז', blurb: 'ארוחה שלמה בסיר אחד',
  slots: [
    { id: 'main', title: 'העיקר, אם רוצים', min: 0, max: 1, best: 1, options: [O.chickenparts!, O.chickenbreast!, O.ground!, O.chickpeas!] },
    vegetableSlot(['onion', 'carrot', 'mushrooms', 'cauliflower', 'sweetpotato', 'pepper', 'cabbage', 'pumpkin', 'peas', 'zucchini'], 1, 3, 2),
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [
      { id: 'turmeric', name: 'כורכום וכמון', needs: ['turmeric', 'cumin'] }, { id: 'tomato', name: 'עגבניות ופפריקה', needs: ['tomatopaste', 'paprika'] }, { id: 'curry', name: 'קארי', needs: ['curry'] }, { id: 'dill', name: 'לימון ושמיר', needs: ['lemon', 'dill'], tastes: ['sour'] },
      { id: 'soy', name: 'סויה ושום', needs: ['soy', 'garlic'], tastes: ['salty'] }, { id: 'raisins', name: 'צימוקים וקינמון', needs: ['raisins', 'cinnamon'], tastes: ['sweet'] }] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), veg = vegetables(p.veg!, 500, 'בקוביות'), slow = id === 'chickenparts';
    const main = slow ? ing('main', 'שוקי עוף', 8, 'piece', { singular: 'שוק עוף' }) : id === 'chickenbreast' ? ing('main', 'חזה עוף בקוביות', 500, 'gram', { short: 'חזה עוף' }) : id ? RAW[id]!() : null;
    const taste = { turmeric: [ing('turmeric', 'כורכום', 2, 'tsp'), ing('cumin', 'כמון', 1, 'tsp')], tomato: [ing('paste', 'רסק עגבניות', 3, 'tbsp'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })], curry: [ing('curry', 'אבקת קארי', 1, 'tbsp')], dill: [ing('dill', 'שמיר קצוץ', 0.5, 'cup'), ing('lemon', 'מיץ לימון', 3, 'tbsp')], soy: [ing('soy', 'רוטב סויה', 3, 'tbsp'), ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' })], raisins: [ing('raisins', 'צימוקים', 0.5, 'cup'), ing('cinnamon', 'קינמון', 1, 'tsp')] }[first(p, 'taste') as 'turmeric' | 'tomato' | 'curry' | 'dill' | 'soy' | 'raisins'];
    const fresh = first(p, 'taste') === 'dill', hot = heat(p), early = only(...(fresh ? [] : taste), hot);
    const seared = main && id !== 'chickpeas';
    const oil = ing('oil', 'שמן', 3, 'tbsp'), rice = ing('rice', 'אורז לבן', 2, 'cup', { short: 'אורז' }), water = ing('water', 'מים רותחים', slow ? 3.5 : 3, 'cup'), salt = ing('salt', 'מלח', first(p, 'taste') === 'soy' ? 1 : 2, 'tsp');
    const withRice = only(rice, !slow && water, !slow && salt, id === 'chickpeas' && main);
    return {
      title: titled(`אורז${hot ? ' חריף' : ''}`, only(id && MAIN[id]!.title, ...veg.titles)), category: seared ? 'meat' : 'sides', minutes: slow ? 80 : 50,
      parts: [{ name: 'לסיר', ingredients: only(main, ...veg.all, rice, water) }, { name: 'לטעם', ingredients: only(oil, ...taste, hot, salt) }],
      steps: only(
        seared && step('sear', 'צורבים', slow ? '10 דק׳' : '6 דק׳', '{main} ב-{oil}, אש גבוהה.', `{main} ב-{oil} בסיר רחב, על אש גבוהה. ${id === 'ground' ? 'מפוררים במזלג תוך כדי.' : 'הופכים כשמזהיב.'}`, slow ? 'העור זהוב מכל הצדדים. בפנים הוא עוד לא מוכן.' : `${MAIN[id!]!.the} שינה צבע מכל הצדדים.`),
        step('veg', seared ? 'מוסיפים' : 'מטגנים', '6 דק׳', `${refs([...veg.all, ...early])}${seared ? '' : ' ב-{oil}'}. לערבב.`, `${seared ? 'לסיר ' : 'בסיר רחב '}${refs([...veg.all, ...early])}${seared ? '' : ' ב-{oil}'}, על אש בינונית, ומערבבים.`, 'הירקות מתחילים להתרכך, והריח חזק.'),
        slow && step('cook', 'מבשלים', '25 דק׳', '{water} + {salt}, מכוסה, אש נמוכה.', 'מוסיפים {water} ו-{salt}. מביאים לרתיחה, מכסים ומבשלים על אש נמוכה. העוף צריך יותר זמן מהאורז, ולכן הוא מתחיל לבד.', 'העוף כמעט רך.'),
        step('rice', 'מבשלים', '{time}', `${refs(withRice)}. מכוסה, אש נמוכה, {time}.`, `${slow ? 'מוסיפים לסיר' : 'לסיר'} ${refs(withRice)}. מביאים לרתיחה, מכסים ומבשלים על האש הכי נמוכה {time}, בלי לפתוח.`, `המים נספגו והאורז רך.${slow ? ' אין ורוד ליד העצם, והמיץ שקוף.' : seared ? ` ב${MAIN[id!]!.the.slice(1)} ${NO_PINK}.` : ''}`, { showsScalingNote: true }),
        step('rest', 'מחכים', '10 דק׳', `מכוסה, בלי אש.${fresh ? ` לערבב עם ${refs(taste)}.` : ' לפורר במזלג.'}`, `מכבים ומשאירים מכוסה 10 דקות, כדי שהאדים יסיימו את העבודה. ${fresh ? `מערבבים בעדינות עם ${refs(taste)}.` : 'מפוררים במזלג.'}`, 'הגרגרים נפרדים זה מזה.'),
      ),
      scaling: onStove('מבשלים בסיר רחב, 26 ס״מ', 'מבשלים בסיר רחב, 32 ס״מ', 'מבשלים ב-{n} סירים רחבים', '20 דק׳', 'בסיר מלא האורז למטה נדבק לפני שלמעלה מוכן. עדיף סיר רחב.'),
    };
  },
};

const salad: Template = {
  id: 'salad', name: 'סלט שהוא ארוחה', blurb: 'משביע, כמעט בלי לבשל',
  slots: [
    vegetableSlot(['tomato', 'cucumber', 'pepper', 'cabbage', 'carrot', 'lettuce', 'corn'], 2, 4, 3),
    { id: 'grain', title: 'בסיס, אם רוצים', min: 0, max: 1, best: 1, options: [GRAINS[3]!, GRAINS[2]!, GRAINS[1]!] },
    { id: 'main', title: 'משהו משביע', min: 1, max: 1, options: [O.chickpeas!, O.tuna!, O.eggs!, CHEESE[2]!, O.chickenbreast!] },
    { id: 'taste', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'lemon', name: 'לימון ושמן זית', needs: ['lemon', 'oliveoil'], tastes: ['sour'] }, { id: 'tahini', name: 'טחינה', needs: ['tahini', 'lemon'], tastes: ['creamy', 'sour'] }, { id: 'mustard', name: 'חרדל ודבש', needs: ['mustard', 'honey', 'vinegar', 'oliveoil'], tastes: ['sour'] }, { id: 'yogurt', name: 'יוגורט ושום', needs: ['yogurt', 'garlic'], kosher: 'חלבי', tastes: ['creamy', 'sour'] }] },
    { id: 'crunch', title: 'משהו פריך', min: 0, max: 1, best: 1, options: [{ id: 'nuts', name: 'אגוזים' }, { id: 'almonds', name: 'שקדים' }, { id: 'seeds', name: 'גרעינים' }, { id: 'sesame', name: 'שומשום' }] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main')!, veg = vegetables(p.veg!, 700, 'בקוביות'), g = grain(first(p, 'grain'), 1), c = first(p, 'crunch');
    const main = id === 'feta' ? cheese('feta', 1)! : RAW[id]!();
    const crunch = c && ing('crunch', { nuts: 'אגוזים קצוצים', almonds: 'שקדים פרוסים', seeds: 'גרעיני חמנייה', sesame: 'שומשום קלוי' }[c]!, 0.25, 'cup');
    const salt = ing('salt', 'מלח', 1, 'tsp'), lemon = ing('lemon', 'מיץ לימון', 3, 'tbsp');
    const hot = heat(p), dressing = only(...{ lemon: [ing('oil', 'שמן זית', 4, 'tbsp'), lemon, salt], tahini: [ing('tahini', 'טחינה גולמית', 0.5, 'cup'), lemon, ing('water', 'מים קרים', 0.5, 'cup', { short: 'מים' }), salt], mustard: [ing('oil', 'שמן זית', 4, 'tbsp'), ing('vinegar', 'חומץ', 2, 'tbsp'), ing('mustard', 'חרדל', 1, 'tbsp'), ing('honey', 'דבש', 1, 'tbsp'), salt], yogurt: [ing('yogurt', 'יוגורט', 1, 'cup'), ing('garlic', 'שום כתוש', 1, 'clove', { short: 'שום' }), salt] }[first(p, 'taste') as 'lemon' | 'tahini' | 'mustard' | 'yogurt'], hot);
    const cooked = id === 'eggs' || id === 'chickenbreast';
    const last = only(!cooked && main, crunch);
    const grainName = { bulgur: 'בורגול', couscous: 'קוסקוס', pasta: 'פסטה' }[first(p, 'grain') ?? ''];
    return {
      title: titled(`סלט ${grainName ?? and(veg.titles.slice(0, 2))}${hot ? ' חריף' : ''}`, [MAIN[id]!.title, ...(grainName ? veg.titles : [])]), category: 'salads', minutes: g && first(p, 'grain') === 'bulgur' ? 30 : 25,
      parts: only({ name: 'לסלט', ingredients: only(...veg.all, main, crunch) }, g && { name: 'לבסיס', ingredients: g.items }, { name: 'לרוטב', ingredients: dressing }),
      steps: only(
        g?.step,
        id === 'eggs' && step('main', 'מבשלים', '10 דק׳', '{main} במים רותחים. לצנן ולקלף.', '{main} במים רותחים, 10 דקות. מעבירים למים קרים, מקלפים וחוצים.', 'החלמון יציב גם במרכז.'),
        id === 'chickenbreast' && step('main', 'צורבים', '6 דק׳', '{main} במחבת חמה עם מעט שמן.', '{main} במחבת רחבה חמה עם מעט שמן, בשכבה אחת. הופכים כשמזהיב.', `העוף זהוב, ו${NO_PINK}.`),
        step('cut', 'חותכים', '8 דק׳', `${refs(veg.all)}, לקערה גדולה.`, `לקערה גדולה ${refs(veg.all)}. חותכים לגודל אחיד, כדי שיהיה מהכול בכל ביס.`, 'הכול בקערה, באותו גודל.'),
        step('dress', 'מערבבים', '2 דק׳', `${refs(dressing)}, בקערית.`, `בקערית ${refs(dressing)}. ${first(p, 'taste') === 'tahini' ? 'בהתחלה הטחינה מתקשה. ממשיכים לערבב, והיא נעשית חלקה.' : 'טורפים במזלג עד שהרוטב אחיד.'}`, 'הרוטב חלק.'),
        step('join', 'מאחדים', '2 דק׳', `${and(only(g && 'הבסיס', cooked && MAIN[id]!.the, 'הרוטב'))}${last.length ? `, ${refs(last)}` : ''}. לערבב ולהגיש מיד.`, `לקערה מוסיפים את ${and(only(g && 'הבסיס', cooked && MAIN[id]!.the, 'הרוטב'))}${last.length ? `, ${refs(last)}` : ''}. מערבבים ומגישים מיד, כי ירקות עם מלח מוציאים מים.`, 'הכול מצופה ברוטב, והירקות עדיין פריכים.'),
      ),
      scaling: [{ upTo: 1.1, setup: 'מכינים בקערה גדולה', time: '2 דק׳' }, { upTo: 4, setup: 'מכינים בקערה גדולה מאוד, או בשתיים', time: '2 דק׳', note: 'מתבלים רק את מה שאוכלים עכשיו. בלי רוטב הסלט נשמר עד מחר.' }],
    };
  },
};

export const TEMPLATES: Template[] = [stirFry, pasta, ricePot, soup, patties, pashtida, eggPan, salad, cake];
export { PORTIONS };
