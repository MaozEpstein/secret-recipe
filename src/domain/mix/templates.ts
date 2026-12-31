import type { Ingredient } from '../recipe';
import { and, VEGETABLES, HEAT, heat, ing, onStove, only, PORTIONS, refs, step, titled, vegetables, vegetableSlot, type Option, type Template } from './kit';
import { gramsOf } from '../adapt/nutrition';
import { MORE } from './more';
import { first, KEPT, NO_PINK, RAW, FISHES, MAIN, O, PLAIN, pepper, dairy, CHEESE, cheese, GRAINS, grain, HERBS, herbOf, FISH, taking, garlicOf, SALMON } from './shared';

/** Beans that did not boil hard make people ill, and a slow cooker does not get them there. */
const DRY_BEANS = ' שעועית יבשה מבשלים לפני כן: משרים במים לילה שלם, מחליפים מים, מרתיחים חזק חצי שעה, וממשיכים על אש קטנה עד שהיא רכה. לא בסיר לבישול איטי.';

/** Common kitchen ratios, written so that anything that can be chosen gives a dish that works. See docs/mix.md. */

const stirFry: Template = {
  id: 'stirfry', name: 'מוקפץ', blurb: 'ירקות פריכים ורוטב, במחבת אחת',
  ahead: 'לא מחכה. חותכים ומכינים רוטב מראש, כל אחד לבד, ושומרים במקרר. עוף נא בכלי סגור. מקפיצים סמוך להגשה.',
  slots: [
    { id: 'main', title: 'העיקר, אם רוצים', min: 0, max: 1, best: 1, options: [O.leftchicken!, O.chickenbreast!, O.tofu!, O.eggs!] },
    vegetableSlot(['pepper', 'carrot', 'cabbage', 'broccoli', 'zucchini', 'mushrooms', 'greenbeans', 'onion', 'cauliflower', 'peas'], 1, 4, 3),
    { id: 'taste', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'soy', name: 'סויה ודבש', needs: ['soy', 'honey', 'garlic'], tastes: ['sweet', 'salty'] }, { id: 'chili', name: 'צ׳ילי מתוק', needs: ['chilisauce', 'soy'], tastes: ['sweet', 'salty'] },
      { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic', 'honey'], tastes: ['sour'] }, { id: 'coconut', name: 'קוקוס וקארי', needs: ['coconutmilk', 'curry'], tastes: ['creamy'] },
      { id: 'soygarlic', name: 'סויה ושום', needs: ['soy', 'garlic'], tastes: ['salty'] }, { id: 'sweetsour', name: 'חמוץ־מתוק', needs: ['vinegar', 'sugar', 'tomatopaste', 'soy'], tastes: ['sweet', 'sour'] }, PLAIN] },
    { id: 'grain', title: 'על מה מגישים', min: 0, max: 1, best: 1, options: [{ id: 'leftrice', name: 'אורז מאתמול, בתוך המחבת', left: true }, ...GRAINS.slice(0, 3), GRAINS[4]!] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), main = id ? RAW[id]!() : null, fried = first(p, 'grain') === 'leftrice', veg = vegetables(p.veg!, fried ? 450 : 700, 'ברצועות'), g = fried ? null : grain(first(p, 'grain'), 1.5);
    // Chicken that was cooked yesterday only has to become hot.
    const cold = id === 'leftchicken', seared = main && !cold, rice = fried && ing('rice', 'אורז מבושל מאתמול', 4, 'cup', { short: 'אורז מאתמול' });
    // Vegetables give off water, and a little starch makes the sauce cling. Yesterday's rice drinks it all, and wants a drier one.
    const cling = fried ? [] : [ing('cornflour', 'קורנפלור, לא חובה', 2, 'tsp', { short: 'קורנפלור' }), ing('water', 'מים', 3, 'tbsp')];
    const hot = heat(p), sauce = only(...{
      soy: [ing('soy', 'רוטב סויה', 4, 'tbsp'), ing('honey', 'דבש', 2, 'tbsp'), ing('garlic', 'שום כתוש', 3, 'clove', { short: 'שום' }), ...cling],
      chili: [ing('chilisauce', 'רוטב צ׳ילי מתוק', 5, 'tbsp', { short: 'צ׳ילי מתוק' }), ing('soy', 'רוטב סויה', 2, 'tbsp')],
      lemon: [ing('lemon', 'מיץ לימון', 3, 'tbsp'), ing('honey', 'דבש', 1, 'tbsp'), ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' }), ing('salt', 'מלח', 1, 'tsp')],
      coconut: [ing('coconutmilk', 'קרם קוקוס', fried ? 0.25 : 1, 'cup'), ing('curry', 'אבקת קארי', 2, 'tsp'), ing('salt', 'מלח', 1, 'tsp')],
      soygarlic: [ing('soy', 'רוטב סויה', 4, 'tbsp'), ing('garlic', 'שום כתוש', 5, 'clove', { short: 'שום' }), ...cling],
      sweetsour: [ing('vinegar', 'חומץ', fried ? 2 : 3, 'tbsp'), ing('sugar', 'סוכר', fried ? 2 : 3, 'tbsp'), ing('paste', 'רסק עגבניות', fried ? 1 : 2, 'tbsp'), ing('soy', 'רוטב סויה', fried ? 2 : 3, 'tbsp'), ...(fried ? [ing('salt', 'מלח', 0.5, 'tsp')] : cling)],
      plain: [ing('salt', 'מלח', main || fried ? 1.5 : 1, 'tsp'), pepper(0.5), ing('water', 'מים', 2, 'tbsp')],
    }[first(p, 'taste') as 'soy' | 'chili' | 'lemon' | 'coconut' | 'soygarlic' | 'sweetsour' | 'plain'], hot), thickens = sauce.some(i => i.id === 'cornflour');
    const oil = ing('oil', 'שמן', 3, 'tbsp');
    const early = veg.hard.length ? veg.hard : veg.mid.length ? veg.mid : veg.soft;
    const late = veg.all.filter(v => !early.includes(v));
    const inOil = seared ? '' : ' ב-{oil}';
    // Florets do not soften in dry heat within minutes.
    const steam = (list: Ingredient[]) => (list.some(v => ['cauliflower', 'broccoli', 'greenbeans'].includes(v.id)) ? ' אחרי שהזהיבו, מוסיפים מעט מים ומכסים לשתי דקות, כדי שיתרככו.' : ''), steamed = (list: Ingredient[]) => (steam(list) ? ' מעט מים, ומכסה לשתי דקות.' : '');
    return {
      title: fried ? titled(`אורז מוקפץ${hot ? ' חריף' : ''}`, taking('stirfry', p), only(id && MAIN[id]!.title, ...veg.titles), Boolean(id)) : titled(`${id ? `מוקפץ ${MAIN[id]!.title}` : 'מוקפץ ירקות'}${hot ? ' חריף' : ''}`, taking('stirfry', p), veg.titles), category: id === 'chickenbreast' || cold ? 'meat' : 'salads', minutes: Math.max(id === 'chickenbreast' || id === 'tofu' ? 30 : id || fried ? 25 : 20, { rice: 30, quinoa: 30, pasta: 30 }[first(p, 'grain') ?? ''] ?? 0),
      parts: only({ name: 'למוקפץ', ingredients: only(main, ...veg.all, rice, oil) }, { name: 'לרוטב', ingredients: sauce }, g && { name: 'לצד', ingredients: g.items }),
      steps: only(
        g?.step,
        step('sauce', 'מערבבים', '2 דק׳', `${refs(sauce)}, בקערית.`, `בקערית ${refs(sauce)}. הכול מוכן ליד הכיריים, כי ההקפצה מהירה.${fried ? ` ${cold ? 'האורז והעוף מתאימים רק אם נכנסו' : 'האורז מתאים רק אם נכנס'} למקרר מיד אחרי הבישול ונשמר${cold ? 'ו' : ''} שם, ולא עבר יותר מיום.` : ''}`, 'הרוטב אחיד.'),
        id === 'chickenbreast' && step('sear', 'צורבים', '6 דק׳', '{main} ב-{oil}, אש גבוהה. להוציא לצלחת.', '{main} ב-{oil} במחבת רחבה חמה מאוד, בשכבה אחת. לא מזיזים בדקה הראשונה, כדי שיזהיב. מוציאים לצלחת נקייה.', `העוף זהוב, ו${NO_PINK}.`, { showsScalingNote: true }),
        id === 'tofu' && step('sear', 'צורבים', '8 דק׳', '{main} ב-{oil}, אש גבוהה. להוציא לצלחת.', '{main} ב-{oil} במחבת רחבה, אחרי שמייבשים אותו היטב במגבת נייר. מסובבים עד שמזהיב, ומוציאים לצלחת.', 'הטופו זהוב ופריך מכל הצדדים.', { showsScalingNote: true }),
        id === 'eggs' && step('sear', 'מקשקשים', '2 דק׳', '{main} ב-{oil}. להוציא לצלחת.', '{main} ב-{oil}, תוך כדי ערבוב. מוציאים לצלחת.', 'הביצים יציבות ולא נוזליות.'),
        step('early', 'מקפיצים', late.length ? '4 דק׳' : '8 דק׳', `${refs(early)}${inOil}, אש גבוהה.${steamed(early)}`, `${seared ? 'באותה מחבת ' : 'במחבת רחבה וחמה '}${refs(early)}${inOil}, על אש גבוהה, ומערבבים כל הזמן. ${seared ? 'המחבת יבשה? מוסיפים כף שמן.' : 'מחבת צפופה מאדה במקום לצרוב.'}${steam(early)}`, 'הירקות מבריקים, מתחילים להתרכך ועדיין פריכים.', { showsScalingNote: true }),
        late.length > 0 && step('late', 'מוסיפים', '4 דק׳', `${refs(late)}. להמשיך לערבב.${steamed(late)}`, `למחבת ${refs(late)}, וממשיכים לערבב על אש גבוהה.${steam(late)}`, 'הצבע עז, והירקות רכים-פריכים.'),
        rice && step('rice', 'מוסיפים', '4 דק׳', '{rice}. אש גבוהה, לפורר גושים.', 'למחבת {rice}. מפוררים את הגושים ומערבבים על אש גבוהה.', 'האורז לוהט ומהביל כולו, בלי גושים קרים.'),
        cold && step('main', 'מוסיפים', '3 דק׳', '{main}. לערבב עד שלוהט.', `למחבת {main}, ומערבבים. העוף כבר מבושל, ולכן הוא רק מתחמם. בחימום ארוך הוא מתייבש.${fried ? '' : KEPT}`, 'העוף לוהט ומהביל גם באמצע.'),
        step('join', 'מאחדים', '2 דק׳', `${seared ? `להחזיר את ${MAIN[id!]!.the} ו` : ''}לשפוך את הרוטב.`, `${seared ? `מחזירים את ${MAIN[id!]!.the}, ` : ''}${thickens ? 'מערבבים שוב את הרוטב, כי הקורנפלור שוקע, ' : ''}שופכים את הרוטב ומערבבים על אש גבוהה. טועמים ומתקנים מלח.`, thickens ? 'הרוטב הסמיך, מבריק ומצפה את הכול.' : 'הרוטב מבעבע ומצפה את הכול.'),
      ),
      scaling: onStove('מקפיצים בווק או במחבת רחבה, 32 ס״מ', 'מקפיצים בשתי מחבתות, או בשני סבבים', 'מקפיצים ב-{n} סבבים', '4 דק׳', 'כמות גדולה במחבת אחת מתאדה ולא נצרבת. עדיף שני סבבים.', { setup: 'מקפיצים במחבת, 28 ס״מ' }, 'מחלקים הכול ל-{n} חלקים שווים, ומקפיצים חלק אחרי חלק. כל סבב מוסיף בערך 12 דקות.'),
    };
  },
};

const soup: Template = {
  id: 'soup', name: 'מרק', blurb: 'גם לירקות שצריך כבר לגמור',
  ahead: 'אפשר להכין יום מראש. מחלקים לקופסאות נמוכות, מכניסים למקרר תוך שעתיים, ומחממים עד רתיחה. קרם קוקוס מוסיפים רק אחרי החימום.',
  slots: [
    vegetableSlot(['onion', 'carrot', 'pumpkin', 'sweetpotato', 'potato', 'zucchini', 'cauliflower', 'broccoli', 'tomato', 'cabbage', 'mushrooms', 'leek', 'fennel', 'beet', 'spinach', 'peas', 'corn'], 1, 5, 4),
    { id: 'body', title: 'שיהיה משביע', min: 0, max: 1, best: 1, options: [{ id: 'redlentils', name: 'עדשים כתומות' }, { id: 'lentils', name: 'עדשים' }, { id: 'chickpeas', name: 'חומוס' }, { id: 'beans', name: 'שעועית' }, { id: 'rice', name: 'אורז' }, { id: 'ptitim', name: 'פתיתים', except: ['smooth'] }, { ...O.chickenparts!, except: ['smooth'] }] },
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [
      { id: 'cumin', name: 'כמון וכורכום', needs: ['cumin', 'turmeric'] }, { id: 'tomato', name: 'עגבניות ופפריקה', needs: ['tomatopaste', 'paprika'] },
      { id: 'thyme', name: 'שום ותימין', needs: ['garlic', 'thyme'] }, { id: 'coconut', name: 'ג׳ינג׳ר וקוקוס', needs: ['ginger', 'coconutmilk'], tastes: ['creamy'] }, { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic'], tastes: ['sour'] }, PLAIN] },
    { id: 'texture', title: 'המרקם', min: 1, max: 1, options: [{ id: 'chunky', name: 'עם חתיכות', needs: [] }, { id: 'smooth', name: 'טחון וחלק', needs: [] }] },
    HEAT,
  ],
  build: p => {
    const veg = vegetables(p.veg!, 900, 'בקוביות'), body = first(p, 'body');
    const onion = veg.all.find(v => v.id === 'onion'), rest = veg.all.filter(v => v !== onion);
    const extra = body && {
      redlentils: ing('body', 'עדשים כתומות', 1, 'cup'), lentils: ing('body', 'עדשים ירוקות או שחורות', 1, 'cup', { short: 'עדשים' }), chickpeas: ing('body', 'גרגרי חומוס מבושלים', 2, 'cup'), beans: ing('body', 'שעועית לבנה מבושלת', 2, 'cup'), rice: ing('body', 'אורז', 0.5, 'cup'), ptitim: ing('body', 'פתיתים', 0.5, 'cup'), chickenparts: ing('body', 'שוקי עוף', 6, 'piece', { singular: 'שוק עוף' }),
    }[body as 'rice'], fowl = body === 'chickenparts';
    const hot = heat(p), taste = only(...{
      cumin: [ing('cumin', 'כמון', 1.5, 'tsp'), ing('turmeric', 'כורכום', 1, 'tsp')], tomato: [ing('paste', 'רסק עגבניות', 3, 'tbsp'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })],
      thyme: [ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' }), ing('thyme', 'תימין יבש', 1, 'tsp')], coconut: [ing('ginger', 'ג׳ינג׳ר מגורר', 1, 'tbsp')],
      lemon: [ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' })], plain: [pepper(0.5)],
    }[first(p, 'taste') as 'cumin' | 'tomato' | 'thyme' | 'coconut' | 'lemon' | 'plain'], hot);
    // Lemon that boils for long loses its freshness, so it goes in last.
    const lemon = first(p, 'taste') === 'lemon' && ing('lemon', 'מיץ לימון', 4, 'tbsp');
    // Coconut cream that boils with tomato splits.
    const coco = first(p, 'taste') === 'coconut' && ing('coconutmilk', 'קרם קוקוס', 1, 'cup');
    // Leaves and small pasta need minutes, not half an hour.
    const quick = only(...rest.filter(v => ['spinach', 'peas', 'broccoli'].includes(v.id)), body === 'ptitim' && extra), soft = fowl ? rest.filter(v => ['zucchini', 'pumpkin', 'sweetpotato', 'cauliflower'].includes(v.id)) : [], slow = rest.filter(v => !quick.includes(v) && !soft.includes(v)), inWater = body === 'ptitim' ? null : extra;
    // With nothing slow in the pot, everything boils together for a few minutes.
    const brief = !onion && !slow.length && !inWater, late = brief ? [] : quick, water = refs(only<Ingredient | string>('water', inWater && 'body', ...(brief ? quick : []), 'salt'));
    const named = { redlentils: 'עדשים', lentils: 'עדשים', chickpeas: 'חומוס', beans: 'שעועית', chickenparts: 'עוף' }[body ?? ''];
    const names = rest.length ? rest.map(v => veg.titles[veg.all.indexOf(v)]!) : ['בצל'];
    const smooth = first(p, 'texture') === 'smooth';
    // Pulses and rice swell and drink. A blended soup of vegetables alone, also of potatoes, stays thick only with about its own weight of water.
    const thick = !smooth || !!extra;
    return {
      title: titled(`מרק ${named ?? names[0]}${hot ? ' חריף' : ''}`, taking('soup', p), named ? names : names.slice(1)), category: 'soups', minutes: (smooth ? 55 : 50) + (brief ? -20 : late.length ? 10 : 5) + (body === 'lentils' ? 10 : fowl ? 20 : 0) + (rest.length ? 0 : 40),
      parts: [{ name: 'למרק', ingredients: only(...veg.all, extra, ing('oil', 'שמן זית', 3, 'tbsp'), ing('water', 'מים', fowl ? 7 : thick ? 6 : 4, 'cup')) }, { name: 'לטעם', ingredients: only(...taste, lemon, coco, ing('salt', 'מלח', 2, 'tsp')) }],
      steps: only(
        onion && step('onion', 'מטגנים', rest.length ? '6 דק׳' : '45 דק׳', `{onion} ב-{oil}, אש בינונית${rest.length ? '' : ', עד שזהוב'}.`, `{onion} ב-{oil} בסיר גדול, על אש בינונית, ומערבבים מדי פעם.${rest.length ? '' : ' במרק בצל כל הטעם מגיע מהטיגון הארוך, אז לא ממהרים. לקראת הסוף מערבבים לעיתים קרובות. נדבק? כף מים.'}`, rest.length ? 'הבצל רך ושקוף, ומתחיל להזהיב.' : 'הבצל רך מאוד, זהוב ומתוק.'),
        [...slow, ...taste].length > 0 && step('veg', 'מוסיפים', slow.length ? '4 דק׳' : '1 דק׳', `${refs([...slow, ...taste])}${onion ? '' : ', יחד עם {oil}'}. לערבב.`, `${onion ? `לסיר ${refs([...slow, ...taste])}` : `לסיר גדול ${refs(['oil', ...slow, ...taste])}`}. מערבבים ${slow.length ? 'כמה דקות' : 'דקה אחת, לא יותר'}, כי תבלינים שמתחממים בשמן נותנים יותר טעם.`, slow.length ? 'הירקות מצופים בתבלינים והריח חזק.' : 'הריח חזק.'),
        step('boil', 'מבשלים', '{time}', `${water}. להביא לרתיחה ולהנמיך. {time}.`, `מוסיפים ${water}. מביאים לרתיחה, ${fowl ? 'מסירים בכף את הקצף שעלה, ' : ''}מנמיכים, מכסים חלקית ומבשלים {time}.${body === 'beans' ? DRY_BEANS : ''}`, fowl && soft.length && !slow.length && !onion ? 'העוף שינה צבע, ועדיין לא רך.' : `הירקות רכים כשנועצים בהם סכין${body === 'redlentils' ? ', והעדשים התפרקו' : body === 'lentils' ? ', והעדשים רכות' : body === 'rice' ? ', והאורז רך' : fowl && !soft.length ? '. העוף נפרד מהעצם בקלות, ואין ורוד לידה (במדחום: 74°)' : ''}.`, { showsScalingNote: true }),
        soft.length > 0 && step('soft', 'מוסיפים', '20 דק׳', `${refs(soft)}. להמשיך לבשל.`, `לסיר ${refs(soft)}, וממשיכים לבשל. אלה מתרככים מהר, ובבישול ארוך הם מתפרקים.`, 'הירקות רכים. העוף נפרד מהעצם בקלות, ואין ורוד לידה (במדחום: 74°).'),
        late.length > 0 && step('quick', 'מוסיפים', '8 דק׳', `${refs(late)}. להמשיך לבשל.`, `לסיר ${refs(late)}, וממשיכים לבשל. ${late.length === 1 && body === 'ptitim' ? 'פתיתים שמתבשלים זמן רב מתפרקים.' : 'בבישול ארוך יותר ירקות ירוקים מאבדים צבע וטעם.'}`, body === 'ptitim' ? 'הפתיתים רכים.' : 'הירקות רכים, והצבע עוד עז.'),
        smooth && step('blend', 'טוחנים', '3 דק׳', 'בבלנדר מוט, עד שחלק.', 'מכבים את האש וטוחנים בבלנדר מוט בתוך הסיר. סמיך מדי? מוסיפים מעט מים רותחים. דליל מדי? מבשלים עוד כמה דקות בלי מכסה.', 'המרק חלק, בלי גושים.'),
        coco ? step('taste', 'מסיימים', '3 דק׳', '{coconutmilk}, אש נמוכה, בלי להרתיח. לתקן מלח.', 'מנמיכים את האש, מוסיפים {coconutmilk} ומחממים בלי להרתיח, כי בבישול ארוך קרם קוקוס נפרד. טועמים ומתקנים מלח.', 'המרק חם, חלק וקרמי.') : lemon ? step('taste', 'מסיימים', '2 דק׳', '{lemon}, ולתקן מלח.', 'מכבים את האש, מוסיפים {lemon}, טועמים ומתקנים מלח. לימון שמתבשל זמן רב מאבד מהרעננות, ולכן הוא נכנס רק עכשיו.', 'הטעם חמצמץ ומאוזן.') : step('taste', 'טועמים', '2 דק׳', 'לתקן מלח. מעט לימון מרענן.', 'טועמים ומתקנים מלח. אם הטעם שטוח, מעט מיץ לימון או חומץ מעורר אותו.', 'הטעם מאוזן.'),
      ),
      scaling: onStove(`מבשלים בסיר של ${fowl ? 5 : 4} ליטר`, fowl ? 'מבשלים בסיר של 10 ליטר, או בשני סירים של 5' : 'מבשלים בסיר של 7 ליטר', `מבשלים בשני סירים של ${fowl ? 10 : 7} ליטר`, brief ? '10–12 דק׳' : body === 'lentils' ? '35–40 דק׳' : fowl && !soft.length ? '45–50 דק׳' : '25–30 דק׳', 'סיר מלא מגיע לרתיחה לאט. זמן הבישול נספר רק מהרתיחה.', { setup: `מבשלים בסיר קטן, ${fowl ? 3 : 2} ליטר`, note: 'מעט נוזל מתאדה מהר. אם המרק סמיך מדי, מוסיפים מים רותחים.' }),
    };
  },
};

const pasta: Template = {
  id: 'pasta', name: 'פסטה', blurb: 'ארוחה ברבע שעה של עבודה',
  ahead: 'את הפסטה מבשלים סמוך להגשה. את הירקות אפשר לחתוך מראש.',
  slots: [
    { id: 'sauce', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'tomato', name: 'עגבניות', needs: ['crushedtomatoes', 'garlic'] }, { id: 'cream', name: 'שמנת', needs: ['cream', 'garlic'], kosher: 'חלבי', shy: FISHES, tastes: ['creamy'] },
      { id: 'garlic', name: 'שום ושמן זית', needs: ['garlic', 'oliveoil'] }, { id: 'butter', name: 'לימון וחמאה', needs: ['lemon', 'butter'], kosher: 'חלבי', shy: FISHES, tastes: ['sour'] },
      { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic', 'oliveoil'], tastes: ['sour'] }, { id: 'olives', name: 'זיתים ושום', needs: ['olives', 'garlic', 'oliveoil'], tastes: ['salty'] },
      { id: 'coconut', name: 'קרמי, בלי חלב', needs: ['coconutmilk', 'garlic', 'lemon'], tastes: ['creamy'] }, { id: 'butterpepper', name: 'חמאה ופלפל', needs: ['butter', 'blackpepper'], kosher: 'חלבי', shy: FISHES, plain: true }, { id: 'oilpepper', name: 'שמן זית ופלפל', needs: ['oliveoil', 'blackpepper'], plain: true }] },
    { id: 'main', title: 'תוספת משביעה', min: 0, max: 1, best: 1, options: [O.leftchicken!, O.tuna!, O.ground!, O.chickenbreast!, SALMON, O.chickpeas!] },
    vegetableSlot(['mushrooms', 'zucchini', 'spinach', 'pepper', 'eggplant', 'broccoli', 'tomato', 'greenbeans', 'onion', 'peas'], 0, 3, 2),
    { id: 'cheese', title: 'גבינה מעל', min: 0, max: 1, best: 1, options: [CHEESE[3]!, CHEESE[1]!, CHEESE[2]!, CHEESE[0]!] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), main = id ? RAW[id]!() : null, veg = vegetables(p.veg ?? [], 450, 'בקוביות'), top = cheese(first(p, 'cheese'), 1), kind = first(p, 'sauce') as 'tomato' | 'cream' | 'garlic' | 'butter' | 'lemon' | 'olives' | 'coconut' | 'butterpepper' | 'oilpepper', hot = heat(p), inOil = ['garlic', 'lemon', 'olives', 'oilpepper'].includes(kind);
    const garlic = (n: number) => ing('garlic', 'שום כתוש', n, 'clove', { short: 'שום' });
    const sauce = only(...{ tomato: [garlic(4), ing('tomatoes', 'עגבניות מרוסקות', 3, 'cup')], cream: [garlic(2), ing('cream', 'שמנת מתוקה', 1.5, 'cup')], garlic: [garlic(6)], butter: [ing('butter', 'חמאה', 100, 'gram'), ing('lemon', 'מיץ לימון', 3, 'tbsp')], lemon: [garlic(4)], olives: [garlic(4), ing('olives', 'זיתים פרוסים', 0.75, 'cup')], coconut: [garlic(3), ing('coconutmilk', 'קרם קוקוס', 1.5, 'cup')], butterpepper: [ing('butter', 'חמאה', 100, 'gram'), pepper(1)], oilpepper: [pepper(1)] }[kind], hot);
    const sauceTime = { tomato: '12 דק׳', cream: '4 דק׳', garlic: '2 דק׳', butter: '2 דק׳', lemon: '2 דק׳', olives: '3 דק׳', coconut: '4 דק׳', butterpepper: '2 דק׳', oilpepper: '1 דק׳' }[kind];
    const seared = id === 'ground' || id === 'chickenbreast';
    const early = seared || veg.all.length > 0, eggplant = (p.veg ?? []).includes('eggplant'), closed = eggplant || (p.veg ?? []).some(v => v === 'broccoli' || v === 'greenbeans');
    // Meat is seared in a little oil, and water never goes into much of it; what the sauce is made of waits for the garlic. Eggplant drinks oil.
    const wait = inOil && (seared || closed), firstOil = seared ? 2 : eggplant ? 4 : 3;
    const oil = ing('oil', 'שמן זית', wait ? firstOil : kind === 'garlic' ? 8 : inOil ? 6 : eggplant ? 4 : 2, 'tbsp');
    const rich = wait && ing('sauceoil', 'שמן זית לרוטב', seared ? (kind === 'garlic' ? 4 : 3) : (kind === 'garlic' ? 8 : 6) - firstOil, 'tbsp', { short: 'שמן זית' });
    // A little acid wakes the coconut, and goes in last so that it does not split.
    const lemon = (kind === 'lemon' || kind === 'coconut') && ing('lemon', 'מיץ לימון', kind === 'lemon' ? 4 : 1, 'tbsp');
    const mainsalt = (seared || (id === 'salmon' && kind !== 'olives')) && kind !== 'tomato' && ing('mainsalt', ({ ground: 'מלח לבשר', salmon: 'מלח לסלמון' } as Record<string, string>)[id!] ?? 'מלח לעוף', 0.5, 'tsp', { short: 'מלח' });
    const salmon = id === 'salmon', late = only(!seared && !salmon && main, lemon, top), away = id === 'chickenbreast';
    if (rich) sauce.unshift(rich);
    const saucesalt = kind === 'tomato' ? 1 : kind === 'coconut' ? 0.75 : kind === 'cream' && !top ? 0.5 : 0;
    if (saucesalt) sauce.push(ing('saucesalt', 'מלח לרוטב', saucesalt, 'tsp', { short: 'מלח' }));
    const pastaStep = step('pasta', 'מבשלים', '10 דק׳', '{pasta} במים רותחים עם {salt}. לשמור כוס ממי הבישול.', '{pasta} בסיר גדול עם הרבה מים רותחים ו-{salt}, דקה פחות ממה שכתוב על האריזה. לפני שמסננים שומרים כוס ממי הבישול.', 'הפסטה כמעט רכה. היא תסיים להתבשל ברוטב.', { showsScalingNote: true });
    return {
      title: titled(`פסטה${hot ? ' חריפה' : ''}`, ` ${{ tomato: 'ברוטב עגבניות', cream: 'בשמנת', garlic: 'בשום ושמן זית', butter: 'בלימון וחמאה', lemon: 'בלימון ושום', olives: 'בזיתים ושום', coconut: 'בקרם קוקוס', butterpepper: 'בחמאה ופלפל', oilpepper: 'בשמן זית' }[kind]}`, id ? [MAIN[id]!.title] : veg.titles.slice(0, 1), Boolean(id)),
      category: seared || id === 'leftchicken' ? 'meat' : salmon ? 'fish' : 'sides', minutes: 5 * Math.ceil((15 + (early ? 0 : kind === 'tomato' ? 5 : 10) + (salmon ? 5 : 0) + (seared ? 8 : 0) + (veg.all.length ? (closed ? 12 : 8) : 0) + (kind === 'tomato' ? 5 : 0)) / 5),
      parts: only({ name: 'לפסטה', ingredients: only(ing('pasta', 'פסטה', 500, 'gram'), ing('salt', 'מלח', kind === 'olives' || first(p, 'cheese') === 'feta' ? 1 : 2, 'tbsp'), main, mainsalt, top) }, { name: 'לרוטב', ingredients: only(oil, ...sauce, lemon, ...veg.all) }),
      steps: only(
        (early || kind === 'tomato') && step('water', 'מרתיחים', 'מראש', 'סיר גדול עם מים, מכוסה.', `סיר גדול עם מים, מכוסה. ${kind === 'tomato' ? 'הפסטה מתבשלת יחד עם הרוטב, ושניהם מוכנים באותו זמן.' : 'הפסטה נכנסת רק אחרי שמה שבמחבת מוכן, כדי שלא תחכה ותידבק.'}`, 'המים רותחים.'),
        !early && kind !== 'tomato' && pastaStep,
        seared && step('sear', 'מטגנים', '8 דק׳', `{main} ${mainsalt ? 'עם {mainsalt}, ' : ''}ב-{oil}, אש גבוהה.${away ? ' להוציא לצלחת.' : ''}`, `{main} ${mainsalt ? 'עם {mainsalt}, ' : ''}ב-{oil} במחבת רחבה, על אש גבוהה. ${id === 'ground' ? 'מפוררים במזלג תוך כדי.' : 'לא מצופפים, כדי שיזהיב. מוציאים לצלחת נקייה, כדי שלא יתייבש.'}`, `${MAIN[id!]!.the} שינה צבע לגמרי, ו${NO_PINK}.`),
        veg.all.length > 0 && step('veg', 'מרככים', closed ? '12 דק׳' : '8 דק׳', `${refs(veg.all)}${seared ? '' : ' ב-{oil}'}, אש בינונית.${closed ? ' מעט מים, ומכסה ל-6 דקות.' : ''}`, `${seared ? 'לאותה מחבת ' : 'במחבת רחבה '}${refs(veg.all)}${seared ? '' : ' ב-{oil}'}. מפזרים מעט מלח, כדי שיוציאו נוזלים.${closed ? ' מוסיפים מעט מים ומכסים ל-6 דקות, ואז מסירים את המכסה.' : ''}${p.veg!.includes('spinach') ? ` את התרד מוסיפים ${p.veg!.length > 1 ? 'אחרון, ' : ''}חופן אחרי חופן.` : ''}`, 'הירקות רכים, ורוב הנוזלים התאדו.'),
        (early || kind === 'tomato') && pastaStep,
        step('sauce', early ? 'מוסיפים' : 'מחממים', sauceTime, `${refs(sauce)}${early ? '' : ' ב-{oil}'}. אש בינונית.`, `${early ? 'למחבת ' : 'במחבת רחבה '}${refs(sauce)}${early ? '' : ' ב-{oil}'}, על אש בינונית, ומערבבים.${inOil && kind !== 'oilpepper' ? ' שום שרוף מר, אז לא עוזבים.' : ''}`, { tomato: 'הרוטב מבעבע והסמיך.', cream: 'הרוטב מבעבע בעדינות ומצפה את הכף.', garlic: 'השום ריחני ורק מתחיל להזהיב.', butter: 'החמאה נמסה והרוטב מבריק.', lemon: 'השום ריחני ורק מתחיל להזהיב.', olives: 'השום ריחני והזיתים חמים.', coconut: 'הרוטב מבעבע בעדינות ומצפה את הכף.', butterpepper: 'החמאה נמסה והרוטב מבריק.', oilpepper: 'השמן חם והפלפל ריחני.' }[kind]),
        salmon && step('fish', 'מניחים', '5 דק׳', `{main}${mainsalt ? ' עם {mainsalt}' : ''} ברוטב. מכוסה, אש נמוכה.`, `{main}${mainsalt ? ' עם {mainsalt}' : ''} ברוטב, בשכבה אחת. מכסים ומבשלים על אש נמוכה, בלי לערבב, כדי שהקוביות לא יתפרקו.`, 'הסלמון ורוד־בהיר ואטום גם במרכז, ומתפרק במזלג.'),
        step('join', 'מאחדים', id === 'leftchicken' ? '4 דק׳' : '2 דק׳', `${and(only('הפסטה', away && 'העוף', 'הרוטב'))}${late.length ? `, עם ${refs(late)}` : ''}. מעט ממי הבישול. לתקן מלח.`, `בסיר הריק את ${and(only('הפסטה', away && 'העוף', 'הרוטב'))}${late.length ? `, מוסיפים ${refs(late)}` : ''} ומערבבים על האש. מוסיפים ממי הבישול לאט, עד שהרוטב נצמד. טועמים ומתקנים מלח.${id === 'leftchicken' ? KEPT : ''}`, `הרוטב מצפה את הפסטה ולא עומד בתחתית.${id === 'leftchicken' ? ' העוף לוהט ומהביל גם באמצע.' : ''}`),
      ),
      scaling: onStove('מבשלים בסיר גדול ובמחבת רחבה', 'מבשלים בסיר של 8 ליטר', 'מבשלים בשני סירים של 8 ליטר', '10 דק׳', 'פסטה בסיר קטן נדבקת. צריך הרבה מים, ומחבת רחבה לרוטב.'),
    };
  },
};

const pashtida: Template = {
  id: 'pashtida', name: 'פשטידה', blurb: 'ביצים, משהו קרמי וירקות, לתנור',
  ahead: 'אפשר לאפות יום מראש. מכניסים למקרר תוך שעתיים, ומחממים מכוסה ב-160°, עד שהיא לוהטת גם באמצע.',
  slots: [
    vegetableSlot(['zucchini', 'broccoli', 'mushrooms', 'onion', 'leek', 'cauliflower', 'spinach', 'sweetpotato', 'potato', 'corn', 'cabbage', 'pumpkin', 'carrot'], 1, 3, 2),
    { id: 'creamy', title: 'משהו קרמי', min: 1, max: 1, options: [...[dairy('cottage', 'קוטג׳'), dairy('whitecheese', 'גבינה לבנה'), dairy('ricotta', 'ריקוטה'), dairy('sourcream', 'שמנת חמוצה'), dairy('yogurt', 'יוגורט')].map((o): Option => ({ ...o, tastes: ['creamy'] })), { id: 'justeggs', name: 'רק ביצים, בלי חלב', needs: [], plain: 'fine' }, { id: 'mayo', name: 'מיונז, בלי חלב', plain: 'fine' }] },
    { id: 'binder', title: 'מה מחזיק', min: 1, max: 1, options: [{ id: 'flour', name: 'קמח' }, { id: 'breadcrumbs', name: 'פירורי לחם' }, { id: 'matzomeal', name: 'קמח מצה' }, { id: 'oats', name: 'שיבולת שועל' }, { id: 'cornflour', name: 'קורנפלור, בלי גלוטן' }] },
    { id: 'cheese', title: 'גבינה, אם רוצים', min: 0, max: 1, best: 1, options: CHEESE.map(o => ({ ...o, tastes: undefined })) },
  ],
  build: p => {
    const veg = vegetables(p.veg!, 750, 'בקוביות'), top = cheese(first(p, 'cheese'), 1), c = first(p, 'creamy')!, b = first(p, 'binder')!;
    // Without anything creamy it is held by more eggs, and a little oil keeps it soft.
    const bare = c === 'justeggs', creamy = bare ? ing('batteroil', 'שמן לבלילה', 2, 'tbsp', { short: 'שמן' }) : ing('creamy', { cottage: 'קוטג׳', whitecheese: 'גבינה לבנה', ricotta: 'גבינת ריקוטה', sourcream: 'שמנת חמוצה', yogurt: 'יוגורט', mayo: 'מיונז' }[c]!, c === 'mayo' ? 0.5 : 1, 'cup');
    const binder = ing('binder', { flour: 'קמח', breadcrumbs: 'פירורי לחם', matzomeal: 'קמח מצה', oats: 'שיבולת שועל דקה', cornflour: 'קורנפלור' }[b]!, b === 'cornflour' ? 0.25 : 0.5, 'cup');
    const cubes = p.veg!.some(v => ['potato', 'sweetpotato', 'pumpkin', 'carrot'].includes(v)), onlyPotato = p.veg!.length === 1 && p.veg![0] === 'potato';
    const mix = only(ing('eggs', 'ביצים', bare ? 6 : 4, 'piece', { singular: 'ביצה' }), creamy, binder, top, ing('salt', 'מלח', ({ feta: 0.5, parmesan: 0.75 } as Record<string, number>)[top ? first(p, 'cheese')! : ''] ?? 1, 'tsp'), pepper(0.5));
    const firm = veg.hard.some(v => v.id !== 'onion') || p.veg!.includes('broccoli'), leaves = p.veg!.includes('spinach');
    return {
      title: `פשטידת ${and(veg.titles.slice(0, 2))}`, category: (c === 'mayo' || bare) && !top ? 'sides' : 'dairy', minutes: firm ? 85 : 80, servings: { amount: 8, one: 'פרוסה אחת', many: 'פרוסות' },
      parts: [{ name: 'למילוי', ingredients: [...veg.all, ing('oil', 'שמן', 2, 'tbsp')] }, { name: 'לבלילה', ingredients: mix }],
      steps: [
        step('heat', 'מחממים', 'מראש', 'תנור ל-180°. לשמן תבנית.', 'תנור ל-180°, חום עליון ותחתון. משמנים תבנית או מרפדים בנייר אפייה.', 'התנור הגיע לחום.'),
        step('veg', 'מרככים', onlyPotato ? '20 דק׳' : firm ? '18 דק׳' : '12 דק׳', `${refs(veg.all)} ב-{oil}. לסנן נוזלים.`, `${cubes ? 'חותכים לקוביות של 1 ס״מ, לא יותר, כדי שיתרככו. ' : ''}במחבת רחבה ${refs(veg.all)} ב-{oil}.${firm ? ' מכסים ל-10 הדקות הראשונות, כדי שהירקות הקשים יתרככו.' : ''}${leaves ? ` את התרד מוסיפים ${p.veg!.length > 1 ? 'אחרון, ' : ''}חופן אחרי חופן.` : ''} בסוף מסננים את הנוזלים, אחרת הפשטידה רטובה.`, 'מזלג נכנס לירקות בקלות, והמחבת כמעט יבשה.'),
        step('mix', 'טורפים', '3 דק׳', `${refs(mix)}.`, `בקערה גדולה ${refs(mix)}. טורפים עד שהבלילה אחידה.`, `אין גושים${b === 'flour' ? ' של קמח' : ''}.`),
        step('join', 'מאחדים', '2 דק׳', 'הירקות לבלילה, והכול לתבנית.', 'מוסיפים את הירקות לבלילה, מערבבים, שופכים לתבנית ומיישרים.', 'הירקות מפוזרים באופן שווה.'),
        step('bake', 'אופים', '{time}', '180°, {time}. לתת לה לנוח 10 דקות.', '180°, {time}, במרכז התנור. נותנים לה לנוח 10 דקות לפני שחותכים, כדי שתתייצב.', 'הפשטידה זהובה, והמרכז יציב ולא רועד.', { showsScalingNote: true }),
      ],
      scaling: [
        { upTo: 0.6, setup: 'אופים בתבנית עגולה, 20 ס״מ', time: '30–35 דק׳', note: 'תבנית קטנה נאפית מהר. בודקים אחרי 30 דקות.' },
        { upTo: 0.85, setup: `אופים בתבנית עגולה, ${bare ? 22 : 24} ס״מ`, time: '35–40 דק׳', note: 'בתבנית קטנה יותר השכבה עבה, והמרכז נשאר נוזלי.' },
        { upTo: 1.1, setup: `אופים בתבנית עגולה, ${bare ? 24 : 26} ס״מ`, time: '40–45 דק׳' },
        ...(bare ? [{ upTo: 1.3, setup: 'אופים בתבנית עגולה, 26 ס״מ', time: '40–45 דק׳' }] : []),
        { upTo: 1.6, setup: 'אופים בתבנית מלבנית, 25×35 ס״מ', time: '40–45 דק׳', note: 'הכמות גדולה מדי לתבנית העגולה. עוברים למלבנית.' },
        { upTo: 2.1, setup: 'אופים בתבנית גדולה, 30×40 ס״מ', time: '45–50 דק׳', note: 'מרככים את הירקות בשני סבבים. צריך תבנית גדולה: בתבנית קטנה המרכז נשאר נוזלי.' },
        { upTo: 4, setup: 'אופים בשתי תבניות גדולות, 30×40 ס״מ', time: '50–55 דק׳', note: 'מרככים את הירקות ב-{n} סבבים. מחלקים בין שתי תבניות, ומחליפים ביניהן באמצע. זמן האפייה לא מוכפל.' },
      ],
    };
  },
};

const eggPan: Template = {
  id: 'eggpan', name: 'ביצים במחבת', blurb: 'שקשוקה או פריטטה, מכל ירק',
  ahead: 'לא מחכה. ביצים טעימות רק ישר מהמחבת.',
  slots: [
    { id: 'style', title: 'באיזה סגנון', min: 1, max: 1, options: [{ id: 'shakshuka', name: 'שקשוקה', needs: ['crushedtomatoes'] }, { id: 'frittata', name: 'פריטטה או חביתה', needs: [] }, { id: 'scramble', name: 'מקושקשת', needs: [], except: ['potato', 'eggplant'] }] },
    vegetableSlot(['leftpotato', 'leftpasta', 'pepper', 'onion', 'tomato', 'mushrooms', 'spinach', 'zucchini', 'leek', 'eggplant', 'potato', 'corn'], 0, 3, 2),
    { id: 'cheese', title: 'גבינה, אם רוצים', min: 0, max: 1, best: 1, options: [CHEESE[2]!, CHEESE[0]!, CHEESE[1]!] },
    HEAT,
  ],
  build: p => {
    const shak = first(p, 'style') === 'shakshuka', quick = first(p, 'style') === 'scramble', bare = !p.veg!.length, veg = vegetables(p.veg!, quick ? 300 : 450, 'בקוביות קטנות'), top = cheese(first(p, 'cheese'), 0.75);
    const eggs = ing('eggs', 'ביצים', 8, 'piece', { singular: 'ביצה' }), salt = ing('salt', 'מלח', shak ? 1 : (bare ? 0.5 : 0.75) - (first(p, 'cheese') === 'feta' ? 0.25 : 0), 'tsp'), black = pepper(0.25), oil = ing('oil', 'שמן זית', p.veg!.includes('eggplant') ? 5 : 3, 'tbsp'), hot = heat(p), leaves = p.veg!.includes('spinach');
    const slow = p.veg!.some(v => v === 'potato' || v === 'eggplant');
    const left = p.veg!.some(v => v.startsWith('left')), sweat = quick && p.veg!.some(v => ['onion', 'leek', 'pepper'].includes(v));
    const sauce = only(bare && oil, ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' }), ing('tomatoes', 'עגבניות מרוסקות', 3, 'cup'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' }), hot, salt);
    const soften = !bare && step('veg', 'מרככים', slow ? '12 דק׳' : quick && !sweat ? '5 דק׳' : '8 דק׳', `${refs(veg.all)} ב-{oil}, אש בינונית.`, `במחבת רחבה ${refs(veg.all)} ב-{oil}, על אש בינונית.${slow ? ' מכסים, כדי שהירקות הקשים יתרככו, ומערבבים מדי פעם.' : ''}${leaves ? ` את התרד מוסיפים ${p.veg!.length > 1 ? 'אחרון, ' : ''}חופן אחרי חופן.` : ''}${shak || quick ? '' : ' נוזלים שיצאו מהירקות צריכים להתאדות, אחרת הפריטטה רטובה.'}${left ? KEPT : ''}`, `הירקות רכים, והקצוות מתחילים להזהיב.${left ? ' מה שנשאר מאתמול לוהט ומהביל.' : ''}`);
    return {
      title: titled(`${shak ? 'שקשוקה' : quick ? 'מקושקשת' : bare ? 'חביתה' : 'פריטטה'}${hot ? ' חריפה' : ''}`, '', bare && top ? [{ yellowcheese: 'גבינה צהובה', feta: 'בולגרית', mozzarella: 'מוצרלה' }[first(p, 'cheese')!]!] : veg.titles), category: top ? 'dairy' : 'salads', minutes: quick ? (sweat ? 20 : 15) : (shak ? 35 : 25) + (slow ? 5 : 0) - (bare ? 10 : 0),
      parts: only({ name: 'למחבת', ingredients: only(...veg.all, !(shak && bare) && oil, eggs, top, !shak && salt, !shak && black, !shak && hot) }, shak && { name: 'לרוטב', ingredients: sauce }),
      steps: shak ? only(
        soften,
        step('sauce', 'מבשלים', '10 דק׳', `${refs(sauce)}. בלי מכסה.`, `${bare ? 'במחבת רחבה' : 'למחבת'} ${refs(sauce)}. מביאים לרתיחה, מנמיכים ומבשלים בלי מכסה.`, 'הרוטב סמיך, וכף שעוברת בו משאירה שביל.'),
        step('eggs', 'שוברים', '{time}', `{eggs} לתוך גומות ברוטב${top ? ', {cheese} מעל' : ''}. מכוסה, אש נמוכה, {time}.`, `עושים גומות ברוטב ושוברים לתוכן {eggs}.${top ? ' מפזרים {cheese}.' : ''} מכסים ומבשלים על אש נמוכה {time}.`, 'החלבון לבן ויציב. לחלמון קשה, וגם לילדים קטנים ובהיריון: עוד 2–3 דקות.', { showsScalingNote: true }),
      ) : only(
        soften,
        step('beat', 'טורפים', '2 דק׳', `${refs(only(eggs, salt, black, top, hot))}.`, `בקערה ${refs(only(eggs, salt, black, top, hot))}. טורפים קצר, רק עד שהצבע אחיד.`, 'אין חלבון נפרד.'),
        quick ? step('eggs', 'מקשקשים', '{time}', `${bare ? 'ב-{oil} חם' : 'לשפוך על הירקות'}. אש בינונית, {time}, ולערבב.`, `${bare ? 'מחממים {oil} במחבת רחבה, שופכים את הביצים' : 'שופכים את הביצים על הירקות'} ומערבבים לאט על אש בינונית, {time}. כשהן כמעט יציבות מנמיכים, ומורידים מהאש רגע לפני שהן יבשות.`, 'הביצים יציבות ולא נוזליות.', { showsScalingNote: true }) : step('eggs', 'מבשלים', '{time}', `${bare ? 'ב-{oil} חם' : 'לשפוך על הירקות'}. מכוסה, אש נמוכה, {time}.`, `${bare ? 'מחממים {oil} במחבת רחבה, שופכים את הביצים' : 'שופכים את הביצים על הירקות'}, מכסים ומבשלים על אש נמוכה {time}, בלי לערבב.`, 'המרכז יציב ולא נוזלי, והשוליים נפרדים מהמחבת.', { showsScalingNote: true }),
      ),
      scaling: onStove('מבשלים במחבת, 28 ס״מ, עם מכסה', 'מבשלים בשתי מחבתות עם מכסה', 'מבשלים ב-{n} מחבתות עם מכסה', shak ? '6–8 דק׳' : quick ? '3–4 דק׳' : '10–12 דק׳', 'שכבה עבה מדי נשרפת למטה לפני שהמרכז מוכן. עדיף שתי מחבתות.', { setup: 'מבשלים במחבת, 20–24 ס״מ, עם מכסה', time: shak ? '5–7 דק׳' : quick ? '2–3 דק׳' : '7–9 דק׳', note: 'כמות קטנה מוכנה מהר. בודקים מוקדם.' }, 'מחלקים הכול ל-{n} חלקים שווים. אין כל כך הרבה מחבתות? מבשלים אחת אחרי השנייה.'),
    };
  },
};

const patties: Template = {
  id: 'patties', name: 'קציצות', blurb: 'מבשר, מדג או מקטניות',
  ahead: 'אפשר לעצב כמה שעות מראש ולשמור במקרר, מכוסה.',
  slots: [
    { id: 'base', title: 'ממה', min: 1, max: 1, options: [O.ground!, O.tuna!, FISH, SALMON, O.chickpeas!] },
    { id: 'veg', title: 'ירק בפנים, אם רוצים', min: 0, max: 2, best: 1, options: ['onion', 'carrot', 'zucchini', 'potato', 'sweetpotato', 'spinach'].map(id => ({ id, name: { onion: 'בצל', carrot: 'גזר', zucchini: 'קישוא', potato: 'תפוח אדמה', sweetpotato: 'בטטה', spinach: 'תרד' }[id]! })) },
    { id: 'binder', title: 'מה מחזיק', min: 1, max: 1, options: [{ id: 'breadcrumbs', name: 'פירורי לחם' }, { id: 'matzomeal', name: 'קמח מצה' }, { id: 'oats', name: 'שיבולת שועל' }, { id: 'flour', name: 'קמח' }, { id: 'bread', name: 'לחם ספוג במים' }, { id: 'cornflour', name: 'קורנפלור, בלי גלוטן', never: [['noegg', 'tuna'], ['noegg', 'chickpeas']] }] },
    { id: 'egg', title: 'הביצה', min: 1, max: 1, options: [{ id: 'egg', name: 'עם ביצה', needs: ['eggs'] }, { id: 'noegg', name: 'בלי ביצה', needs: ['cornflour'] }] },
    { id: 'herb', title: 'עשב', min: 0, max: 1, best: 1, options: [{ id: 'parsley', name: 'פטרוזיליה' }, { id: 'coriander', name: 'כוסברה' }, { id: 'dill', name: 'שמיר' }] },
    { id: 'taste', title: 'תיבול', min: 1, max: 1, options: [{ id: 'cumin', name: 'כמון ופפריקה', needs: ['cumin', 'paprika'] }, { id: 'mustard', name: 'שום וחרדל', needs: ['garlic', 'mustard'] }, PLAIN] },
    { id: 'way', title: 'איך מכינים', min: 1, max: 1, options: [{ id: 'oven', name: 'בתנור', needs: [] }, { id: 'sauce', name: 'ברוטב עגבניות', needs: ['crushedtomatoes'], except: ['chickpeas'], never: [['noegg', 'tuna']] }, { id: 'pan', name: 'במחבת', needs: [] }] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'base')!, way = first(p, 'way') as 'oven' | 'sauce' | 'pan', pulse = id === 'chickpeas', veg = vegetables(p.veg ?? [], pulse ? 120 : 220, 'grated'), b = first(p, 'binder')!, h = first(p, 'herb');
    const base = { ground: ing('base', 'בשר טחון', 500, 'gram'), tuna: ing('base', 'טונה מסוננת', 480, 'gram'), fish: ing('base', 'פילה דג לבן, טחון', 500, 'gram', { short: 'דג טחון' }), salmon: ing('base', 'פילה סלמון, קצוץ דק', 500, 'gram', { short: 'סלמון קצוץ' }), chickpeas: ing('base', 'גרגרי חומוס מבושלים', 3, 'cup') }[id as 'ground'];
    // Cooked chickpeas and tuna have nothing raw in them that sets in the heat, so they take more of what binds.
    const eggless = first(p, 'egg') === 'noegg', eggs = id === 'ground' ? 1 : 2, cooked = pulse || id === 'tuna', dry = pulse || (cooked && eggless) ? 1.5 : 1;
    const binder = b === 'bread' ? ing('binder', 'פרוסות לחם, ספוגות במים וסחוטות', 3 * dry, 'piece', { singular: 'פרוסת לחם, ספוגה במים וסחוטה', short: 'פרוסות לחם ספוגות וסחוטות', shortSingular: 'פרוסת לחם ספוגה וסחוטה' })
      : ing('binder', { flour: 'קמח', breadcrumbs: 'פירורי לחם', matzomeal: 'קמח מצה', oats: 'שיבולת שועל דקה', cornflour: 'קורנפלור' }[b]!, (b === 'cornflour' || (b === 'flour' && id === 'ground') ? 0.25 : 0.5) * dry, 'cup');
    // Cornflour in water holds what the egg would have held. Raw starch takes up no cold water: beside what is cooked already it has to be boiled to a paste first.
    const holds = eggless ? [ing('slurry', 'קורנפלור במקום ביצה', (cooked ? 1 : 2) * eggs, 'tbsp', { short: 'קורנפלור' }), ing('slurrywater', 'מים במקום ביצה', (b === 'bread' && !cooked ? 2 : 3) * eggs, 'tbsp', { short: 'מים' })] : [ing('eggs', 'ביצים', eggs, 'piece', { singular: 'ביצה' })];
    const herb = h && ing('herb', { parsley: 'פטרוזיליה קצוצה', coriander: 'כוסברה קצוצה', dill: 'שמיר קצוץ' }[h]!, 0.25, 'cup');
    const hot = heat(p), taste = only(...{ cumin: [ing('cumin', 'כמון', 1, 'tsp'), ing('paprika', 'פפריקה מתוקה', 1, 'tsp', { short: 'פפריקה' })], mustard: [ing('garlic', 'שום כתוש', 3, 'clove', { short: 'שום' }), ing('mustard', 'חרדל', 1, 'tbsp')], plain: [pepper(0.5)] }[first(p, 'taste') as 'cumin' | 'mustard' | 'plain'], hot);
    const mix = only(base, ...(eggless ? [] : holds), binder, ...veg.all, herb, ...taste, ing('salt', 'מלח', id === 'tuna' ? 0.5 : 1, 'tsp'));
    const oil = way === 'pan' ? ing('oil', 'שמן לטיגון', 6, 'tbsp', { short: 'שמן' }) : ing('oil', 'שמן זית', 2, 'tbsp');
    const sauce = [ing('tomatoes', 'עגבניות מרוסקות', 3, 'cup'), ing('water', 'מים', 0.5, 'cup'), ing('saucegarlic', 'שום כתוש לרוטב', 2, 'clove', { short: 'שום' }), ing('saucepaprika', 'פפריקה מתוקה לרוטב', 1, 'tsp', { short: 'פפריקה' }), ing('saucesalt', 'מלח לרוטב', 0.5, 'tsp', { short: 'מלח' })];
    const done = { ground: `קציצה שחותכים באמצע מבושלת לגמרי, ו${NO_PINK}.`, fish: 'הדג לבן ואטום גם במרכז, ומתפורר במזלג.', salmon: 'הסלמון ורוד־בהיר ואטום גם במרכז, ומתפורר במזלג.', tuna: way === 'sauce' ? 'הקציצות יציבות, וחמות גם במרכז.' : 'הקציצות זהובות ויציבות.', chickpeas: 'הקציצות זהובות, ומחזיקות כשמרימים אותן.' }[id]!;
    const small = mix.reduce((n, i) => n + (gramsOf(i) ?? 0), 0) / 4 / 38, each = Math.max(3, Math.round(small)), paste = cooked ? 'משחת הקורנפלור' : 'הקורנפלור המומס';
    const times = { oven: id === 'fish' || id === 'salmon' ? '14–18 דק׳' : '20–25 דק׳', sauce: id === 'ground' ? '25–30 דק׳' : '15–20 דק׳', pan: '8–10 דק׳' }[way];
    return {
      title: titled(`קציצות ${MAIN[id]!.title}${hot ? ' חריפות' : ''}`, { oven: '', sauce: ' ברוטב', pan: '' }[way], veg.titles), category: id === 'ground' ? 'meat' : id === 'chickpeas' ? 'sides' : 'fish', minutes: (way === 'pan' ? 55 : way === 'sauce' && id === 'ground' ? 70 : 60) + (pulse ? 15 : 0),
      parts: only({ name: 'לקציצות', ingredients: eggless ? [mix[0]!, ...holds, ...mix.slice(1)] : mix }, { name: { oven: 'לאפייה', sauce: 'לרוטב', pan: 'לטיגון' }[way], ingredients: way === 'sauce' ? [oil, ...sauce] : [oil] }),
      steps: only(
        way === 'oven' && step('heat', 'מחממים', 'מראש', 'תנור ל-200°. לרפד תבנית.', 'תנור ל-200°. מרפדים תבנית גדולה בנייר אפייה. אפשר להדליק אותו רק כשהתערובת נכנסת למקרר.', 'התנור הגיע לחום.'),
        eggless && (cooked ? step('slurry', 'מסמיכים', '2 דק׳', '{slurry} ב-{slurrywater}, בסיר קטן, עד שנהיה משחה.', 'בסיר קטן ממיסים {slurry} ב-{slurrywater} קרים. מחממים על אש נמוכה ומערבבים כל הזמן, בערך דקה, עד שזה סמיך ושקוף כמו דבק. מורידים מיד מהאש. זה מחזיק את הקציצות במקום ביצה, ונכנס לתערובת כשהוא עוד פושר, כי אחר כך הוא מתקשה.', 'משחה חלקה, שנדבקת לכף.') : step('slurry', 'ממיסים', '1 דק׳', '{slurry} ב-{slurrywater}, עד שחלק.', 'בקערית {slurry} ב-{slurrywater}, ומערבבים עד שאין גושים. זה מחזיק את הקציצות במקום ביצה.', 'הנוזל חלק ולבן.')),
        step('mix', id === 'chickpeas' ? 'מועכים' : 'מערבבים', '5 דק׳', pulse ? `{base}, מיובשים היטב, ואז להוסיף ${eggless ? 'את משחת הקורנפלור, ' : ''}${refs(mix.slice(1))}.` : `${refs(mix)}${eggless ? `, עם ${paste}` : ''}.`, `בקערה גדולה ${pulse ? 'מועכים {base}, במזלג או במעבד מזון, עד שנשארות רק חתיכות קטנות. לפני כן מסננים אותם ומייבשים היטב במגבת, כי חומוס רטוב מתפורר. רק אז מוסיפים ' : ''}${refs(pulse ? mix.slice(1) : mix)}${eggless ? `, יחד עם ${paste}` : ''}${id === 'chickpeas' ? ' ומערבבים' : ''}.${id === 'chickpeas' ? '' : ' מערבבים רק עד שאחיד, כי לישה ארוכה מקשה את הקציצות.'}${id === 'tuna' ? ' את הטונה סוחטים היטב לפני כן.' : ''}`, `התערובת אחידה. אם היא נדבקת מאוד, מוסיפים ${b === 'bread' ? 'עוד פרוסת לחם מפוררת' : `כף ${{ flour: 'קמח', breadcrumbs: 'פירורי לחם', matzomeal: 'קמח מצה', oats: 'שיבולת שועל', cornflour: 'קורנפלור' }[b]!}`}.`),
        step('rest', 'מצננים', pulse ? '30 דק׳' : '15 דק׳', 'במקרר, עד שהתערובת מתייצבת.', 'מכסים ומכניסים למקרר, כדי שהתערובת תתייצב ויהיה קל לגלגל.', 'התערובת קרה ומחזיקה צורה.'),
        way === 'sauce' && step('sauce', 'מרתיחים', '8 דק׳', `${refs([oil, ...sauce])}, בסיר רחב.`, `בסיר רחב ${refs([oil, ...sauce])}. מביאים לרתיחה ומנמיכים. טועמים ומתקנים מלח לפני שהקציצות נכנסות.`, 'הרוטב מבעבע בעדינות.'),
        step('shape', 'מגלגלים', '10 דק׳', `קציצות בגודל אגוז גדול, בערך ${each} למנה${way === 'sauce' ? '. להניח ברוטב' : way === 'oven' ? '. לתבנית, ולהבריש ב-{oil}' : ''}.`, `בידיים לחות מגלגלים קציצות בגודל אגוז גדול. יוצאות בערך ${each} לכל מנה. ${way === 'sauce' ? 'מניחים ברוטב, בשכבה אחת' : way === 'oven' ? `${pulse ? 'משטחים מעט, כדי שיהיה קל להפוך, ' : ''}מניחים בתבנית עם רווחים ומברישים ב-{oil}` : 'משטחים מעט'}.`, 'כל הקציצות באותו גודל, כדי שיהיו מוכנות יחד.'),
        way === 'oven' && step('cook', 'אופים', '{time}', '200°, {time}. להפוך באמצע.', '200°, {time}. הופכים אותן באמצע הזמן.', done, { showsScalingNote: true }),
        way === 'sauce' && step('cook', 'מבשלים', '{time}', '{time}, מכוסה, אש נמוכה.', 'על אש נמוכה עם מכסה, {time}. לא מערבבים בהתחלה, רק מנענעים את הסיר.', done, { showsScalingNote: true }),
        way === 'pan' && step('cook', 'מטגנים', '{time}', 'ב-{oil}, אש בינונית, {time}. להפוך באמצע.', 'ב-{oil} חם, על אש בינונית, {time}. הופכים באמצע. על אש גבוהה הן משחימות לפני שהמרכז מוכן.', done, { showsScalingNote: true }),
      ),
      scaling: way === 'oven'
        ? [{ upTo: 1.1, setup: 'אופים בתבנית תנור אחת', time: times }, { upTo: 2.1, setup: 'אופים בשתי תבניות תנור', time: times, note: 'שתי תבניות יחד: מחליפים ביניהן באמצע האפייה.' }, { upTo: 4, setup: 'אופים ב-{n} תבניות תנור', time: times, note: 'אופים בסבבים, עד שתי תבניות בכל פעם. מה שמחכה לסבב הבא נשאר במקרר.' }]
        : onStove(way === 'sauce' ? 'מבשלים בסיר רחב, 26 ס״מ' : 'מטגנים בשני סבבים, במחבת 28 ס״מ', way === 'sauce' ? 'מבשלים בסיר רחב מאוד, 32 ס״מ' : 'מטגנים בשתי מחבתות, שני סבבים בכל אחת', way === 'sauce' ? 'מבשלים בשני סירים רחבים, 32 ס״מ' : 'מטגנים בשתי מחבתות, ב-{n} סבבים בכל אחת', times, 'הקציצות צריכות להיות בשכבה אחת, עם מעט רווח.', way === 'sauce' ? undefined : { setup: 'מטגנים במחבת, 28 ס״מ, בסבב אחד' }),
    };
  },
};

const cake: Template = {
  id: 'cake', name: 'עוגה בחושה', blurb: 'קערה אחת, בלי מיקסר',
  ahead: 'אפשר לאפות יום מראש. שומרים מכוסה, ועם פרי טרי במקרר.',
  slots: [
    { id: 'add', title: 'מה בפנים', min: 0, max: 2, best: 1, options: [{ id: 'chocolate', name: 'שוקולד' }, { id: 'apple', name: 'תפוחים' }, { id: 'banana', name: 'בננות' }, { id: 'carrot', name: 'גזר' }, { id: 'berries', name: 'פירות יער' }, { id: 'nuts', name: 'אגוזים' }, { id: 'raisins', name: 'צימוקים' }, { id: 'coconut', name: 'קוקוס' }] },
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [{ id: 'vanilla', name: 'וניל' }, { id: 'lemon', name: 'לימון' }, { id: 'cinnamon', name: 'קינמון' }, { id: 'cocoa', name: 'קקאו' }, { id: 'plain', name: 'בלי תוספת', needs: [], plain: true }] },
    { id: 'egg', title: 'הביצים', min: 1, max: 1, options: [{ id: 'egg', name: 'עם ביצים', needs: ['eggs'] }, { id: 'noegg', name: 'בלי ביצים', needs: ['bakingsoda', 'vinegar'] }] },
    { id: 'fat', title: 'שמן או חמאה', min: 1, max: 1, options: [{ id: 'oil', name: 'שמן' }, dairy('butter', 'חמאה')] },
    { id: 'liquid', title: 'הנוזל', min: 1, max: 1, options: [{ id: 'orange', name: 'מיץ תפוזים' }, dairy('milk', 'חלב'), dairy('yogurt', 'יוגורט'), { id: 'coconutmilk', name: 'קרם קוקוס' }, { id: 'plain', name: 'מים', needs: [] }] },
  ],
  build: p => {
    const taste = first(p, 'taste')!, inside = p.add ?? [], coco = first(p, 'liquid') === 'coconutmilk';
    // Coconut cream is a quarter fat already.
    const eggless = first(p, 'egg') === 'noegg';
    const fat = ing('fat', first(p, 'fat') === 'butter' ? 'חמאה מומסת' : 'שמן', eggless ? (coco ? 0.33 : 0.5) : coco ? 0.5 : 0.75, 'cup');
    // Fruit brings its own water: about 1.6 of water to flour is the limit, so two of them are halved and the liquid shrinks.
    const wetOnes = inside.filter(i => ['apple', 'banana', 'carrot', 'berries'].includes(i)), two = wetOnes.length === 2;
    // Without eggs the liquid does their part, and soda with vinegar lifts the cake.
    const cups = (wetOnes.length === 0 ? 0.75 : two || inside.includes('carrot') ? 0.25 : 0.5) + (eggless ? 0.5 : 0);
    const liquid = ing('liquid', { orange: 'מיץ תפוזים', milk: 'חלב', yogurt: 'יוגורט', coconutmilk: 'קרם קוקוס', plain: 'מים' }[first(p, 'liquid')!]!, cups, 'cup');
    // Coconut cream is thick, and without eggs nothing else thins it.
    const thin = eggless && coco && ing('water', 'מים', 0.25, 'cup');
    const all = inside.map(id => ({
      chocolate: ing('chocolate', 'שוקולד מריר קצוץ', 1, 'cup', { short: 'שוקולד קצוץ' }), apple: ing('apple', 'תפוחים בקוביות', two ? 1 : 2, 'piece', { singular: 'תפוח בקוביות', short: 'תפוחים', shortSingular: 'תפוח' }), banana: ing('banana', 'בננות מעוכות', two ? 1 : 2, 'piece', { singular: 'בננה מעוכה' }),
      carrot: ing('carrot', 'גזרים מגוררים', two ? 2 : 3, 'piece', { singular: 'גזר מגורר' }), berries: ing('berries', 'פירות יער', 1, 'cup'), nuts: ing('nuts', 'אגוזים קצוצים', 0.75, 'cup'), raisins: ing('raisins', 'צימוקים', 0.5, 'cup'), coconut: ing('coconut', 'קוקוס טחון', 0.5, 'cup'),
    })[id as 'apple']);
    // A mashed banana cannot be folded in twice: it belongs with what is wet.
    const mashed = all.filter(i => i.id === 'banana'), add = all.filter(i => i.id !== 'banana');
    const wet = taste === 'vanilla' ? ing('vanilla', 'תמצית וניל', 1, 'tsp') : taste === 'lemon' ? ing('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }) : null;
    const dry = only(ing('flour', 'קמח לבן', taste === 'cocoa' ? 1.75 : 2, 'cup', { short: 'קמח' }), taste === 'cocoa' && ing('cocoa', 'קקאו', 5, 'tbsp'), taste === 'cinnamon' && ing('cinnamon', 'קינמון', 2, 'tsp'), ing('powder', 'אבקת אפייה', eggless ? 1 : 2, 'tsp'), ing('salt', 'מלח', 0.25, 'tsp'), eggless && ing('soda', 'סודה לשתייה', 1, 'tsp'));
    // Cocoa is bitter: without chocolate or a banana beside it, it asks for more.
    const sugar = ing('sugar', 'סוכר', taste === 'cocoa' && !inside.includes('chocolate') && !inside.includes('banana') ? 1.25 : 1, 'cup'), vinegar = eggless && ing('vinegar', 'חומץ', 1, 'tbsp');
    const names = { chocolate: 'שוקולד', apple: 'תפוחים', banana: 'בננות', carrot: 'גזר', berries: 'פירות יער', nuts: 'אגוזים', raisins: 'צימוקים', coconut: 'קוקוס', vanilla: 'וניל', lemon: 'לימון', cinnamon: 'קינמון', cocoa: 'קקאו' } as Record<string, string>;
    const wetText = taste === 'lemon' ? `${only('fat', 'liquid', thin && 'water', ...mashed.map(i => i.id)).map(i => `{${i}}`).join(', ')} וגרידה {zest?מלימון אחד|מ-# לימונים}` : refs(only(fat, liquid, thin, wet, ...mashed));
    return {
      title: only(...(p.add ?? []), taste !== 'plain' && taste).length ? `עוגת ${and(only(...(p.add ?? []), taste !== 'plain' && taste).slice(0, 2).map(id => names[id]!))}` : 'עוגה בחושה פשוטה', category: 'cakes', minutes: wetOnes.length ? 80 : 70, servings: { amount: 10, one: 'פרוסה אחת', many: 'פרוסות' },
      parts: only({ name: 'לבלילה', ingredients: only(!eggless && ing('eggs', 'ביצים', 3, 'piece', { singular: 'ביצה' }), sugar, fat, liquid, thin, wet, ...dry, vinegar) }, all.length > 0 && { name: 'בפנים', ingredients: all }),
      steps: only(
        step('heat', 'מחממים', 'מראש', 'תנור ל-170°. לרפד תבנית.', 'תנור ל-170°, חום עליון ותחתון. מרפדים תבנית בנייר אפייה.', 'התנור הגיע לחום.'),
        !eggless && step('whisk', 'טורפים', '3 דק׳', '{eggs} + {sugar}, עד בהיר.', 'בקערה גדולה {eggs} עם {sugar}. טורפים במטרפה ידנית עד שהצבע מתבהר.', 'התערובת בהירה ומעט תפוחה.'),
        step('wet', eggless ? 'מערבבים' : 'מוסיפים', '1 דק׳', `${eggless ? '{sugar}, ' : ''}${wetText}.`, `${eggless ? 'בקערה גדולה {sugar}, ' : 'לקערה '}${wetText}. מערבבים עד ש${eggless ? 'רוב הסוכר נמס' : 'אחיד'}.`, mashed.length ? 'התערובת אחידה. מעט גושים של בננה זה בסדר.' : 'התערובת חלקה ומבריקה.'),
        step('dry', 'מקפלים', '1 דק׳', `${refs(dry)}. לא לערבב יותר מדי.`, `מוסיפים ${refs(dry)}. מערבבים בעדינות, רק עד שהקמח נעלם. ערבוב ארוך עושה עוגה קשה.${add.length || eggless ? '' : ' שופכים לתבנית.'}`, 'לא רואים קמח. כמה גושים קטנים זה בסדר.'),
        add.length > 0 && step('add', 'מפזרים', '1 דק׳', `${refs(add)}, ולקפל פעמיים.`, `מוסיפים ${refs(add)} ומקפלים פעמיים או שלוש.${inside.includes('berries') ? ' קפואים? ישר מהמקפיא, בלי להפשיר, ועוד 5–10 דקות בתנור.' : ''}${eggless ? '' : ' שופכים לתבנית.'}`, 'התוספת מפוזרת בכל הבלילה.'),
        eggless && step('lift', 'מתפיחים', '1 דק׳', '{vinegar}, לערבב קצר, ומיד לתבנית ולתנור.', 'בסוף מוסיפים {vinegar}, מערבבים קצר ושופכים מיד לתבנית. החומץ והסודה מתחילים לבעבע מיד, ולכן התנור כבר חם והעוגה לא מחכה.', 'הבלילה מתחילה להעלות בועות.'),
        step('bake', 'אופים', '{time}', '170°, {time}, עד שקיסם יוצא יבש.', '170°, {time}, במרכז התנור. לא פותחים את הדלת בחצי השעה הראשונה. אם העוגה משחימה מהר, מכסים בנייר אפייה. מצננים רבע שעה בתבנית לפני שמוציאים.', 'קיסם שנועצים במרכז יוצא יבש.', { showsScalingNote: true }),
      ),
      scaling: [
        { upTo: 0.75, setup: 'אופים בתבנית קטנה, 20 ס״מ', time: wetOnes.length ? '35–40 דק׳' : '30–35 דק׳', note: `עוגה קטנה נאפית מהר. בודקים אחרי ${wetOnes.length ? 30 : 25} דקות.` },
        { upTo: 1.1, setup: 'אופים בתבנית אינגליש קייק, 30 ס״מ', time: wetOnes.length ? '55–60 דק׳' : '45–50 דק׳' },
        { upTo: 1.6, setup: 'אופים בתבנית עגולה, 26 ס״מ', time: wetOnes.length ? '50–60 דק׳' : '45–50 דק׳', note: 'הכמות גדולה מדי לתבנית אינגליש קייק. עוברים לעגולה.' },
        { upTo: 2.1, setup: 'אופים בתבנית מלבנית, 25×35 ס״מ', time: '40–45 דק׳', note: 'העוגה רחבה ונמוכה יותר, ולכן בודקים מוקדם יותר.' },
        { upTo: 4, setup: 'אופים ב-{n} תבניות אינגליש קייק, 30 ס״מ', time: wetOnes.length ? '55–60 דק׳' : '45–50 דק׳', note: 'מחלקים ל-{n} תבניות. זמן האפייה לא מוכפל.' },
      ],
    };
  },
};

const ricePot: Template = {
  id: 'ricepot', name: 'סיר אורז', blurb: 'ארוחה שלמה בסיר אחד',
  ahead: 'הכי טוב טרי. מה שנשאר מקררים תוך שעתיים, ומחממים עם מעט מים עד שלוהט.',
  slots: [
    { id: 'main', title: 'העיקר, אם רוצים', min: 0, max: 1, best: 1, options: [O.chickenparts!, O.chickenbreast!, O.ground!, { id: 'lentils', name: 'עדשים' }, O.chickpeas!] },
    vegetableSlot(['onion', 'carrot', 'mushrooms', 'cauliflower', 'sweetpotato', 'pepper', 'cabbage', 'pumpkin', 'peas', 'zucchini'], 0, 3, 2),
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [
      { id: 'turmeric', name: 'כורכום וכמון', needs: ['turmeric', 'cumin'] }, { id: 'tomato', name: 'עגבניות ופפריקה', needs: ['tomatopaste', 'paprika'] }, { id: 'curry', name: 'קארי', needs: ['curry'] }, { id: 'dill', name: 'לימון ושמיר', needs: ['lemon', 'dill'], tastes: ['sour'] },
      { id: 'soy', name: 'סויה ושום', needs: ['soy', 'garlic'], tastes: ['salty'] }, { id: 'raisins', name: 'צימוקים וקינמון', needs: ['raisins', 'cinnamon'], tastes: ['sweet'] }, PLAIN] },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), veg = vegetables(p.veg!, 500, 'בקוביות'), legs = id === 'chickenparts', pulse = id === 'lentils', slow = legs || pulse;
    const main = legs ? ing('main', 'שוקי עוף', 8, 'piece', { singular: 'שוק עוף' }) : id === 'chickenbreast' ? ing('main', 'חזה עוף בקוביות', 500, 'gram', { short: 'חזה עוף' }) : id ? RAW[id]!() : null;
    const taste = { turmeric: [ing('turmeric', 'כורכום', 2, 'tsp'), ing('cumin', 'כמון', 1, 'tsp')], tomato: [ing('paste', 'רסק עגבניות', 3, 'tbsp'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })], curry: [ing('curry', 'אבקת קארי', 1, 'tbsp')], dill: [ing('dill', 'שמיר קצוץ', 0.5, 'cup'), ing('lemon', 'מיץ לימון', 3, 'tbsp')], soy: [ing('soy', 'רוטב סויה', 3, 'tbsp'), ing('garlic', 'שום כתוש', 4, 'clove', { short: 'שום' })], raisins: [ing('raisins', 'צימוקים', 0.5, 'cup'), ing('cinnamon', 'קינמון', 1, 'tsp')], plain: [pepper(0.5)] }[first(p, 'taste') as 'turmeric' | 'tomato' | 'curry' | 'dill' | 'soy' | 'raisins' | 'plain'];
    // Tomato keeps lentils hard, so it waits for the rice.
    const fresh = first(p, 'taste') === 'dill', wet = first(p, 'taste') === 'soy' && taste[0], hot = heat(p), dried = first(p, 'taste') === 'raisins', late = dried || (pulse && first(p, 'taste') === 'tomato'), early = only(...(fresh ? [] : late || wet ? taste.slice(1) : taste), hot);
    // Beside legs that cook for almost an hour, these would fall apart: they wait for the rice.
    const wait = legs ? veg.all.filter(v => ['cauliflower', 'pumpkin', 'sweetpotato', 'zucchini', 'peas'].includes(v.id)) : [], brown = pulse && veg.all.find(v => v.id === 'onion'), begin = veg.all.filter(v => !wait.includes(v) && v !== brown), start = [...begin, ...early];
    // Mushrooms, zucchini and cabbage are mostly water, and it ends up in the rice.
    const juicy = p.veg!.filter(v => ['mushrooms', 'zucchini', 'cabbage'].includes(v)).length * 2 > p.veg!.length ? 0.5 : 0;
    const seared = main && id !== 'chickpeas' && !pulse;
    const oil = ing('oil', 'שמן', 3, 'tbsp'), rice = ing('rice', 'אורז לבן', pulse ? 1 : 2, 'cup', { short: 'אורז' }), water = ing('water', 'מים רותחים', (pulse || legs ? 3.5 : 3) - juicy, 'cup'), salt = !(wet && (!main || pulse)) && ing('salt', 'מלח', wet ? 0.5 : pulse ? 1.5 : 2, 'tsp');
    const withRice = only(!seared && !pulse && !start.length && oil, rice, ...wait, late && taste[0], !slow && water, !slow && wet, !slow && salt, id === 'chickpeas' && main);
    return {
      title: id || veg.all.length ? titled(`אורז${hot ? ' חריף' : ''}`, taking('ricepot', p), only(id && MAIN[id]!.title, ...veg.titles), Boolean(id)) : `אורז${hot ? ' חריף' : ''}${taking('ricepot', p) || ' לבן'}`, category: seared ? 'meat' : 'sides', minutes: legs ? 90 : pulse ? (brown ? 95 : 70) : 50,
      parts: [{ name: 'לסיר', ingredients: only(main, ...veg.all, rice, water) }, { name: 'לטעם', ingredients: only(oil, ...taste, hot, salt) }],
      steps: only(
        seared && step('sear', 'צורבים', slow ? '10 דק׳' : id === 'chickenbreast' ? '4 דק׳' : '6 דק׳', '{main} ב-{oil}, אש גבוהה.', `{main} ב-{oil} בסיר רחב, על אש גבוהה. ${id === 'ground' ? 'מפוררים במזלג תוך כדי.' : 'הופכים כשמזהיב.'}`, slow ? 'העור זהוב מכל הצדדים. בפנים הוא עוד לא מוכן.' : `${MAIN[id!]!.the} שינה צבע מכל הצדדים.`, { showsScalingNote: true }),
        // What makes majadra is the onion: it takes its time, alone.
        brown && step('brown', 'מטגנים', '25 דק׳', '{onion} ב-{oil}, עד שחום־זהוב. להוציא חצי לצלחת.', '{onion} ב-{oil} בסיר רחב, על אש בינונית, ומערבבים מדי פעם. נדבק? כף מים. מוציאים חצי מהבצל לצלחת, ובסוף מפזרים אותו מעל.', 'הבצל רך, מתוק וחום־זהוב.'),
        start.length > 0 && step('veg', seared || brown ? 'מוסיפים' : 'מטגנים', begin.length ? '6 דק׳' : '1 דק׳', `${refs(begin.length ? begin : early)}${seared || brown ? '' : ' ב-{oil}'}. לערבב.${begin.length && early.length ? ` בדקה האחרונה ${refs(early)}.` : ''}`, `${seared || brown ? 'לסיר ' : 'בסיר רחב '}${refs(begin.length ? begin : early)}${seared || brown ? '' : ' ב-{oil}'}, על אש בינונית, ומערבבים.${begin.length && early.length ? ` רק בדקה האחרונה מוסיפים ${refs(early)}, כי ${early.some(i => i.id === 'garlic') ? 'שום ותבלינים נשרפים' : 'תבלינים נשרפים'} מהר.` : ''}`, begin.length ? 'הירקות מתחילים להתרכך, והריח חזק.' : 'הריח חזק.'),
        legs && step('cook', 'מבשלים', '25 דק׳', `${refs(only(water, wet, salt))}, מכוסה, אש נמוכה.`, `מוסיפים ${refs(only(water, wet, salt))}. מביאים לרתיחה, מכסים ומבשלים על אש נמוכה. העוף צריך יותר זמן מהאורז, ולכן הוא מתחיל לבד.`, 'העוף כמעט רך.'),
        pulse && step('cook', 'מבשלים', '15 דק׳', `${refs(only(main, !start.length && !brown && oil, water, wet, salt))}. מכוסה, אש נמוכה.`, `${start.length || brown ? 'מוסיפים' : 'בסיר רחב'} {main}, אחרי ששטפו אותן, עם ${refs(only(!start.length && !brown && oil, water, wet, salt))}. מביאים לרתיחה, מכסים ומבשלים על אש נמוכה. העדשים צריכות יותר זמן מהאורז, ולכן הן מתחילות לבד.`, 'העדשים התחילו להתרכך, ועדיין קשות במרכז.'),
        step('rice', 'מבשלים', '{time}', `${refs(withRice)}. מכוסה, אש נמוכה, {time}.`, `שוטפים את האורז ומסננים, כדי שהגרגרים ייפרדו. ${slow ? 'מוסיפים לסיר' : 'לסיר'} ${refs(withRice)}. מביאים לרתיחה, מכסים ומבשלים על האש הכי נמוכה {time}, בלי לפתוח.`, `המים נספגו והאורז רך.${pulse ? ' גם העדשים רכות.' : legs ? ' אין ורוד ליד העצם (במדחום: 74°), והמיץ שקוף.' : seared ? ` ב${MAIN[id!]!.the.slice(1)} ${NO_PINK}.` : ''}`, { showsScalingNote: true }),
        step('rest', 'מחכים', '10 דק׳', `מכוסה, בלי אש.${fresh ? ` לערבב עם ${refs(taste)}.` : ' לפורר במזלג.'}${brown ? ' הבצל ששמרנו מעל.' : ''}`, `מכבים ומשאירים מכוסה 10 דקות, כדי שהאדים יסיימו את העבודה. ${fresh ? `מערבבים בעדינות עם ${refs(taste)}.` : 'מפוררים במזלג.'}${brown ? ' מפזרים מעל את הבצל ששמרנו.' : ''} נשאר אורז? למקרר תוך שעתיים.`, 'הגרגרים נפרדים זה מזה.'),
      ),
      scaling: onStove('מבשלים בסיר רחב, 26 ס״מ', 'מבשלים בסיר רחב, 32 ס״מ', 'מבשלים בשני סירים רחבים, 32 ס״מ', '20 דק׳', 'בסיר מלא האורז למטה נדבק לפני שלמעלה מוכן. עדיף סיר רחב.', { setup: 'מבשלים בסיר קטן, 20 ס״מ', note: 'בסיר רחב מדי המים מתאדים לפני שהאורז מוכן.' }),
    };
  },
};

const salad: Template = {
  id: 'salad', name: 'סלט שהוא ארוחה', blurb: 'משביע, כמעט בלי לבשל',
  ahead: 'חותכים ומכינים רוטב מראש, כל אחד לבד. מערבבים רק לפני ההגשה.',
  slots: [
    vegetableSlot(['tomato', 'cucumber', 'pepper', 'cabbage', 'carrot', 'lettuce', 'corn', 'fennel', 'beet'], 1, 4, 3),
    { id: 'grain', title: 'בסיס, אם רוצים', min: 0, max: 1, best: 1, options: [GRAINS[3]!, GRAINS[2]!, GRAINS[4]!, GRAINS[1]!, { id: 'leftpasta', name: 'פסטה מאתמול', left: true }, { id: 'leftpotato', name: 'תפוחי אדמה מאתמול', left: true }] },
    { id: 'main', title: 'משהו משביע', min: 1, max: 1, options: [O.leftchicken!, O.chickpeas!, O.tuna!, O.eggs!, CHEESE[2]!, O.chickenbreast!] },
    { id: 'taste', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'lemon', name: 'לימון ושמן זית', needs: ['lemon', 'oliveoil'], tastes: ['sour'] }, { id: 'tahini', name: 'טחינה', needs: ['tahini', 'lemon'], tastes: ['creamy', 'sour'] }, { id: 'mustard', name: 'חרדל ודבש', needs: ['mustard', 'honey', 'vinegar', 'oliveoil'], tastes: ['sour'] }, { id: 'yogurt', name: 'יוגורט ושום', needs: ['yogurt', 'garlic'], kosher: 'חלבי', shy: FISHES, tastes: ['creamy', 'sour'] }, { id: 'plain', name: 'שמן זית ומלח', needs: ['oliveoil'], plain: true }] },
    { id: 'crunch', title: 'משהו פריך', min: 0, max: 1, best: 1, options: [{ id: 'nuts', name: 'אגוזים' }, { id: 'almonds', name: 'שקדים' }, { id: 'seeds', name: 'גרעינים' }, { id: 'sesame', name: 'שומשום' }] },
    { id: 'herb', title: 'עשבים', min: 0, max: 1, best: 1, options: HERBS },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main')!, veg = vegetables(p.veg!, 700, 'raw'), g = grain(first(p, 'grain'), 1, true), c = first(p, 'crunch');
    const main = id === 'feta' ? cheese('feta', 1)! : RAW[id]!();
    const crunch = c && ing('crunch', { nuts: 'אגוזים קצוצים', almonds: 'שקדים פרוסים', seeds: 'גרעיני חמנייה', sesame: 'שומשום קלוי' }[c]!, 0.25, 'cup');
    const salt = ing('salt', 'מלח', (id === 'feta' ? 0.5 : 1) + (first(p, 'grain') ? 0.25 : 0), 'tsp'), lemon = ing('lemon', 'מיץ לימון', first(p, 'grain') && first(p, 'taste') === 'lemon' ? 4 : 3, 'tbsp');
    const panOil = id === 'chickenbreast' && ing('panoil', 'שמן לצריבה', 1, 'tbsp', { short: 'שמן' }), mainSalt = panOil && ing('mainsalt', 'מלח לעוף', 0.5, 'tsp', { short: 'מלח' });
    // A grain drinks the dressing. Potatoes even more.
    const base = Boolean(g), oil = ing('oil', 'שמן זית', base ? 6 : 4, 'tbsp');
    const hot = heat(p), dressing = only(...{ lemon: [oil, lemon, salt], tahini: [ing('tahini', 'טחינה גולמית', 0.5, 'cup'), lemon, ing('water', 'מים קרים', 0.5, 'cup', { short: 'מים' }), salt], mustard: [oil, ing('vinegar', 'חומץ', base ? 3 : 2, 'tbsp'), ing('mustard', 'חרדל', 1, 'tbsp'), ing('honey', 'דבש', 1, 'tbsp'), salt], yogurt: [ing('yogurt', 'יוגורט', 1, 'cup'), ing('garlic', 'שום כתוש', 1, 'clove', { short: 'שום' }), salt], plain: [oil, salt] }[first(p, 'taste') as 'lemon' | 'tahini' | 'mustard' | 'yogurt' | 'plain'], hot);
    const cooked = id === 'eggs' || id === 'chickenbreast';
    const herb = herbOf(first(p, 'herb'), 0.5), last = only(g && !g.step && g.items[0], !cooked && main, crunch, herb);
    const grainName = { bulgur: 'בורגול', couscous: 'קוסקוס', pasta: 'פסטה', quinoa: 'קינואה', leftpasta: 'פסטה', leftpotato: 'תפוחי אדמה' }[first(p, 'grain') ?? ''];
    return {
      title: titled(`סלט ${grainName ?? veg.titles[0]}${hot ? ' חריף' : ''}`, taking('salad', p), [MAIN[id]!.title, ...(grainName ? veg.titles : veg.titles.slice(1))], true), category: 'salads', minutes: Math.max(cooked ? 20 : 15, { bulgur: 40, quinoa: 40, pasta: 35, couscous: 25 }[first(p, 'grain') ?? ''] ?? 0),
      parts: only({ name: 'לסלט', ingredients: only(...veg.all, main, panOil, mainSalt, crunch, herb) }, g && { name: 'לבסיס', ingredients: g.items }, { name: 'לרוטב', ingredients: dressing }),
      steps: only(
        g?.step,
        id === 'eggs' && step('main', 'מבשלים', '10 דק׳', '{main} במים רותחים. לצנן ולקלף.', '{main} במים רותחים, 10 דקות. מעבירים למים קרים, מקלפים וחוצים.', 'החלמון יציב גם במרכז.'),
        id === 'chickenbreast' && step('main', 'צורבים', '6 דק׳', '{main} עם {mainsalt} ב-{panoil}, אש גבוהה.', '{main} עם {mainsalt} ב-{panoil} במחבת רחבה חמה, בשכבה אחת. הופכים כשמזהיב.', `העוף זהוב, ו${NO_PINK}.`),
        p.veg!.every(v => v === 'corn') ? step('cut', 'שמים', '1 דק׳', '{corn}, לקערה גדולה.', 'לקערה גדולה {corn}, אחרי שמסננים היטב.', 'התירס בקערה, בלי נוזלים.') : step('cut', 'חותכים', '8 דק׳', `${refs(veg.all)}, לקערה גדולה.`, `לקערה גדולה ${refs(veg.all)}. חותכים או מגררים לפי הרשימה, כדי שיהיה מהכול בכל ביס.`, 'הכול בקערה, באותו גודל.'),
        step('dress', 'מערבבים', '2 דק׳', `${refs(dressing)}, בקערית.`, `בקערית ${refs(dressing)}. ${first(p, 'taste') === 'tahini' ? 'בהתחלה הטחינה מתקשה. ממשיכים לערבב, והיא נעשית חלקה.' : 'טורפים במזלג עד שהרוטב אחיד.'}`, 'הרוטב חלק.'),
        step('join', 'מאחדים', '2 דק׳', `${and(only(g?.step && 'הבסיס', id === 'chickenbreast' && 'העוף', 'הרוטב'))}${last.length ? `, ועוד ${refs(last)}` : ''}. לערבב${id === 'eggs' ? ', להניח את הביצים מעל,' : ''} ולהגיש מיד.`, `${g?.step || cooked ? `קודם ${id === 'chickenbreast' && g?.step ? 'הבסיס והעוף צריכים' : g?.step ? 'הבסיס צריך' : id === 'eggs' ? 'הביצים צריכות' : 'העוף צריך'} להתקרר עד שפושר, אחרת הירקות נובלים. ` : ''}לקערה מוסיפים את ${and(only(g?.step && 'הבסיס', id === 'chickenbreast' && 'העוף', 'הרוטב'))}${last.length ? `, ועוד ${refs(last)}` : ''}. מערבבים${id === 'eggs' ? ', מניחים את חצאי הביצים מעל, כדי שלא יתפוררו,' : ','} טועמים, מתקנים מלח ומגישים מיד, כי ירקות עם מלח מוציאים מים.${id === 'leftchicken' || p.grain?.some(g => g.startsWith('left')) ? KEPT : ''}`, p.veg!.every(v => ['corn', 'potato', 'sweetpotato', 'beet', 'mushrooms', 'avocado'].includes(v)) ? 'הכול מצופה ברוטב.' : 'הכול מצופה ברוטב, והירקות עדיין פריכים.'),
      ),
      scaling: [{ upTo: 1.1, setup: 'מכינים בקערה גדולה', time: '2 דק׳' }, { upTo: 4, setup: 'מכינים בקערה גדולה מאוד, או בשתיים', time: '2 דק׳', note: `${id === 'chickenbreast' ? 'את העוף צורבים בכמה סבבים, כדי שייצרב ולא יתאדה. ' : ''}מתבלים רק את מה שאוכלים עכשיו. בלי רוטב הסלט נשמר עד מחר.` }],
    };
  },
};

const tray: Template = {
  id: 'tray', name: 'מגש בתנור', blurb: 'הכול במגש אחד, והתנור עובד',
  ahead: 'חותכים ומכינים רוטב מראש, כל אחד לבד, ושומרים במקרר. צולים סמוך להגשה.',
  slots: [
    { id: 'main', title: 'העיקר, אם רוצים', min: 0, max: 1, best: 1, options: [SALMON, FISH, O.chickenparts!, O.chickenbreast!, O.tofu!, O.chickpeas!, { ...dairy('feta', 'בולגרית'), tastes: ['salty'] }] },
    vegetableSlot(['potato', 'sweetpotato', 'carrot', 'onion', 'pumpkin', 'cauliflower', 'eggplant', 'pepper', 'zucchini', 'broccoli', 'mushrooms', 'tomato', 'greenbeans', 'fennel', 'beet', 'leek'], 1, 4, 3),
    { id: 'taste', title: 'הטעם', min: 1, max: 1, options: [
      { id: 'lemon', name: 'לימון ושום', needs: ['lemon', 'garlic'], tastes: ['sour'] }, { id: 'honey', name: 'דבש וחרדל', needs: ['honey', 'mustard'], tastes: ['sweet'] },
      { id: 'silan', name: 'סילאן וסויה', needs: ['silan', 'soy'], tastes: ['sweet', 'salty'] }, { id: 'rosemary', name: 'רוזמרין ושום', needs: ['rosemary', 'garlic'] },
      { id: 'oregano', name: 'אורגנו ופפריקה', needs: ['oregano', 'paprika'] }, PLAIN] },
    { id: 'herb', title: 'עשב מעל', min: 0, max: 1, best: 1, options: HERBS },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main'), kind = first(p, 'taste') as 'lemon' | 'honey' | 'silan' | 'rosemary' | 'oregano' | 'plain', veg = vegetables(p.veg!, 900, 'בקוביות');
    const main = id && {
      salmon: () => ing('main', 'פילה סלמון', 600, 'gram', { short: 'סלמון' }), fish: () => ing('main', 'פילה דג לבן', 600, 'gram', { short: 'דג' }), chickenparts: () => ing('main', 'שוקי עוף', 8, 'piece', { singular: 'שוק עוף' }),
      chickenbreast: () => ing('main', 'חזה עוף בנתחים', 600, 'gram', { short: 'חזה עוף' }), tofu: RAW.tofu!, chickpeas: RAW.chickpeas!, feta: () => ing('main', 'בולגרית בקוביות', 200, 'gram', { short: 'בולגרית' }),
    }[id as 'salmon']();
    const legs = id === 'chickenparts', meat = legs || id === 'chickenbreast', isFish = id === 'salmon' || id === 'fish', isRaw = meat || isFish;
    // In a hot oven a whole mushroom roasts, and a slice dries.
    veg.all.forEach((v, n) => { if (v.id === 'mushrooms') veg.all[n] = { ...v, name: 'פטריות שלמות או חצויות', short: 'פטריות' }; });
    // Eggplant that is not soft all the way is not good to eat, so here it goes in with the hard ones.
    const hard = veg.all.filter(v => veg.hard.includes(v) || v.id === 'eggplant' || v.id === 'leek');
    // Onion alone for half an hour, with the rest coming later, would burn.
    // Beside drumsticks, which take almost an hour, what is soft in half of it waits for the second roast.
    const slow = legs ? hard.filter(v => !['cauliflower', 'pumpkin', 'leek'].includes(v.id)) : veg.all.length > 1 && hard.every(v => v.id === 'onion' || v.id === 'leek') ? [] : hard;
    const early = slow.length ? slow : legs ? [] : veg.all, late = veg.all.filter(v => !early.includes(v)), head = only(legs && main, ...early);
    const hot = heat(p), oil = ing('oil', 'שמן זית', late.length ? 2 : 3, 'tbsp'), salts = (kind === 'silan' ? { none: [0.25], chickpeas: [0.25], feta: [0], tofu: [0.5] } : { none: [0.5, 0.5], chickpeas: [0.5, 0.5], feta: [0.25, 0.25], tofu: [0.5, 1] })[(id ?? 'none') as 'none'] ?? (kind === 'silan' ? [1] : late.length ? [0.5, 1.5] : [1, 1]), salt = salts[0]! > 0 && ing('salt', 'מלח', salts[0]!, 'tsp'), herb = herbOf(first(p, 'herb'), 0.25);
    const sauce = only(ing('sauceoil', 'שמן זית לרוטב', (late.length ? 3 : 2) - (id ? 0 : 1), 'tbsp', { short: 'שמן זית' }), ...{
      lemon: [ing('lemon', 'מיץ לימון', 3, 'tbsp'), garlicOf(4)], honey: [ing('honey', 'דבש', 3, 'tbsp'), ing('mustard', 'חרדל', 2, 'tbsp')], silan: [ing('silan', 'סילאן', 3, 'tbsp'), ing('soy', 'רוטב סויה', id === 'feta' ? 1.5 : 3, 'tbsp')],
      rosemary: [ing('rosemary', 'רוזמרין יבש', 2, 'tsp'), garlicOf(4)], oregano: [ing('oregano', 'אורגנו יבש', 2, 'tsp'), ing('paprika', 'פפריקה מתוקה', 2, 'tsp', { short: 'פפריקה' })], plain: [ing('blackpepper', 'פלפל שחור', 0.5, 'tsp')],
    }[kind], Boolean(salts[1]) && ing('saucesalt', 'מלח לרוטב', salts[1]!, 'tsp', { short: 'מלח' }), hot);
    const joins = only(!legs && main, ...late), [min, max] = ({ salmon: [12, 15], fish: [12, 15], chickenbreast: [15, 20], chickenparts: [25, 30], tofu: [20, 25], chickpeas: [15, 20], feta: [15, 20] } as Record<string, [number, number]>)[id ?? ''] ?? [15, 20];
    // Leaves, florets and slices fill a tray long before they weigh as much as cubes do, and mushrooms first give all their water.
    const weighs = (ids: string[]) => veg.all.filter(v => ids.includes(v.id)).reduce((n, v) => n + v.amount * VEGETABLES[v.id]!.weighs, 0);
    const bulky = weighs(['mushrooms', 'greenbeans', 'broccoli']) >= 600, watery = !slow.length && !legs && early.some(v => v.id === 'mushrooms') && weighs(['mushrooms']) >= 300;
    const headTime = slow.length || legs ? 25 : watery ? 20 : 10, time = `${min}–${max} דק׳`, longer = `${min + 5}–${max + 5} דק׳`;
    const done = { salmon: 'הסלמון ורוד־בהיר ואטום, ומתפרק במזלג גם במקום העבה.', fish: 'הדג לבן ואטום, ומתפרק במזלג גם במקום העבה.', chickenparts: 'העור זהוב, אין ורוד ליד העצם (במדחום: 74°), והמיץ שקוף.', chickenbreast: `נתח שחותכים במקום העבה לבן כולו, ו${NO_PINK}.`, tofu: 'הטופו זהוב, והירקות רכים.', chickpeas: 'החומוס זהוב, והירקות רכים.', feta: 'הבולגרית רכה והקצוות שלה זהובים, והירקות רכים.' }[id ?? ''] ?? 'הירקות רכים כשנועצים בהם סכין, והקצוות שחומים.';
    return {
      title: titled(`מגש ${id ? MAIN[id]!.title : 'ירקות'}${hot ? ' חריף' : ''}`, taking('tray', p), veg.titles), category: meat ? 'meat' : id === 'salmon' || id === 'fish' ? 'fish' : id === 'feta' ? 'dairy' : 'sides', minutes: headTime + max + 20,
      parts: only({ name: 'למגש', ingredients: only(main, ...veg.all, oil, salt) }, { name: 'לרוטב', ingredients: sauce }, herb && { name: 'להגשה', ingredients: [herb] }),
      steps: only(
        step('heat', 'מחממים', 'מראש', 'תנור ל-200°. לרפד תבנית.', `תנור ל-200°, חום עליון ותחתון. מרפדים ${bulky ? 'שתי תבניות רחבות' : 'תבנית רחבה'} בנייר אפייה.`, 'התנור הגיע לחום.'),
        step('head', 'צולים', `${headTime} דק׳`, `${refs(head)} עם {oil}${salt ? ' ו-{salt}' : ''}, בשכבה אחת. 200°.`, `בתבנית ${refs(head)} עם {oil}${salt ? ' ו-{salt}' : ''}. ${early.some(v => VEGETABLES[v.id]!.by === 'piece' || v.id === 'pumpkin') ? 'הקוביות בגודל 3 ס״מ. ' : ''}מערבבים ומסדרים בשכבה אחת. תבנית צפופה מאדה במקום לצלות.${legs ? ' את העוף מניחים כשהעור למעלה.' : ''}`, slow.length ? 'הקצוות מתחילים להזהיב, והירקות עדיין קשים במרכז.' : legs ? 'העור מתחיל להזהיב. בפנים הוא עוד לא מוכן.' : watery ? 'הנוזלים שיצאו מהפטריות התאדו.' : 'הירקות מתחילים להתרכך.'),
        step('sauce', 'מערבבים', '2 דק׳', `${refs(sauce)}, בקערית.`, `בקערית ${refs(sauce)}. הרוטב נכנס רק בהמשך, כדי שלא יישרף בצלייה הארוכה.`, 'הרוטב אחיד.'),
        step('join', joins.length ? 'מוסיפים' : 'יוצקים', '3 דק׳', joins.length ? `${refs(joins)} לתבנית, והרוטב מעל.` : 'את הרוטב על התבנית.', joins.length ? isFish && late.length ? `מוציאים את התבנית בזהירות, מוסיפים ${refs(late)}, יוצקים את רוב הרוטב ומערבבים. מניחים מעל {main}, ויוצקים עליו את שאר הרוטב.` : `מוציאים את התבנית בזהירות, מפנים מקום ומוסיפים ${refs(joins)}. יוצקים את הרוטב על הכול${late.length ? ` ומערבבים את הירקות בתוכו${legs ? ', והעוף חוזר למקומו כשהעור למעלה' : ''}` : ''}.${id === 'chickenbreast' ? ' נתחים של 3 ס״מ בערך, כדי שיהיו מוכנים יחד.' : id === 'tofu' ? ' מייבשים את הטופו לפני כן, כדי שיזהיב.' : id === 'chickpeas' ? ' מייבשים את החומוס לפני כן, כדי שיזהיב.' : ''}` : `מוציאים את התבנית בזהירות, יוצקים את הרוטב על הכול ומערבבים.${legs ? ' מחזירים את העוף כשהעור למעלה.' : ''}`, 'הכול מצופה ברוטב, ועדיין בשכבה אחת.'),
        step('roast', 'צולים', '{time}', '200°, {time}.', `מחזירים לתנור, 200°, {time}.${id === 'salmon' || id === 'fish' ? ' פילה דק מוכן מוקדם יותר, ודג שנשאר יותר מדי מתייבש.' : ' אם משהו משחים מהר, מכסים בנייר אפייה.'}`, done, { showsScalingNote: true }),
        herb && step('serve', 'מפזרים', '1 דק׳', '{herb} מעל.', '{herb} מעל, רק אחרי שהתבנית יצאה מהתנור, ומגישים מיד.', 'העשב ירוק ורענן.'),
      ),
      scaling: bulky ? [
        { upTo: 0.6, setup: 'צולים בתבנית הגדולה של התנור', time }, { upTo: 1.1, setup: 'צולים בשתי תבניות גדולות', time: longer, note: 'הירקות האלה תופסים הרבה מקום, ובתבנית אחת הם מתאדים ולא נצלים. מחליפים בין התבניות באמצע.' },
        { upTo: 4, setup: 'צולים בכמה סבבים, שתי תבניות גדולות בכל פעם', time: longer, note: `הזמן הוא לכל סבב. מחליפים בין התבניות באמצע.${id && isRaw ? ' מה שמחכה לסבב הבא נשאר במקרר.' : ''}` },
      ] : [
        { upTo: 0.75, setup: 'צולים בתבנית בינונית, 25×35 ס״מ', time, note: 'בתבנית גדולה מדי הרוטב נשרף בין הירקות.' }, { upTo: 1.1, setup: 'צולים בתבנית הגדולה של התנור', time }, { upTo: 2.1, setup: 'צולים בשתי תבניות גדולות', time: longer, note: 'מחליפים בין התבניות באמצע כל צלייה. שתי תבניות יחד צריכות עוד כמה דקות.' },
        { upTo: 4, setup: 'צולים ב-{n} תבניות גדולות', time: longer, note: `צולים בסבבים, עד שתי תבניות בכל פעם, ומחליפים ביניהן באמצע.${isRaw ? ' מה שמחכה לסבב הבא נשאר במקרר.' : ''}` },
      ],
    };
  },
};

const stew: Template = {
  id: 'stew', name: 'קדירה', blurb: 'סיר אחד על אש קטנה, עם הרבה רוטב',
  ahead: 'אפשר להכין יום מראש, והוא רק משתבח. מחלקים לקופסאות נמוכות, מכניסים למקרר תוך שעתיים, ומחממים עד רתיחה. בקדירת דג מכינים מראש רק את הרוטב, ומבשלים בו את הדג ביום ההגשה.',
  slots: [
    { id: 'main', title: 'מה בסיר', min: 1, max: 1, options: [{ id: 'beef', name: 'בשר לבישול', kosher: 'בשרי' }, O.chickenparts!, { id: 'lentils', name: 'עדשים' }, { id: 'beans', name: 'שעועית' }, O.chickpeas!, FISH, SALMON] },
    vegetableSlot(['onion', 'carrot', 'potato', 'sweetpotato', 'pumpkin', 'pepper', 'zucchini', 'eggplant', 'mushrooms', 'tomato', 'cabbage', 'greenbeans', 'leek', 'fennel'], 1, 4, 3),
    { id: 'taste', title: 'הרוטב', min: 1, max: 1, options: [
      { id: 'tomato', name: 'עגבניות ופפריקה', needs: ['crushedtomatoes', 'paprika'] }, { id: 'paste', name: 'רסק, שום ואורגנו', needs: ['tomatopaste', 'garlic', 'oregano'] }, { id: 'cumin', name: 'כמון וכורכום', needs: ['cumin', 'turmeric'] },
      { id: 'silan', name: 'סילאן וקינמון', needs: ['silan', 'cinnamon'], tastes: ['sweet'], except: ['fish', 'salmon'] }, { id: 'coconut', name: 'קוקוס וקארי', needs: ['coconutmilk', 'curry'], tastes: ['creamy'] },
      { id: 'rosemary', name: 'רוזמרין ושום', needs: ['rosemary', 'garlic'] }, { id: 'garlic', name: 'שום ופלפל', needs: ['garlic', 'blackpepper'] }, PLAIN] },
    { id: 'grain', title: 'על מה מגישים', min: 0, max: 1, best: 1, options: [GRAINS[0]!, GRAINS[2]!, GRAINS[3]!, GRAINS[4]!] },
    { id: 'herb', title: 'עשב בסוף', min: 0, max: 1, best: 1, options: HERBS },
    HEAT,
  ],
  build: p => {
    const id = first(p, 'main') as 'beef' | 'chickenparts' | 'lentils' | 'beans' | 'chickpeas' | 'fish' | 'salmon', veg = vegetables(p.veg!, 800, 'בקוביות'), g = grain(first(p, 'grain'), 1.5), herb = herbOf(first(p, 'herb'), 0.25), hot = heat(p);
    const k = {
      beef: { title: 'בשר', main: ing('main', 'בשר לבישול בקוביות', 800, 'gram', { short: 'בשר' }), water: 3, alone: 120, time: '40–45 דק׳', minutes: 200 },
      chickenparts: { title: 'עוף', main: ing('main', 'שוקי עוף', 8, 'piece', { singular: 'שוק עוף' }), water: 2, alone: 20, time: '30–35 דק׳', minutes: 90 },
      lentils: { title: 'עדשים', main: ing('main', 'עדשים ירוקות או שחורות', 1.5, 'cup', { short: 'עדשים' }), water: 4, alone: 15, time: '30–35 דק׳', minutes: 75 },
      beans: { title: 'שעועית', main: ing('main', 'שעועית לבנה מבושלת', 3, 'cup'), water: 1.5, alone: 0, time: '30–35 דק׳', minutes: 65 },
      chickpeas: { title: 'חומוס', main: ing('main', 'גרגרי חומוס מבושלים', 3, 'cup'), water: 1.5, alone: 0, time: '30–35 דק׳', minutes: 65 },
      fish: { title: 'דג', main: ing('main', 'פילה דג לבן', 700, 'gram', { short: 'דג' }), water: 1, alone: 0, time: '10–12 דק׳', minutes: 60 },
      salmon: { title: 'סלמון', main: ing('main', 'פילה סלמון', 700, 'gram', { short: 'סלמון' }), water: 1, alone: 0, time: '10–12 דק׳', minutes: 60 },
    }[id];
    const meat = id === 'beef' || id === 'chickenparts', swims = id === 'fish' || id === 'salmon', main = k.main;
    const onion = veg.all.find(v => v.id === 'onion'), rest = veg.all.filter(v => v !== onion);
    // Potatoes drink, and the fish has to lie in a sauce.
    const oil = ing('oil', 'שמן זית', 3, 'tbsp'), water = ing('water', 'מים רותחים', swims && first(p, 'taste') !== 'tomato' ? (p.veg!.some(v => ['potato', 'sweetpotato', 'pumpkin'].includes(v)) ? 2 : 1.5) : k.water, 'cup', { short: 'מים רותחים' }), salt = ing('salt', 'מלח', 2, 'tsp');
    // Spices open in the oil. What is wet or sweet comes with the vegetables: it would burn, and tomatoes keep lentils hard.
    const [dry, wet] = ({
      tomato: [[ing('paprika', 'פפריקה מתוקה', 1, 'tbsp', { short: 'פפריקה' })], [ing('tomatoes', 'עגבניות מרוסקות', 1.5, 'cup')]], paste: [[garlicOf(4), ing('oregano', 'אורגנו יבש', 2, 'tsp')], [ing('paste', 'רסק עגבניות', 4, 'tbsp')]],
      cumin: [[ing('cumin', 'כמון', 2, 'tsp'), ing('turmeric', 'כורכום', 1, 'tsp')], []], silan: [[ing('cinnamon', 'קינמון', 1, 'tsp')], [ing('silan', 'סילאן', 3, 'tbsp')]], coconut: [[ing('curry', 'אבקת קארי', 1, 'tbsp')], [ing('coconutmilk', 'קרם קוקוס', 1, 'cup')]],
      rosemary: [[garlicOf(5), ing('rosemary', 'רוזמרין יבש', 1, 'tsp')], []], garlic: [[garlicOf(6), ing('blackpepper', 'פלפל שחור', 1, 'tsp')], []], plain: [[pepper(1)], []],
    } as Record<string, [Ingredient[], Ingredient[]]>)[first(p, 'taste')!]!;
    // Without tomato and without anything starchy the sauce would stay a broth.
    const cornflour = (meat || swims) && !['tomato', 'paste'].includes(first(p, 'taste')!) && !p.veg!.some(v => ['potato', 'sweetpotato', 'pumpkin'].includes(v)) && ing('cornflour', 'קורנפלור, לא חובה', id === 'beef' ? 1.5 : 1, 'tbsp', { short: 'קורנפלור' });
    const spices = only(...dry, hot), open = onion ? [onion] : spices, lastly = onion ? spices : [], joins = only(...rest, ...wet, !k.alone && !swims && main, !k.alone && water, !k.alone && salt);
    const ready = { beef: 'הבשר מתפרק במזלג, ואין ורוד במרכז. עדיין קשה? עוד 20 דקות, ובודקים שוב.', chickenparts: 'העוף נפרד מהעצם בקלות, אין ורוד ליד העצם (במדחום: 74°), והירקות רכים.', lentils: 'העדשים והירקות רכים, והרוטב סמיך.', beans: 'הירקות רכים, והרוטב סמיך.', chickpeas: 'הירקות רכים, והרוטב סמיך.', fish: 'הדג לבן ואטום, ומתפרק במזלג גם במקום העבה.', salmon: 'הסלמון ורוד־בהיר ואטום, ומתפרק במזלג גם במקום העבה.' }[id];
    return {
      title: titled(`קדירת ${k.title}${hot ? ' חריפה' : ''}`, taking('stew', p), rest.map(v => veg.titles[veg.all.indexOf(v)]!)), category: meat ? 'meat' : swims ? 'fish' : 'sides', minutes: k.minutes,
      parts: only({ name: 'לסיר', ingredients: [main, ...veg.all, water] }, { name: 'לרוטב', ingredients: [oil, ...dry, ...wet, ...only(hot, cornflour), salt] }, g && { name: 'לצד', ingredients: g.items }, herb && { name: 'להגשה', ingredients: [herb] }),
      steps: only(
        meat && step('sear', 'צורבים', '10 דק׳', '{main} ב-{oil}, אש גבוהה.', `{main} ב-{oil} בסיר רחב וכבד, על אש גבוהה, בשכבה אחת. אם צפוף, צורבים בשני סבבים. ${id === 'beef' ? 'הקוביות בגודל 4 ס״מ, כי קטנות מתייבשות. ' : ''}הופכים כשמשחים.`, `${id === 'beef' ? 'הבשר שחום' : 'העור זהוב'} מכל הצדדים. בפנים הוא עוד לא מוכן.`, { showsScalingNote: true }),
        step('open', meat ? 'מוסיפים' : 'מטגנים', onion ? '5 דק׳' : '1 דק׳', `${refs(open)}${meat ? '' : ' ב-{oil}'}, אש בינונית. לערבב.${lastly.length ? ` בדקה האחרונה ${refs(lastly)}.` : ''}`, `${meat ? 'לסיר ' : 'בסיר רחב '}${refs(open)}${meat ? '' : ' ב-{oil}'}, על אש בינונית, ומערבבים${lastly.length ? `. רק בדקה האחרונה מוסיפים ${refs(lastly)}, ומערבבים כל הזמן` : ' כל הזמן'}. תבלינים שמתחממים בשמן נותנים יותר טעם, אבל נשרפים מהר.`, onion ? 'הבצל מתרכך, והריח חזק.' : 'הריח חזק.'),
        k.alone > 0 && step('alone', 'מבשלים', k.alone === 120 ? 'שעתיים' : `${k.alone} דק׳`, `${refs(only(id === 'lentils' && main, water, salt))}. מכוסה, אש נמוכה.`, `מוסיפים ${refs(only(id === 'lentils' && main, water, salt))}. מביאים לרתיחה, מנמיכים לאש הכי נמוכה ומכסים. ${id === 'beef' ? 'הבשר צריך הרבה יותר זמן מהירקות, ולכן הוא מתחיל לבד. בודקים פעם בחצי שעה שהנוזל מכסה לפחות חצי מהבשר, ואם לא, מוסיפים מים רותחים.' : id === 'lentils' ? 'ממיינים ושוטפים את העדשים לפני כן. הן צריכות יותר זמן מהירקות, ולכן הן מתחילות לבד.' : 'העוף צריך יותר זמן מהירקות, ולכן הוא מתחיל לבד.'}`, id === 'beef' ? 'מזלג נכנס לבשר בקלות, אבל הוא עוד לא מתפרק. עדיין קשה? ממשיכים, ורק אחר כך מוסיפים ירקות.' : id === 'lentils' ? 'העדשים התחילו להתרכך, ועדיין קשות במרכז.' : 'העוף שינה צבע, ועדיין לא רך.'),
        // Nothing to add: onions alone are already in.
        !joins.length && step('veg', 'ממשיכים', '{time}', 'מכוסה, אש נמוכה, {time}.', `ממשיכים לבשל על אש נמוכה, מכוסה חלקית, {time}. מערבבים מדי פעם, כדי שלא יידבק.${g ? ' בינתיים מכינים את התוספת.' : ''}`, ready, { showsScalingNote: true }),
        joins.length > 0 && step('veg', k.alone ? 'מוסיפים' : 'מבשלים', swims ? '25 דק׳' : '{time}', `${refs(joins)}. מכוסה חלקית, אש נמוכה${swims ? '' : ', {time}'}.`, `לסיר ${refs(joins)}. מביאים לרתיחה, מנמיכים, מכסים חלקית ומבשלים ${swims ? '25 דקות' : '{time}'}. מערבבים מדי פעם, כדי שלא יידבק.${g && !swims ? ' בינתיים מכינים את התוספת.' : ''}${id === 'beans' ? DRY_BEANS : id === 'chickpeas' ? ' חומוס יבש צריך לבשל לפני כן, עד שהוא רך.' : ''}`, swims ? 'הירקות רכים, והרוטב מבעבע בעדינות.' : ready, swims ? {} : { showsScalingNote: true }),
        g?.step,
        swims && step('fish', 'מניחים', '{time}', '{main} בתוך הרוטב. מכוסה, אש נמוכה, {time}.', '{main} בתוך הרוטב, בשכבה אחת, וכף רוטב מעל כל נתח. מכסים ומבשלים על אש נמוכה {time}, בלי לערבב, כדי שהדג לא יתפרק.', ready, { showsScalingNote: true }),
        step('finish', cornflour ? 'מסמיכים' : 'טועמים', cornflour ? '3 דק׳' : '2 דק׳', `${cornflour ? '{cornflour} בכפליים מים קרים, לסיר, לעוד 2 דקות. ' : ''}לתקן מלח.${herb ? ' {herb} מעל.' : ''}`, `${cornflour ? `ממיסים {cornflour} בכפליים מים קרים, מוסיפים לרוטב ומבשלים 2 דקות, עד שהוא מסמיך. ${swims ? 'מנענעים את הסיר, ולא מערבבים, כדי שהדג לא יתפרק. ' : 'מערבבים בעדינות. '}` : ''}טועמים ומתקנים מלח. רוטב דליל? ${swims ? 'מוציאים את הדג לצלחת, ומבשלים את הרוטב' : 'מבשלים'} עוד כמה דקות בלי מכסה.${herb ? ' מכבים את האש ומפזרים {herb}.' : ''}`, 'הרוטב סמיך מעט ומצפה את הכף.'),
      ),
      scaling: [{ upTo: 0.75, setup: 'מבשלים בסיר קטן, 3 ליטר', time: k.time, note: 'מעט נוזל מתאדה מהר. בודקים באמצע, ומוסיפים מים רותחים אם צריך.' }, ...onStove('מבשלים בסיר רחב וכבד, 5 ליטר', 'מבשלים בסיר רחב, 8 ליטר', 'מבשלים בשני סירים רחבים, 8 ליטר', k.time, meat ? 'צורבים בכמה סבבים. בסיר צפוף הבשר מתאדה ולא משחים. זמן הבישול נספר מהרתיחה.' : 'סיר מלא מגיע לרתיחה לאט. זמן הבישול נספר רק מהרתיחה.')],
    };
  },
};

export const TEMPLATES: Template[] = [stirFry, tray, pasta, ricePot, stew, soup, patties, pashtida, eggPan, salad, cake, ...MORE];
export { PORTIONS };
