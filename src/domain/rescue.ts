import type { CategoryId } from '../theme/categories';
import type { Recipe } from './recipe';
import { breaksDiet, containsOf, isMeat, kindOf, type DietId } from './diet';
import { itemsOf, mentions } from './search';
import { readMix } from './mix/mix';

interface Fix { text: string; /** Brings milk, so it is not for a dish with meat. */ dairy?: true }
export interface Trouble { id: string; name: string; in: CategoryId[]; /** Only in improvised dishes of these templates. */ mix?: string[]; fixes: Fix[] }

const POT: CategoryId[] = ['meat', 'soups', 'sides', 'fish', 'spreads', 'dairy', 'salads'];
const OVEN: CategoryId[] = ['cakes', 'breads'];

/** What to do now, while it is still on the stove. The first fix is the one to try first. */
const TROUBLES: Trouble[] = [
  { id: 'salty', name: 'יצא מלוח מדי', in: POT, fixes: [
    { text: 'מוסיפים עוד מאותו דבר בלי מלח: ירקות, אורז, עגבניות או מים. זה הפתרון היחיד שבאמת מוריד מליחות.' },
    { text: 'מעט חומץ או לימון וחצי כפית סוכר מסתירים מליחות קלה.' }, { text: 'שתי כפות יוגורט או שמנת מרככות את הטעם.', dairy: true }] },
  { id: 'thin', name: 'הרוטב דליל', in: POT, fixes: [
    { text: 'מגבירים את האש ומבשלים בלי מכסה עוד 5–10 דקות. טועמים בסוף, כי גם המלח מתרכז.' },
    { text: 'כף קורנפלור בשתי כפות מים קרים. מערבבים, מוסיפים לסיר ומרתיחים דקה.' }, { text: 'במרק: טוחנים חלק מהירקות ומחזירים לסיר.' }] },
  { id: 'thick', name: 'סמיך מדי', in: POT, fixes: [{ text: 'מים רותחים, רבע כוס בכל פעם, ומערבבים. טועמים שוב מלח.' }] },
  { id: 'spicy', name: 'חריף מדי', in: POT, fixes: [
    { text: 'מוסיפים עוד מהבסיס: עגבניות, ירקות או קטניות.' }, { text: 'כפית דבש או סוכר מאזנת. קרם קוקוס או טחינה מרככים.' }, { text: 'יוגורט או שמנת מרגיעים חריפות הכי טוב.', dairy: true }, { text: 'מגישים עם אורז או לחם, לא עם מים.' }] },
  { id: 'sour', name: 'חמוץ מדי', in: POT, fixes: [{ text: 'חצי כפית סוכר או דבש, טועמים, ומוסיפים רק אם צריך.' }, { text: 'קורט סודה לשתייה ברוטב עגבניות. יקציף רגע, וזה בסדר.' }] },
  { id: 'flat', name: 'אין לזה טעם', in: POT, fixes: [{ text: 'קודם קורט מלח, וטועמים. ברוב המקרים זה העניין.' }, { text: 'אם יש מספיק מלח: מעט לימון או חומץ.' }, { text: 'שום כתוש או תבלין שמחממים דקה בכף שמן, ורק אז מוסיפים.' }] },
  { id: 'burnt', name: 'נשרף בתחתית', in: POT, fixes: [{ text: 'לא לערבב ולא לגרד. מעבירים את החלק העליון לסיר נקי, ומשאירים את השרוף.' }, { text: 'טועמים. אם יש טעם מעושן, מעט לימון או רסק עגבניות עוזר.' }, { text: 'ממשיכים על אש נמוכה יותר, עם מעט מים.' }] },
  { id: 'dry', name: 'הבשר או הדג יבש', in: ['meat', 'fish'], fixes: [{ text: 'פורסים דק, נגד כיוון הסיבים, ומכסים ברוטב חם לכמה דקות.' }, { text: 'אין רוטב? שמן זית, לימון ומעט ממי הבישול.' }] },
  { id: 'raw', name: 'עדיין לא מוכן באמצע', in: ['meat', 'fish'], fixes: [{ text: 'מנמיכים את האש, מכסים, ומוסיפים שתי כפות מים. בודקים כל 3 דקות. עוף, הודו ובשר טחון אוכלים רק כשאין ורוד במרכז.' }, { text: 'חתיכה עבה? חותכים אותה לשתיים וממשיכים.' }] },
  { id: 'rawoven', name: 'עדיין לא מוכן באמצע', in: ['meat', 'fish'], fixes: [{ text: 'מחזירים לתנור, 200°, ובודקים כל 5 דקות. עוף, הודו ובשר טחון אוכלים רק כשאין ורוד במרכז.' }, { text: 'משחים מבחוץ? מכסים בנייר כסף.' }, { text: 'חתיכה עבה? חותכים אותה לשתיים וממשיכים.' }] },
  { id: 'rice', name: 'האורז רטוב או קשה', in: [...POT, 'fish'], fixes: [{ text: 'רטוב: מסירים מכסה, אש נמוכה, 3–5 דקות. מכבים ומניחים מגבת מתחת למכסה.' }, { text: 'קשה והמים נגמרו: רבע כוס מים רותחים, מכסה, עוד 5 דקות.' }] },
  { id: 'sticky', name: 'הבצק נדבק', in: ['breads'], fixes: [{ text: 'מחכים 10 דקות וממשיכים ללוש. הקמח סופח, והבצק נרגע.' }, { text: 'עדיין נדבק? כף קמח בכל פעם. או ידיים משומנות, בלי קמח נוסף.' }] },
  { id: 'norise', name: 'הבצק לא תופח', in: ['breads'], fixes: [{ text: 'מעבירים למקום חמים, למשל תנור כבוי עם קערת מים רותחים, ומחכים עוד חצי שעה.' }, { text: 'שום תזוזה אחרי שעה? השמרים לא פעילים. מערבבים כפית שמרים חדשים במעט מים פושרים, ולשים פנימה.' }] },
  { id: 'brown', name: 'משחים מבחוץ ונא בפנים', in: OVEN, fixes: [{ text: 'מכסים ברפיון בנייר אפייה או בנייר כסף, מורידים 15 מעלות, וממשיכים. בודקים כל 5 דקות.' }] },
  { id: 'sunk', name: 'העוגה שקעה', in: ['cakes'], fixes: [{ text: 'בודקים בקיסם. אם הוא רטוב, מחזירים לתנור מיד לעוד 10 דקות, מכוסה.' }, { text: 'אפויה אבל שקועה? ממלאים את הגומה בקצפת, בפירות או בקרם. לפעם הבאה: לא לפתוח את התנור בחצי השעה הראשונה.' }] },
  { id: 'drycake', name: 'העוגה יבשה', in: ['cakes'], fixes: [{ text: 'מבשלים חצי כוס מים עם חצי כוס סוכר עד שנמס, ומברישים על העוגה כשהיא חמה.' }, { text: 'פורסים ומגישים עם פירות או עם רוטב שוקולד.' }] },
  { id: 'lumps', name: 'יש גושים', in: ['cakes', 'drinks', 'spreads', 'dairy'], fixes: [{ text: 'ברוטב או במשקה: מטרפה, או מסננת.' }, { text: 'בבלילה של עוגה גושים קטנים זה בסדר. ערבוב נוסף יעשה אותה קשה.' }] },
  { id: 'sweet', name: 'מתוק מדי', in: ['drinks', 'spreads'], fixes: [{ text: 'מעט לימון וקורט מלח. במשקה, גם מים וקרח.' }] },
  { id: 'tahini', name: 'הטחינה התקשתה', in: ['spreads', 'salads'], fixes: [{ text: 'זה קורה באמצע הדרך. ממשיכים להוסיף מים קרים, כף בכל פעם, ולערבב, עד שהיא חלקה.' }] },
  // What happens in one kind of dish.
  { id: 'tough', name: 'הבשר עדיין קשה', in: [], mix: ['stew'], fixes: [{ text: 'מכסים, אש הכי נמוכה, עוד 20–30 דקות. בשר לבישול מתרכך רק עם הזמן.' }, { text: 'הנוזל ירד? חצי כוס מים רותחים.' }, { text: 'הירקות כבר רכים? מוציאים אותם בינתיים, ומחזירים בסוף.' }] },
  { id: 'watery', name: 'המוקפץ מימי', in: [], mix: ['stirfry'], fixes: [{ text: 'מוציאים את הירקות לצלחת, ומצמצמים את הרוטב לבד על אש גבוהה 2–3 דקות. מחזירים ומערבבים.' }, { text: 'עדיין דליל? כפית קורנפלור בכף מים קרים, ומרתיחים דקה.' }] },
  { id: 'panstuck', name: 'הביצים נדבקו למחבת', in: [], mix: ['eggpan'], fixes: [{ text: 'מכבים, מכסים ומחכים 5 דקות. האדים משחררים אותן.' }, { text: 'עוברים במרית דקה מסביב ומתחת. לא יוצא? מגישים מהמחבת, בפרוסות.' }] },
  { id: 'runny', name: 'למטה שחום ולמעלה נוזלי', in: [], mix: ['eggpan'], fixes: [{ text: 'מנמיכים לאש הכי נמוכה, מכסים, ובודקים כל 2 דקות.' }, { text: 'מחבת שמתאימה לתנור? 3 דקות מתחת לגריל.' }] },
  { id: 'wetmiddle', name: 'הפשטידה רטובה באמצע', in: [], mix: ['pashtida'], fixes: [{ text: 'מחזירים לתנור, 180°, לעוד 10–15 דקות. משחימה? מכסים בנייר כסף.' }, { text: 'המרכז יציב ורק לח? מחכים 20 דקות. היא מתייצבת כשהיא מתקררת.' }, { text: 'נוזלים מהירקות למעלה? סופגים בנייר סופג וממשיכים לאפות.' }] },
  { id: 'crumble', name: 'הקציצות מתפרקות', in: [], mix: ['patties'], fixes: [{ text: 'עוד לא בישלתם? 2 כפות פירורי לחם או קמח מצה, ו-20 דקות במקרר.' }, { text: 'אפשר גם 2 כפות קמח חומוס, ו-20 דקות במקרר.' }, { text: 'כבר במחבת? לא נוגעים עד שהצד התחתון שחום, והופכים במרית רחבה.' }, { text: 'ממשיכות להתפרק? מעבירים את השאר לתבנית, 200°, 20 דקות. בבשר ובדג בודקים שהמרכז מבושל.' }] },
  { id: 'ricedone', name: 'האורז מוכן והעוף לא', in: [], mix: ['ricepot'], fixes: [{ text: 'מוציאים את האורז לקערה ומכסים. לעוף רבע כוס מים רותחים, מכסה ואש נמוכה. בודקים כל 5 דקות, עד שאין ורוד ליד העצם.' }] },
  { id: 'drypasta', name: 'הפסטה נדבקה או יבשה', in: [], mix: ['pasta'], fixes: [{ text: 'חצי כוס ממי הבישול, או מים רותחים, וכף שמן זית. מערבבים על האש דקה.' }] },
  { id: 'palevegetables', name: 'הירקות רכים ולא משחימים', in: [], mix: ['tray'], fixes: [{ text: 'הדג או העוף כבר מוכנים? מוציאים אותם קודם, ומכסים.' }, { text: 'מפזרים לשתי תבניות, כדי שלא ישבו זה על זה. 220° לעוד 10 דקות.' }, { text: 'נוזלים בתחתית? שופכים אותם בזהירות וממשיכים.' }] },
  { id: 'saltybaked', name: 'יצא מלוח מדי', in: [], mix: ['tray', 'pashtida', 'eggpan', 'patties', 'toast', 'schnitzel', 'pancake'], fixes: [{ text: 'מגישים עם משהו בלי מלח: אורז, תפוחי אדמה או ירקות טריים.' }, { text: 'מעט לימון סחוט מסתיר מליחות קלה.' }] },
  { id: 'flatraw', name: 'אין לזה טעם', in: [], mix: ['patties', 'pashtida'], fixes: [{ text: 'לא טועמים תערובת נאה. מטגנים ממנה כפית, וטועמים.' }, { text: 'חסר מלח? רבע כפית בכל פעם. יש מספיק? שום כתוש, עוד מהתבלין שבמתכון או מעט לימון.' }, { text: 'כבר מוכן? מגישים עם לימון, או עם רוטב חריף או עשבים קצוצים.' }] },
  { id: 'breadfirst', name: 'הלחם משחים והגבינה לא נמסה', in: [], mix: ['toast'], fixes: [{ text: 'במחבת: אש הכי נמוכה, כף מים ליד הלחם, ומכסים דקה. האדים ממיסים את הגבינה.' }, { text: 'בתנור: מורידים מדף אחד, ומכסים בנייר כסף.' }, { text: 'לפעם הבאה: גבינה מגוררת נמסה מהר יותר מפרוסה עבה.' }] },
  { id: 'soggy', name: 'הלחם רטוב ורך', in: [], mix: ['toast'], fixes: [{ text: 'פותחים, סופגים את הנוזלים בנייר סופג, ומחזירים לחום בלי מכסה לעוד 2 דקות מכל צד.' }, { text: 'מניחים על רשת ולא על צלחת. על צלחת חמה הלחם מתרכך מהאדים.' }] },
  { id: 'fallsapart', name: 'הכריך מתפרק', in: [], mix: ['toast'], fixes: [{ text: 'מוציאים קצת מהמילוי ומגישים אותו ליד. לוחצים בעדינות עם מרית, וממשיכים.' }, { text: 'מחכים דקה לפני שחותכים, וחותכים בסכין משוננת.' }] },
  { id: 'ptitimwet', name: 'הפתיתים דביקים או קשים', in: [], mix: ['ptitim'], fixes: [{ text: 'קשים והמים נגמרו: רבע כוס מים רותחים, מכסים, ועוד 3 דקות על אש נמוכה.' }, { text: 'רטובים: מסירים את המכסה ל-2 דקות על אש נמוכה, מכבים ומחכים 5 דקות.' }, { text: 'דביקים: כף שמן זית, ומפרידים במזלג. לא בכף, כי היא מועכת.' }] },
  { id: 'coatfalls', name: 'הציפוי נופל', in: [], mix: ['schnitzel'], fixes: [{ text: 'עוד לא טיגנתם? לוחצים את הציפוי בכף היד, ומחכים 10 דקות במקרר.' }, { text: 'כבר במחבת? לא מזיזים עד שהצד התחתון זהוב, והופכים פעם אחת בלבד, במרית.' }, { text: 'לפעם הבאה: מייבשים היטב לפני שמצפים. על משטח רטוב הציפוי מחליק.' }] },
  { id: 'brownraw', name: 'שחום מבחוץ ונא בפנים', in: [], mix: ['schnitzel'], fixes: [{ text: 'מעבירים לתנור, 180°, ל-8–10 דקות. עוף אוכלים רק כשאין ורוד במרכז, ודג כשהוא אטום.' }, { text: 'בלי תנור: אש נמוכה, ועוד 2–3 דקות מכל צד. בלי מכסה, כדי שהציפוי יישאר פריך.' }, { text: 'את השאר מטגנים על אש נמוכה יותר. פירורים שנשרפו בשמן? מסננים אותו או מחליפים.' }] },
  { id: 'notcrisp', name: 'השניצל לא פריך', in: [], mix: ['schnitzel'], fixes: [{ text: 'תנור 220°, על רשת או על תבנית חמה, 4–5 דקות.' }, { text: 'במחבת: השמן צריך לבעבע כשהשניצל נכנס. פחות יחידות בכל סבב, כדי שלא יתקרר.' }, { text: 'מניחים על רשת, לא זה על זה.' }] },
  { id: 'firstpancake', name: 'הראשון נדבק או נקרע', in: [], mix: ['pancake'], fixes: [{ text: 'קורה כמעט תמיד. המחבת עוד לא חמה: מחכים דקה, מושחים טיפת שמן, ומנסים שוב.' }, { text: 'הופכים רק כשיש בועות מלמעלה והשוליים יבשים.' }] },
  { id: 'pancakeraw', name: 'שחום מבחוץ ונוזלי בפנים', in: [], mix: ['pancake'], fixes: [{ text: 'מנמיכים את האש ומכסים את המחבת לדקה.' }, { text: 'את הבאים עושים קטנים יותר: 2 כפות בלילה לכל אחד.' }] },
  { id: 'batter', name: 'הבלילה סמיכה או דלילה מדי', in: [], mix: ['pancake'], fixes: [{ text: 'סמיכה: עוד מהנוזל שבמתכון, כף בכל פעם, עד שהיא נוזלת לאט מהכף.' }, { text: 'דלילה: מחכים 5 דקות, היא מסמיכה לבד. עדיין דלילה? עוד כף מהקמח או משיבולת השועל שבמתכון.' }, { text: 'גושים קטנים זה בסדר. ערבוב נוסף יעשה את הפנקייק קשה.' }] },
  { id: 'wetcake', name: 'העוגה רטובה באמצע', in: [], mix: ['almondcake'], fixes: [{ text: 'קיסם יוצא עם פירורים לחים? היא מוכנה. עוגת שקדים נשארת לחה, ומתייצבת כשהיא מתקררת.' }, { text: 'יוצאת בלילה נוזלית? עוד 8–10 דקות, מכוסה בנייר כסף, ובודקים שוב.' }] },
  { id: 'cakebreaks', name: 'העוגה נשברת כשחותכים', in: [], mix: ['almondcake'], fixes: [{ text: 'מחכים שתתקרר לגמרי, ואז שעה במקרר. אין בה קמח, ולכן היא רכה כשהיא חמה.' }, { text: 'חותכים בסכין חדה, ומנגבים אותה בין פרוסה לפרוסה.' }, { text: 'כבר נשברה? מגישים בכוסות, עם פירות.' }] },
];

/** General troubles that do not fit a template, although they fit its category: a salad does not burn. */
const NOT_IN: Record<string, string[]> = { salty: ['tray', 'pashtida', 'eggpan', 'patties'], flat: ['patties', 'pashtida'], lumps: ['tray', 'eggpan', 'pashtida', 'patties', 'salad', 'ricepot', 'stirfry', 'stew', 'ptitim', 'almondcake'], burnt: ['salad', 'pashtida', 'tray', 'cake'], thin: ['salad', 'pashtida', 'tray', 'eggpan', 'ricepot', 'stirfry', 'ptitim'], thick: ['salad', 'pashtida', 'tray', 'eggpan', 'ricepot', 'patties', 'ptitim'] };
/** Eaten in the hand or from the pan, with no pot and no sauce: only what is written for them, and what is named here. */
const ALONE: Record<string, string[]> = { toast: ['raw'], schnitzel: ['rawoven'], pancake: [] };

/** Whether it is there to go wrong. */
function happens(t: Trouble, recipe: Recipe, mix: string | undefined): boolean {
  const { meat } = kindOf(recipe), items = itemsOf(recipe), names = recipe.parts.flatMap(p => p.ingredients.map(i => i.name));
  // What goes into a sandwich is cooked in a pan, also when the sandwich goes into the oven.
  const oven = /^(אופים|צולים)/.test(recipe.scaling[0]!.setup) && mix !== 'toast';
  switch (t.id) {
    case 'raw': return !oven;
    case 'rawoven': return oven;
    case 'rice': return items.has('rice');
    case 'tahini': return items.has('tahini');
    // Only what has a bone waits for the bone.
    case 'ricedone': return items.has('chickenparts');
    case 'tough': return items.has('beef');
    case 'thin': case 'thick': return mix !== 'patties' || recipe.parts.some(p => p.name?.includes('רוטב'));
    case 'palevegetables': return true;
    case 'brownraw': return !oven;
    case 'breadfirst': return items.has('yellowcheese') || items.has('mozzarella');
    // An open toast has nothing to fall out of.
    case 'fallsapart': return !/^אופים/.test(recipe.scaling[0]!.setup);
    case 'saltybaked': return mix !== 'pancake' || recipe.category !== 'cakes';
    case 'dry': return !mix || meat || names.some(n => breaksDiet(n, ['fish']));
    default: return true;
  }
}

/** `diets`: what somebody here does not eat. Advice to add it is not given, unless it is in the dish already. */
export function troublesFor(recipe: Recipe, diets: readonly DietId[] = [], foods: readonly string[] = []): Trouble[] {
  const { meat, dairy } = kindOf(recipe), mix = readMix(recipe.id)?.template.id, inside = containsOf(recipe), out = diets.filter(d => !inside.has(d));
  // Whoever put raw meat or fish into a salad or a stir-fry has to know that it is done. Tuna from a tin is ready.
  const isRaw = recipe.parts.some(p => p.ingredients.some(i => (isMeat(i.name) || breaksDiet(i.name, ['fish'])) && !/טונה|מבושל|מאתמול/.test(i.name)));
  const raw = (t: Trouble) => t.id.startsWith('raw') && Boolean(mix) && isRaw;
  return TROUBLES.filter(t => (t.mix ? Boolean(mix && t.mix.includes(mix)) : ((t.in.includes(recipe.category) && !(mix && t.id.startsWith('raw') && !isRaw)) || raw(t)) && !(mix && (NOT_IN[t.id]?.includes(mix) || (ALONE[mix] && !ALONE[mix].includes(t.id))))) && happens(t, recipe, mix))
    .sort((a, b) => Number(Boolean(b.mix)) - Number(Boolean(a.mix)))
    .map(t => ({ ...t, fixes: t.fixes.filter(f => !(meat && f.dairy) && !breaksDiet(f.text, out) && !foods.some(w => mentions(f.text, w))).map(f => (f.dairy && !dairy ? { ...f, text: `${f.text} זה הופך את המנה לחלבית.` } : f)) }))
    .filter(t => t.fixes.length);
}
