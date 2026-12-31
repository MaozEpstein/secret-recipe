import type { DirectionId } from './directions';
import type { Dish } from './dish';
import { add, drop, item, newStep, set, swap, times, two, work, type Edit } from './edits';
import { chili, garlic, hotPepper, lemon, plan, way, type Rule } from './taste';

const herbs = (name: string, n: number, unit: 'cup' | 'tbsp' = 'tbsp') => item('herb', name, n, unit);
/** Several things that grow together. */
const all = (d: Dish, ids: string[], f: number, why: string) => ids.map(id => times(d.byId(id), f, why));
const roast = (d: Dish): Edit => ({
  key: 'oven', head: 'בתנור, במקום בשמן', why: 'חציל סופג שמן כמו ספוג. בתנור הוא מזהיב כמעט בלעדיו.',
  swap: { id: 'fry', item: { ...item('brush', 'שמן לתנור', 4, 'tbsp'), id: 'fry' } },
  redo: [{ id: 's1', verb: 'צולים', time: '{time}', short: '{eggplants} עם {fry}, בשכבה אחת. 220°, {time}. להפוך באמצע.', detailed: 'בתנור שהתחמם מראש ל-220 מעלות. מערבבים {eggplants} עם {fry} ומפזרים בשכבה אחת על נייר אפייה. צולים {time} והופכים באמצע.', doneWhen: 'הקוביות זהובות מבחוץ ורכות לגמרי.' }],
  scaling: () => [{ upTo: 1.1, setup: 'צולים בתבנית הגדולה של התנור', time: '30–35 דק׳' }, { upTo: 4, setup: 'צולים ב-{n} תבניות תנור', time: '30–35 דק׳', note: 'שכבה אחת בכל תבנית. בערימה החציל מתבשל ולא מזהיב.' }],
  ...(d.r.totalMinutes < 55 && { minutes: 55 }),
});

/** What is known about one recipe and is better than the rule for its kind. Null: this dish is not taken there. */
export const OWN: Record<string, Partial<Record<DirectionId, Rule | null>>> = {
  'savta-apple-cake': {
    sour: d => way(plan('חמצמץ עדין, שמבליט את התפוחים.', add(lemon(4), 's2', 'ובנוסף {xlemon}.', 'גם שומר על התפוחים שלא ישחימו.', d.byId('apples')?.id), add(item('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), 's2', 'וגם גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'ריח של לימון, בלי להרטיב את הבלילה.', d.byId('apples')?.id))),
  },
  'savta-orange-cake': {
    sour: d => way(plan('עוגת תפוזים עם חמצמצות של לימון.', { key: 'lemonjuice', set: { id: 'juice', to: 0.5 }, items: [item('lemon', 'מיץ לימון', 0.25, 'cup')], near: 'juice', say: { step: d.at('juice')!, text: 'ובנוסף {xlemon}.' }, why: 'רבע כוס לימון במקום רבע כוס תפוזים. כמות הנוזל לא משתנה, אז העוגה תופחת אותו דבר.' })),
  },
  'savta-asian-cabbage': {
    sour: d => { const v = (n: number): Edit => ({ key: 'setvinegar', set: { id: 'vinegar', to: n, unit: 'tbsp' }, why: 'אותה חמיצות של המתכון, רק יותר ממנה.' }); return d.byId('vinegar') ? way(plan('חמצמץ יותר ורענן.', v(5)), plan('סלט חמוץ ממש.', v(6))) : null; },
    sauce: d => way(plan('יותר רוטב בכל ביס.', set(d.byId('vinegar'), 1 / 3, GROW), set(d.byId('oil'), 1 / 3, GROW), set(d.byId('sugar'), 2.5, GROW), set(d.byId('soy'), 1 / 3, GROW)), plan('הרבה רוטב. כדאי להגיש בקערה עמוקה.', set(d.byId('vinegar'), 0.5, GROW), set(d.byId('oil'), 0.5, GROW), set(d.byId('sugar'), 4, GROW), set(d.byId('soy'), 1 / 3, 'לא יותר מזה, כדי שהסלט לא יהיה מלוח.'), add(item('water', 'מים לרוטב', 2, 'tbsp', { short: 'מים' }), 's1', 'לרוטב גם {xwater}.', 'מגדילים את הרוטב בלי עוד מלח.', 'soy'))),
    strong: () => way(plan('רוטב אסייתי עמוק יותר.', add(item('sesame', 'שמן שומשום', 1, 'tsp'), 's1', 'לרוטב גם {xsesame}.', 'כמה טיפות משנות את כל הסלט. הוא חזק, אז לא להגזים.', 'oil')),
      plan('ריח של שום, ג׳ינג׳ר ושומשום.', add(item('sesame', 'שמן שומשום', 2, 'tsp'), 's1', 'לרוטב גם {xsesame}.', 'כמה טיפות משנות את כל הסלט. הוא חזק, אז לא להגזים.', 'oil'), add(garlic(1), 's1', 'לרוטב גם {xgarlic}.', 'שן אחת, כתושה דק, כי היא נשארת חיה.', 'soy'), add(item('ginger', 'ג׳ינג׳ר טרי מגורר', 1, 'tsp', { short: 'ג׳ינג׳ר' }), 's1', 'ובנוסף {xginger}.', 'רעננות חריפה קלה, שהולכת עם סויה.', 'soy'))),
    protein: () => { const beans = (n: number) => add(item('edamame', 'אדממה קלופה, מבושלת', n, 'cup', { short: 'אדממה' }), 's2', 'ובנוסף {xedamame}.', 'פולי סויה ירוקים. מתאימים לרוטב ונשארים נגיסים.', 'cabbage'); return way(plan('סלט משביע יותר.', beans(1)), plan('סלט שהוא ארוחה קלה.', beans(2))); },
  },
  'savta-birthday-cake': { sweet: null, nococoa: null,
    strong: d => { const w = 'קקאו מוסיף עומק בלי מתיקות. הקפה נשאר כמו שהוא, כדי שלא ירגישו אותו.'; return way(plan('השוקולד מורגש יותר.', set(d.byId('cocoa'), 5, w)), plan('שוקולדי ומריר יותר.', set(d.byId('cocoa'), 7, w)), { name: 'טעם שוקולד חזק יותר', said: 'יותר טעם של שוקולד' }); },
  },
  'savta-striped-cheesecake': { strong: d => { const w = 'במילוי, ולא בבצק: שם הגבינה היא העיקר.', peel = add(item('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), 's4', 'ובנוסף, גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'גרידת לימון מבליטה את הטעם של הגבינה.', 'cheese'); return d.byId('cheese') ? way(plan('יותר ריח, והגבינה עדיין במרכז.', peel), plan('ריח של לימון ווניל בכל ביס.', peel, add(item('vanilla', 'תמצית וניל', 1.5, 'tsp'), 's4', 'ובנוסף {xvanilla}.', w, 'cheese')), { name: 'יותר טעם וריח', said: 'יותר טעם וריח' }) : null; } },
  'savta-maayan-cake': {
    sweet: null,
    strong: d => { const [a, b] = two(d.byId('coffee'), 1.5, 2, 'הקפה בקרם הוא הטעם המוביל. הוא לא משנה את המרקם.'); return way(plan('קרם קפה מורגש יותר.', a), plan('קרם קפה חזק.', b), { name: 'טעם קפה חזק יותר', said: 'יותר טעם של קפה' }); },
  },
  'savta-biscuit-cheesecake': { nococoa: null },
  'savta-choc-chip-cake': {
    sweet: null,
    strong: d => way(plan('יותר שוקולד בכל ביס.', set(d.byId('chocolate'), 250, 'שכבה עבה יותר בין הבצק לקצף.')), plan('הרבה שוקולד.', set(d.byId('chocolate'), 300, 'שכבה עבה. נותנים לעוגה להתקרר לפני שחותכים, שהשוקולד יתייצב.')), { name: 'טעם שוקולד חזק יותר', said: 'יותר טעם של שוקולד' }),
  },
  'savta-cheese-pastries': { sweet: d => way(plan('סירופ מתוק וסמיך יותר מלמעלה.', set(d.byId('ssugar'), 1 / 2, 'הסירופ מתייבש לציפוי מבריק. המילוי נשאר כמו שהוא.'))) },
  'savta-rose-cookies': { sweet: null },
  'savta-cream-roll': { sugar: rollSugar, sweet: null },
  'savta-mocha-roll': { sugar: rollSugar },
  'savta-coffee-liqueur': { strong: d => way(plan('יותר קפה, ואותה מתיקות.', set(d.byId('coffee'), 6, 'אבקת קפה לא משנה את המרקם.')), plan('קפה חזק, לאוהבי אספרסו.', set(d.byId('coffee'), 9, 'אבקת קפה לא משנה את המרקם.')), { name: 'טעם קפה חזק יותר', said: 'יותר טעם של קפה' }) },
  'savta-chocolate-liqueur': { strong: d => way(plan('יותר שוקולד, ואותה מתיקות.', set(d.byId('cocoa'), 3, 'קקאו מוסיף עומק בלי מתיקות. לנפות, כדי שלא יהיו גושים.')), plan('שוקולדי ומריר.', set(d.byId('cocoa'), 4, 'קקאו מוסיף עומק בלי מתיקות. לנפות, כדי שלא יהיו גושים.')), { name: 'טעם שוקולד חזק יותר', said: 'יותר טעם של שוקולד' }) },
  'savta-tall-cheesecake': { fat: null, light: null,
    strong: d => { const peel = add(item('zest', 'לימונים, רק הגרידה', 1, 'piece', { singular: 'לימון, רק הגרידה', short: 'לימונים', shortSingular: 'לימון' }), 's4', 'ובנוסף, גרידה {xzest?מלימון אחד|מ-# לימונים}.', 'גרידת לימון מבליטה את הטעם של הגבינה.', 'cheese'); return way(plan('יותר ריח, והגבינה עדיין במרכז.', peel), plan('ריח של לימון ווניל בכל ביס.', peel, set(d.byId('extract'), 2, 'במילוי, כדי שהריח יהיה בכל ביס.')), { name: 'יותר טעם וריח', said: 'יותר טעם וריח' }); },
  },
  'savta-fish-falafel': {
    strong: d => { const t = 'התבלינים נותנים את האופי. המלח נשאר כמו שהוא.'; return way(plan('יותר תבלין בכל ביס.', set(d.byId('cumin'), 0.5, t), set(d.byId('paprika'), 0.75, t), set(d.byId('garlic'), 5, 'יותר שום, ויותר עומק.')), plan('טעם חזק וברור.', set(d.byId('cumin'), 0.75, t), set(d.byId('paprika'), 1, t), set(d.byId('turmeric'), 0.5, 'לא יותר מזה, כי כורכום נעשה מר.'), set(d.byId('garlic'), 6, 'יותר שום, ויותר עומק.'), times(d.byId('parsley'), 1.4, 'עשבי תיבול נותנים ריח וצבע.'))); },
  },
  'moroccan-fish': {
    sour: () => { const l = (n: number) => add(lemon(n), 'sauce', 'לרוטב גם {xlemon}.', 'ברוטב, לפני הדג. אחר כך כבר לא מערבבים.', 'water'); return way(plan('חמצמץ בעדינות.', l(1.5)), plan('חמצמצות ברורה.', l(3))); },
    mild: d => way(plan('פחות עוקץ, ואותה מנה.', set(d.byId('hot'), 1, 'נשאר ריח של פלפל, בלי שהרוטב שורף.'), times(d.byId('hotpaprika') ?? d.every('hot').find(i => i.unit === 'tsp'), 0.5, 'חצי מהחריפות, והריח נשאר.')),
      plan('בלי חריפות בכלל. מתאים גם לילדים קטנים.', ...d.every('hot').map(i => (i.unit === 'tsp' ? drop(i, 'הפפריקה המתוקה שכבר יש כאן נותנת את הצבע.') : swap(i, item('sweetpepper', 'פלפלים מתוקים ברצועות', 2, 'piece', { singular: 'פלפל מתוק ברצועות' }), 'אותו טעם של פלפל, בלי החריפות.'))))),
    fat: d => { return way(plan('כמעט לא מרגישים הבדל.', set(d.byId('oil'), 1, 'מספיק כדי לטגן את הירקות.')), plan('רוטב נקי יותר.', set(d.byId('oil'), 1, 'מספיק כדי לטגן את הירקות.'), set(d.byId('spiceoil'), 1, 'מספיק כדי לחבר את התבלינים.'))); },
    thick: d => { const lid = work('lid', 'לצמצם 10 דקות לפני הדג', 'sauce', 'לבשל 10 דקות בלי מכסה, לפני שהדג נכנס.', 'המים מתאדים והטעם מתחזק. עם הדג בפנים כבר לא מצמצמים, כדי שלא יתייבש.'); return way(plan('רוטב שנדבק מעט לכף.', lid), plan('רוטב סמיך שעוטף את הדג.', lid, set(d.byId('water'), 2, 'פחות מים מההתחלה.'))); },
  },
  'savta-chraime': {
    thick: d => { const lid = work('lid', 'לצמצם בלי מכסה', 's4', 'לבשל בלי מכסה עוד 5 דקות, לפני שהטונה נכנסת.', 'המים מתאדים והרוטב מתרכז, אז גם הטעם מתחזק.'); return way(plan('רוטב שנדבק מעט לכף.', lid), plan('רוטב סמיך שעוטף את הטונה.', lid, set(d.byId('water'), 0.75, 'פחות מים מההתחלה. הרסק עצמו מסמיך.'))); },
  },
  'savta-spleen': {
    protein: null,
    sauce: d => way(plan('נשאר רוטב לאורז או ללחם.', set(d.byId('water'), 0.75, 'יותר נוזל, ואותו זמן בישול.'), addPaste(0.5)), plan('המנה שוחה ברוטב. כדאי להגיש בצלחת עמוקה.', set(d.byId('water'), 1.25, 'הרבה רוטב, גם אחרי חצי שעה של בישול.'), addPaste(1), times(d.byId('paprika'), 1.5, 'שומרת על הטעם כשיש יותר נוזלים.'), times(d.byId('salt'), 1.25, 'לפי כמות הנוזלים. טועמים לפני הסוף.'))),
    thick: () => { const lid = work('lid', '10 הדקות האחרונות בלי מכסה', 's4', 'ב-10 הדקות האחרונות בלי מכסה.', 'המים מתאדים והרוטב מתרכז, אז גם הטעם מתחזק.'); return way(plan('רוטב שנדבק מעט לכף.', lid), plan('רוטב סמיך שעוטף את הטחול.', lid, starch('s4', 1))); },
  },
  'savta-liver-goulash': {
    strong: () => { const spice = (n: number) => add(item('paprika', 'פפריקה מתוקה', n, 'tsp'), 's5', 'עם התבלינים גם {xpaprika}.', 'נותנת צבע ועומק, בלי חריפות.', 'pepper'), g = (n: number) => add(garlic(n), 's2', 'כשהבצל מזהיב, להוסיף {xgarlic} ולטגן דקה.', 'נכנס אחרי הבצל ורק לדקה, כדי שלא יישרף.', 'onions'); return way(plan('אותה מנה, עם יותר אופי.', g(3), spice(1)), plan('טעם מלא ונוכח.', g(6), add(item('paste', 'רסק עגבניות', 2, 'tbsp'), 's2', 'אחרי השום גם {xpaste}, לעוד דקה.', 'מוסיף עומק וצבע, בלי להפוך את התבשיל לרוטב עגבניות.', 'onions'), spice(2))); },
    protein: d => { const w = 'הכבד כבר צלוי, אז רק מערבבים אותו פנימה.'; return way(plan('יותר כבד בכל צלחת.', set(d.byId('liver'), 1200, w)), plan('מנה נדיבה של כבד לכל אחד.', set(d.byId('liver'), 1350, w), set(d.byId('water'), 1 + 1 / 3, 'כדי שיישאר רוטב סביב הכבד.'))); },
    sour: () => { const v = (n: number) => add(item('vinegar', 'חומץ', n, 'tbsp'), 's5', 'בדקה האחרונה {xvinegar}, ולטעום.', 'בסוף, כדי שהחמיצות תישאר מורגשת. כבד לא מבשלים יותר מזה.', 'powder'); return way(plan('חמצמץ בעדינות.', v(1.5)), plan('חמצמצות ברורה.', v(3))); },
    thick: d => { const f = 'הקמח כבר מסמיך כאן, אז רק מוסיפים ממנו.'; return way(plan('רוטב שנדבק מעט לכף.', set(d.byId('flour'), 1.5, f)), plan('רוטב סמיך שעוטף את הכבד.', set(d.byId('flour'), 2, f))); },
    sauce: d => { const f = 'יותר מים צריכים גם יותר קמח.'; return way(plan('נשאר רוטב לאורז או ללחם.', set(d.byId('water'), 1.5, 'יותר נוזל, ואותו זמן בישול.'), set(d.byId('flour'), 1.5, f), set(d.byId('powder'), 1.5, 'שומרת על הטעם כשיש יותר נוזלים.')), plan('הכבד שוחה ברוטב. כדאי להגיש בצלחת עמוקה.', set(d.byId('water'), 2, 'הרבה רוטב. כדאי לבחור כלי רחב.'), set(d.byId('flour'), 2, f), set(d.byId('powder'), 2, 'שומרת על הטעם כשיש יותר נוזלים.'))); },
    veg: () => { const g = (n: number) => add(item('gamba', 'גמבות ברצועות', n, 'piece', { singular: 'גמבה ברצועות', short: 'גמבות', shortSingular: 'גמבה' }), 's2', 'עם הבצל גם {xgamba}.', 'מתרככות יחד עם הבצל. ירק קשה לא היה מספיק להתבשל כאן.', 'greenpepper'); return way(plan('עוד צבע ועוד מתיקות.', g(1)), plan('הרבה ירקות סביב הכבד.', g(3))); },
  },
  'savta-purple-cabbage': {
    crisp: () => { const late = work('late', 'את הרוטב רק לפני ההגשה', 's1', 'לערבב את הכול רק ברגע האחרון.', 'מלח ולימון מרככים כרוב תוך רבע שעה.'); return way(plan('כל ביס נשאר פריך.', late), plan('פריך, ובלי שלולית בתחתית.', late, work('seeds', 'להוציא את תוך העגבנייה', 's1', 'להוציא מהעגבנייה את הגרעינים והמיץ, ולחתוך רק את הבשר.', 'המיץ הוא מה שמרטיב את הסלט.', 'first'))); },
  },
  'savta-mayo-eggplant': { sour: d => { const l = (n: number): Edit => ({ key: 'setlemon', set: { id: 'lemon', to: n, unit: 'tbsp' }, why: 'אותה חמיצות של המתכון, רק יותר ממנה.' }); return d.byId('lemon') ? way(plan('חמצמץ יותר ורענן.', l(5)), plan('סלט חמוץ ממש.', l(6))) : null; } },
  'savta-quince-compote': {
    sweet: d => { const w = 'הסוכר נמס בנוזל, אז אפשר גם להוסיף אותו בהדרגה ולטעום.'; return way(plan('מתוק יותר, והפרי עדיין במרכז.', set(d.byId('sugar'), 8, w)), plan('מתוק כמו קינוח.', set(d.byId('sugar'), 12, w))); },
    thick: d => { const lid = (n: number) => work('lid', `${n} הדקות האחרונות בלי מכסה`, 's2', `ב-${n} הדקות האחרונות בלי מכסה.`, 'המים מתאדים, והסירופ מתרכז.'); return way(plan('נוזל סירופי יותר.', lid(20), set(d.byId('water'), 6.5, 'פחות מים, והפרי עדיין מכוסה.')), plan('קומפוט סמיך, עם מעט נוזל.', lid(30), set(d.byId('water'), 5, 'רק עד לכיסוי הפרי.'))); },
  },
  'savta-kichlach': {
    crisp: () => way(plan('פריכות יותר, גם למחרת.', work('longer', 'עוד 3 דקות בשמן', 's5', 'להשאיר עוד 3 דקות בשמן, ולהעביר לנייר סופג. לקרר לגמרי לפני שסוגרים בקופסה.', 'הפריכות מגיעה מהייבוש. בקופסה סגורה עוגייה חמה מתרככת.'))),
    sweet: d => way(plan('מתוק מעט יותר, ועדיין בלי סוכר.', set(d.byId('sweet'), 18, 'ממתיק ולא סוכר, כמו במתכון.'))),
  },
  'savta-mousse-cake': {
    strong: () => { const c = (n: number) => ({ ...add(item('coffee', 'אבקת נס קפה', n, 'tsp', { short: 'נס קפה' }), 's2', '', 'מעט קפה מחזק שוקולד. בתוך הרום הוא נמס בלי גרגירים.', 'rum')!, say: { step: 's2', text: 'להמיס {xcoffee} ברום.', first: true } } as Edit); return way(plan('השוקולד מורגש יותר. לא מרגישים קפה.', c(1)), null, { name: 'טעם שוקולד חזק יותר', said: 'יותר טעם של שוקולד' }); },
    sweet: d => { const s = d.step('s3')!, foam = (n: number, unit: 'cup' | 'tbsp'): Edit => ({ key: 'addfoamsugar', items: [item('foamsugar', 'סוכר לקצף', n, unit, { short: 'סוכר' })], near: 'whites', why: 'במתכון המתיקות באה רק מהשוקולד. סוכר גם מייצב את הקצף.', redo: [{ ...s, short: '{whites} עם {xfoamsugar}, לקצף חזק, ולהוסיף לשוקולד.', detailed: s.detailed!.replace('{whites} לקצף חזק', '{whites} לקצף, מוסיפים {xfoamsugar} בהדרגה וממשיכים עד לקצף חזק') }] }); return d.byId('whites') ? way(plan('מוס מתוק יותר, ופחות מריר.', foam(3, 'tbsp')), plan('מתוק כמו מוס של קונדיטוריה.', foam(1 / 3, 'cup'))) : null; },
  },
  'savta-date-rolls': {
    crisp: () => way(plan('עוגיות פריכות יותר, גם למחרת.', work('longer', 'עוד 3 דקות בתנור', 's6', 'לאפות עוד 3 דקות.', 'רוב הפריכות מגיעה מייבוש איטי, ולא מעוד סוכר.'), work('rack', 'לקרר על רשת', 's7', 'לקרר על רשת, ולא על התבנית.', 'על תבנית חמה האדים מרככים את התחתית.'))),
    strong: () => { const c = (n: number) => add(item('cinnamon', 'קינמון', n, 'tsp'), 's4', 'על התמרים גם {xcinnamon}.', 'קינמון ותמרים הם זוג ותיק.', 'dates'); return way(plan('ריח של קינמון בפנים.', c(0.5)), plan('תמרים וקינמון, שניהם מורגשים.', c(1.5)), { name: 'יותר טעם וריח', said: 'יותר טעם וריח' }); },
  },
  'savta-yeast-lemon-cake': { sour: d => way(plan('מילוי לימוני וחמצמץ יותר.', set(d.byId('lemon'), 0.5, 'הלימון גם מייצב את הקצף. יותר מזה היה מרטיב אותו.'))) },
  'savta-chrain': {
    hot: d => { const [a, b] = two(d.byId('horseradish'), 1.25, 1.5, 'החזרת היא החריפות של החריין. פלפל היה הופך אותו למשהו אחר.'); return way(plan('עולה באף קצת יותר.', a), plan('חריין שמעלה דמעות.', b)); },
    mild: d => { const [a, b] = two(d.byId('horseradish'), 0.75, 0.5, 'פחות חזרת, ויותר מקום לסלק.'); return way(plan('חריף בעדינות.', a), plan('סלק עם רמז של חזרת. גם לילדים.', b)); },
    strong: null,
  },
  'savta-friday-cheese': {
    sour: () => { const l = (n: number) => add(lemon(n), 's1', 'ובנוסף {xlemon}.', 'מוסיפים לאט, כדי שהממרח לא ייצא נוזלי.', 'salt'); return way(plan('ממרח רענן יותר.', l(1)), plan('חמיצות ברורה.', l(2.5))); },
    strong: d => way(plan('יותר טעם בכל נגיסה.', times(d.byId('paprika'), 1.5, 'נותנת צבע ועומק.'), add(garlic(1), 's1', 'ובנוסף {xgarlic}.', 'שן אחת, כתושה דק. הטעם מתחזק אחרי שעה במקרר.', 'salt')),
      plan('ממרח עם אופי.', times(d.byId('paprika'), 2, 'נותנת צבע ועומק.'), add(garlic(2), 's1', 'ובנוסף {xgarlic}.', 'כתושות דק. הטעם מתחזק אחרי שעה במקרר.', 'salt'), times(d.byId('green'), 1.4, 'רעננות ופריכות.'))),
  },
  'savta-ikra': {
    hot: () => { const c = (n: number) => add(item('hotpaprika', 'פפריקה חריפה', n, 'tsp'), 's5', 'ובנוסף {xhotpaprika}.', 'בסוף, אחרי שהממרח יציב.', 'salt2'); return way(plan('עקצוץ קל בסוף.', c(0.5)), plan('איקרה חריפה.', c(1.5))); },
    mild: null,
    strong: () => { const o = (n: number) => add(item('onion', 'בצלים מגורדים דק', n, 'piece', { singular: 'בצל מגורד דק', short: 'בצלים מגורדים', shortSingular: 'בצל מגורד' }), 's5', 'בסוף לקפל פנימה {xonion}.', 'לסחוט לפני שמוסיפים, כדי שהממרח לא יתפרק.', 'salt2'); return way(plan('איקרה עם ריח של בצל.', o(0.5)), plan('בצל ברור בכל ביס.', o(1))); },
    fat: null, thick: null,
  },
  'savta-gefilte-fish': {
    hot: d => way(plan('פלפלי, כמו שאוהבים אצל הליטאים.', ...all(d, ['pepper', 'bpepper'], 2, 'פלפל שחור הוא החריפות המסורתית כאן.')), plan('פלפלי מאוד. עוד חריפות באה מחריין בצלחת.', ...all(d, ['pepper', 'bpepper'], 3, 'פלפל שחור הוא החריפות המסורתית כאן.'))),
    sweet: d => { const w = 'הקציצות והציר צריכים אותה מתיקות.'; return way(plan('מתוק יותר, גם בפנים וגם בציר.', set(d.byId('sugar'), 3, w), set(d.byId('bsugar'), 3.5, w)), plan('מתוק כמו אצל הפולנים.', set(d.byId('sugar'), 5, w), set(d.byId('bsugar'), 5, w))); },
    sugar: d => way(plan('פחות מתוק, גם בפנים וגם בציר.', ...all(d, ['sugar', 'bsugar'], 0.8, 'הקציצות והציר צריכים אותה מתיקות.')), plan('כמעט בלי מתיקות.', ...all(d, ['sugar', 'bsugar'], 0.45, 'נשאר רק מעט, כדי לעגן את הטעם של הדג.'))),
    strong: () => way(plan('ציר עמוק וזהוב יותר.', work('peels', 'קליפות בצל בציר', 's3', 'לשטוף היטב את קליפות הבצל החומות, ולהוסיף אותן לציר.', 'נותנות צבע זהוב וטעם. הן יוצאות כשמסננים.')), plan('ציר עם טעם של מרק טוב.', work('peels', 'קליפות בצל בציר', 's3', 'לשטוף היטב את קליפות הבצל החומות, ולהוסיף אותן לציר.', 'נותנות צבע זהוב וטעם. הן יוצאות כשמסננים.'), add(item('celery', 'גבעולי סלרי', 2, 'piece', { singular: 'גבעול סלרי' }), 's3', 'ובנוסף {xcelery}.', 'עומק של מרק ביתי.', 'carrots'), add(item('bay', 'עלי דפנה', 2, 'piece'), 's3', 'ובנוסף {xbay}.', 'נותנים טעם לכל אורך הבישול. מוציאים כשמסננים.', 'carrots'))),
    veg: d => way(plan('יותר גזר ליד כל קציצה.', set(d.byId('carrots'), 4, 'נותן גם מתיקות לציר.')), plan('הרבה גזר, גם כתוספת.', set(d.byId('carrots'), 6, 'נותן גם מתיקות לציר.'))),
    mild: null, sour: null,
  },
  'savta-jerusalem-kugel': {
    sweet: d => way(plan('מתקתק יותר, והפלפל עדיין שם.', set(d.byId('sugar2'), 1 / 2, 'בתערובת הביצים, ולא בקרמל: סוכר שהופך לקרמל מאבד חלק מהמתיקות.')), plan('מתיקות ברורה.', set(d.byId('sugar2'), 3 / 4, 'בתערובת הביצים, ולא בקרמל: סוכר שהופך לקרמל מאבד חלק מהמתיקות.'))),
    strong: () => way(plan('קרמל עמוק, עם מרירות עדינה.', work('caramel', 'קרמל כהה יותר', 's1', 'להמשיך עוד דקה, עד צבע ענבר כהה, ולהוריד מיד.', 'מהקרמל מגיעים הטעם והצבע. דקה מיותרת, והוא נשרף.')), null, { name: 'טעם קרמל חזק יותר', said: 'יותר טעם של קרמל' }),
    protein: null,
    mild: d => way(plan('הפלפל נמצא ברקע.', set(d.byId('pepper'), 1, 'הפלפל הוא העוקץ של הקיגל הזה.')), plan('מתקתק, עם רמז של פלפל. גם לילדים.', set(d.byId('pepper'), 0.5, 'בלי פלפל בכלל זה כבר קיגל אחר.'))),
  },
  'savta-jerusalem-mix': {
    sour: () => { const l = (n: number) => newStep('lemon', 's3', { verb: 'מכבים', short: 'את האש, {xlemon} מעל, ולהגיש מיד.', detailed: 'את האש, מוזגים {xlemon} מעל ומערבבים. מגישים מיד.', doneWhen: 'הכול מבריק וריחני.' }, 'רק אחרי שמכבים את האש. על מחבת לוהטת הלימון מתאדה ונשארת מרירות.', { items: [lemon(n)] }); return way(plan('רענן יותר, וחותך את השומן.', l(1)), plan('חמצמצות ברורה.', l(3))); },
    protein: null,
  },
  'savta-kaizlach': {
    strong: () => { const o = (n: number) => add(item('onion', 'בצלים מגורדים וסחוטים', n, 'piece', { singular: 'בצל מגורד וסחוט' }), 's1', 'ובנוסף {xonion}.', 'בצל מגורד נותן טעם לכל הקציצה, ולא רק לחתיכה פה ושם.', 'potatoes'); return way(plan('יותר טעם, בלי שמרגישים למה.', o(1)), plan('טעם ברור של בצל ושום.', o(1), add(garlic(2), 's1', 'ובנוסף {xgarlic}.', 'כתוש דק, כדי שלא יישרף בשמן.', 'salt'))); },
  },
  'savta-kneidlach': {
    strong: d => way(plan('ריח ירוק ורענן.', add(herbs('פטרוזיליה קצוצה דק', 2), 's3', 'ובנוסף {xherb}.', 'נכנסת עם הביצים, אחרי שהתערובת התקררה.', 'pepper')), plan('קניידלך עם טעם משלהם.', add(herbs('פטרוזיליה קצוצה דק', 2), 's3', 'ובנוסף {xherb}.', 'נכנסת עם הביצים, אחרי שהתערובת התקררה.', 'pepper'), add(item('ginger', 'ג׳ינג׳ר טחון', 0.25, 'tsp'), 's1', 'ובנוסף {xginger}.', 'תוספת ותיקה לקניידלך. מעט מאוד מספיק.', 'pepper'), times(d.byId('pepper'), 1.5, 'מחזק את שאר הטעמים.'))),
  },
  'savta-soup-dumplings': { strong: () => way(plan('בצקניות עם ריח ירוק.', add(herbs('פטרוזיליה קצוצה דק', 1), 's1', 'ובנוסף {xherb}.', 'לקצוץ דק מאוד, כדי שתעבור בחורים של הכף.', 'salt'))) },
  'savta-lecho': {
    veg: d => { const lid = work('lid', 'עוד 10 דקות בלי מכסה', 's3', 'לבשל עוד 10 דקות בלי מכסה.', 'ירקות נוספים מוציאים עוד מים.'), w = 'אותו חיתוך, ואותו סיר.'; return way(plan('עוד ירק, אותה מנה.', times(d.byId('zucchini'), 1.5, w), lid), plan('הרבה ירקות סביב הביצים.', times(d.byId('zucchini'), 2, w), times(d.byId('tomatoes'), 1.34, w), lid)); },
    noeggs: () => { const e = beans(); return way(plan('לצ׳ו בלי ביצים, עם משהו משביע במקומן.', e)); },
    vegan: () => { const e = beans(); return way(plan('לצ׳ו בלי ביצים, עם משהו משביע במקומן.', e)); },
  },
  'savta-mamaliga': {
    hot: () => { const c = (n: number) => add(chili(n), 's4', 'מעל, לפזר {xchili}.', 'רק מלמעלה, כדי שהדייסה עצמה תישאר עדינה.', 'salty'); return way(plan('עקצוץ קל מלמעלה.', c(0.5)), plan('ממליגה חריפה.', c(1), add(hotPepper(1, true), 's4', 'ולהגיש עם {xhotpepper} ליד.', 'ברומניה מגישים אותה עם פלפל חריף ליד.', 'salty'))); },
    strong: d => way(plan('ריח של שום בכל כף.', add(garlic(2), 's1', 'ובנוסף {xgarlic}.', 'מתבשל בחמאה ובחלב ומתעדן.', 'butter')), plan('שום וגבינה מלוחה, שניהם מורגשים.', add(garlic(3), 's1', 'ובנוסף {xgarlic}.', 'מתבשל בחמאה ובחלב ומתעדן.', 'butter'), times(d.byId('salty'), 1.34, 'הגבינה המלוחה היא התיבול של המנה.'))),
  },
  'savta-olive-eggplant': {
    fat: d => way(plan('אותו סלט, עם פחות שמן בפנים.', work('salt', 'להמליח את החציל לפני הטיגון', 's1', 'להמליח את הקוביות, לחכות חצי שעה, לשטוף ולייבש היטב.', 'המלח מוציא מים ומכווץ את החציל, והוא סופג הרבה פחות שמן.', 'first')), plan('חציל אפוי וזהוב. קליל בהרבה.', roast(d))),
    veg: () => { const g = (n: number) => add(item('gamba', 'גמבות בקוביות', n, 'piece', { singular: 'גמבה בקוביות', short: 'גמבות', shortSingular: 'גמבה' }), 's2', 'ובנוסף {xgamba}.', 'חיות ופריכות, ליד החציל הרך.', 'eggplants'); return way(plan('עוד צבע ופריכות.', g(1)), plan('סלט גדול וצבעוני.', g(2), add(item('cucumbers', 'מלפפונים בקוביות', 2, 'piece', { singular: 'מלפפון בקוביות' }), 's2', 'ורגע לפני ההגשה {xcucumbers}.', 'מרעננים. לא קודם, כי הם מגירים מים.', 'eggplants'))); },
  },
  'savta-fricassee': {
    mild: d => way(plan('מילוי עם עקצוץ קל בלבד.', set(d.byId('harissa'), 1, 'כפית במקום כף: נשאר הטעם, בלי האש.', 'tsp'), set(d.byId('schug'), 1, 'מעט בכל לחמנייה.')), plan('מתאים גם לילדים. מי שאוהב חריף מוסיף לעצמו.', set(d.byId('harissa'), 0.5, 'רק רמז, בשביל הצבע.', 'tsp'), work('side', 'את הסחוג בצד', 's7', 'את הסחוג להגיש בקערית ליד, ולא לשים במילוי.', 'כל אחד מוסיף כמה שהוא אוהב.'))),
    sour: d => way(plan('יותר לימון כבוש בכל לחמנייה.', set(d.byId('lemon'), 3 / 4, 'גם חמוץ וגם מלוח, אז לא מוסיפים מלח.')), plan('חמיצות ומליחות ברורות.', set(d.byId('lemon'), 1, 'גם חמוץ וגם מלוח, אז לא מוסיפים מלח.'))),
    strong: d => way(plan('תפוחי אדמה עם יותר תיבול.', times(d.byId('cumin'), 1.5, 'הכמון נותן את הטעם לתפוחי האדמה.'), times(d.byId('lemon'), 1.34, 'מליחות וחמיצות שמחברות את המילוי.')), plan('כל המילוי מתובל.', times(d.byId('cumin'), 2, 'הכמון נותן את הטעם לתפוחי האדמה.'), times(d.byId('lemon'), 1.6, 'מליחות וחמיצות שמחברות את המילוי.'), add(herbs('כוסברה קצוצה', 0.5, 'cup'), 's7', 'ובנוסף {xherb}.', 'רעננות בין כל הטעמים החזקים.', 'cucumbers'))),
  },
  'savta-pizza': { sour: null, sweet: null, protein: null, mild: null },
  'savta-romanian-eggplant': {
    mild: d => { const raw = 'בצל חי הוא העוקץ של הסלט הזה.'; return d.byId('onion') && d.byId('pepper') ? way(plan('פחות עוקץ, ואותה מנה.', set(d.byId('onion'), 0.5, raw)), plan('טעם עדין ונעים. מתאים גם לילדים קטנים.', set(d.byId('onion'), 0.5, raw), work('rinse', 'לשטוף את הבצל', 's3', 'לשטוף את הבצל הקצוץ במים קרים, ולייבש.', 'המים שוטפים את החריפות, והטעם נשאר.', 'first'), drop(d.byId('pepper'), 'מי שרוצה מוסיף בצלחת.'))) : null; },
  },
  'savta-potato-kugel': {
    strong: d => { const o = (n: number) => add(item('onion', 'בצלים קצוצים, מטוגנים', n, 'piece', { singular: 'בצל קצוץ, מטוגן', short: 'בצלים מטוגנים', shortSingular: 'בצל מטוגן' }), 's2', 'ובנוסף {xonion}.', 'בצל זהוב נותן מתיקות וריח לכל הקיגל.', 'potatoes'); return way(plan('קיגל עם טעם של בצל מטוגן.', o(1)), plan('עמוק ומתובל.', o(2), times(d.byId('pepper'), 1.5, 'הפלפל מחזק את כל שאר הטעמים.'))); },
  },
  'savta-broccoli-pie': {
    strong: () => way(plan('יותר טעם, ואותו מרקם.', add(garlic(2), 's3', 'ובנוסף {xgarlic}.', 'נאפה עם הכול ומתעדן.', 'onions')), plan('טעם ברור של שום ופלפל.', add(garlic(3), 's3', 'ובנוסף {xgarlic}.', 'נאפה עם הכול ומתעדן.', 'onions'), add(item('pepper', 'פלפל שחור', 0.5, 'tsp'), 's3', 'ובנוסף {xpepper}.', 'במתכון אין פלפל, אז מרגישים אותו מיד. המלח כבר נמצא באבקת המרק.', 'onions'))),
  },
  'savta-stuffed-cabbage': {
    hot: () => way(plan('רוטב עם עקצוץ קל.', add(chili(0.5), 's5', 'לרוטב גם {xchili}.', 'ברוטב, כדי שהמילוי יישאר עדין.', 'paste')), plan('רוטב חריף ממש.', add(chili(1), 's5', 'לרוטב גם {xchili}.', 'ברוטב, כדי שהמילוי יישאר עדין.', 'paste'), add(hotPepper(1, true), 's5', 'ובנוסף {xhotpepper}.', 'מתבשל עם הכרוב ומתפזר ברוטב.', 'paste'))),
    sour: () => { const l = (n: number) => add(lemon(n), 's5', 'לרוטב גם {xlemon}.', 'חמוץ ומתוק הולכים כאן יחד, עם הסוכר שכבר ברוטב.', 'sugar'); return way(plan('חמצמץ עדין.', l(2)), plan('חמוץ־מתוק ממש, כמו בנוסח הרומני.', l(5))); },
    sweet: d => way(plan('מתקתק יותר.', set(d.byId('sugar'), 5, 'הסוכר מאזן את החמיצות של העגבניות.')), plan('מתיקות ברורה, כמו בנוסח הפולני.', { key: 'setsugar', set: { id: 'sugar', to: 3, unit: 'tbsp' }, why: 'הסוכר מאזן את החמיצות של העגבניות. כדאי להוסיף גם מעט לימון.' })),
    sauce: d => way(plan('יותר רוטב מסביב.', times(d.byId('paste'), 1.5, 'יותר רוטב צריך גם יותר טעם.'), cover(2)), plan('כרוב ששוחה ברוטב.', times(d.byId('paste'), 2, 'יותר רוטב צריך גם יותר טעם.'), times(d.byId('sugar'), 1.5, 'לשמור על האיזון עם העגבניות.'), times(d.byId('ssalt'), 1.5, 'לפי כמות המים. טועמים לפני הסוף.'), cover(4))),
    veg: () => { const c = (n: number) => add(item('carrots', 'גזרים פרוסים', n, 'piece', { singular: 'גזר פרוס', short: 'גזרים', shortSingular: 'גזר' }), 's4', 'בתחתית הסיר ובין הכרובים {xcarrots}.', 'מגינים על הכרוב שלא ייתפס, ומתבשלים ברוטב.', 'cabbage'); return way(plan('גזר מתוק מהרוטב.', c(2)), plan('הרבה ירקות סביב הכרוב.', c(4), add(item('gamba', 'גמבות ברצועות', 2, 'piece', { singular: 'גמבה ברצועות', short: 'גמבות', shortSingular: 'גמבה' }), 's4', 'וגם {xgamba}.', 'מתרככות ומתוקות ברוטב.', 'cabbage'))); },
    protein: d => way(plan('יותר בשר במילוי.', set(d.byId('meat'), 600, 'אותו מספר של כרובים, מעט גדולים יותר.')), plan('מילוי שרובו בשר.', set(d.byId('meat'), 700, 'אותו מספר של כרובים, גדולים יותר.'), times(d.byId('rice'), 0.75, 'מפנה מקום לבשר.'))),
    fat: d => way(plan('כמעט לא מרגישים הבדל.', times(d.byId('oil'), 0.67, 'הרביכה עדיין מסמיכה.')), plan('רוטב נקי יותר.', times(d.byId('oil'), 0.5, 'צריך לפחות כמו כמות הקמח.'), work('skim', 'להסיר את השומן שצף', 's7', 'בסוף להסיר בכף את השומן שצף למעלה.', 'הכי קל אחרי לילה במקרר, כשהשומן מתקשה.'))),
    strong: d => way(plan('יותר טעם במילוי.', add(garlic(3), 's2', 'ובנוסף {xgarlic}.', 'במילוי, כדי שגם הבשר יהיה מתובל.', 'onion')), plan('מילוי ורוטב עם אופי.', add(garlic(4), 's2', 'ובנוסף {xgarlic}.', 'במילוי, כדי שגם הבשר יהיה מתובל.', 'onion'), times(d.byId('paste'), 1.5, 'רוטב מרוכז יותר.'), add(item('bay', 'עלי דפנה', 3, 'piece'), 's5', 'ובנוסף {xbay}.', 'נותנים טעם לאורך כל הבישול. מוציאים לפני ההגשה.', 'paste'))),
    thick: d => { const lid = work('lid', 'לצמצם בלי מכסה', 's7', 'ב-20 הדקות האחרונות בלי מכסה.', 'המים מתאדים והרוטב מתרכז, אז גם הטעם מתחזק.'); return way(plan('רוטב שנדבק מעט לכף.', lid), plan('רוטב סמיך שעוטף את הכרוב.', lid, times(d.byId('flour'), 1.5, 'הרביכה היא מה שמסמיך כאן, אז רק מוסיפים לה קמח.'))); },
    light: null,
  },
  'savta-tongue': {
    protein: null,
    fat: d => way(plan('כמעט לא מרגישים הבדל.', drop(d.byId('boil'), 'השמן במי הבישול נשפך איתם. הלשון רכה גם בלעדיו.'), times(d.byId('oil'), 0.75, 'מספיק כדי לטגן את הירקות.')), plan('רוטב נקי יותר.', drop(d.byId('boil'), 'השמן במי הבישול נשפך איתם. הלשון רכה גם בלעדיו.'), times(d.byId('oil'), 0.5, 'בסיר שלא נדבקים בו.'), work('skim', 'להסיר את השומן שצף', 's6', 'בסוף להסיר בכף את השומן שצף למעלה.', 'הכי קל אחרי לילה במקרר, כשהשומן מתקשה.'))),
    sour: () => { const v = (n: number) => add(item('vinegar', 'חומץ', n, 'tbsp'), 's6', 'ב-5 הדקות האחרונות {xvinegar}, ולטעום.', 'בסוף, כדי שהחמיצות תישאר מורגשת.', 'wine'); return way(plan('חמצמץ בעדינות.', v(1.5)), plan('חמצמצות ברורה, שחותכת את השומן של הבשר.', v(3))); },
    thick: () => { const lid = work('lid', 'לצמצם בלי מכסה', 's5', 'ב-10 הדקות האחרונות בלי מכסה.', 'המים מתאדים והרוטב מתרכז, אז גם הטעם מתחזק.'); return way(plan('רוטב שנדבק מעט לכף.', lid), plan('רוטב סמיך שעוטף את הלשון.', lid, starch('s5', 2))); },
    sauce: d => way(plan('נשאר רוטב לאורז או ללחם.', times(d.byId('water'), 1.5, 'יותר נוזל, ואותו זמן בישול.'), times(d.byId('mustard'), 1.5, 'כדי שהרוטב לא ייצא מימי.')), plan('הלשון שוחה ברוטב. כדאי להגיש בכלי עמוק.', times(d.byId('water'), 2, 'הרבה רוטב. כדאי לבחור כלי רחב.'), times(d.byId('mustard'), 2, 'כדי שהרוטב לא ייצא מימי.'), times(d.byId('wine'), 1.5, 'נותן לרוטב עומק וחמצמצות.'), times(d.byId('powder'), 1.5, 'לפי כמות הנוזלים. טועמים לפני הסוף.'))),
    veg: d => way(plan('עוד צבע ברוטב.', times(d.byId('mushrooms'), 1.5, 'סופגות את טעם הרוטב.'), times(d.byId('gamba'), 1.5, 'מתיקות לרוטב.')), plan('רוטב מלא ירקות.', times(d.byId('mushrooms'), 2, 'סופגות את טעם הרוטב.'), times(d.byId('gamba'), 2, 'מתיקות לרוטב.'), add(item('carrots', 'גזרים פרוסים דק', 2, 'piece', { singular: 'גזר פרוס דק', short: 'גזרים', shortSingular: 'גזר' }), 's4', 'ובנוסף {xcarrots}.', 'מתרככים עם הבצל.', 'onion2'))),
  },
  'savta-vegetable-soup': {
    creamy: d => { const b = (what: string) => work('blend', `לטחון ${what}`, 's3', `בסוף לטחון ${what} בבלנדר מוט.`, 'הירקות הטחונים נותנים קרמיות בעצמם.'), c = 'נכנסת בצלחת, אחרי שהמרק ירד מהאש.'; return way(plan('מרק רך, עם מרקם קטיפתי.', b('חצי מהמרק'), set(d.byId('cream'), 12, c)), plan('מרק קרמי ועשיר.', b('את כל המרק'), set(d.byId('cream'), 1, c, 'cup'))); },
    strong: () => way(plan('מרק עם יותר עומק.', add(garlic(3), 's1', 'אחרי שהבצל רך, {xgarlic} לדקה.', 'שום אחרי הבצל, כדי שלא יישרף.', 'onion')), plan('ריח של שום ושמיר.', add(garlic(5), 's1', 'אחרי שהבצל רך, {xgarlic} לדקה.', 'שום אחרי הבצל, כדי שלא יישרף.', 'onion'), add(item('celery', 'גבעולי סלרי קצוצים', 2, 'piece', { singular: 'גבעול סלרי קצוץ', short: 'גבעולי סלרי' }), 's2', 'ובנוסף {xcelery}.', 'עומק של מרק ביתי.', 'carrots'), add(herbs('שמיר קצוץ', 0.25, 'cup'), 's4', 'ומעל {xherb}.', 'שמיר ושמנת חמוצה הולכים תמיד יחד.', 'cream'))),
  },
};
const GROW = 'כל הרוטב גדל יחד, כדי שהטעם יישאר מאוזן.';
/** Starch in cold water, for a sauce that is already hot. */
function starch(after: string, tsp: number): Edit | null {
  return newStep('starch', after, { verb: 'מסמיכים', time: '2 דק׳', short: 'עם {xstarch}: להמיס במעט מים קרים, לצקת פנימה ולבשל עד שמסמיך.', detailed: 'עם {xstarch}: ממיסים בכוס קטנה עם מעט מים קרים, יוצקים לתוך הרוטב הרותח ומערבבים בעדינות עוד 2 דקות.', doneWhen: 'הרוטב מצפה את הכף.' }, 'מסמיך תוך דקה, בלי טעם ובלי גושים.', { items: [item('starch', 'קורנפלור', tsp, 'tsp')] });
}
/** How high the water stands over the cabbage. */
function cover(cm: number): Edit { return { key: 'docover', head: `מים ${cm} ס״מ מעל הכרוב`, why: `ככה נשאר רוטב גם אחרי שעה של בישול.${cm > 2 ? ' צריך סיר גבוה.' : ''}`, retell: s => (s.id !== 's5' ? s : { ...s, short: s.short.replace('עד לכיסוי', `עד ${cm} ס״מ מעל הכרוב`), detailed: s.detailed?.replace('רק עד שהם מכסים אותו', `עד ${cm} ס״מ מעל הכרוב`) }) }; }
function addPaste(tbsp: number): Edit | null { return add(item('paste', 'רסק עגבניות', tbsp, 'tbsp'), 's4', 'לרוטב גם {xpaste}.', 'כדי שהרוטב לא ייצא מימי.', 'garlic'); }
/** The sugar on the towel is only there so that the cake does not stick. */
function rollSugar(d: Dish) {
  return way(plan('פחות מתוק, עם אותו מרקם.', set(d.byId('icing'), 0.25, 'מספיק כדי שהעוגה לא תידבק לנייר.'), d.byId('fsugar') ? times(d.byId('fsugar'), 0.75, 'הקרם יציב גם עם פחות.') : null));
}
function beans(): Edit | null {
  return { key: 'beans', head: 'חומוס במקום הביצים', why: 'משביע, סופג את הרוטב, ולא משנה את הטעם של הירקות.', swap: { id: 'eggs', item: { ...item('beans', 'גרגרי חומוס מבושלים', 1.5, 'cup', { short: 'גרגרי חומוס' }), id: 'eggs' } }, redo: [{ id: 's4', verb: 'מוסיפים', time: '10 דק׳', short: '{eggs}, על אש קטנה.', detailed: '{eggs}, ומבשלים עוד עשר דקות על אש קטנה, שיספגו את הרוטב.', doneWhen: 'החומוס חם והרוטב עוטף אותו.' }] };
}
