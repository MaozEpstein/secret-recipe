import { dishOf, type Kind } from './adapt/dish';
import { breaksDiet, containsOf, isMeat, kindOf, type DietId } from './diet';
import { mentions } from './search';
import { readMix } from './mix/mix';
import { rootOf, type Ingredient, type Recipe } from './recipe';
import { waysOf } from './ways';

type When = (d: Facts) => boolean;
interface Fix { text: string; /** Brings milk, so it is not for a dish with meat, nor for fish that has none. */ dairy?: true; /** Only where it makes sense. */ if?: When }
export interface Trouble { id: string; name: string; /** Improvised dishes of these templates have it first. */ mix?: string[]; /** Whether it is there to go wrong. Which kinds of dishes it belongs to is said in LIKELY. */ when?: When; fixes: Fix[] }

/* ---------- what a dish has that can go wrong ---------- */

/** Told from names, the pan and the steps, because a recipe from a link says nothing else. */
interface Facts {
  kind: Kind; mix: string | undefined; title: string; text: string; ways: ReturnType<typeof waysOf>;
  meat: boolean; dairy: boolean; oven: boolean;
  has: (re: RegExp) => boolean;
  /** How much of it, in cups. What is counted in pieces is not in it. */
  cups: (re: RegExp) => number;
  /** Raw at the start: poultry, mince and liver, which must be cooked through; beef that only needs time; fish. */
  bird: boolean; beef: boolean; fish: boolean;
  mince: boolean; bones: boolean; pieces: boolean;
  /** What goes hard when the sauce boils down around it. */
  tender: '' | 'הדג' | 'הכבד';
  /** Oil that can catch fire. */
  frying: boolean;
  /** A sauce, a soup or a porridge that cooks in a pot. */
  wet: boolean;
  /** Coconut cream, yogurt or cream that is cooked in it, and not only put on top. */
  creamy: boolean;
  tomato: boolean;
  yeast: boolean; dough: boolean; roll: boolean; sheets: boolean; cheesecake: boolean; custard: boolean; rawEgg: boolean; cracked: boolean;
  /** Sugar, honey or chocolate make it, and nothing says otherwise. */
  sweet: boolean;
  /** Raw egg, mince or soaked chickpeas are mixed in, so it cannot be tasted. */
  mixture: boolean;
}

const VOLUME: Partial<Record<Ingredient['unit'], number>> = { cup: 1, tbsp: 1 / 16, tsp: 1 / 48, ml: 1 / 240, gram: 1 / 240 };
const COOKED = /מבושל|מאתמול|צלוי|אבקת|מרק|ציר|נקניק|סלמי|פסטרמה|מעושן|^עצמות/;
// Tuna is from a tin, unless it is said to be a slice of the fish.
const READY_FISH = /^טונה(?!.*(טרי|אדומה|סטייק|נתח))|סרדינים|אנשובי|מטיאס|לקרדה|הרינג|ווסטר|איקרה|ביצי|קופס|שימור|חביל|מסוננ|בשמן|מעושן|מבושל|^עצמות/;
const POULTRY = /עוף|הודו|פרגי|שוקי|כרעי|כנפי|ירכי|כבד/;
const STEAK = /סטייק|אנטריקוט|אנטרקוט|סינטה|רצועות|שווארמה|המבורגר|קבב/;
const EGG = /^ביצ(ה|ים)(?!.*(להברשה|קשות|קשה|דגים))/;

function factsOf(recipe: Recipe): Facts {
  // An adapted recipe is still the dish that it was made from.
  const root = rootOf(recipe), { kind } = dishOf(root === recipe.id ? recipe : { ...recipe, id: root });
  const all = recipe.parts.flatMap(p => p.ingredients), mix = readMix(root)?.template.id, ways = waysOf(recipe), setup = recipe.scaling[0]!.setup;
  const told = recipe.steps.map(s => `${s.verb} ${s.detailed ?? s.short} ${s.doneWhen ?? ''}`), text = told.join(' ');
  const has = (re: RegExp) => all.some(i => re.test(i.name)), cups = (re: RegExp) => all.filter(i => re.test(i.name)).reduce((n, i) => n + i.amount * (VOLUME[i.unit] ?? 0), 0);
  const named = /^(אופים|צולים|מבשלים|מטגנים|מקפיצים|קולים|מערבבים|מכינים|מרכיבים|מחממים|מקציפים|טוחנים)/.exec(setup)?.[1];
  // What goes into a sandwich is cooked in a pan, also when the sandwich goes into the oven.
  const oven = mix !== 'toast' && (named ? /אופים|צולים/.test(named) : ways.has('oven'));
  const meats = all.filter(i => isMeat(i.name) && !COOKED.test(i.name)).map(i => i.name), fishes = all.filter(i => breaksDiet(i.name, ['fish']) && !READY_FISH.test(i.name)).map(i => i.name);
  const minced = (n: string) => /טחון|טחונ|קצוץ דק/.test(n), beef = meats.some(n => !POULTRY.test(n) && !minced(n) && !STEAK.test(n));
  const tomatoes = all.filter(i => /^עגבני/.test(i.name) && i.unit === 'piece').reduce((n, i) => n + i.amount, 0), tomato = has(/מרוסקות|רסק עגבניות|רוטב עגבניות/) || tomatoes >= 4;
  const sauced = kind === 'fried' && recipe.parts.some(p => p.name.includes('רוטב')), cracked = /שוברים/.test(text) && has(EGG) && !oven && !has(/^קמח/);
  const wet = ['stew', 'soup', 'poached', 'porridge', 'compote'].includes(kind) || (kind === 'dumpling' && meats.length > 0) || sauced || (cracked && tomato);
  const inside = recipe.parts.filter(p => !/הגש|קישוט|ציפוי|לצד/.test(p.name)).flatMap(p => p.ingredients), mince = [...meats, ...fishes].some(minced);
  const onFire = (re: RegExp) => recipe.steps.some((s, k) => /(על|אש) (אש|קטנה|נמוכה)|בסיר|לסיר/.test(told[k]!) && all.some(i => re.test(i.name) && s.short.includes(`{${i.id}`)));
  return {
    kind, mix, title: recipe.title, text, ways, ...kindOf(recipe), oven, has, cups,
    bird: meats.some(n => POULTRY.test(n) || minced(n) || STEAK.test(n)), beef, fish: fishes.length > 0, mince,
    bones: meats.some(n => /שוק|כרע|ירכ|כנפ|עוף שלם|^עוף$|רבעי/.test(n)), pieces: [...meats, ...all.map(i => i.name).filter(n => /עוף.*מאתמול/.test(n))].some(n => /רצועות|קוביות|קרוע/.test(n)),
    tender: fishes.length ? 'הדג' : meats.some(n => /כבד/.test(n)) ? 'הכבד' : '',
    frying: cups(/שמן.*(טיגון|לאפייה)/) >= 0.25 || (['fried', 'breaded'].includes(kind) && !oven && !sauced && cups(/^שמן/) >= 0.25),
    wet, creamy: inside.some(i => /קוקוס/.test(i.name) ? /קרם|חלב/.test(i.name) : /יוגורט|שמנת/.test(i.name)), tomato,
    yeast: has(/^שמרים/), dough: /בצק(?!נ)/.test(text), roll: /רולדה/.test(recipe.title), sheets: /עלים/.test(setup), // Without eggs only its crumbs are baked, and the cold makes it firm.
    cheesecake: oven && has(/^גבינ|ריקוטה|מסקרפונה|קוטג/) && (has(/^(ביצ|חלבונ|חלמונ)/) || !has(/פודינג|ג׳לטין|^שמנת/)),
    sweet: (cups(/^סוכר(?! וניל)|^דבש|^סילאן|^מייפל/) >= 0.12 || has(/^(שוקולד|מרציפן|קקאו|אבקת קקאו)/)) && !has(/^(בצל|שום|פלפל|מלפפו|כמון|פפריקה|רוטב)/),
    custard: onFire(/^(קמח|קורנפלור)/), rawEgg: /לא מבושלות/.test(text) || (kind === 'dough' || kind === 'batter' ? onFire(EGG) : false), cracked,
    mixture: ['fried', 'pie', 'quiche', 'poached', 'burger', 'dumpling'].includes(kind) || (mince && /קציצ|כדורים|ממלאים|ממולא/.test(`${recipe.title} ${text}`)),
  };
}

/* ---------- conditions that several troubles share ---------- */

const is = (...kinds: Kind[]): When => d => kinds.includes(d.kind);
const drink = is('drink', 'liqueur'), puree = is('puree'), porridge = is('porridge'), compote = is('compote'), cold = is('salad', 'mash', 'spread');
/** One thing, mashed or stirred: tomatoes and rice do not belong in it. */
const plain = is('puree', 'porridge');
/** Where more vegetables and water can still go in. */
const pot: When = d => d.wet || is('pan', 'pasta', 'rice', 'puree')(d);
const lemon = /מיץ לימון|לימון סחוט|^חומץ|^יין/, sugar = /^סוכר(?! וניל)|^דבש|^סילאן|^מייפל|צ׳ילי מתוק/, starch = /^קמח(?! מצה)|^קורנפלור/, legume = /^(עדשים|שעועית(?! ירוקה)|גרגרי חומוס|חומוס|אפונה יבשה|פול|גריסי)/, hot = /חריפ|חריף|צ׳ילי(?! מתוק)|סחוג|אריסה|חריסה|שאטה|חזרת|קארי/;
const salted: When = d => d.has(/סויה|אבקת מרק|פרמזן|בולגרית|מלוחה|חמוצים|^זיתים|גבינה צהובה|מוצרלה|טונה|פרוסות לחם/) || d.cups(/^מלח/) > 0.003;
const spiced: When = d => d.has(hot) || d.cups(/^פלפל שחור(?!.*(לבישול|לציר))/) > 0.02;
const rice: When = d => d.has(/^אורז(?!.*(מבושל|מאתמול))/) && !/ממולא|ממלאים/.test(`${d.title} ${d.text}`);
/** Only oil in it, and the thing itself: nothing holds it but the mixture. */
const shallow: When = d => !d.oven && !d.wet;
const SAFE = 'עוף, הודו ובשר טחון אוכלים רק כשאין ורוד במרכז (במדחום: 74°).';
const FISH_DONE = 'דג מוכן כשהוא אטום במקום העבה ומתפרק במזלג.';
const BONE: Fix = { text: 'ורוד ליד העצם, והמדחום מראה 74°? העוף מוכן.', if: d => d.bones };

/** What to do now, while it is still on the stove. The first fix is the one to try first. */
const TROUBLES: Trouble[] = [
  { id: 'fire', name: 'השמן מעשן או נדלק', mix: ['schnitzel', 'patties'], when: d => d.frying, fixes: [
    { text: 'מעשן? מכבים את האש ומחכים. לא מזיזים את המחבת.', if: d => !d.oven }, { text: 'נדלק? מכבים, מכסים במכסה מתכת, ולא פותחים עד שהכול קר. אף פעם לא מים.', if: d => !d.oven },
    { text: 'מעשן או נדלק בתנור? מכבים, ולא פותחים את הדלת עד שהכול קר. אף פעם לא מים.', if: d => d.oven }, { text: 'לא נכבה מיד? יוצאים, סוגרים את הדלת ומתקשרים 102.' }] },
  // What happens in one kind of dish.
  { id: 'watery', name: 'המוקפץ מימי', mix: ['stirfry'], when: d => /מקפיצים/.test(d.text), fixes: [{ text: 'מוציאים את הירקות לצלחת, ומצמצמים את הרוטב לבד על אש גבוהה 2–3 דקות. מחזירים ומערבבים.', if: d => !d.creamy }, { text: 'כפית קורנפלור בכף מים קרים, ומרתיחים דקה.' }] },
  { id: 'panstuck', name: 'הביצים נדבקו למחבת', mix: ['eggpan'], when: d => /חבית|פריטטה/.test(d.title), fixes: [{ text: 'מכבים, מכסים ומחכים 5 דקות. האדים משחררים אותן.' }, { text: 'עוברים במרית דקה מסביב ומתחת. לא יוצא? מגישים מהמחבת, בפרוסות.' }] },
  { id: 'runny', name: 'למטה שחום ולמעלה נוזלי', mix: ['eggpan'], when: d => /חבית|פריטטה/.test(d.title), fixes: [{ text: 'מנמיכים לאש הכי נמוכה, מכסים, ובודקים כל 2 דקות.' }, { text: 'מחבת שמתאימה לתנור? 3 דקות מתחת לגריל.' }] },
  { id: 'whiteraw', name: 'החלבון עדיין נוזלי', mix: ['eggpan'], when: d => d.cracked, fixes: [{ text: 'מכסים, אש נמוכה, ובודקים אחרי 2 דקות. האדים מבשלים את החלבון מלמעלה.' }, { text: 'בלי מכסה? מזלפים כף מהרוטב החם על החלבון.' }] },
  { id: 'dryeggs', name: 'הביצים יבשות', mix: ['eggpan'], when: d => /מקושקש/.test(d.title), fixes: [{ text: 'מורידים מהאש מיד. הן ממשיכות להתבשל גם במחבת כבויה.' }, { text: 'מערבבים פנימה כפית שמן זית או עגבנייה קצוצה.' }] },
  { id: 'wetmiddle', name: 'האמצע עדיין רטוב', mix: ['pashtida'], when: d => d.oven, fixes: [{ text: 'מחזירים לתנור, 180°, לעוד 10–15 דקות. משחים? מכסים בנייר כסף.' }, { text: 'המרכז יציב ורק לח? מחכים 20 דקות. הוא מתייצב כשהוא מתקרר.' }, { text: 'נוזלים מהירקות למעלה? סופגים בנייר סופג, וממשיכים באפייה.', if: d => !d.has(/^אטריות/) }] },
  { id: 'crumble', name: 'הקציצות מתפרקות', mix: ['patties'], when: d => d.mix === 'patties' || (d.mixture && /קציצ/.test(`${d.title} ${d.text}`) && !d.frying), fixes: [
    { text: 'עוד לא בישלתם? 2 כפות פירורי לחם או קמח מצה, ו-20 דקות במקרר.' }, { text: 'אפשר גם 2 כפות קמח חומוס, ו-20 דקות במקרר.' }, { text: 'כבר בסיר? לא מערבבים, רק מנענעים אותו, וממשיכים על אש נמוכה.', if: d => d.wet },
    { text: 'כבר במחבת? לא נוגעים עד שהצד התחתון שחום, והופכים במרית רחבה.', if: shallow }, { text: 'ממשיכות להתפרק? מעבירים את השאר לתבנית, 200°, 20 דקות. בבשר ובדג בודקים שהמרכז מבושל.', if: shallow }] },
  { id: 'palevegetables', name: 'הירקות רכים ולא משחימים', mix: ['tray'], when: d => d.oven && d.has(/תפוח.*אדמה|בטט|גזר|בצל|קישוא|חציל|פלפל(?! שחור)|כרובית|ברוקולי|דלעת|פטריות|שומר|סלק|כריש|עגבני/) && !rice(d), fixes: [{ text: 'הבשר או הדג כבר מוכנים? מוציאים אותם קודם, ומכסים.', if: d => d.fish || d.meat }, { text: 'מפזרים לשתי תבניות, כדי שלא ישבו זה על זה. 220° לעוד 10 דקות.' }, { text: 'נוזלים בתחתית? שופכים אותם בזהירות וממשיכים.' }] },
  { id: 'breadfirst', name: 'הלחם משחים והגבינה לא נמסה', mix: ['toast'], when: d => d.has(/גבינה צהובה|מוצרלה/), fixes: [{ text: 'במחבת: אש הכי נמוכה, כף מים ליד הלחם, ומכסים דקה. האדים ממיסים את הגבינה.' }, { text: 'בתנור: מורידים מדף אחד, ומכסים בנייר כסף.' }, { text: 'לפעם הבאה: גבינה מגוררת נמסה מהר יותר מפרוסה עבה.' }] },
  { id: 'soggy', name: 'הלחם רטוב ורך', mix: ['toast'], fixes: [{ text: 'פותחים, סופגים את הנוזלים בנייר סופג, ומחזירים לחום בלי מכסה לעוד 2 דקות מכל צד.' }, { text: 'מניחים על רשת ולא על צלחת. על צלחת חמה הלחם מתרכך מהאדים.' }] },
  // An open toast has nothing to fall out of.
  { id: 'fallsapart', name: 'הכריך מתפרק', mix: ['toast'], when: d => !/תבנית/.test(d.text), fixes: [{ text: 'מוציאים קצת מהמילוי ומגישים אותו ליד. לוחצים בעדינות עם מרית, וממשיכים.' }, { text: 'מחכים דקה לפני שחותכים, וחותכים בסכין משוננת.' }] },
  { id: 'ptitimwet', name: 'הפתיתים דביקים או קשים', mix: ['ptitim'], when: d => d.has(/^פתיתים/), fixes: [{ text: 'קשים והמים נגמרו: רבע כוס מים רותחים, מכסים, ועוד 3 דקות על אש נמוכה.' }, { text: 'רטובים: מסירים את המכסה ל-2 דקות על אש נמוכה, מכבים ומחכים 5 דקות.' }, { text: 'דביקים: כף שמן זית, ומפרידים במזלג. לא בכף, כי היא מועכת.' }] },
  { id: 'coatfalls', name: 'הציפוי נופל', mix: ['schnitzel'], fixes: [{ text: 'עוד לא בישלתם? לוחצים את הציפוי בכף היד, ומחכים 10 דקות במקרר.' }, { text: 'כבר במחבת? לא מזיזים עד שהצד התחתון זהוב, והופכים פעם אחת בלבד, במרית.', if: d => !d.oven }, { text: 'כבר בתנור? לא נוגעים עד שהצד התחתון זהוב, והופכים פעם אחת בלבד, במרית.', if: d => d.oven }, { text: 'לפעם הבאה: מייבשים היטב לפני שמצפים. על משטח רטוב הציפוי מחליק.' }] },
  { id: 'brownraw', name: 'שחום מבחוץ ונא בפנים', mix: ['schnitzel'], when: d => !d.oven, fixes: [
    { text: `מעבירים לתנור, 180°, ל-8–10 דקות. ${SAFE}`, if: d => d.bird }, { text: `מעבירים לתנור, 180°, ל-5 דקות. ${FISH_DONE}`, if: d => d.fish }, { text: 'מעבירים לתנור, 180°, ל-8–10 דקות.', if: d => !d.bird && !d.fish },
    { text: 'בלי תנור: אש נמוכה, ועוד 2–3 דקות מכל צד. בלי מכסה, כדי שהציפוי יישאר פריך.' }, { text: 'את השאר מטגנים על אש נמוכה יותר. פירורים שנשרפו בשמן? מסננים אותו או מחליפים.' }] },
  { id: 'notcrisp', name: 'השניצל לא פריך', mix: ['schnitzel'], fixes: [{ text: 'תנור 220°, על רשת או על תבנית חמה, 4–5 דקות.' }, { text: 'במחבת: השמן צריך לבעבע כשהשניצל נכנס. פחות יחידות בכל סבב, כדי שלא יתקרר.', if: d => !d.oven }, { text: 'מניחים על רשת, לא זה על זה.' }] },
  { id: 'firstpancake', name: 'הראשון נדבק או נקרע', mix: ['pancake'], when: d => !d.oven && d.ways.has('pan'), fixes: [{ text: 'קורה כמעט תמיד. המחבת עוד לא חמה: מחכים דקה, מושחים טיפת שמן, ומנסים שוב.' }, { text: 'הופכים רק כשיש בועות מלמעלה והשוליים יבשים.', if: is('pancake') }, { text: 'הופכים רק כשהשוליים מתרוממים מהמחבת.', if: is('filled') }] },
  { id: 'pancakeraw', name: 'שחום מבחוץ ונוזלי בפנים', mix: ['pancake'], fixes: [{ text: 'מנמיכים את האש ומכסים את המחבת לדקה.' }, { text: 'את הבאים עושים קטנים יותר: 2 כפות בלילה לכל אחד.' }] },
  { id: 'batter', name: 'הבלילה סמיכה או דלילה מדי', mix: ['pancake'], when: d => !d.dough && !/קניידל/.test(d.title), fixes: [
    { text: 'סמיכה: עוד מהנוזל שבמתכון, כף בכל פעם, עד שהיא נוזלת לאט מהכף.' }, { text: 'דלילה: מחכים 5 דקות, היא מסמיכה לבד. עדיין דלילה? עוד כף מהקמח שבמתכון.', if: d => !d.has(/שיבולת/) }, { text: 'דלילה: מחכים 5 דקות, היא מסמיכה לבד. עדיין דלילה? עוד כף משיבולת השועל שבמתכון.', if: d => d.has(/שיבולת/) },
    { text: 'גושים קטנים זה בסדר. ערבוב נוסף יעשה את הפנקייק קשה.', if: is('pancake') }] },
  { id: 'wetcake', name: 'העוגה רטובה באמצע', mix: ['almondcake'], fixes: [{ text: 'קיסם יוצא עם פירורים לחים? היא מוכנה. עוגת שקדים נשארת לחה, ומתייצבת כשהיא מתקררת.' }, { text: 'יוצאת בלילה נוזלית? עוד 8–10 דקות, מכוסה בנייר כסף, ובודקים שוב.' }] },
  { id: 'cakebreaks', name: 'העוגה נשברת כשחותכים', mix: ['almondcake'], fixes: [{ text: 'מחכים שתתקרר לגמרי, ואז שעה במקרר. אין בה קמח, ולכן היא רכה כשהיא חמה.' }, { text: 'חותכים בסכין חדה, ומנגבים אותה בין פרוסה לפרוסה.' }, { text: 'כבר נשברה? מגישים בכוסות, עם פירות.' }] },
  // Only what has a bone waits for the bone.
  { id: 'ricedone', name: 'האורז מוכן והעוף לא', mix: ['ricepot'], when: d => d.bones && rice(d) && !d.oven, fixes: [{ text: 'מוציאים את האורז לקערה ומכסים. לעוף רבע כוס מים רותחים, מכסה ואש נמוכה. בודקים כל 5 דקות, עד שאין ורוד ליד העצם (במדחום: 74°).' }] },
  { id: 'drypasta', name: 'הפסטה נדבקה או יבשה', mix: ['pasta'], when: d => d.has(/פסטה|ספגטי|אטריות|נודלס|פנה|לזניה|מקרוני/), fixes: [{ text: 'חצי כוס ממי הבישול, או מים רותחים, וכף שמן זית. מערבבים על האש דקה.', if: d => !d.oven }, { text: 'רבע כוס מים רותחים מסביב, מכסים בנייר כסף, ועוד 10 דקות בתנור.', if: d => d.oven }] },
  { id: 'tough', name: 'הבשר עדיין קשה', mix: ['stew'], when: d => d.beef, fixes: [
    { text: 'מכסים, אש הכי נמוכה, עוד 20–30 דקות. בשר לבישול מתרכך רק עם הזמן.', if: d => !d.oven }, { text: 'הנוזל ירד? חצי כוס מים רותחים.', if: d => !d.oven }, { text: 'הירקות כבר רכים? מוציאים אותם בינתיים, ומחזירים בסוף.', if: d => !d.oven && d.has(/גזר|תפוח.*אדמה|קישוא|בטט|דלעת|פלפלים|חציל/) },
    { text: 'חצי כוס מים בתחתית, מכסים היטב בנייר כסף, ועוד חצי שעה ב-160°.', if: d => d.oven }] },

  // What must be cooked through.
  { id: 'raw', name: 'עדיין לא מוכן באמצע', when: d => !d.oven && (d.bird || d.fish) && !(d.frying && is('fried', 'breaded', 'sandwich')(d)), fixes: [
    { text: `ממשיכים לבשל, מכוסה, עוד 10 דקות, ובודקים את החתיכה העבה. ${SAFE}`, if: d => d.bird && (d.wet || d.kind === 'rice') }, { text: `מנמיכים את האש, מכסים, ומוסיפים שתי כפות מים. בודקים כל 3 דקות. ${SAFE}`, if: d => d.bird && !d.wet && d.kind !== 'rice' },
    { text: `${FISH_DONE} עוד לא? מכסים, אש נמוכה, ובודקים כל 2 דקות.`, if: d => d.fish }, { text: 'גם כבד אוכלים רק כשאין בו ורוד.', if: d => d.tender === 'הכבד' }, BONE, { text: 'חתיכה עבה? חותכים אותה לשתיים וממשיכים.', if: d => d.bird && !d.bones && !d.mince }] },
  { id: 'rawoven', name: 'עדיין לא מוכן באמצע', when: d => d.oven && (d.bird || d.fish), fixes: [
    { text: `מחזירים לתנור, 200°, ובודקים כל 5 דקות. ${SAFE}`, if: d => d.bird }, { text: `${FISH_DONE} עוד לא? מחזירים לתנור, ובודקים כל 3 דקות.`, if: d => d.fish }, BONE, { text: 'משחים מבחוץ? מכסים בנייר כסף.' }, { text: 'חתיכה עבה? חותכים אותה לשתיים וממשיכים.', if: d => d.bird && !d.bones }] },
  { id: 'friedraw', name: 'שחום מבחוץ ונא בפנים', when: d => d.frying && !d.oven && (!d.mix || d.bird || d.fish), fixes: [{ text: 'מנמיכים את האש, ומחכים דקה לפני הסבב הבא. שמן חם מדי שורף מבחוץ.' }, { text: 'את מה שכבר טוגן מסיימים בתנור, 180°, 5–8 דקות.' }, { text: FISH_DONE, if: d => d.fish }, { text: SAFE, if: d => d.bird }] },
  { id: 'fallsfry', name: 'מתפרק בשמן', when: d => d.frying && !d.oven && !d.mix, fixes: [{ text: 'עוצרים אחרי הראשון. כף קמח לתערובת, ועוד חצי שעה במקרר.' }, { text: 'אפשר גם כף קורנפלור במקום הקמח.' }, { text: 'מהדקים היטב, ולא נוגעים עד שהצד התחתון שחום.' }] },
  { id: 'oily', name: 'סופג הרבה שמן', when: d => d.frying && !d.oven && d.cups(/^שמן/) >= 0.5, fixes: [{ text: 'השמן צריך להיות בערך 175°: פירור שנופל בו מבעבע מיד.' }, { text: 'מעט בכל סבב, ומחכים דקה בין הסבבים.' }, { text: 'מוציאים לנייר סופג, בשכבה אחת.' }] },

  // Sauces, soups and what cooks in them.
  { id: 'split', name: 'הרוטב נפרד או התגבשן', when: d => d.creamy && !d.oven, fixes: [
    { text: 'מורידים מהאש מיד, וטורפים חזק.', if: d => !d.fish }, { text: 'מורידים מהאש מיד. מוציאים את הדג לצלחת, וטורפים את הרוטב.', if: d => d.fish }, { text: 'כפית קורנפלור בכף מים קרים, ומחממים בעדינות עד שמסמיך.' }, { text: 'כף או שתיים שמנת קרה, בטריפה, מחוץ לאש.', dairy: true, if: d => d.dairy }, { text: 'זה רק המראה. אפשר לאכול.' }] },
  { id: 'thin', name: 'יצא דליל מדי', when: d => d.kind === 'pasta' ? d.tomato || d.creamy : d.kind === 'soup' ? !d.bones : drink(d) ? d.ways.has('blender') : (d.wet && !(d.kind === 'stew' && !d.mix && d.has(/^קוסקוס/))) || puree(d), fixes: [
    { text: 'מוציאים קודם את הדג לצלחת. מבשלים את הרוטב לבד, בלי מכסה, 5–10 דקות, ומחזירים.', if: d => d.tender === 'הדג' && !d.creamy }, { text: 'מוציאים קודם את הכבד לצלחת, כי בבישול ארוך הוא מתקשה. מבשלים את הרוטב לבד, בלי מכסה, 5–10 דקות, ומחזירים.', if: d => d.tender === 'הכבד' && !d.creamy },
    { text: 'מגבירים את האש ומבשלים בלי מכסה עוד 5–10 דקות. טועמים בסוף, כי גם המלח מתרכז.', if: d => !d.tender && !d.creamy && !drink(d) && !puree(d) && !porridge(d) && !compote(d) },
    { text: 'מוציאים קודם את הדג לצלחת.', if: d => d.fish && d.creamy }, { text: 'כף קורנפלור לכל 2 כוסות רוטב, מומסת בשתי כפות מים קרים. מערבבים על אש נמוכה עד שמסמיך, בלי להרתיח חזק.', if: d => d.creamy && !drink(d) && !puree(d) },
    { text: 'כף קורנפלור לכל 2 כוסות רוטב, מומסת בשתי כפות מים קרים. מוסיפים ומרתיחים דקה.', if: d => !d.creamy && !drink(d) && !puree(d) && !porridge(d) && !compote(d) }, { text: 'טוחנים חלק מהירקות ומחזירים לסיר.', if: is('soup') },
    { text: 'מבשלים בלי מכסה עוד 10 דקות. הנוזל מסמיך עוד קצת כשהוא מתקרר.', if: compote }, { text: 'עוד 5 דקות על אש נמוכה, ומערבבים כל הזמן.', if: porridge }, { text: 'מחזירים לסיר, אש נמוכה, ומערבבים 2–3 דקות.', if: puree }, { text: 'עוד מהפרי או כמה קוביות קרח, וטוחנים שוב.', if: drink }] },
  { id: 'thick', name: 'יצא סמיך מדי', when: d => (drink(d) ? d.ways.has('blender') : (d.wet && !compote(d) && d.kind !== 'poached') || puree(d)), fixes: [{ text: 'מים רותחים, רבע כוס בכל פעם, ומערבבים. טועמים שוב מלח.', if: d => d.wet }, { text: 'מעט מים חמים, כף בכל פעם, ומערבבים.', if: puree }, { text: 'עוד מעט מהנוזל שבמתכון, וטוחנים שוב.', if: drink }] },
  { id: 'hard', name: 'העדשים או הקטניות עדיין קשות', when: d => d.has(new RegExp(`${legume.source}(?!.*(מבושל|קופס|שימור|מסונ))`)) && !d.has(/^קופס.*(חומוס|שעועית|עדשים)/) && !d.frying && !d.oven, fixes: [
    { text: 'עוד 15 דקות, מכוסה, ומים רותחים כדי שיכסו.', if: d => d.kind !== 'rice' }, { text: 'רבע כוס מים רותחים, מכסים, ועוד 10 דקות על אש נמוכה.', if: is('rice') }, { text: 'לימון, חומץ ועגבניות רק אחרי שהן רכות. חומצה עוצרת את הריכוך.', if: d => d.tomato || d.has(lemon) }, { text: 'עדיין קשות? קורט סודה לשתייה. יותר מזה נותן טעם של סבון.' }, { text: 'שעועית יבשה צריכה לרתוח ממש 10 דקות לפחות, ורק אחר כך אש נמוכה. חצי מבושלת היא עושה כאב בטן.', if: d => d.has(/^שעועית(?! ירוקה)(?!.*(מבושל|קופס|שימור|מסונ))/) }] },
  { id: 'rice', name: 'האורז רטוב או קשה', when: rice, fixes: [
    { text: 'רטוב: מסירים מכסה, אש נמוכה, 3–5 דקות. מכבים ומניחים מגבת מתחת למכסה.', if: d => !d.oven }, { text: 'קשה והמים נגמרו: רבע כוס מים רותחים, מכסה, עוד 5 דקות.', if: d => !d.oven },
    { text: 'רטוב: מסירים את הכיסוי, ועוד 5–10 דקות בתנור.', if: d => d.oven }, { text: 'קשה והמים נגמרו: רבע כוס מים רותחים, מכסים היטב, ועוד 10 דקות.', if: d => d.oven }] },
  { id: 'burnt', name: 'נשרף בתחתית', when: d => (d.wet && !compote(d) && d.kind !== 'poached' && !/לחץ/.test(d.text)) || (d.kind === 'rice' && !d.oven) || (drink(d) && d.has(/^חלב/) && d.ways.has('pot')), fixes: [
    { text: 'לא לערבב ולא לגרד. מעבירים את החלק העליון לסיר נקי, ומשאירים את השרוף.' }, { text: 'טועמים. אם יש טעם מעושן, מעט לימון או רסק עגבניות עוזר.', if: d => !porridge(d) && !drink(d) }, { text: 'ממשיכים על אש נמוכה יותר, עם מעט מים.', if: d => !drink(d) }] },
  { id: 'dry', name: 'הבשר יבש', when: d => d.meat && !d.mince && (d.oven ? d.bird || d.beef : d.has(/חזה|הודו|כבד|סטייק|סינטה|רצועות|עוף.*מאתמול/)), fixes: [
    { text: 'פורסים דק, נגד כיוון הסיבים, ומכסים ברוטב חם לכמה דקות.', if: d => !d.pieces && !d.bones && d.tender !== 'הכבד' }, { text: 'מערבבים עם הרוטב החם, מכבים את האש, ומכסים לכמה דקות.', if: d => d.pieces && !cold(d) && (d.wet || d.kind === 'pasta' || d.mix === 'stirfry') }, { text: 'יוצקים מעל את הנוזלים מהתבנית, ומכסים לכמה דקות.', if: d => d.bones }, { text: 'אין רוטב? שמן זית, לימון ומעט מים חמים.' }] },
  { id: 'dryfish', name: 'הדג יבש', when: d => d.fish && !d.mince, fixes: [{ text: 'מכבים את האש, ומכסים אותו ברוטב חם לכמה דקות.', if: d => d.wet || d.kind === 'pasta' }, { text: 'שמן זית ולימון מעל, כשהוא עוד חם.', if: d => !d.wet && d.kind !== 'pasta' }, { text: 'יבש מאוד? מפרקים לחתיכות, ומערבבים עם שמן זית, לימון ועשבים.' }] },
  { id: 'lumps', name: 'יש גושים', when: d => porridge(d) || puree(d) || (drink(d) && d.has(/קקאו|קורנפלור|פודינג/)) || (d.wet && d.has(starch) && d.custard) || (is('batter', 'dough', 'cheesecake', 'cream')(d) && d.custard) || (d.kind === 'batter' && d.has(starch)) || (is('filled', 'dumpling')(d) && !d.dough && d.has(/^קמח(?! מצה)/)), fixes: [
    { text: 'טורפים חזק במטרפה, או מעבירים במסננת.', if: d => !puree(d) && !(d.kind === 'batter' && !d.custard) }, { text: 'מועכים שוב כשזה חם, או מעבירים במסננת. לא בבלנדר, כי זה נעשה דביק.', if: puree }, { text: 'בבלילה של עוגה גושים קטנים זה בסדר. ערבוב נוסף יעשה אותה קשה.', if: is('batter') }] },

  // How it tastes.
  { id: 'salty', name: 'יצא מלוח מדי', when: d => salted(d) && (pot(d) || cold(d)), fixes: [
    { text: 'מוסיפים עוד מאותו דבר בלי מלח: ירקות, אורז, עגבניות או מים. זה הפתרון היחיד שבאמת מוריד מליחות.', if: d => pot(d) && !plain(d) }, { text: 'מוסיפים עוד מהמצרך העיקרי, בלי מלח. זה הפתרון היחיד שבאמת מוריד מליחות.', if: d => (!pot(d) || plain(d)) && !porridge(d) }, { text: 'מוסיפים מים רותחים, מעט בכל פעם, ומערבבים. נעשה דליל? מבשלים עוד כמה דקות.', if: porridge },
    { text: 'מעט חומץ או לימון וחצי כפית סוכר מסתירים מליחות קלה.', if: d => !puree(d) && !porridge(d) }, { text: 'שתי כפות יוגורט או שמנת מרככות את הטעם.', dairy: true, if: d => !(cold(d) && d.has(/טחינה|סויה|מיונז/)) }] },
  { id: 'saltybaked', name: 'יצא מלוח מדי', when: d => salted(d) && !pot(d) && !cold(d) && !(d.mix === 'pancake' && d.has(/^סוכר/)), fixes: [{ text: 'מגישים עם משהו בלי מלח: אורז, תפוחי אדמה או ירקות טריים.' }, { text: 'מעט לימון סחוט מסתיר מליחות קלה.' }] },
  { id: 'flatraw', name: 'אין לזה טעם', when: d => d.mixture, fixes: [
    { text: 'לא טועמים תערובת נאה. מטגנים ממנה כפית, וטועמים.', if: d => !is('dumpling')(d) }, { text: 'לא טועמים תערובת נאה. מבשלים ממנה כדור אחד, וטועמים.', if: is('dumpling') }, { text: 'חסר מלח? רבע כפית בכל פעם. יש מספיק? שום כתוש, עוד מהתבלין שבמתכון או מעט לימון.' },
    { text: 'כבר מבושל? קורט מלח ברוטב, וטועמים.', if: d => d.wet && d.kind !== 'poached' }, { text: 'כבר מוכן? מגישים עם לימון, או עם רוטב חריף או עשבים קצוצים.', if: d => !d.wet && !is('dumpling')(d) }] },
  { id: 'flat', name: 'אין לזה טעם', when: d => !d.mixture, fixes: [
    { text: 'לא טועמים כשהביצים עוד נאות. טועמים לפני שהן נכנסות, או כשהכול מבושל.', if: d => d.cracked || (d.has(EGG) && !cold(d) && !drink(d)) }, { text: 'קודם קורט מלח, וטועמים. ברוב המקרים זה העניין.' }, { text: 'אם יש מספיק מלח: מעט לימון או חומץ.', if: d => !puree(d) && !porridge(d) },
    { text: 'שום כתוש או תבלין שמחממים דקה בכף שמן, ורק אז מוסיפים.', if: d => !cold(d) && !porridge(d) && !d.sweet }, { text: 'שום כתוש, עשבים קצוצים או עוד מעט שמן זית.', if: d => is('salad', 'mash')(d) && !d.sweet }] },
  { id: 'spicy', name: 'חריף מדי', when: spiced, fixes: [
    { text: 'מוסיפים עוד מהבסיס: עגבניות, ירקות או קטניות.', if: pot }, { text: 'מוסיפים עוד מהמצרך העיקרי.', if: d => cold(d) }, { text: 'כפית דבש או סוכר מאזנת. קרם קוקוס או טחינה מרככים.', if: pot }, { text: 'כפית דבש או סוכר מאזנת.', if: cold },
    { text: 'מגישים עם טחינה ליד.', if: d => !pot(d) && !cold(d) }, { text: 'יוגורט או שמנת מרגיעים חריפות הכי טוב.', dairy: true }, { text: 'מגישים עם אורז או לחם, לא עם מים.' }] },
  { id: 'sour', name: 'חמוץ מדי', when: d => (d.tomato && (d.wet || d.kind === 'pasta')) || d.cups(lemon) >= 0.12 || compote(d), fixes: [
    { text: 'חצי כפית סוכר או דבש, טועמים, ומוסיפים רק אם צריך.' }, { text: 'כף שמן זית מרככת חמיצות.', if: d => !drink(d) && !compote(d) }, { text: 'קורט סודה לשתייה ברוטב עגבניות. יקציף רגע, וזה בסדר.', if: d => d.tomato && (d.wet || d.kind === 'pasta') }, { text: 'עוד מים וקרח.', if: is('drink') }] },
  { id: 'sweet', name: 'מתוק מדי', when: d => d.cups(sugar) >= 0.12 || compote(d), fixes: [{ text: 'מעט לימון וקורט מלח.', if: d => !drink(d) && !compote(d) }, { text: 'מעט לימון.', if: d => (drink(d) && !d.has(/^חלב|קקאו|קפה/)) || compote(d) }, { text: 'קורט מלח, או עוד מעט חלב.', if: d => drink(d) && d.has(/^חלב(?!ו)/) }, { text: 'עוד מים וקרח.', if: d => drink(d) && !d.has(/^חלב(?!ו)/) }] },
  { id: 'strong', name: 'חריף מאלכוהול', when: is('liqueur'), fixes: [{ text: 'מרתיחים חצי כוס מים עם חצי כוס סוכר, מצננים לגמרי ומוסיפים מעט בכל פעם.' }, { text: 'מגישים קר מאוד, על קרח.' }] },
  { id: 'saladwater', name: 'הסלט הוציא מים', when: d => (d.kind === 'salad' && d.has(/עגבני|מלפפו(?!.*חמוצ)|^כרוב|צנון/)) || (d.kind === 'mash' && !d.frying), fixes: [{ text: 'שופכים את הנוזל, ומתבלים שוב: מעט שמן, לימון ומלח.' }, { text: 'לפעם הבאה: ממליחים את הירקות, מחכים 15 דקות במסננת, ורק אז מערבבים.', if: is('salad') }, { text: 'לפעם הבאה: משאירים את החציל הקלוי חצי שעה במסננת לפני שמועכים.', if: is('mash') }] },
  { id: 'tahini', name: 'הטחינה התקשתה', when: d => d.has(/^טחינה/), fixes: [{ text: 'זה קורה באמצע הדרך. ממשיכים להוסיף מים קרים, כף בכל פעם, ולערבב, עד שהיא חלקה.' }] },
  { id: 'broken', name: 'התערובת נשברה ונפרדה', when: d => /מיונז|איקרה|איולי/.test(d.title) && d.cups(/^שמן/) >= 0.5, fixes: [{ text: 'קערה נקייה, וכפית מיץ לימון או מים. מקציפים, ומוסיפים את התערובת השבורה כפית אחרי כפית.' }, { text: 'סמיך שוב? ממשיכים עם השמן, בזילוף דק.' }] },

  // Dough and cakes.
  { id: 'norise', name: 'הבצק לא תופח', when: d => d.yeast, fixes: [
    { text: 'מעבירים למקום חמים, למשל תנור כבוי עם קערת מים רותחים, ומחכים עוד חצי שעה.' }, { text: 'שום תזוזה אחרי שעה וחצי? מערבבים שמרים חדשים, אותה כמות כמו במתכון, ב-3 כפות מים פושרים. עלו בועות אחרי 5 דקות? לשים פנימה, ומתפיחים מהתחלה.' }, { text: 'תפח יותר מדי ונפל? לוחצים את האוויר החוצה, מעצבים שוב, ומתפיחים פחות זמן.' }] },
  { id: 'sticky', name: 'הבצק נדבק', when: d => d.yeast || (d.has(/^קמח(?! מצה)/) && !d.has(/^(חמאה|מרגרינה)/) && /לשים|מרדדים/.test(d.text) && !/בלילה|יוצקים/.test(d.text)), fixes: [{ text: 'מחכים 10 דקות וממשיכים ללוש. הקמח סופח, והבצק נרגע.' }, { text: 'עדיין נדבק? כף קמח בכל פעם. או ידיים משומנות, בלי קמח נוסף.' }] },
  { id: 'crisp', name: 'הבצק מתפורר או נדבק', when: d => d.dough && !d.yeast && d.has(/^(חמאה|מרגרינה)/) && d.has(/^קמח/), fixes: [{ text: 'מתפורר: כפית מים קרים בכל פעם, ומהדקים ביד.' }, { text: 'רך ונדבק: חצי שעה במקרר, ומרדדים בין שני ניירות אפייה.' }, { text: 'נקרע? מטליאים בחתיכת בצק ולוחצים.' }] },
  { id: 'opens', name: 'נפתחים במים', when: d => d.dough && !d.oven, fixes: [{ text: 'עוד לא בישלתם? מרטיבים את השוליים באצבע, ולוחצים שוב במזלג.' }, { text: 'מנמיכים לבעבוע עדין, ומבשלים מעט בכל סבב.' }] },
  { id: 'kneidl', name: 'הקניידלך מתפרקים או קשים', when: d => /קניידל/.test(d.title), fixes: [{ text: 'מתפרקים: עוד 2 כפות קמח מצה, רבע שעה במקרר, ורק בעבוע עדין.' }, { text: 'קשים באמצע? עוד 10 דקות, מכוסה.' }] },
  { id: 'pizza', name: 'תחתית הפיצה רכה', fixes: [{ text: 'מחבת חמה, אש בינונית, 2 דקות עד שהתחתית פריכה.' }, { text: 'לפעם הבאה: פחות רוטב, ותבנית שהתחממה בתנור.' }] },
  { id: 'roll', name: 'הרולדה נסדקה', when: d => d.roll, fixes: [{ text: 'עוטפים היטב בניילון נצמד, שעה במקרר. רוב הסדקים נסגרים.' }, { text: 'אבקת סוכר או ציפוי שוקולד מסתירים את השאר.' }, { text: 'לפעם הבאה: דקה או שתיים פחות בתנור, ומגלגלים כשהיא חמה.' }] },
  { id: 'cheesecake', name: 'עוגת הגבינה רכה באמצע או נסדקה', when: d => d.cheesecake, fixes: [{ text: 'המרכז רוטט כמו ג׳לי? ככה צריך. היא מתייצבת במקרר, כמה שעות או לילה.' }, { text: 'נוזלי ממש? עוד 10 דקות בתנור.' }, { text: 'נסדקה? מכסים בשמנת חמוצה או בפירות.' }] },
  { id: 'notset', name: 'הקרם לא התייצב', when: d => !d.roll && !d.cheesecake && /מקררים|מקפיאים|מקרר|מקפיא/.test(d.text), fixes: [{ text: 'עוד כמה שעות במקרר, או שעה במקפיא. הוא מתייצב רק כשהוא קר לגמרי.' }, { text: 'עדיין רך? מגישים בכוסות, בכפית.' }] },
  // With no lift there is nothing to sink.
  { id: 'sunk', name: 'העוגה שקעה', when: d => d.oven && !d.roll && !d.yeast && d.has(/אבקת אפייה|סודה לשתייה|^חלבונים/), fixes: [{ text: 'בודקים בקיסם. אם הוא רטוב, מחזירים לתנור מיד לעוד 10 דקות, מכוסה. היא לא תעלה שוב, אבל תיאפה.' }, { text: 'אפויה אבל שקועה? ממלאים את הגומה בפירות או בקרם. לפעם הבאה: לא לפתוח את התנור בחצי השעה הראשונה.' }] },
  { id: 'brown', name: 'משחים מבחוץ ונא בפנים', when: d => d.oven && !d.sheets && !d.roll && !d.frying && !(d.kind === 'tray' && (d.bird || d.fish)), fixes: [{ text: 'מכסים ברפיון בנייר אפייה או בנייר כסף, מורידים 15 מעלות, וממשיכים. בודקים כל 5 דקות.' }] },
  { id: 'drycake', name: 'העוגה יבשה', when: d => d.oven && !d.roll && d.mix !== 'almondcake' && (d.sweet || d.cups(sugar) >= 0.12), fixes: [{ text: 'מבשלים חצי כוס מים עם חצי כוס סוכר עד שנמס, ומברישים על העוגה לאט, עד שהיא מפסיקה לספוג. גם על עוגה קרה.' }, { text: 'פורסים ומגישים עם פירות או עם רוטב שוקולד.' }] },
  { id: 'whites', name: 'החלבונים לא נקצפים', when: d => d.has(/^חלבונים/), fixes: [{ text: 'נכנס חלמון או שומן? אין תיקון. קערה נקייה ויבשה, וחלבונים חדשים. את הישנים שומרים לחביתה.' }, { text: 'ממשיכים במהירות גבוהה, ואת הסוכר מוסיפים לאט, כף אחרי כף.', if: d => d.has(/^סוכר/) }, { text: 'ממשיכים במהירות גבוהה, עוד כמה דקות.', if: d => !d.has(/^סוכר/) }] },
  { id: 'whipped', name: 'הקצפת גרגירית', when: d => d.has(/^שמנת (מתוקה|לקצפת|להקצפה)/) && /מקציפ|קצפת/.test(d.text), fixes: [{ text: 'מוסיפים שמנת נוזלית קרה, כף אחרי כף, במהירות נמוכה, עד שהיא שוב חלקה.' }, { text: 'כבר נפרדו גושי חמאה? מתחילים משמנת חדשה.' }] },
  { id: 'chocolate', name: 'השוקולד נעשה גושי', fixes: [{ text: 'נכנסו כמה טיפות מים. מוסיפים מים רותחים, כפית אחרי כפית, ומערבבים חזק עד שהוא חלק.' }, { text: 'עכשיו הוא מתאים לקרם, לבלילה או לרוטב. לציפוי ממיסים חדש.' }, { text: 'ריח שרוף? אין תיקון.' }] },
  { id: 'cookies', name: 'העוגיות רכות או קשות מדי', fixes: [{ text: 'רכות? מחכים 10 דקות. הן מתקשות כשהן מתקררות.' }, { text: 'עדיין רכות? עוד 2–3 דקות בתנור.' }, { text: 'קשות? לילה בקופסה סגורה, עם חצי תפוח או פרוסת לחם.' }] },
  { id: 'spreadout', name: 'העוגיות נשפכו והשתטחו', when: d => !/לשים|מרדדים|מגלגלים/.test(d.text) && d.has(/^(חמאה|מרגרינה)/), fixes: [{ text: 'את הסבב הבא מקררים חצי שעה במקרר לפני האפייה, ומניחים על תבנית קרה.' }, { text: 'עדיין נשפכות? כף קמח לבצק.' }] },
];

/** Food that must not wait outside. Bread, cookies and a plain cake may. */
const LEFT_OUT: Trouble = { id: 'leftout', name: 'האוכל נשאר בחוץ', fixes: [{ text: 'עד שעתיים: למקרר, בכלי נמוך. ביום חם, מעל 32°: עד שעה.' }, { text: 'עבר יותר זמן? זורקים, גם אם הריח טוב. חימום לא תמיד עוזר.' }] };
const spoils: When = d => {
  // What is inside a sandwich, a pancake or a drink decides, and not the bread or the glass.
  if (is('bread', 'cookies', 'pancake', 'sandwich', 'drink')(d) || d.mix === 'toast') return d.meat || d.fish || (d.mix === 'toast' && d.has(EGG)) || d.has(/טונה|סרדינים|מיונז|טופו|^גבינ|מוצרלה|בולגרית|קוטג|ריקוטה|יוגורט|^שמנת|^ביצים קשות/) || (d.kind === 'drink' && d.has(/^חלב(?!ו)/));
  if (is('batter', 'dough', 'liqueur')(d)) return d.rawEgg || d.has(/^(שמנת|גבינ)/);
  return d.meat || d.has(EGG) || d.has(/^(ביצים קשות|חלבונים|אורז|פסטה|ספגטי|אטריות|נודלס|פנה|פתיתים|קוסקוס|קינואה|בורגול|מיונז)|טונה|^גבינ|^שמנת|יוגורט|חלב(?!ו)|מוצרלה|בולגרית|פרמזן|קוטג|ריקוטה|מסקרפונה|ביצי דגים|טופו|גרגי?רי חומוס/) || d.has(legume) || d.fish;
};

/** What may happen in each kind of dish, the likeliest first. Each has its own condition as well. */
const LIKELY: Record<Kind, string> = {
  stew: 'whiteraw tough raw hard split thin crumble salty sour flatraw spicy sweet flat dryfish dry burnt rice thick lumps', soup: 'hard split thin salty raw flat spicy sour thick burnt',
  pan: 'whiteraw panstuck runny watery raw dry salty split sweet spicy flat thin sour rice', tray: 'rawoven tough rice dry dryfish palevegetables saltybaked spicy flat brown', rice: 'rice hard raw salty burnt spicy sour flat dry', pasta: 'drypasta split thin raw salty flat sour spicy dry dryfish',
  eggs: 'thin salty saltybaked sour flat spicy', fried: 'raw rawoven friedraw fallsfry crumble oily flatraw saltybaked thin spicy sour burnt', poached: 'crumble flatraw raw salty sweet', pie: 'wetmiddle brown flatraw saltybaked spicy', dumpling: 'raw kneidl batter lumps flatraw salty', porridge: 'lumps thick burnt thin salty flat',
  salad: 'saladwater raw oily salty sour tahini spicy sweet flat hard dry rice', mash: 'saladwater oily salty sour flat spicy', spread: 'broken tahini hard salty sour spicy sweet flat', bread: 'norise sticky brown', pizza: 'pizza norise sticky saltybaked', sandwich: 'norise sticky friedraw oily spicy saltybaked raw', filled: 'opens firstpancake batter sticky lumps',
  batter: 'friedraw oily sunk brown drycake whites chocolate lumps', dough: 'friedraw oily norise crisp sticky whites brown chocolate lumps', cookies: 'crisp cookies spreadout sticky whites brown', cheesecake: 'cheesecake crisp notset whites whipped brown chocolate lumps', cream: 'friedraw oily roll sunk notset whites whipped chocolate drycake',
  compote: 'thin sweet sour', liqueur: 'sweet strong whites chocolate', other: 'raw rawoven salty saltybaked sour sweet flat', breaded: 'coatfalls brownraw rawoven notcrisp saltybaked spicy', burger: 'raw crumble flatraw saltybaked', pancake: 'firstpancake pancakeraw batter', quiche: 'wetmiddle crisp flatraw saltybaked brown', baked: 'drypasta rawoven brown saltybaked', puree: 'lumps thick thin salty flat', drink: 'sweet sour thick thin lumps burnt',
};
/** With what is written for them alone, and what is named here, those that are eaten in the hand or from the pan have enough. */
const ALONE: Record<string, string> = { toast: 'raw saltybaked spicy', schnitzel: 'rawoven saltybaked spicy', pancake: 'saltybaked' };
/** A list that is longer is not read in the middle of cooking. */
const MOST = 7;

/** Chocolate seizes from a few drops. In a pot with half a cup of water it cannot. */
const seizes = (r: Recipe) => {
  const all = r.parts.flatMap(p => p.ingredients), choc = all.filter(i => /^שוקולד(?! צ׳יפס)/.test(i.name)), wet = all.filter(i => /^(מים|חלב(?!ו)|שמנת|יין|קוניאק|רום|ברנדי|קפה|אספרסו|מיץ)/.test(i.name)), used = (list: Ingredient[], text: string) => list.some(i => text.includes(`{${i.id}`));
  return r.steps.some(s => /ממיסים|להמיס|נמס|אש נמוכה|מיקרוגל|במיקרו|אדים/.test(`${s.verb} ${s.detailed ?? s.short}`) && used(choc, s.short) && !used(wet, s.short));
};

/** "עוגיות ללא גלוטן" and "קציצות לפסח" are saved without flour, whoever asks. */
const promised = (title: string): DietId[] => [...(/(?:ללא|בלי) גלוטן/.test(title) ? ['gluten' as const] : []), ...(/לפסח/.test(title) ? ['chametz' as const] : [])];

/** `diets`: what somebody here does not eat. Advice to add it is not given, unless it is in the dish already. */
export function troublesFor(recipe: Recipe, diets: readonly DietId[] = [], foods: readonly string[] = []): Trouble[] {
  const d = factsOf(recipe), inside = containsOf(recipe), out = [...diets, ...promised(recipe.title)].filter(x => !inside.has(x)), { mix } = d;
  const likely = (mix && ALONE[mix] !== undefined ? ALONE[mix] : LIKELY[d.kind]).split(' ');
  const fits = (t: Trouble) => (t.when?.(d) ?? true) && (t.id !== 'chocolate' || seizes(recipe));
  const own = TROUBLES.filter(t => mix && t.mix?.includes(mix) && fits(t)), rest = likely.flatMap(id => TROUBLES.filter(t => t.id === id && !(mix && t.mix) && fits(t)));
  // Whoever has burning oil has no time to look for it.
  const urgent = mix ? [] : TROUBLES.filter(t => t.id === 'fire' && fits(t)), last = spoils(d) ? [LEFT_OUT] : [];
  // Many do not eat fish with milk, so it is not for the app to put them together.
  const noMilk = d.meat || (inside.has('fish') && !d.dairy);
  const allowed = (f: Fix) => (f.if?.(d) ?? true) && !(noMilk && f.dairy) && !breaksDiet(f.text, out) && !foods.some(w => mentions(f.text, w));
  const useful = (list: Trouble[]) => list.map(t => ({ ...t, fixes: t.fixes.filter(allowed).map(f => (f.dairy && !d.dairy ? { ...f, text: `${f.text} זה הופך את המנה לחלבית.` } : f)) })).filter(t => t.fixes.length);
  return [...useful([...urgent, ...own, ...rest]).slice(0, MOST - last.length), ...last];
}
