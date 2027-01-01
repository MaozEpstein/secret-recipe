import { breaksDiet, DIETS, type DietId } from './diet';
import { parseDuration } from './duration';
import { mentions } from './search';
import { stockIdOf, stockItem } from './stock';
import { isNameWithTaste, tasteFrom, type TasteId } from './taste';
import { wayFrom, type WayId } from './ways';

export type KindId = 'meat' | 'dairy';

/** A sentence, taken apart: "עוף בלי ביצים עד 40 דקות" asks for chicken, no eggs, at most 40 minutes. */
export interface Asked {
  /** What is left to look for by its words. */
  text: string;
  kosher?: 'בשרי' | 'חלבי' | 'פרווה';
  maxMinutes?: number;
  /** "בסיר אחד": nothing else gets dirty. */
  oneVessel?: true;
  /** "מרק ל-16". */
  servings?: number;
  /** For a child, or in pregnancy. */
  noAlcohol?: true;
  without: string[];
  diets: DietId[];
  /** "בתנור", and "בלי תנור". */
  ways: WayId[];
  noWays: WayId[];
  /** "בלי בשר", "לא חלבי": not a dish with any of it, and not only without the word. */
  noKinds: KindId[];
  /** "חריף", and "לא חריף". */
  tastes: TasteId[];
  noTastes: TasteId[];
  /** The tastes as they were typed, for showing them again. */
  tasteWords: string[];
  /** What is looked for although the sentence sounds like a refusal: it is asked about, and not decided. */
  doubts: Array<{ word: string; name: string }>;
}

const NUMBERS: Record<string, string> = { שתי: '2', שלוש: '3', ארבע: '4', חמש: '5', עשר: '10', עשרים: '20', שלושים: '30', ארבעים: '40', חמישים: '50' };
/** A list of words, where "constructor" is not one of them. */
const words = <T,>(list: Record<string, T>): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, list);
const DIET_WORDS: Record<string, DietId> = words({ גלוטן: 'gluten', חלב: 'milk', לקטוז: 'milk', 'מוצרי חלב': 'milk', ביצים: 'eggs', ביצה: 'eggs', אגוזים: 'nuts', בוטנים: 'nuts', סוכר: 'sugar', אלכוהול: 'alcohol', חיטה: 'gluten', סויה: 'soy', שומשום: 'sesame', דגים: 'fish', דג: 'fish', דבש: 'honey', קקאו: 'cocoa', סומסום: 'sesame', בטנים: 'nuts', בוטני: 'nuts', גלותן: 'gluten', גלוטנים: 'gluten', גלוטו: 'gluten', חאלב: 'milk', חלבב: 'milk', ביצימ: 'eggs', ביצין: 'eggs', קשיו: 'nuts', פיסטוקים: 'nuts', פיסטוק: 'nuts', חלמונים: 'eggs', חלבונים: 'eggs', גלוטין: 'gluten', לקטוזה: 'milk', אגוז: 'nuts', בוטן: 'nuts', חמץ: 'chametz', קטניות: 'legumes', קיטניות: 'legumes', קטנית: 'legumes' });
/** Another word or spelling for the same thing is refused like the thing itself. */
const FAMILY_OF: Record<string, DietId | undefined> = words({ eggs: 'eggs', milk: 'milk', sesame: 'sesame', nuts: 'nuts', almonds: 'nuts' });
const KIND_WORDS: Record<string, KindId> = words({ בשר: 'meat', בשרי: 'meat', בשרית: 'meat', בשריים: 'meat', חלבי: 'dairy', חלבית: 'dairy', חלביים: 'dairy' });
/** They join the words of a request and ask for nothing themselves. */
const FILLER = /^(וגם|מתחשק|לתת|מאכל|אוכל|תמצא|תמצאי|תראה|תראי|עם|מתכון|מתכונים|למתכון|משהו|אני|רוצה|רוצים|צריך|צריכה|צריכים|בא|לי|לנו|של|יש|שיש|בו|גם|זה|קצת|לא|ולא|יותר|להכין|שלוקח|לוקח|בערך|טעם|בטעם|מדי|ממש|מאוד|מוכן|מוכנה|או|כמו|הבן|הבת|הילד|הילדה|בעלי|אשתי|שלי|שלו|שלה|שלנו|אנחנו|הוא|היא|זוגי|בבית|יכול|יכולה|יכולים|אוכלת|אוכלים|אסור|לו|לה|להם|מסוגל|מסוגלת|לגעת|נוגע|נוגעת|אלרגי|אלרגית|אלרגיה)$/;

/** Written without final letters, as the search compares. */
const SOFT = /^(מחפש|מחפשת|שיהיה|אולי|העיקר|הרופא|אמר|ו?מה|איכ|אפשר|לעשות|עושימ|עושה|מכינימ|לבשל|מבשלימ|לאכול|אוכל|נשאר[הו]?|ו?נשארו|שאריות|מלא|רק|אבל|כי|אז|היומ|עכשיו|מחר|טעימ|טעימה|טוב|נחמד|פשוט|פשוטה|ארוחה|ארוחת|לארוחת|מנה|מנת|ערב|צהרימ|בוקר|לילדימ|הילדימ|ילדימ|לאורחימ|אורחימ|חמ|חמה|וחמ|קל|קלה|קילו|קג|גרמ|ליטר|חצי|רבע|חבילת|חבילה|קופסת|קופסה|קופסאת|כמה|וקצת|שני|ושני|שתי|ושתי|אחד|אחת|שלושה|שלוש|ארבעה|ובא|ויש|במקרר|בבקשה|תודה|רבה|מקסימומ|רעב|רעבה|רעבימ|בשביל|אנשימ|סועדימ|לשנימ|ביתי|ביתית|על|את|ליד|אחרי|מתחשק|לאפות|מתאימ|מתאימה|עיפ|עיפה|תנ|תני|חולה|לחולימ|שפעת|לילדה|לילד|בנ|בת|בני|שלא|אוכלימ|כלומ|שהילדימ|יאהבו|הכל|הכול|קר|קרה|בררנימ|בררנ|בררנית|לגנ|לבית|ספר|לעבודה|לקחת|עשר|באימ|אלי|ראשונה|עיקרית|קטנ|קטנה|מנחמ|אש|מפנק|מפנקת|משעממ|תפתיע|תפתיעו|אותי|אותנו|קליל|קלילה|בחוצ|עד|דחופ|פשוטימ|אחר|אחרת|חדש|חדשה|מיוחד|מיוחדת|חוזרימ|בעוד|הערב|בערב|בצהרימ|בבוקר|במטבח|ילד|ילדה|שילד|דברימ|בריא|בריאה|משו|מנחמת|מנחמימ|משביע|משביעה|מרשימ|מרשימה|שונה|מענינ|מענינת|כיפי|כיפית|כיף|מזינ|מזינה|זול|זולה|זוגי|זוגית|רומנטי|רומנטית|משפחתי|משפחתית|למשפחה|משפחה|חגיגי|חגיגית|מוסכ|לנשנש|נשנוש|לנשנוש|מול|הטלויזיה|הטלוויזיה|אימונ|האימונ|לערב|לבוקר|לצהרימ|לחורפ|לקיצ|בחורפ|בקיצ|חורפי|חורפית|קיצי|קיצית|שישי|שאפשר|שקל|מראש|להקפיא|עוד|חבר|החבר|החברה|חברימ|סבתא|לסבתא|לסבא|לבעלי|לאשתי|בגנ|בכיתה|לכיתה|שישבת|עדיפ|רצוי|אמ|חשוב|חייב|חייבת|חיב|חיבת|להיות|מספיק|מכיל|מכילה|חמורה|בכלל|בזה|מוספ|חיות|טרי|טריות|לעמוד|כוח|כח|ואינ|גמור|גמורה|מעיפות|עצלנ|עצלנית|מגניב|מושלמ|מושלמת|מהממ|שוה|סטודנטימ|לסטודנט|בדירה|במעונות|רבות|הרבה|מצרכימ|רגילה|רגיל|קלאסי|קלאסית|מסורתי|דחופה|יקר|שמימ|להחליפ|בבית|אינ|הגנ|הכיתה|חומרימ|משמרימ|\d+)$/;
/** Words of a request that no recipe has to have: they help when they are there, and do not spoil it when they are not. */
export const isSoft = (word: string) => { const w = word.replace(/יי+/g, 'י').replace(/[ךםןףץ]/g, c => 'כמנפצ'['ךםןףץ'.indexOf(c)]!); return SOFT.test(w) || (/^ו[א-ת]{3}/.test(w) && SOFT.test(w.slice(1))); };
const LACKS = /(^|\s)(?:ו?אין (?:לי|לנו|בבית)(?: (?:בבית|יותר|כרגע))?|ו?(?:נגמר|לא נשאר)[הו]?(?: לי| לנו)?|ו?(?:אני )?(?:שונא|לא אוהב|לא אוכל)(?:ת|ים|ות)?(?: את)?|ו?לא יכול(?:ה|ים|ות)? לאכול|ו?אסור(?: (?:לי|לו|לה|לנו|להם|לילד|לילדה|לילדים|לבן|לבת|לבעלי|לאשתי|לאכול|לגעת|להביא(?: לגן| לכיתה)?))*)(?=\s+(?!כוח|כח|זמן|מושג|חשק|רעיון|סבלנות|מה|הרבה)[א-ת])/g;
const ONE_OF = '(?:גלוטן|גלוטין|חלב|לקטוז|ביצים|ביצה|אגוזים|בוטנים|שומשום|סויה|דגים|חיטה|סוכר|בשר)', FOODS = `${ONE_OF}(?=\\s|$|,)`;
const PAIR = new RegExp(`(${ONE_OF})(?=ו${FOODS})`, 'g');
const ALLERGIC = new RegExp(`(^|\\s)(?:(?:יש (?:לו|לה|לי|לנו|להם) )?[שלהו]{0,2}אלרג(?:י|ית|יים|יות|יה)|[שלהו]{0,2}רגיש(?:ה|ים|ות)?)(?:\\s+(?:מאוד|מאד|נורא|בטירוף|קשה|חמורה|ממש|קצת|גם|רק|בעיקר))*\\s+(?:ל-?(?=[א-ת][א-ת׳'’]{2})|(?=${FOODS}))`, 'g');
/** "gluten free", "without eggs", "vegan". */
const ENGLISH: Record<string, string> = words({ gluten: 'גלוטן', dairy: 'חלב', milk: 'חלב', lactose: 'חלב', egg: 'ביצים', eggs: 'ביצים', nut: 'אגוזים', nuts: 'אגוזים', peanuts: 'בוטנים', peanut: 'בוטנים', wheat: 'חיטה', sugar: 'סוכר', soy: 'סויה', sesame: 'שומשום', fish: 'דגים', meat: 'בשר' });
const eng = (w: string) => ENGLISH[w.toLowerCase()];
/** "doesn't eat eggs", "avoid milk", "gf": the other ways of saying without. */
const refusals = (text: string) => text.replace(/[’`]/g, "'").replace(/\bgf\b/gi, 'gluten-free').replace(/\bdf\b/gi, 'dairy-free').replace(/\bsugarless\b/gi, 'sugar-free').replace(/\bveget[ae]rian\b/gi, 'vegetarian')
  .replace(/\b(?:(?:doesn'?t|don'?t|can'?t|cannot|can not|does not|do not)\s+(?:eat|have|drink)|avoid(?:ing)?|hold|minus|not|without)\s+(?:(?:the|any|eat|have)\s+)*/gi, 'without ')
  .replace(/((?:אלרג|רגיש)[א-ת]*) ל-? ?([a-z]+)/gi, (all, a: string, w: string) => (eng(w) ? `${a} ל${eng(w)}` : all));
const listed = (list: string) => ` ${(list.match(/[a-z]+/gi) ?? []).map(w => (eng(w) ? `, בלי ${eng(w)} ,` : /^(and|or)$/i.test(w) ? ',' : w)).join(' ')} `;
const LIST = String.raw`((?:[a-z]+(?:\s*,\s*|\s+(?:and|or)\s+|\s*$|\s))+)`;
const english = (text: string) => (!/[a-z]/i.test(text) ? text : refusals(text)
  .replace(/\bc(?:o)?eliac\b/gi, 'gluten-free').replace(/\beggless\b/gi, 'egg-free').replace(/\bnon[- ]dairy\b/gi, 'dairy-free').replace(/\bplant[- ]based\b/gi, 'vegan').replace(/\btree nuts\b/gi, 'nuts')
  .replace(new RegExp(String.raw`\b(?:allergic to|allerg(?:y|ies)(?: to|\s*:)|free (?:of|from)|without(?: any)?|no)\s+${LIST}`, 'gi'), (all, list: string) => { const first = list.match(/[a-z]+/i)?.[0]; return first && eng(first) ? listed(list) : all; })
  .replace(/\b([a-z]+)(?:[ -]?free|\s+(?:allerg(?:y|ies)|intoleran(?:t|ce)))\b/gi, (all, w: string) => (eng(w) ? ` בלי ${eng(w)} ` : all))
  .replace(/((?:בלי|ללא)\s+)([a-z]+)/gi, (all, a: string, w: string) => (eng(w) ? a + eng(w) : all)).replace(/\bno\s+(?=[א-ת])/gi, 'בלי ')
  .replace(/\bvegan\b/gi, 'טבעוני').replace(/\bvegetarian\b/gi, 'צמחוני'));
const GLUED = new RegExp(`(^|\\s)(ו?בלי|ו?ללא)(?:[-־](?=[א-ת])|(?=${FOODS}))`, 'g');
/** "נטול גלוטן", "חופשי מגלוטן" and "ללא". */
const FREE = /(^|\s)(?:נטול(?:ת|י|ות)?\s+|(?:חף|חפה|חפים|חפות)\s+מ-?|חופשי(?:ת|ים)?\s+מ-?|ללא\s+|[וש]?אין ב(?:ה|ו|הם|הן|זה)\s+(?:לא\s+)?|שלא (?:צרי(?:ך|כה|כים|כות)|דורש(?:ת|ים|ות)?)\s+(?:(?:בה|בו|בזה|בשבילה|בשבילו|להוסיף|לשים|להשתמש)\s+)*ב?|שלא (?:מכיל(?:ה|ים|ות)?|כולל(?:ת|ים|ות)?)\s+|(?:חוץ|נמנע(?:ת|ים|ות)?)\s+מ-?|פרט\s+ל-?|למעט\s+)(?!זה)(?=[א-ת]{2})/g;
const QUICK = /(^|\s)(ו?מהיר(ה|ים|ות)?|מהר|זריז(ה|ים|ות)?|בזריזות|ו?אין (לי |לנו )?((הרבה )?זמן|(כוח|כח|חשק|סבלנות)( לבשל| לכלום| לעמוד| לעבוד)?))(?=\s|$)/g;
/** Another request joined to the one before: "בלי גלוטן וצמחוני". It is not one more thing to leave out. */
const JOINED = /(^|\s)ו-?(?=(?:ל-?)?(?:צליאק|צמחוני|טבעוני|פרווה|פרוה|כשר לפסח|לפסח)(?:ת|ית|ים|ות)?(?=\s|$|,))/g;
const PASSOVER = /(^|\s)(?:ו?כשר(?:ה|ים|ות)?\s+)?(?:(?:ל|ב|ל?ליל\s+ה?|ל?חג\s+ה?)?פסח|ל?ליל ה?סדר)(?=[\s,.!?]|$)/g;
/** "לשישה עשר", with the words in every spelling that people use. */
const TEENS = [[/אחד|אחת/, 1], [/שניי?ם|שתיי?ם|שנים|שנים|שתים/, 2], [/שלושה|שלוש/, 3], [/ארבעה|ארבע/, 4], [/חמישה|חמש/, 5], [/שישה|שש/, 6], [/שבעה|שבע/, 7], [/שמונה/, 8], [/תשעה|תשע/, 9]] as const;
const teens = (text: string) => text.replace(/(^|\s)ל([א-ת]+)[\s-](?:עשר|עשרה)(?=\s|$)/g, (all, a: string, w: string) => { const n = TEENS.find(([say]) => new RegExp(`^(?:${say.source})$`).test(w)); return n ? `${a}ל-${10 + n[1]}` : all; }).replace(/(^|\s)לעשרים(?=\s+(?:אנשים|סועדים|איש|נפשות|אורחים|מנות)|\s*$)/g, '$1ל-20');
const PEOPLE: Record<string, number> = { 'לאדם אחד': 1, לשניים: 2, לשנינו: 2, לזוג: 2, לשלושה: 3, לארבעה: 4, לחמישה: 5, לשישה: 6, לשבעה: 7, לשמונה: 8, לתשעה: 9, לעשרה: 10 };
const FOR = new RegExp(String.raw`(?:^|\s)(?:ל-?\s?(\d{1,2})(?!\s*(?:דק|שע|\d|%|גרם|כוס))|(${Object.keys(PEOPLE).join('|')}))(?:\s+(?:אנשים|סועדים|איש|נפשות|אורחים|מנות))?(?=\s|$)|(?:^|\s)(\d{1,2})\s+(?:אנשים|סועדים|איש|נפשות|אורחים|מנות)(?=\s|$)`);

const NUMBER = String.raw`(?:\d+(?:[.,]\d+)?|שתי|שלוש|ארבע|חמש|עשר|עשרים|שלושים|ארבעים|חמישים)`;
const MINUTES = String.raw`(?:דקות|דקה|דק[׳'’]?)`;
/** A length of time that says so itself: "חצי שעה", "20 דקות", "שעה ו-20 דקות". */
const LENGTH = String.raw`(?:(?:חצי|רבע|שלושת רבעי) שעה|(?:שעתיים|שעה|${NUMBER}\s*שעות)(?:\s+(?:וחצי|ורבע|ושלושת רבעי|ו-?\s?\d+\s*${MINUTES}))?|${NUMBER}\s*${MINUTES})`;
const TIMES = [
  new RegExp(String.raw`(?:^|\s)(?:(?:עד|לא יותר מ-?|ב?פחות מ-?|תוך|ב-?|כ-?|ל-?(?=חצי|רבע|שלושת))\s*)?(${LENGTH})(?=\s|$|,)`),
  // A bare number is minutes only when nothing is counted after it: "עד 5 מצרכים" is not a time.
  new RegExp(String.raw`(?:^|\s)(?:עד|לא יותר מ-?|ב?פחות מ-?|תוך)\s*(${NUMBER})(?=\s*$|\s*,|\s+(?:עם|בלי|ללא)(?:\s|$))`),
];

/** Words that only begin a name: "אגוזי מלך", "רוטב סויה". */
const BEGINS = /^(אגוזי|מיץ|רסק|רוטב|אבקת|גבינת|תפוחי|פירורי|פירות|חמאת|קרם|דפי|גרגרי|גרעיני)$/;
const STOP = /^(ו?בלי|ו?ללא|ו?עם|עד|אבל|ו?לא)$/;
const bare = (word: string) => word.replace(/^ו?ה(?=[א-ת]{3})/, '');
/** "ולחלב", "הביצים", "מגלוטן": the thing itself, so that a whole list is left out and not only its first. */
const PLAIN_NAMES = /^(עוף|הודו|דגים|גבינה|שמנת|יין)$/;
const core = (word: string, next?: string) => {
  if (DIET_WORDS[word] ?? KIND_WORDS[word]) return word;
  const rest = word.replace(/^[הלמב]-?(?=[א-ת]{2})/, '');
  return rest !== word && (DIET_WORDS[rest] ?? KIND_WORDS[rest] ?? (next ? DIET_WORDS[`${rest} ${next}`] : undefined) ?? (PLAIN_NAMES.test(rest) || (stockIdOf(rest) !== null && stockIdOf(rest) === stockIdOf(word)))) ? rest : word;
};
const isKnown = (name: string) => Boolean(DIET_WORDS[name] ?? KIND_WORDS[name] ?? stockIdOf(name)) || PLAIN_NAMES.test(name);

/** Whether anything at all is known by this name; "בלי פחמימות" leaves nothing out, and that has to be said. */
export const isFood = (name: string) => isKnown(name) || isKnown(name.split(' ')[0]!);

/** What is named at a place in the sentence, in as many words as it takes: "שמן זית" is not oil and something else. */
function nameAt(words: string[], k: number): { name: string; length: number } {
  const [one, two] = [words[k]!, words[k + 1]], three = words.slice(k, k + 3).join(' '), long = stockIdOf(three);
  if (long && words[k + 2] && stockItem(long)?.words?.includes(three)) return { name: three, length: 3 };
  if (two && two !== ',' && !STOP.test(two)) {
    const both = `${one} ${two}`, id = stockIdOf(both), item = id ? stockItem(id) : undefined;
    if (DIET_WORDS[both] || BEGINS.test(one) || isNameWithTaste(one, two) || (item?.words ?? [item?.name ?? '']).some(w => w.includes(' ') && mentions(both, w))) return { name: both, length: 2 };
  }
  return { name: one, length: 1 };
}

/** "גלטן", "לאקטוז", "אוגזים": one letter is wrong. Only for what is refused, where a guess can do no harm. */
const nearly = (word: string) => ['גלוטן', 'לקטוז', 'ביצים', 'אגוזים', 'בוטנים', 'שומשום'].find(w => {
  if (word.length < 4 || Math.abs(w.length - word.length) > 1) return false;
  let a = 0, z = 0;
  while (a < word.length && word[a] === w[a]) a++;
  while (z < Math.min(word.length, w.length) - a && word.at(-1 - z) === w.at(-1 - z)) z++;
  const mine = word.slice(a, word.length - z), theirs = w.slice(a, w.length - z);
  return (mine.length <= 1 && theirs.length <= 1) || (mine.length === 2 && mine[0] === theirs[1] && mine[1] === theirs[0]);
});
/** The food is named, and what it does to somebody: "ביצים גורמות לו לפריחה", "שכחתי לקנות חלב". */
const HARM = /לא עוש\S*(?: \S+)? טוב|עוש\S*(?: \S+)? (?:בעי|רע)|גורמ|מתנפח|פריחה|התקף|כאב(?:י)? בטן|(?:^|\s)רעל|סכנ|קשה (?:לי|לו|לה|לנו|להם) עם|לא (?:מת|מתה|מתים) על|בשום פנים|שכח\S+ לקנות|(?:^|\s)אין(?= (?:לשים|להוסיף|יותר)|(?: (?:לי|לנו|בבית))?\s*(?:$|,))|תוציא|להוציא|לוותר על|התרחק|איסור|(?:^|\s)0(?=\s)/;
/** The words of such a complaint are not looked for in the recipes. */
const COMPLAINT = /^(הפסיק(ה|ו)?|נמאס|כבר|תגובה|תגובות|מזיק(ה|ים|ות)?|מפריע(ה|ים|ות)?|הפסק(תי|נו|ה)|לאכול|הורד(תי|נו)|ויתר(תי|נו)?|מוותר(ת|ים)?|על|אפס|0|מינוס|חוסר|אי|סבילות|חולי|חולה|קשה|עושה|עושים|עושות|טוב|רע|בעיות|גורמ(ת|ות|ים)?|גורם|לפריחה|פריחה|מתנפח(ת|ים)?|התקף|מקבל(ת)?|כאבי|כאב|בטן|סכנת|חיים|רעל|בשבילו|בשבילה|מת|בשום|פנים|שכחתי|לקנות|אין|לשים|להוסיף|תוציא(ו|י)?|להוציא|אפשר|לוותר|התרחקו|איסור|האיסור|את|מקיא(ה)?|בעיה|בא|באה|בחשבון|תודה|מסתדר(ת)?|גזים|כואבת|הבטן|נגעל(ת)?|השני|השנייה|נחנק(ת)?|מתרחק(ת|ים)?|נגמל(ת|ים)?)$/;

/** "בלי שום דבר עם חלב", "ללא מוצרים חלביים": the words between do not matter. */
const EVERY = /(^|\s)(ו?בלי|ו?ללא)(?: (?:שום|כל|אף))*(?: (?:דבר|דברים|משהו|מאכלים|מוצרים))(?: (?:עם|שיש ב(?:ו|הם)|שמכיל(?:ים)?))? (?=[א-ת])/g;
/** "ביצים לא", "חלב היא לא אוכלת": what is refused may be said first. */
const AFTER = new RegExp(`(^|\\s)(?:את )?[הו]?(${FOODS})(?: ,)? (?:(?:הוא|היא|הם|הן|אני|אנחנו|זה|לו|לה|לי) )*(?:[-=]\\s*)?(?:(?:ממש|בחיים|בשום אופן|בכלל) )?(?:לא(?: (?:אוכל|אוהב|שות|יכול|נוגע)\\S*)?|עוש(?:ה|ים|ות) (?:לי|לו|לה|לנו) (?:רע|פריחה|אלרגיה|כאב בטן)|מסוכ[א-ת]+(?: (?:לי|לו|לה|לנו))?|להוריד|אסור(?:ה|ים|ות)?(?: (?:לו|לה|לי|לנו|להם|בגן|בכיתה|בכלל))*|מחוץ לתחום)\\s*(?=$|,|!)`, 'g');
/** "שקדים לא": anything at all, said before its refusal. */
const LAST_NO = /(^|\s)([א-ת׳]{2,})(?: ([א-ת׳]{2,}))? לא(?=\s*(?:$|,|!))/g;
/** Said anywhere, it means that what is named after it must not be in the dish. */
const ALARM = /(?<!(?:לא|אין|בלי) )(?:אלרג|אלארג|רגיש)|allerg|intoleran|(?:^|\s)[שוכ]*(?:לא|אינ[והםן]|בלי)\s+(?:\S+\s+)?(?:אוכל|שות|יכול|מסוגל|נוג|מכיל|כולל|לשים|להשתמש|להוסיף|סובל|מעכל|מעוני|קני|שיהי|יהי|זכר|שום|כל)|(?:^|\s)[שוכב]*(?:אי אפשר(?! בלי)|אל תשי|תוריד|אין (?:אצלנו|בזה|שם)|מגיב|מתנפח|פריחה|מקיא|נחנק|אנפיל|אפיפן|איסור|אסר|מתרחק|נגמל|גמיל|הפסקתי|הורדתי|הורידה|(?<!לא )(?:ויתר|מוותר)|(?:אי|חוסר) סבילות|שאין|מינוס|אפס|הימנע|אסור|נקי|להימנע|נמנע|מלבד|להוריד|הורדנו|הפסקנו)/i;

const foodOf = (w: string) => { const c = core(bare(w.replace(/^ו(?=[א-ת]{3})/, ''))); return isKnown(c) ? c : isKnown(core(w)) ? core(w) : null; };
/** The refusal and then the food, with a button or without one: "לא סובל עגבניות", "אל תשימו בצל". */
const NOT = /(^|\s)(?:נא )?[שוכה]{0,2}(?:(?:לא|אל|בלי|ללא) (?:סובל|נוגע|מתקרב|מתחבר|אוהב|אוכל|שות|מעכל|לשים|להוסיף|להכניס|לתת|מתחשק|בא (?:לי|לנו|לו|לה)|משהו|מאכל|תשי|תוסי|תכני|יהי|תהי|להשתמש)\S*|אסרו?ה? על\S+|להימנע|נמנע\S*|מגיב\S*|שונא\S*|מלבד|אפס|(?:תוריד|הוריד|להוריד)\S*|איכס|אין לשים|(?<!(?:לא|בלי|אל|אסור|אפשר|יכול|יכולה) )לוותר|שכחתי לקנות|(?:הפסי?ק\S*|(?:לא מוכ[נן]\S*|מסרב\S*) ?(?:לאכול|לגעת))|(?<!לא )נמאס(?: (?:לי|לנו|לו|לה|להם))?(?: כבר)?|לא (?:שמי?ם|שמה|מבשל\S*|מסתדר\S*|מקבל\S*|יכול\S* להריח)|(?:צרבת|פריחה|גזים|בחילה|בטן|נגעל\S*|לסבול|פרצופים|חולה|מתה?|מתרחק\S*|סובל\S*)(?= מ)|(?<!לא )ויתר\S*(?= על))(?: (?:שם|משהו|מאכל|אוכל|שום דבר|אצלנו|אצלי|בזה|בו|בה|לי|לנו|לו|לה|בכלל|את|על|עם|לאכול|לגעת))* ([א-ת׳']+)(?: ([א-ת׳']+))?/g;
/** The food and then the refusal: "פטריות אסור לה", "החלב נגמר", "ביצים וחלב אסור לו". */
const FIRST = /(^|\s)(?:את )?([א-ת׳']{2,}(?: ו[א-ת׳']{2,}){0,2}) (?:(?:זה|הוא|היא|הם|הן|אני|אנחנו|ממש) )*(?:לא(?: (?:אוכל|אוהב|סובל|נוגע|יכול|אופציה|בשביל)\S*| באו?ת? בחשבון| באים בחשבון| תודה)?|איכס|אסור\S*(?: (?:לי|לו|לה|לנו|להם))?|בעיה|סכנה|מסוכ\S*|נגמר\S*(?: (?:לי|לנו))?|התקלקל\S*|מנפח\S* \S+|עוש\S* (?:לי|לו|לה|לנו) (?!טוב|חשק)\S+(?: בטן)?|הורג\S*(?: \S+){0,3})(?: (?:אצלנו|בכלל|לילד|לילדה))?(?=\s*(?:$|,|!))/g;
/** "תחליף ביצים לעוגה": what has to be replaced is not there. */
const INSTEAD = /(^|\s)(?:תחליפ?ף?(?:ים)? (?:ל|של )?|במקום )ה?(גלוטן|חלב|לקטוז|ביצים|ביצה|אגוזים|בוטנים|שומשום|סויה|סוכר)(?=\s|$|,)/g;
const firstSaid = (text: string) => text.replace(FIRST, (all, a: string, list: string) => {
  const w = list.split(' ').map(foodOf);
  return w.every(Boolean) ? a + w.map(x => `בלי ${x} `).join('') : w.at(-1) ? `${a}${list.split(' ').slice(0, -1).join(' ')} בלי ${w.at(-1)} ` : all;
});
const thenSaid = (text: string) => text.replace(NOT, (all, a: string, w: string, next?: string) => {
  const two = next && [`${w} ${next}`, `${w.slice(1)} ${next}`].find((n, k) => (!k || /^[במל]/.test(w)) && stockIdOf(n) !== null), one = foodOf(w);
  if (two && (!one || BEGINS.test(one) || stockIdOf(two) !== stockIdOf(one))) return `${a}בלי ${two}`;
  // "לא נוגע בקטשופ": not known, and then it is said that it is not.
  const bound = /נוגע|לגעת|נגעל|נמאס|מתחבר|מגיב|מתרחק|חולה|סובל\S* מ/.test(all) && /^[במל][א-ת]{3}/.test(w), name = bound ? w.slice(1) : w;
  const isUnknown = (bound || /סובל|לאכול|מסתדר|הפסי?ק|הוריד/.test(all)) && name.length > 2 && !/^ל/.test(name) && !FILLER.test(name) && !isSoft(name);
  return one || isUnknown ? `${a}בלי ${one ?? name}${next ? ` ${next}` : ''}` : all;
}).replace(INSTEAD, '$1בלי $2');
const DRAWN: Record<string, string> = { '🥚': 'ביצים', '🥛': 'חלב', '🥜': 'אגוזים', '🌾': 'גלוטן', '🧀': 'גבינה', '🐟': 'דגים', '🍅': 'עגבניות', '🧅': 'בצל', '🧄': 'שום', '🍄': 'פטריות' };
/** Signs of a refusal that no rule here has read. */
const SIGN = /(^|\s)[שוכה]{0,2}(לא|אל|אין|אינ[והםן]|אסור\S*|אסר\S*|בעיה|סכנה|מסוכן|איכס|במקום|תחליף|נגמר\S*|התקלקל\S*)(?=\s|$)|(?:^|\s)[שלהוכ]{0,2}[אע]?ל?רגי(?!ל)|רגיש|שונא|נגעל|בחיל|כואב|כאב|בטן|פריח|צרבת|מנפח|הורג|מסרב|הפסי?ק|נמאס|מוריד|תוריד|הוריד|לוותר|ויתר|הפסק|סובל|תגוב/;

/** Other ways of saying what is known already. Read first, in this order. */
const FOOD_OF = '(?:גלוטן|חלב|לקטוז|ביצים|ביצה|אגוזים|בוטנים|שומשום|סויה|דגים|חיטה|סוכר)';
const RESAID: Array<[RegExp, string]> = [
  [/(^|\s)(?:בילי|בללי|בלי־) ?(?=[א-ת]{3})/g, '$1בלי '],
  [/(^|\s)(?:פרבה|פארווה|פארוה|פרווי)(?=\s|$|,)/g, '$1פרווה'],
  [/(^|\s)([לה]?)חלב (?:פרה|ניגר|טרי|רגיל)(?=\s|$|,)/g, '$1$2חלב'],
  // "שלא יהיה חריף", "בלי שיהיה בזה חלב", "אסור שיהיה בו שום".
  [/(^|\s)(?:ש?לא|בלי|אסור) ש?(?:יהיה|תהיה|יהיו)(?: (?:בו|בה|בזה|בהם|שם|לי|לו|לה))?(?: יותר)? (?=[א-ת])/g, '$1לא '],
  // "בלי עקבות של אגוזים", "ללא תוספת סוכר".
  [/(^|\s)(ו?בלי|ו?ללא) (?:(?:שום|כל) )?(?:עקבות|שאריות|זכר|שמץ|טיפה|טיפת|תוספת|תוספות)(?: של)? (?=[א-ת]{2})/g, '$1$2 '],
  [/(^|\s)אסור להכניס(?: ל?ה?(?:גן|כיתה|בית))? /g, '$1אסור להביא '],
  // An oven that nobody wants to light, or that is not there.
  [/(^|\s)(?:(?:לא|בלי)(?: (?:בא|מתחשק) (?:לי|לנו)| רוצ(?:ה|ים|ות))?|חם מדי(?: כדי)?|ו?אין (?:לי |לנו )?(?:כוח|כח|חשק)) (?:להדליק|להפעיל|לחמם) (?:את )?ה?תנור(?=\s|$|,)/g, '$1בלי תנור'],
  [/(^|\s)ו?אין (?:(?:לי|לנו|פה|כאן|בבית|אצלנו|אצלי|במטבח) )*(תנור|מיקסר|בלנדר|מחבת|כיריים|גז)(?: (?:בבית|בדירה|במעונות|אצלנו|אצלי))?(?=\s|$|,)/g, '$1בלי $2'],
  [/(^|\s)דל[תי]? לקטוז(?=\s|$|,)/g, '$1בלי לקטוז'], [/(^|\s)על ה(?:כיריים|גז|כירה)(?=\s|$|,)/g, '$1בלי תנור'],
  // It is said that there is no allergy.
  [/(^|\s)(?:כבר )?(?:אף אחד )?לא אלרג(?:י|ית|ים|יים) ל[א-ת]+(?=\s*$|\s*,|\s+(?:עם|משהו|אפשר))/g, '$1'],
  [new RegExp('((?:אלרג|רגיש)[א-ת]*(?: ו?ל' + FOOD_OF + ')+)(?: ,)?,? (?:אבל |אך |ו)?לא ל' + FOOD_OF + '(?=\\s|$|,)', 'g'), '$1'],
  // "לא חייב להיות בשרי" asks for nothing.
  [/(^|\s)לא (?:חייב|צריך|חובה|מוכרח|חשוב)(?:ת|ה|ים)? (?:להיות|שיהיה|שזה יהיה) (?:(?:בלי|ללא) )?[א-ת]+(?=\s|$|,)/g, '$1'],
  // Heavy, and not liver.
  [/(^|\s)(?:לא|ולא) (?:כבד(?! עוף)|כבדה|יקר|יקרה|מסובך|מסובכת|קשה)(?: מדי)?(?=\s|$|,)/g, '$1'],
  [/(^|\s)לא (?:(?:שוב פעם|שוב|עוד פעם|עוד|הפעם|היום)|(?:מתאימ?ם?(?:ה|ות)?) (?:לי|לו|לה|לנו)) (?=[א-ת]{2})/g, '$1לא '],
  // "הגן לא מרשה בוטנים".
  [/(^|\s)לא (?:מרשה|מרשים|מאשר|מאשרים)(?: (?:להביא|להכניס|לשים))? (?=[א-ת]{2})/g, '$1לא '],
  [/גבינה (?:אבל )?לא צהובה/g, 'גבינה בלי גבינה צהובה'], [/עוף (?:אבל )?לא חזה(?: עוף)?(?=\s|$|,)/g, 'עוף בלי חזה עוף'],
  // Typed in a hurry. חלבה is a word of its own.
  [/(^|\s)([לה]?)(?:חלהב|חללב)(?=\s|$|,)/g, '$1$2חלב'], [/(^|\s)קצוצות(?=\s|$)/g, '$1קציצות'],
  [/(^|\s)(?:אבל )?לא (?:ב|עם )(?=רוטב )/g, '$1בלי '],
  [/(^|\s)במקום (?=(?:חמאה|שמנת|מרגרינה|קמח|שמן)(?:\s|$|,))/g, '$1בלי '],
];
/** "תחליף לשמנת מתוקה", "במה להחליף ביצים": what has to be replaced is not there. */
const REPLACED = /(^|\s)(?:תחליפ?ף?(?:ים)? (?:ל-?|של )|(?:במה|איך|אפשר|מה) (?:אפשר )?(?:להחליף|מחליפים) (?:את )?|מה שמים במקום )ה?([א-ת׳']+)(?: ([א-ת׳']+))?/g;
/** "בלי שום בצל" is any onion, or garlic and onion. Neither way with onion. */
const NO_GARLIC = /(^|\s)(ו?בלי|ו?ללא) שום ([א-ת׳']+)/g;
const resaid = (text: string) => RESAID.reduce((t, [say, as]) => t.replace(say, as), text)
  .replace(REPLACED, (all, a: string, one: string, next?: string) => { const both = next && stockIdOf(one + ' ' + next), long = both && stockItem(both)?.words?.concat(stockItem(both)!.name).some(w => w.includes(' ')) && both !== stockIdOf(one); return long || (both && next && isNameWithTaste(one, next)) ? a + 'בלי ' + one + ' ' + next : foodOf(one) ? a + 'בלי ' + one + (next ? ' ' + next : '') : all; })
  .replace(NO_GARLIC, (all, a: string, no: string, w: string) => (foodOf(w) && !w.startsWith('ו') ? a + no + ' שום , ' + w : all));

/** What an app that reads only the names of foods cannot know. It is said, so that nobody trusts the list with it. */
const UNKNOWABLE = /(?:^|\s)[שלהו]{0,2}((?:דל[תי]?|דלי|דלות) (?:ב)?(?:קלוריות|שומן|פחמימות|נתרן|מלח|סוכר)|קטוגני\S*|קיטו|דיאט\S*|בהי?ריון|לתינוק\S*|תינוק\S*|פעוט\S*|כשר לפסח|(?:בלי|ללא|אפס) פחמימ\S*|סו?כרת\S*)(?=[\s,.!?]|$)/;
export const unknowable = (sentence: string): string | null => sentence.match(UNKNOWABLE)?.[1] ?? null;

export function understand(sentence: string): Asked {
  const found: Asked = { text: '', without: [], diets: [], ways: [], noWays: [], noKinds: [], tastes: [], noTastes: [], tasteWords: [], doubts: [] };
  let rest = resaid(english(sentence)).replace(/(^|\s)(?:אני )?לא יודע(?:ת|ים|ות)? (?:מה|איך)(?: (?:לעשות|להכין|לבשל|מכינים|עושים))?(?=\s|$)/g, '$1').replace(/(^|\s)(?:(?:לא|אסור|אי אפשר) (?:(?:יכול|מוכנ|מוכן)[א-ת]* )?לוותר|לא מוותר[א-ת]*) על (?=[א-ת]{2})/g, '$1עם ').replace(/(^|\s)בשום (?:אופן|פנים(?: ואופן)?)\s+(?=לא(?:\s|$|,))/g, '$1').replace(/(^|\s)(?:(?:רק |אוכל(?:ת|ים)? )?מהצומח|על טהרת הצומח)(?=\s|$|,)/g, '$1טבעוני').replace(/(^|\s)(?:ללו|בלו) (?=[א-ת]{2})/g, '$1בלי ').replace(/🚫/gu, ' בלי ').replace(/[🥚🥛🥜🌾🧀🐟🍅🧅🧄🍄]/gu, c => ` ${DRAWN[c]} `).replace(/(^|\s)ארגי(?=(?:ת|ם|ה)?\s+ל)/g, '$1אלרגי').replace(/(^|\s)די עם /g, '$1בלי ').replace(/<[^>]*>/g, ' ').replace(/[#_]/g, ' ').replace(/[()[\]{};]|[–—…]|\.{2,}/g, ' , ').replace(/([א-ת]):/g, '$1 ').replace(/ו\/או/g, 'או').replace(/חלבון (?:של )?ה?חלב(?=\s|$|,)/g, 'חלב').replace(/(\S)\? (?=(?:ממש )?לא(?:\s|$))/g, '$1 ').replace(/, (?:ביצים|אגוזים|בוטנים|שומשום|סויה|דגים|חלב|גלוטן) (?:בסדר|מותר|מותרים)(?=\s*(?:$|,|\.))/g, '').replace(/(^|\s)([שלהו]{0,2})(?:[אעה]ל[אי]?רג|אלגר)(?=[א-ת])/g, '$1$2אלרג').replace(/(^|\s)(?:אי אפשר|לא יכול(?:ה|ים|ות)?(?: לחיות)?) (?:בלי|ללא) /g, '$1עם ').replace(/(גלוטן|לקטוז|דיירי|שוגר)[ -]פרי(?=\s|$|,)/g, (_, w: string) => `בלי ${{ דיירי: 'חלב', שוגר: 'סוכר' }[w] ?? w}`).replace(/(^|\s)בל(?:יי)? (?=[א-ת]{3})/g, '$1בלי ').replace(/(אלרג[א-ת]*|רגיש[א-ת]*) לכל (?:(?:סוגי|מיני|מוצרי) )?ה?/g, '$1 ל').replace(/(^|\s)(ו?בלי|ו?ללא)\s*,\s*/g, '$1$2 ').replace(/((?:^|\s)[שלהו]{0,2}אלרג(?:יה|ית|י))[=:-]\s*/g, '$1 ל').replace(new RegExp(`((?:^|\\s)אלרג(?:יה|ית|י))ל(?=${FOODS})`, 'g'), '$1 ל')
    .replace(/(^|\s)לא טבעוני(?:ת|ים|ות)?(?=\s|$|,)/g, '$1').replace(/(^|\s)(?:אין|נגמרו?) (?:לי|לנו) (?:שום |ה)?(?:רעיון|רעיונות|מושג|דבר)(?=\s|$|,)/g, '$1').replace(/(אין (?:לי|לנו)) שום (?!בבית)(?=[א-הז-ת]{2})/g, '$1 ')
    .replace(/(^|\s)(ו?בלי|ו?ללא) (?:לחמם|להדליק|להפעיל) (?:את )?ה?(?=תנור|מיקסר|כיריים|גז)/g, '$1$2 ').replace(/(^|\s)(ו?בלי|ו?ללא) לטגן(?=\s|$|,)/g, '$1$2 טיגון').replace(/(^|\s)(ו?בלי|ו?ללא) לאפות(?=\s|$|,)/g, '$1$2 תנור')
    .replace(/(^|\s)(?:ו?בלי|ו?ללא) (?:הרבה )?(?:עבודה|בלאגן|בלגן|מאמץ|טרחה|לחץ|פשרות)(?=\s|$|,)/g, '$1').replace(LAST_NO, (all, a: string, one: string, two?: string) => (two?.startsWith('ו') ? all : two && isKnown(`${one} ${two}`) ? `${a}בלי ${one} ${two} ` : isKnown(two ?? one) ? `${a}${two ? `${one} ` : ''}בלי ${two ?? one} ` : all)).replace(/^[^]*$/, firstSaid).replace(PAIR, '$1 ').replace(EVERY, '$1$2 ').replace(AFTER, '$1בלי $2 ').replace(/ן(?=[א-ת])/g, 'ו').replace(/([א-ת])\1{2,}/g, '$1').replace(/\\/g, ' , ').replace(/מוצרי[-־]חלב/g, 'מוצרי חלב').replace(/(^|\s)(ו?בלי|ו?ללא)\s*:/g, '$1$2 ').replace(GLUED, '$1$2 ').replace(/(^|\s)(["״“”'׳])(\S[^"״“”]*?)\2(?=\s|$)/g, '$1$3').replace(/[/+&|•·]|\s-\s/g, ' , ').replace(/(\d)(?=[א-ת]{2})/g, '$1 ').replace(/חצישעה/g, 'חצי שעה')
    .replace(/(^|\s)ל?ה?(?:בן|בת|ילד|ילדה|בעל|חבר|חברה|אח|אחות|אמא|אבא|סבא|סבתא)י? של(?:י|נו|ו|ה)(?=\s|$)/g, '$1')
    // The space between two words is easily missed on a phone: "מרקעוף".
    .replace(/(^|\s)(מרק|עוגת|עוגה|פסטה|סלט|אורז|מגש|קדירת|קציצות|מוקפץ|פשטידת|טוסט|פנקייק|שניצל|פתיתים)([א-ת]{3,})(?=\s|$)/g, (all, a: string, dish: string, of: string) => (isKnown(of) || of === 'ירקות' || of === 'בחושה' ? `${a}${dish} ${of}` : all))
    .replace(/(^|\s)חם (?:לי|לנו|בחוץ|היום)(?=\s|$)/g, '$1קליל')
    .replace(/(^|\s)(?:קר|גשום) (?:לי|לנו|בחוץ|היום)(?=\s|$)/g, '$1חם')
    .replace(/(^|\s)ה?(תנור|מיקסר|בלנדר|מיקרוגל)( שלי| שלנו)? (התקלקל|מקולקל|שבור|לא עובד|נשרף)(?=\s|$)/g, '$1בלי $2')
    .replace(/(^|\s)ל?ה?(?:חולי |חולה |שחולה |סובל |סובלת |שסובל |שסובלת )?[בלמ]?סו?כרת(?:י(?:ת|ים|ות)?)?(?=[\s,.!?]|$)/g, ' בלי סוכר ').replace(/^[^]*$/, thenSaid).replace(LACKS, '$1בלי').replace(ALLERGIC, '$1בלי ').replace(FREE, '$1בלי ').replace(JOINED, '$1, ').replace(PASSOVER, '$1 , בלי חמץ , ').replace(/(^|\s)([שכלהבמ]{0,3}צליאק(י|ית|ים|יות|יים|יקיות)?)(?=[\s,.!?]|$)/g, ' בלי גלוטן ').replace(/(^|\s)(?:ו?בלי|ו?ללא) (?:(?:מוצרים|מרכיבים|מוצר|שום דבר|דברים) )?(?:מן החי|מהחי|מהחיי)(?=[\s,.!?]|$)/g, '$1 טבעוני ').replace(/(^|\s)(ו?בלי|ו?ללא) (?:שום )?(?:דברים|דבר|טיפת|סוג של|להשתמש ב|שימוש ב|שיש בזה)(?: (?:עם|שיש ב(?:ו|הם)))? ?(?=[א-ת])/g, '$1$2 ').replace(/[!?]+|\.(?!\d)/g, ' ').replace(/,(?!\d)/g, ' , ').replace(/\s+/g, ' ');

  if (/(?:^|\s)[שלהובמ]{0,3}(?:ילדי?ם?|ילדה|ילדות|תינוק[א-ת]*|פעוט[א-ת]*|נכד[א-ת]*|גן|כיתה)(?=[\s,.!?]|$)|הי?ריון|(?:^|\s)[לה]?ב(?:ן|ת|ני) (?:שלי|שלנו|\d(?!\d)|1[0-7])(?=\s|$)/.test(sentence)) found.noAlcohol = true;
  const isAllergy = /אלרג|אלגר|[אעה]ל[אי]?רג[א-ת]|צליאק|allerg|אנפיל/i.test(sentence);
  const time = rest.match(TIMES[0]!) ?? rest.match(TIMES[1]!);
  if (time) {
    const minutes = parseDuration(time[1]!.trim().replace(/^[א-ת]+(?=$|\s+(?:דק|שעות))/, w => NUMBERS[w] ?? w));
    // While "עד 4" is still being typed it may become 40, and is not a time to filter by.
    if (minutes && minutes.to >= 5) { found.maxMinutes = Math.round(minutes.to); rest = rest.replace(time[0], ' '); }
  }

  // "משהו מהיר" is a time as well. A length that was said wins.
  const slower = rest.replace(QUICK, ' ');
  if (slower !== rest) { found.maxMinutes ??= 30; rest = slower; }
  rest = teens(rest);
  const people = rest.match(FOR);
  if (people) { const n = Number(people[1] ?? people[3] ?? PEOPLE[people[2]!]); if (n >= 1) { found.servings = n; rest = rest.replace(people[0], ' '); } }
  // "בסיר אחד": one vessel is still that vessel.
  rest = rest.replace(/(^|\s)ב?(סיר|מחבת|תבנית|קערה) אח[דת](?=\s|$)/g, (_, a: string, b: string) => { found.oneVessel = true; if (b === 'מחבת') found.noWays.push('pot'); return b === 'קערה' ? a : `${a}ב${b === 'תבנית' ? 'תנור' : b}`; });
  rest = rest.replace(/(^|\s)(?:ו?בלי|ו?ללא) (?:לשטוף |ללכלך )?(?:הרבה )?כלים(?=\s|$)/g, (_, a: string) => { found.oneVessel = true; return a; });
  // Without a stove an oven is still possible.
  rest = rest.replace(/(^|\s)בלי (כיריים|גז)(?=\s|$)/g, () => { found.noWays.push('pot', 'pan'); return ' '; });
  const kind = /(^|[^א-ת])(גבינ[הת]|שמנת|חלב|חמאה|מיונז|יוגורט) (טבעוני|צמחי)/.test(rest) ? null : rest.match(/(?:^|\s)(?<!(?:^|\s)לא )[שלה]{0,2}(טבעוני|צמחוני)(?:ת|ים|ות|ם)?(?=\s|$)/);
  if (kind) {
    const eats = kind[1] === 'צמחוני' && rest.match(/(?:^|\s)(?:אבל )?(?<!לא )[שו]?(?:כן )?אוכל(?:ת|ים|ות)? (?:גם |רק |כן )?דגים(?=\s|$)/);
    found.noKinds.push('meat'); found.diets.push(...(eats ? [] : ['fish' as const]), 'gelatin'); if (eats) rest = rest.replace(eats[0], ' ');
    if (kind[1] === 'טבעוני') { found.noKinds.push('dairy'); found.diets.push('eggs', 'honey'); }
    rest = rest.replace(kind[0], ' ');
  }
  // Honey is dangerous before the age of one.
  if (/(^|\s)[לה]?תינוק(ת|ות)?(?=\s|$)|תינוקות|(בן|בת) \S+ חודשים/.test(rest)) found.diets.push('honey');
  // "תוספת לעוף", "משהו ליד הבשר": what stands beside the meat, and not the meat.
  rest = rest.replace(/(^|\s)(?:(?:תוספת|תוספות)(?: \S+)? (?:ל|ליד ?|עם ?)ה?|(?:משהו|מה)(?: \S+)? ליד ה?)(בשר|עוף|פרגיות|סטייק|שניצל|צלי|קציצות|דגים|דג|סלמון)(?=\s|$)/g, (_, a: string, main: string) => { found.noKinds.push('meat'); found.diets.push('fish'); if (!/^(דג|סלמון)/.test(main)) found.noKinds.push('dairy'); return `${a}תוספת`; });
  // What is eaten after meat is not dairy.
  rest = rest.replace(/(^|\s)(?:(?:אחרי|לאחר) (?:ה?ארוחה |ארוחת )?ה?(?:בשר(?:ית|י)?|עוף)|(?<=(?:קינוח|מתוק|עוג[הת]|עוגיות).*)לארוחה בשרית)(?=\s|$)/g, () => { found.noKinds.push('dairy'); return ' '; });
  const kosher = rest.match(/(?:^|\s)(?<!לא |בלי )(פרווה|פרוה|חלבי(?:ת|ים|ות)?|בשרי(?:ת|ים|ות)?)(?=\s|$)/);
  if (kosher && !/(לא|בלי|ללא)\s*$/.test(rest.slice(0, kosher.index))) { found.kosher = kosher[1]!.startsWith('פר') ? 'פרווה' : kosher[1]!.startsWith('חלבי') ? 'חלבי' : 'בשרי'; rest = rest.replace(kosher[0], ' '); }

  // Both ways of saying that nothing is cooked.
  if (/(^|\s)(רק לחבר|בלי (בישול|אש|לבשל))(?=\s|$)/.test(rest)) { found.ways.push('cold'); rest = rest.replace(/(^|\s)(רק לחבר|בלי (בישול|אש|לבשל))(?=\s|$)/g, ' '); }

  // "חמוץ-מתוק" is two tastes.
  rest = rest.replace(/([א-ת]+)[־-]([א-ת]+)/g, (all, a: string, b: string) => (tasteFrom(a) && tasteFrom(b) ? `${a} ${b}` : all));
  const tasteOf = (word = '') => tasteFrom(word) ?? (word.startsWith('ו') ? tasteFrom(word.slice(1)) : undefined);

  const words = rest.trim().split(/\s+/).filter(Boolean);
  const left: string[] = [];
  /** Leaves out what is named at a place, and returns how many words that took. */
  const leaveOut = (at: string[], k: number): number => {
    at = [...at]; at[k] = core(at[k]!, at[k + 1]);
    let { name, length } = nameAt(at, k);
    if (!isKnown(name) && isKnown(bare(name))) name = bare(name);
    const diet = DIET_WORDS[name], kind = KIND_WORDS[name], way = wayFrom(name), taste = tasteFrom(name);
    // "בלי פלפל חריף": without anything hot. "בלי שמנת חמוצה": without that cream.
    if (length === 2 && tasteFrom(at[k + 1]!) === 'spicy') found.noTastes.push('spicy');
    else if (taste) found.noTastes.push(taste); else if (diet) found.diets.push(diet); else if (kind) found.noKinds.push(kind); else if (way) found.noWays.push(way); else { const same = FAMILY_OF[stockIdOf(name) ?? '']; // Whoever is allergic to cashews or to cheese is asked about all of the kind.
      const kinds = /אלרג|רגיש/.test(sentence) ? (['nuts', 'sesame', 'milk', 'eggs', 'soy', 'fish', 'gluten', 'cocoa'] as const).filter(d => breaksDiet(name, [d])) : [];
      if (same) found.diets.push(same); else if (kinds.length) found.diets.push(...kinds); else if (nearly(name)) found.diets.push(DIET_WORDS[nearly(name)!]!); else if (!isSoft(name) && !FILLER.test(name)) found.without.push(name); }
    return length;
  };
  for (let k = 0; k < words.length; k++) {
    const word = words[k]!;
    if (word === ',') continue;
    if (/^ו?(לא|פחות)$/.test(word)) {
      // "אני לא רוצה עוף": what is not wanted may stand a little further on.
      let at = k + 1;
      while (words[at] && FILLER.test(words[at]!)) at++;
      const next = words[at];
      if (next && next !== ',' && (tasteOf(next) || wayFrom(next) || isKnown(next) || isKnown(bare(next)))) { k = at + leaveOut(words, at) - 1; continue; }
    }
    const taste = tasteOf(word);
    if (taste && !(k && isNameWithTaste(words[k - 1]!, word))) { found.tastes.push(taste); found.tasteWords.push(word); continue; }
    if (!/^(ו?בלי|ו?ללא)$/.test(word) && !(/^ו?אין$/.test(word) && words[k + 1] && isKnown(core(words[k + 1]!, words[k + 2])))) { const way = wayFrom(word); if (way) found.ways.push(way); else left.push(word); continue; }
    // A list goes on after a comma, "או" or ו: "בלי חלב, ביצים ואגוזים".
    for (let first = true; k + 1 < words.length; first = false) {
      let at = k + 1;
      const joined = !first && /^(,|או)$/.test(words[at]!);
      if (joined) { at++; if (words[at] === 'או') at++; }
      let next = words[at];
      if (!next || next === ',' || STOP.test(next)) break;
      // "בלי להפריד ביצים" is about the work, and not about the eggs.
      if (first && /^ל(הפריד|הקציף|טרוף|קלף|הרתיח|שבור|הקפיא)$/.test(next)) { k = at; break; }
      // "אלרגי לביצים, עוף": the dish itself, said last.
      if (joined && isAllergy && at === words.length - 1 && !found.noKinds.includes('meat') && /^(עוף|פסטה|ספגטי|אורז|קוסקוס|פתיתים)$/.test(next)) break;
      const list = [...words];
      if (!first && /^ו[א-ת]{2}/.test(next) && (isKnown(core(next.slice(1), words[at + 1])) || !isKnown(next))) list[at] = next = next.slice(1);
      else if (!first && !(joined ? isKnown(core(nameAt(words, at).name)) || wayFrom(next) || tasteFrom(next) : DIET_WORDS[core(next)] || (words[k] === 'בשר' && /^(עוף|הודו|דגים|דג)$/.test(next)))) break;
      k = at + leaveOut(list, at) - 1;
    }
  }
  // "אחד אלרגי לחלב, השני לביצים": the other person, and what is refused for them.
  if (/אלרג|אלגר|רגיש/.test(sentence)) for (let k = words.findIndex(w => /^ו?בלי$/.test(w)) + 1; k > 0 && k < words.length; k++) {
    const w = words[k]!, at = left.indexOf(w), rest = w.replace(/^ו/, ''), thing = core(rest);
    if (at < 0 || !/^ו?ל/.test(w) || thing === w || !isKnown(thing) || /^(מתכון|רוטב|תוספת|ציפוי|מרינדה|תיבול|תבלין|משהו|מה|להכין|לבשל|לעשות|מתאי\S*)$/.test(words[k - 1]!)) continue;
    leaveOut([...words.slice(0, k), rest, ...words.slice(k + 1)], k); left.splice(at, 1);
  }
  // A refusal that was put in a way that is not known: better one dish less than an egg for somebody who must not have it.
  const alarm = rest.match(ALARM);
  if (alarm) {
    const after = rest.slice(alarm.index! + alarm[0].length).split(/\s+/), end = after.findIndex((w, k) => (/^(אבל|כן)$/.test(w) && !/^(גם|אסור|לא|בלי)$/.test(after[k + 1] ?? '')) || (w === 'עם' && /^(משהו|אפשר|רק|,)$/.test(after[k - 1] ?? '')));
    for (const w of end < 0 ? after : after.slice(0, end)) {
      const at = left.indexOf(w), thing = core(w.replace(/^ו(?=[א-ת]{3})/, '')), diet = DIET_WORDS[thing], kind = KIND_WORDS[thing];
      if (at < 0 || (!diet && !kind)) continue;
      if (diet) found.diets.push(diet); else found.noKinds.push(kind!);
      left.splice(at, 1);
    }
  }
  // "ביצים היא אלרגית", said first and with anything between: an allergy, and nothing was found that it is to.
  const isHarm = HARM.test(rest);
  if ((isAllergy || isHarm) && !/(?:לא|אין|בלי) \S*אלרג/.test(rest) && !found.diets.length && !found.noKinds.length && !found.without.length) for (const w of [...left]) {
    const diet = DIET_WORDS[core(w)];
    if (diet) { found.diets.push(diet); left.splice(left.indexOf(w), 1); }
  }
  const isRefusing = Boolean(found.diets.length || found.noKinds.length || found.without.length);
  const useful = left.filter(w => !FILLER.test(w) && !(isRefusing && COMPLAINT.test(w)));
  // Better to ask than to be silent. "לא" that was understood is no longer here.
  if (SIGN.test(left.join(' '))) for (const word of useful) { const name = foodOf(word); if (name && found.doubts.every(d => d.name !== name)) found.doubts.push({ word, name }); }
  // "עם" by itself may be the beginning of a word.
  found.text = (useful.length || found.kosher || found.maxMinutes || found.servings || found.without.length || found.diets.length || found.ways.length || found.noWays.length || found.noKinds.length || found.tastes.length || found.noTastes.length ? useful : left).join(' ');
  found.diets = [...new Set(found.diets)];
  found.without = [...new Set(found.without)];
  found.noWays = [...new Set(found.noWays)];
  found.noKinds = [...new Set(found.noKinds)];
  found.tastes = [...new Set(found.tastes)];
  found.noTastes = [...new Set(found.noTastes)];
  return found;
}

export const dietName = (id: DietId) => DIETS.find(d => d.id === id)!.name;
