import type { CategoryId } from '../theme/categories';
import type { Recipe } from './recipe';
import { containsOf, kindOf } from './diet';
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
  { id: 'rice', name: 'האורז רטוב או קשה', in: ['sides', 'meat'], fixes: [{ text: 'רטוב: מסירים מכסה, אש נמוכה, 3–5 דקות. מכבים ומניחים מגבת מתחת למכסה.' }, { text: 'קשה והמים נגמרו: רבע כוס מים רותחים, מכסה, עוד 5 דקות.' }] },
  { id: 'sticky', name: 'הבצק נדבק', in: ['breads'], fixes: [{ text: 'מחכים 10 דקות וממשיכים ללוש. הקמח סופח, והבצק נרגע.' }, { text: 'עדיין נדבק? כף קמח בכל פעם. או ידיים משומנות, בלי קמח נוסף.' }] },
  { id: 'norise', name: 'הבצק לא תופח', in: ['breads'], fixes: [{ text: 'מעבירים למקום חמים, למשל תנור כבוי עם קערת מים רותחים, ומחכים עוד חצי שעה.' }, { text: 'שום תזוזה אחרי שעה? השמרים לא פעילים. מערבבים כפית שמרים חדשים במעט מים פושרים, ולשים פנימה.' }] },
  { id: 'brown', name: 'משחים מבחוץ ונא בפנים', in: OVEN, fixes: [{ text: 'מכסים ברפיון בנייר אפייה או בנייר כסף, מורידים 15 מעלות, וממשיכים. בודקים כל 5 דקות.' }] },
  { id: 'sunk', name: 'העוגה שקעה', in: ['cakes'], fixes: [{ text: 'בודקים בקיסם. אם הוא רטוב, מחזירים לתנור מיד לעוד 10 דקות, מכוסה.' }, { text: 'אפויה אבל שקועה? ממלאים את הגומה בקצפת, בפירות או בקרם. לפעם הבאה: לא לפתוח את התנור בחצי השעה הראשונה.' }] },
  { id: 'drycake', name: 'העוגה יבשה', in: ['cakes'], fixes: [{ text: 'מבשלים חצי כוס מים עם חצי כוס סוכר עד שנמס, ומברישים על העוגה כשהיא חמה.' }, { text: 'פורסים ומגישים עם פירות או עם רוטב שוקולד.' }] },
  { id: 'lumps', name: 'יש גושים', in: ['cakes', 'drinks', 'spreads', 'dairy'], fixes: [{ text: 'ברוטב או במשקה: מטרפה, או מסננת.' }, { text: 'בבלילה של עוגה גושים קטנים זה בסדר. ערבוב נוסף יעשה אותה קשה.' }] },
  { id: 'sweet', name: 'מתוק מדי', in: ['drinks', 'spreads'], fixes: [{ text: 'מעט לימון וקורט מלח. במשקה, גם מים וקרח.' }] },
  { id: 'tahini', name: 'הטחינה התקשתה', in: ['spreads', 'salads'], fixes: [{ text: 'זה קורה באמצע הדרך. ממשיכים להוסיף מים קרים, כף בכל פעם, ולערבב, עד שהיא חלקה.' }] },
  // What happens in one kind of dish.
  { id: 'watery', name: 'המוקפץ מימי', in: [], mix: ['stirfry'], fixes: [{ text: 'מוציאים את הירקות לצלחת, ומצמצמים את הרוטב לבד על אש גבוהה 2–3 דקות. מחזירים ומערבבים.' }, { text: 'עדיין דליל? כפית קורנפלור בכף מים קרים, ומרתיחים דקה.' }] },
  { id: 'panstuck', name: 'הביצים נדבקו למחבת', in: [], mix: ['eggpan'], fixes: [{ text: 'מכבים, מכסים ומחכים 5 דקות. האדים משחררים אותן.' }, { text: 'עוברים במרית דקה מסביב ומתחת. לא יוצא? מגישים מהמחבת, בפרוסות.' }] },
  { id: 'runny', name: 'למטה שחום ולמעלה נוזלי', in: [], mix: ['eggpan'], fixes: [{ text: 'מנמיכים לאש הכי נמוכה, מכסים, ובודקים כל 2 דקות.' }, { text: 'מחבת שמתאימה לתנור? 3 דקות מתחת לגריל.' }] },
  { id: 'wetmiddle', name: 'הפשטידה רטובה באמצע', in: [], mix: ['pashtida'], fixes: [{ text: 'מחזירים לתנור, 180°, לעוד 10–15 דקות. משחימה? מכסים בנייר כסף.' }, { text: 'המרכז יציב ורק לח? מחכים 20 דקות. היא מתייצבת כשהיא מתקררת.' }, { text: 'נוזלים מהירקות למעלה? סופגים בנייר סופג וממשיכים לאפות.' }] },
  { id: 'crumble', name: 'הקציצות מתפרקות', in: [], mix: ['patties'], fixes: [{ text: 'עוד לא בישלתם? 2 כפות פירורי לחם או קמח, ו-15 דקות במקרר.' }, { text: 'כבר במחבת? לא נוגעים עד שהצד התחתון שחום, והופכים במרית רחבה.' }, { text: 'ממשיכות להתפרק? מעבירים את השאר לתבנית, 200°, 20 דקות. בבשר ובדג בודקים שהמרכז מבושל.' }] },
  { id: 'ricedone', name: 'האורז מוכן והעוף לא', in: [], mix: ['ricepot'], fixes: [{ text: 'מוציאים את האורז לקערה ומכסים. לעוף רבע כוס מים רותחים, מכסה ואש נמוכה. בודקים כל 5 דקות, עד שאין ורוד ליד העצם.' }] },
  { id: 'drypasta', name: 'הפסטה נדבקה או יבשה', in: [], mix: ['pasta'], fixes: [{ text: 'חצי כוס ממי הבישול, או מים רותחים, וכף שמן זית. מערבבים על האש דקה.' }] },
  { id: 'palevegetables', name: 'הירקות רכים ולא משחימים', in: [], mix: ['tray'], fixes: [{ text: 'מפזרים לשתי תבניות, כדי שלא ישבו זה על זה. 220° לעוד 10 דקות.' }, { text: 'נוזלים בתחתית? שופכים אותם בזהירות וממשיכים.' }] },
];

/** General troubles that do not fit a template, although they fit its category: a salad does not burn. */
const NOT_IN: Record<string, string[]> = { rice: ['patties', 'pasta', 'tray', 'stirfry', 'stew', 'pashtida', 'eggpan', 'salad', 'soup'], burnt: ['salad', 'pashtida', 'tray', 'cake'], thin: ['salad', 'pashtida', 'tray', 'eggpan', 'ricepot'], thick: ['salad', 'pashtida', 'tray', 'eggpan', 'ricepot', 'patties'], tahini: ['stirfry', 'soup', 'eggpan'] };

export function troublesFor(recipe: Recipe): Trouble[] {
  const { meat, dairy } = kindOf(recipe), mix = readMix(recipe.id)?.template.id;
  // Whoever put meat or fish into a salad or a stir-fry has to know that it is done.
  const raw = (t: Trouble) => t.id === 'raw' && Boolean(mix) && (meat || containsOf(recipe).has('fish'));
  return TROUBLES.filter(t => (t.mix ? Boolean(mix && t.mix.includes(mix)) && !(t.id === 'ricedone' && !meat) : (t.in.includes(recipe.category) || raw(t)) && !(mix && NOT_IN[t.id]?.includes(mix))))
    .sort((a, b) => Number(Boolean(b.mix)) - Number(Boolean(a.mix)))
    .map(t => ({ ...t, fixes: t.fixes.filter(f => !(meat && f.dairy)).map(f => (f.dairy && !dairy ? { ...f, text: `${f.text} זה הופך את המנה לחלבית.` } : f)) }));
}
