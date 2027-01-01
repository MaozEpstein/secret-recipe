import { breaksDiet, DIETS, isMeat, type DietId } from './diet';
import { parseDuration } from './duration';
import { mentions } from './search';
import { once } from './once';
import { heardAs, stockIdOf, stockItem } from './stock';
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
  /** "משהו חם, לא מרק": a kind of dish, by its name. */
  noDishes?: string[];
  /** The tastes as they were typed, for showing them again. */
  tasteWords: string[];
  /** What is looked for although the sentence sounds like a refusal: it is asked about, and not decided. */
  doubts: Array<{ word: string; name: string }>;
}

const NUMBERS: Record<string, string> = { שתי: '2', שלוש: '3', ארבע: '4', חמש: '5', עשר: '10', עשרים: '20', שלושים: '30', ארבעים: '40', חמישים: '50' };
/** A list of words, where "constructor" is not one of them. */
const words = <T,>(list: Record<string, T>): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, list);
const DIET_WORDS: Record<string, DietId> = words({ גלוטן: 'gluten', חלב: 'milk', לקטוז: 'milk', 'מוצרי חלב': 'milk', ביצים: 'eggs', ביצה: 'eggs', אגוזים: 'nuts', בוטנים: 'nuts', סוכר: 'sugar', אלכוהול: 'alcohol', חיטה: 'gluten', סויה: 'soy', שומשום: 'sesame', דגים: 'fish', דג: 'fish', דבש: 'honey', קקאו: 'cocoa', סומסום: 'sesame', בטנים: 'nuts', בוטני: 'nuts', גלותן: 'gluten', גלוטנים: 'gluten', גלוטו: 'gluten', חאלב: 'milk', חלבב: 'milk', ביצימ: 'eggs', ביצין: 'eggs', קשיו: 'nuts', פיסטוקים: 'nuts', פיסטוק: 'nuts', חלמונים: 'eggs', חלבונים: 'eggs', גלוטין: 'gluten', לקטוזה: 'milk', אגוז: 'nuts', בוטן: 'nuts', חמץ: 'chametz', קטניות: 'legumes', קיטניות: 'legumes', קטנית: 'legumes', 'ג׳לטין': 'gelatin', "ג'לטין": 'gelatin', גלטין: 'gelatin' });
/** Another word or spelling for the same thing is refused like the thing itself. */
const FAMILY_OF: Record<string, DietId | undefined> = words({ eggs: 'eggs', milk: 'milk', sesame: 'sesame', nuts: 'nuts', almonds: 'nuts' });
const KIND_WORDS: Record<string, KindId> = words({ בשר: 'meat', בשרי: 'meat', בשרית: 'meat', בשריים: 'meat', חלבי: 'dairy', חלבית: 'dairy', חלביים: 'dairy' });
/** They join the words of a request and ask for nothing themselves. */
const FILLER = /^(וגם|רעיון|רעיונות|תן|תני|תנו|מתחשק|לתת|מאכל|אוכל|תמצא|תמצאי|תראה|תראי|עם|מתכון|מתכונים|למתכון|משהו|אני|רוצה|רוצים|צריך|צריכה|צריכים|בא|לי|לנו|של|יש|שיש|בו|גם|זה|קצת|לא|ולא|יותר|להכין|שלוקח|לוקח|בערך|טעם|בטעם|מדי|ממש|מאוד|מוכן|מוכנה|או|כמו|הבן|הבת|הילד|הילדה|בעלי|אשתי|שלי|שלו|שלה|שלנו|אנחנו|הוא|היא|זוגי|בבית|יכול|יכולה|יכולים|אוכלת|אוכלים|אסור|לו|לה|להם|מסוגל|מסוגלת|לגעת|נוגע|נוגעת|אלרגי|אלרגית|אלרגיה)$/;

/** Written without final letters, as the search compares. */
const SOFT = /^(מחפש|מחפשת|שיהיה|אולי|העיקר|הרופא|אמר|ו?מה|איכ|אפשר|לעשות|עושימ|עושה|מכינימ|לבשל|מבשלימ|לאכול|אוכל|נשאר[הו]?|ו?נשארו|שאריות|מלא|רק|אבל|כי|אז|היומ|עכשיו|מחר|טעימ|טעימה|טוב|נחמד|פשוט|פשוטה|ארוחה|ארוחת|לארוחת|מנה|מנת|ערב|צהרימ|בוקר|לילדימ|הילדימ|ילדימ|לאורחימ|אורחימ|חמ|חמה|וחמ|קל|קלה|קילו|קג|גרמ|ליטר|חצי|רבע|חבילת|חבילה|קופסת|קופסה|קופסאת|כמה|וקצת|שני|ושני|שתי|ושתי|אחד|אחת|שלושה|שלוש|ארבעה|ובא|ויש|במקרר|בבקשה|תודה|רבה|מקסימומ|רעב|רעבה|רעבימ|בשביל|אנשימ|סועדימ|לשנימ|ביתי|ביתית|על|את|ליד|אחרי|מתחשק|לאפות|מתאימ|מתאימה|עיפ|עיפה|תנ|תני|חולה|לחולימ|שפעת|לילדה|לילד|בנ|בת|בני|שלא|אוכלימ|כלומ|שהילדימ|יאהבו|הכל|הכול|קר|קרה|בררנימ|בררנ|בררנית|לגנ|לבית|ספר|לעבודה|לקחת|עשר|באימ|אלי|ראשונה|עיקרית|קטנ|קטנה|מנחמ|אש|מפנק|מפנקת|משעממ|תפתיע|תפתיעו|אותי|אותנו|קליל|קלילה|בחוצ|עד|דחופ|פשוטימ|אחר|אחרת|חדש|חדשה|מיוחד|מיוחדת|חוזרימ|בעוד|הערב|בערב|בצהרימ|בבוקר|במטבח|ילד|ילדה|שילד|דברימ|בריא|בריאה|משו|מנחמת|מנחמימ|משביע|משביעה|מרשימ|מרשימה|שונה|מענינ|מענינת|כיפי|כיפית|כיף|מזינ|מזינה|זול|זולה|זוגי|זוגית|רומנטי|רומנטית|משפחתי|משפחתית|למשפחה|משפחה|חגיגי|חגיגית|מוסכ|לנשנש|נשנוש|לנשנוש|מול|הטלויזיה|הטלוויזיה|אימונ|האימונ|לערב|לבוקר|לצהרימ|לחורפ|לקיצ|בחורפ|בקיצ|חורפי|חורפית|קיצי|קיצית|שישי|שאפשר|שקל|מראש|להקפיא|עוד|חבר|החבר|החברה|חברימ|סבתא|לסבתא|לסבא|לבעלי|לאשתי|בגנ|בכיתה|לכיתה|שישבת|עדיפ|רצוי|אמ|חשוב|חייב|חייבת|חיב|חיבת|להיות|מספיק|מכיל|מכילה|חמורה|בכלל|בזה|מוספ|חיות|טרי|טריות|לעמוד|כוח|כח|ואינ|גמור|גמורה|מעיפות|עצלנ|עצלנית|מגניב|מושלמ|מושלמת|מהממ|שוה|סטודנטימ|לסטודנט|בדירה|במעונות|רבות|הרבה|מצרכימ|רגילה|רגיל|קלאסי|קלאסית|מסורתי|דחופה|יקר|שמימ|להחליפ|בבית|אינ|הגנ|הכיתה|חומרימ|משמרימ|\d+)$/;
/** Words of a request that no recipe has to have: they help when they are there, and do not spoil it when they are not. */
export const isSoft = (word: string) => { const w = word.replace(/יי+/g, 'י').replace(/[ךםןףץ]/g, c => 'כמנפצ'['ךםןףץ'.indexOf(c)]!); return SOFT.test(w) || (/^ו[א-ת]{3}/.test(w) && SOFT.test(w.slice(1))); };
const LACKS = /(^|\s)(?:[ושכ]{0,2}(?:אזל|נגמר)[הו]?(?: לי| לנו| בבית)?|ו?אין (?:לי|לנו|בבית)(?: (?:בבית|יותר|כרגע))?|ו?(?:נגמר|לא נשאר)[הו]?(?: לי| לנו)?|ו?(?:אני )?(?:שונא|לא אוהב|לא אוכל)(?:ת|ים|ות)?(?: את)?|ו?לא יכול(?:ה|ים|ות)? לאכול|ו?אסור(?: (?:לי|לו|לה|לנו|להם|לילד|לילדה|לילדים|לבן|לבת|לבעלי|לאשתי|לאכול|לגעת|להביא(?: לגן| לכיתה)?|לה[א-ת]{3,}))*)(?=\s+(?!כוח|כח|זמן|מושג|חשק|רעיון|סבלנות|מה|הרבה)[א-ת])/g;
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
const FREE = /(^|\s)[וש]{0,2}(?:נטול(?:ת|י|ות)?\s+|(?:חופשי(?:ת|ים)?|חף|חפה|חפים|חפות|נקי|נקייה|נקיים|נקיות)\s+מ(?:כל |-?)|ללא\s+|[וש]?אין ב(?:ה|ו|הם|הן|זה)\s+(?:לא\s+)?|שלא (?:צרי(?:ך|כה|כים|כות)|דורש(?:ת|ים|ות)?)\s+(?:(?:בה|בו|בזה|בשבילה|בשבילו|להוסיף|לשים|להשתמש)\s+)*ב?|שלא (?:מכיל(?:ה|ים|ות)?|כולל(?:ת|ים|ות)?|[ית]כיל[ו]?|[ית]כלול)\s+|(?:חוץ|נמנע(?:ת|ים|ות)?)\s+מ-?|פרט\s+ל-?|למעט\s+)(?!זה)(?=[א-ת]{2})/g;
const QUICK = /(^|\s)(ו?מהיר(ה|ים|ות)?|מהר|זריז(ה|ים|ות)?|בזריזות|ו?אין (לי |לנו )?((הרבה )?זמן|(כוח|כח|חשק|סבלנות)( לבשל| לכלום| לעמוד| לעבוד)?))(?=\s|$)/g;
/** Another request joined to the one before: "בלי גלוטן וצמחוני". It is not one more thing to leave out. */
const JOINED = /(^|\s)ו-?(?=(?:ל-?)?(?:צליאק|צמחוני|טבעוני|פרווה|פרוה|כשר לפסח|לפסח)(?:ת|ית|ים|ות)?(?=\s|$|,))/g;
const PASSOVER = /(^|\s)(?:ו?כשר(?:ה|ים|ות)?\s+)?(?:(?:ל|ב|ל?ליל\s+ה?|ל?חג\s+ה?)?פסח|ל?ליל ה?סדר)(?=[\s,.!?]|$)/g;
/** "לשישה עשר", with the words in every spelling that people use. */
const TEENS = [[/אחד|אחת/, 1], [/שניי?ם|שתיי?ם|שנים|שנים|שתים/, 2], [/שלושה|שלוש/, 3], [/ארבעה|ארבע/, 4], [/חמישה|חמש/, 5], [/שישה|שש/, 6], [/שבעה|שבע/, 7], [/שמונה/, 8], [/תשעה|תשע/, 9]] as const;
const teens = (text: string) => text.replace(/(^|\s)ל([א-ת]+)[\s-](?:עשר|עשרה)(?=\s|$)/g, (all, a: string, w: string) => { const n = TEENS.find(([say]) => new RegExp(`^(?:${say.source})$`).test(w)); return n ? `${a}ל-${10 + n[1]}` : all; }).replace(/(^|\s)לעשרים(?=\s+(?:אנשים|סועדים|איש|נפשות|אורחים|מנות)|\s*$)/g, '$1ל-20');
const PEOPLE: Record<string, number> = { 'לאדם אחד': 1, לשניים: 2, לשנינו: 2, לזוג: 2, לשלושה: 3, לארבעה: 4, לחמישה: 5, לשישה: 6, לשבעה: 7, לשמונה: 8, לתשעה: 9, לעשרה: 10 };
const FOR = new RegExp(String.raw`(?:^|\s)(?:ל-?\s?(\d{1,2})(?!\s*(?:דק|שע|\d|%|גרם|כוס))|(${Object.keys(PEOPLE).join('|')}))(?:\s+(?:אנשים|סועדים|איש|נפשות|אורחים|מנות))?(?=\s|$)|(?:^|\s)(\d{1,2})\s+(?:אנשים|סועדים|איש|נפשות|אורחים|מנות)(?=\s|$)`);

const MANY: Record<string, number> = words({ שני: 2, שתי: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, חמש: 5, שישה: 6, שש: 6, שבעה: 7, שבע: 7, שמונה: 8, תשעה: 9, תשע: 9, עשרה: 10, עשר: 10 });
const COUNTED = new RegExp(String.raw`(^|\s)[ול]{0,2}-?(\d{1,2}|${Object.keys(MANY).join('|')}) (אנשים|נפשות|סועדים|אורחים|איש|מבוגרים|ילדים|ילדות|נכדים|נכדות)(?: מבוגרים)?(?=\s|$)(?! (?:אלרג|רגיש|לא |צמחוני|טבעוני))`, 'g');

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

/** Liver and tongue have no shelf, and are in the lists of what people leave out. Only for what is refused: many of them are also names of dishes. */
const isListed = once((name: string) => name.length > 2 && !/^(צלי|כתף|שריר|סול|קוד|פול|לוז|שאור|ציטי|מוסר|פרידה|נסיכה|טוסט|בצק|פילו|מצה)$/.test(name) && DIETS.some(d => breaksDiet(name, [d.id])));

/** Whether anything at all is known by this name; "בלי פחמימות" leaves nothing out, and that has to be said. */
export const isFood = (name: string) => isKnown(name) || isListed(name) || isKnown(name.split(' ')[0]!);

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
const nearly = (word: string) => word === 'הלב' ? 'חלב' : ['גלוטן', 'לקטוז', 'ביצים', 'אגוזים', 'בוטנים', 'שומשום'].find(w => {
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
const AFTER = new RegExp(`(^|\\s)(?:את )?[הו]?(${FOODS})(?: ,)? (?:(?:הוא|היא|הם|הן|אני|אנחנו|זה|לו|לה|לי) )*(?:[-=]\\s*)?(?:(?:ממש|בחיים|בשום אופן|בכלל) )?(?:לא(?: (?:אוכל|אוהב|שות|יכול|נוגע)\\S*)?|עוש(?:ה|ים|ות) (?:לי|לו|לה|לנו) (?:רע|פריחה|אלרגיה|כאב בטן)|(?:מסוכ[א-ת]+|מזיק(?:ה|ים|ות)?)(?: (?:לי|לו|לה|לנו|להם))?|להוריד|אסור(?:ה|ים|ות)?(?: (?:לו|לה|לי|לנו|להם|בגן|בכיתה|בכלל))*|מחוץ לתחום)\\s*(?=$|,|!)`, 'g');
/** "שקדים לא": anything at all, said before its refusal. */
const LAST_NO = /(^|\s)([א-ת׳]{2,})(?: ([א-ת׳]{2,}))? לא(?=\s*(?:$|,|!))/g;
/** Said anywhere, it means that what is named after it must not be in the dish. */
const ALARM = /(?<!(?:לא|אין|בלי) )(?:אלרג|אלארג|רגיש)|allerg|intoleran|(?:^|\s)[שוכ]*(?:לא|אינ[והםן]|בלי)\s+(?:\S+\s+)?(?:אוכל|שות|יכול|מסוגל|נוג|מכיל|כולל|לשים|להשתמש|להוסיף|סובל|מעכל|מעוני|קני|שיהי|יהי|זכר|שום|כל)|(?:^|\s)[שוכב]*(?:אי אפשר(?! בלי)|אל תשי|תוריד|אין (?:אצלנו|בזה|שם)|מגיב|מתנפח|פריחה|מקיא|נחנק|אנפיל|אפיפן|איסור|אסר|מתרחק|נגמל|גמיל|הפסקתי|הורדתי|הורידה|(?<!לא )(?:ויתר|מוותר)|(?:אי|חוסר) סבילות|שאין|מינוס|אפס|הימנע|אסור|נקי|להימנע|נמנע|מלבד|להוריד|הורדנו|הפסקנו)/i;

const foodOf = (w: string) => { const c = core(bare(w.replace(/^ו(?=[א-ת]{3})/, ''))); return isKnown(c) ? c : isKnown(core(w)) ? core(w) : [w.replace(/^ו?[הבלמ](?=[א-ת]{3})/, ''), bare(w), w].find(isListed) ?? null; };
/** The refusal and then the food, with a button or without one: "לא סובל עגבניות", "אל תשימו בצל". */
const NOT = /(^|\s)(?:נא )?[שוכה]{0,2}(?:(?:לא|אל|בלי|ללא) (?:סובל|נוגע|מתקרב|מתחבר|אוהב|אוכל|שות|מעכל|לשים|להוסיף|להכניס|לתת|מתחשק|בא (?:לי|לנו|לו|לה)|משהו|מאכל|תשי|תוסי|תכני|יהי|תהי|להשתמש)\S*|אסרו?ה? על\S+|להימנע|נמנע\S*|מגיב\S*|שונא\S*|מלבד|אפס|(?:תוריד|הוריד|להוריד)\S*|איכס|אין לשים|(?<!(?:לא|בלי|אל|אסור|אפשר|יכול|יכולה) )לוותר|שכחתי לקנות|(?:הפסי?ק\S*|(?:לא מוכ[נן]\S*|מסרב\S*) ?(?:לאכול|לגעת))|(?<!לא )נמאס(?: (?:לי|לנו|לו|לה|להם))?(?: כבר)?|לא (?:שמי?ם|שמה|מבשל\S*|מסתדר\S*|מקבל\S*|יכול\S* להריח)|(?:צרבת|פריחה|גזים|בחילה|בטן|נגעל\S*|לסבול|פרצופים|חולה|מתה?|מתרחק\S*|סובל\S*)(?= מ)|(?<!לא )ויתר\S*(?= על))(?: (?:שם|משהו|מאכל|אוכל|שום דבר|אצלנו|אצלי|בזה|בו|בה|לי|לנו|לו|לה|בכלל|את|על|עם|לאכול|לגעת))* ([א-ת׳']+)(?: ([א-ת׳']+))?/g;
/** The food and then the refusal: "פטריות אסור לה", "החלב נגמר", "ביצים וחלב אסור לו". */
const FIRST = /(^|\s)(?:את )?([א-ת׳']{2,}(?: ו[א-ת׳']{2,}){0,2}) (?:(?:זה|הוא|היא|הם|הן|אני|אנחנו|ממש) )*(?:לא(?: (?:אוכל|אוהב|סובל|נוגע|יכול|אופציה|בשביל)\S*| באו?ת? בחשבון| באים בחשבון| תודה)?|איכס|אסור\S*(?: (?:לי|לו|לה|לנו|להם))?|בעיה|סכנה|מסוכ\S*|(?:נגמר|אזל)\S*(?: (?:לי|לנו|בבית))*|התקלקל\S*|מנפח\S* \S+|עוש\S* (?:לי|לו|לה|לנו) (?!טוב|חשק)\S+(?: בטן)?|הורג\S*(?: \S+){0,3})(?: (?:אצלנו|בכלל|לילד|לילדה))?(?=\s*(?:$|,|!))/g;
/** The same, for a name of two words: "תפוחי אדמה נגמרו". */
const FIRST_LONG = new RegExp(FIRST.source.replace("([א-ת׳']{2,}(?: ו[א-ת׳']{2,}){0,2})", "([א-ת׳']{2,}) ([א-ת׳']{2,})"), 'g');
/** "תחליף ביצים לעוגה": what has to be replaced is not there. */
const INSTEAD = /(^|\s)(?:תחליפ?ף?(?:ים)? (?:ל|של )?|במקום )ה?(גלוטן|חלב|לקטוז|ביצים|ביצה|אגוזים|בוטנים|שומשום|סויה|סוכר)(?=\s|$|,)/g;
const firstSaid = (text: string) => text.replace(/(^|[\s,])([א-ת׳']+) כן(?=\s*(?:$|[,.!]))/g, (all, a: string, w: string) => (foodOf(w) ? `${a} אבל עם ${w} ` : all))
  .replace(FIRST_LONG, (all, a: string, one: string, two: string) => { const w = firstOfTwo(one, two); return w ? `${a}בלי ${w} ${two} ` : all; }).replace(FIRST, (all, a: string, list: string) => {
  const w = list.split(' ').map(foodOf);
  return w.every(Boolean) ? a + w.map(x => `בלי ${x} `).join('') : w.at(-1) ? `${a}${list.split(' ').slice(0, -1).join(' ')} בלי ${w.at(-1)} ` : all;
});
const thenSaid = (text: string) => text.replace(NOT, (all, a: string, w: string, next?: string) => {
  const two = next && [`${w} ${next}`, `${w.slice(1)} ${next}`].find((n, k) => (!k || /^[במל]/.test(w)) && stockIdOf(n) !== null), one = foodOf(w);
  if (two && (!one || BEGINS.test(one) || stockIdOf(two) !== stockIdOf(one))) return `${a}בלי ${firstOfTwo(w, next) ?? two.split(' ')[0]} ${next}`;
  // "לא נוגע בקטשופ": not known, and then it is said that it is not.
  const bound = /נוגע|לגעת|נגעל|נמאס|מתחבר|מגיב|מתרחק|חולה|סובל\S* מ/.test(all) && /^[במל][א-ת]{3}/.test(w), name = bound ? w.slice(1) : w;
  const isUnknown = (bound || /סובל|לאכול|מסתדר|הפסי?ק|הוריד/.test(all)) && name.length > 2 && !/^ל/.test(name) && !FILLER.test(name) && !isSoft(name);
  return one || isUnknown ? `${a}בלי ${one ?? name}${next ? ` ${next}` : ''}` : all;
}).replace(INSTEAD, '$1בלי $2');
const DRAWN: Record<string, string> = { '🥚': 'ביצים', '🥛': 'חלב', '🥜': 'אגוזים', '🌾': 'גלוטן', '🧀': 'גבינה', '🐟': 'דגים', '🍅': 'עגבניות', '🧅': 'בצל', '🧄': 'שום', '🍄': 'פטריות' };
/**
 * Every word that says no. What it refuses is the first food after it, in the same part of the sentence, whatever stands between:
 * "אני לא בקטע של פטריות", "אין מצב לבצל", "תוותר על הבצל". So no list of verbs has to be complete.
 */
const SAYS_NO = /^[ושכ]{0,2}(?:לא|אל|פחות|אין|אינ(?:ו|ה|י|נו|ן|ם|ני)|איננ(?:ו|ה|י)|אסור|אסר[הו]?|ל?הפסיק\S*|[תנאמלי]?ווי?תר\S*|ויתר\S*|(?:ת|נ|לה)(?:וריד|וציא)\S*|חלאס|די|מספיק|ת?עזו?ב[וי]?|תשכח[וי]?|הוצאנו|הוצאתי)$/;
/** "תוציאי לי מתכון", "הוצאתי עוף מהמקפיא", "עזבו, תנו לי", "פחות עבודה": none of these refuses what comes later. */
const TAKES = /^(?:(?:ת|נ|לה)(?:וריד|וציא)\S*|הוצאנו|הוצאתי)$/, FROM = /^מה?(?:מקפיא|מקרר|פריזר|קופסה|קופסא|ארון|מזווה|שקית|מדף)$/, ASKS = /^(?:תנ?[ןוי]?|תביא[וי]?|משהו|מתכון|מתכונים|רעיון|רעיונות|רוצה|רוצים|בא|מחפש|מחפשת)$/, WORK_LESS = /^(?:מ\S*|\d+|עבודה|כלים|זמן|מאמץ|בלאגן|בלגן|מצרכים|מרכיבים|שלבים)$/;
const isOther = (words: string[], k: number) => { const w = words[k]!, next = words[k + 1] ?? ''; return (TAKES.test(w) && (/^(?:לי|לנו)$/.test(next) || words.slice(k + 1).some(x => FROM.test(x)) || (/^להוציא$/.test(w) && /^מ/.test(next)))) || (/^ת?עזו?ב[וי]?$/.test(w) && (ASKS.test(next) || next === ',')) || (/פחות$/.test(w) && WORK_LESS.test(next) && !foodOf(next)) || (/^אין$/.test(w) && (next === 'על' || (next === 'יותר' && /^מ/.test(words[k + 3] ?? '')))) || (/^(?:משהו|מתכון|ארוחה|מנה|תבשיל|אוכל)$/.test(words[k - 1] ?? '') && words[k + 2] === 'עם' && !foodOf(next) && !tasteFrom(next) && !wayFrom(next)); };
/** Some only when "עם" comes next: "די עם העוף", and not "מספיק לארבעה". */
const ONLY_WITH = /^(?:חלאס|די|מספיק)$/;
const ENDS_NO = /^(?:,|אבל|אך|כן|רק|אלא|יש|ויש|אז|כי|ובלי|בלי|ללא|וללא|במקום)$/;
/** After these the "no" is about something else: "אין לי מושג מה לעשות עם עוף", "אין כמו עוף". */
const OTHER_NO = /^(?:כמו|מה|איך|מושג|רעיון|זמן|כוח|כח|חשק|סבלנות|הרבה|מספיק|מזמן|סתם|ספק|לשכוח|צמחוני\S*|טבעוני\S*|אלרג\S*|רגיש\S*|חייב\S*|חובה|בעיה|משנה|אכפת|מפריע)$/;
/** Work that is told by its verb. */
const WORK: Record<string, WayId | undefined> = words({ לטגן: 'pan', לאפות: 'oven', ללוש: 'knead', להתפיח: 'rise' });
/** Where the thing stands that a "no" at a place refuses; -1 when it refuses nothing that is known. */
function refusedAfter(words: string[], k: number): number {
  if (!SAYS_NO.test(words[k]!) || (k > 0 && (/^איך$/.test(words[k - 1]!) || (/^ו?(?:לא|אל|בלי|ללא)$/.test(words[k - 1]!) && !/^ו?לא$/.test(words[k]!)))) || (ONLY_WITH.test(words[k]!) && !/^(עם|כבר)$/.test(words[k + 1] ?? ''))) return -1;
  if (isOther(words, k)) return -1;
  for (let at = k + 1, strangers = 0, said = 0; at < words.length; at++) {
    const w = words[at]!;
    // "אני לא בררנית, משהו עם עוף": a new request begins. "לא רוצה משהו עם עוף" is still the same.
    if ((said && ASKS.test(w)) || w === 'מדי') return -1;
    if (!/^(?:רוצה|רוצים|בא|מתחשק|לי|לנו|לו|לה|להם|אוכל\S*|אוהב\S*|יכול\S*|משהו|שום|אף|עוד|עם|של|את|היום|עכשיו|הערב|יותר|לאכול|להכין|לבשל|מצב|סיכוי)$/.test(w) && !(words[k] === 'אל' && at === k + 1)) said++;
    // Two of them are none: "לא ויתרתי על ביצים".
    if (ENDS_NO.test(w) || OTHER_NO.test(w) || SAYS_NO.test(w)) return -1;
    if (tasteFrom(w) || wayFrom(w) || WORK[w] || isKnown(w) || isKnown(bare(w)) || firstOfTwo(w, words[at + 1]) || (!isSoft(w) && !FILLER.test(w) && foodOf(w))) return at;
    if (!FILLER.test(w) && !isSoft(w)) strangers++;
    if (strangers > 3 || (w === 'עם' && strangers > 1)) return -1;
  }
  return -1;
}
/** "לתפוחי אדמה", "מהבשר הטחון": a name of two words that has a letter before it. Returns its first word by itself. */
function firstOfTwo(word: string, next?: string): string | null {
  if (!next || next === ',') return null;
  for (const w of [word.replace(/^ו?[בלמ]ה(?=[א-ת]{3})/, ''), word.replace(/^ו?[הבלמ](?=[א-ת]{3})/, ''), word.replace(/^ו(?=[א-ת]{3})/, ''), word].sort((a, b) => a.length - b.length)) if (stockIdOf(`${w} ${next}`) && nameAt([w, next], 0).length === 2) return w;
  return null;
}
/** Signs of a refusal that no rule here has read. */
const SIGN = /(^|\s)[שוכה]{0,2}(לא|אל|אין|אינ[והםן]|אסור\S*|אסר\S*|בעיה|סכנה|מסוכן|איכס|במקום|תחליף|נגמר\S*|התקלקל\S*)(?=\s|$)|(?:^|\s)[שלהוכ]{0,2}[אע]?ל?רגי(?!ל)|רגיש|שונא|נגעל|בחיל|כואב|כאב|בטן|פריח|צרבת|מנפח|הורג|מסרב|הפסי?ק|נמאס|מוריד|תוריד|הוריד|לוותר|ויתר|הפסק|סובל|תגוב/;

/** Other ways of saying what is known already. Read first, in this order. */
const FOOD_OF = '(?:גלוטן|חלב|לקטוז|ביצים|ביצה|אגוזים|בוטנים|שומשום|סויה|דגים|חיטה|סוכר)';
const RESAID: Array<[RegExp, string]> = [
  // How much, and not what: "לא אוהב במיוחד סלק", "אסור בהחלט".
  [/(^|\s)(?:במיוחד|בהחלט|לגמרי|לחלוטין|באמת|כל[- ]כך|הכי|נוראית?|הפעם)(?=\s|$|[,.!?])/g, '$1'],
  [/(^|\s)(ו?)(?:מבלי|בלא) (?:להשתמש ב|לשים |להוסיף )?(?=[א-ת])/g, '$1$2בלי '],
  [/(^|\s)(ו?(?:בלי|ללא)) (?:אף|כל|גרם|גרגר|פירור)(?: של)?(?= [א-ת]{2})/g, '$1$2'],
  [/(^|\s)(?:אין|בלי)(?: (?:לי|לנו))? (?:כוח|כח|זמן|חשק|סבלנות) (?:לשטוף|להדיח|לנקות|ללכלך) (?:הרבה )?כלים(?=\s|$|[,.!?])/g, '$1בלי כלים'],
  [/(^|\s)(?:אין|בלי)(?: (?:לי|לנו))? (?:כוח|כח|חשק|סבלנות) (?=(?:לטגן|לאפות|ללוש|להתפיח)(?:\s|$|[,.!?]))/g, '$1בלי '],
  [/((?:^|\s)(?:ו?בלי|ו?ללא|\S*אלרג\S*|רגיש\S*) [^,.]*?),? (?:כולל|ובמיוחד|ובעיקר) (?=[א-ת]{2})/g, '$1 , '],
  [/(^|\s)קשה (?:לי|לנו|לו|לה|להם) (?:לעכל|לאכול)(?: את)?(?=\s)/g, '$1בלי'],
  [/חלב,? ו(?:בלי |ללא |ל)?(?:כל )?מוצרי[ו]/g, 'חלב'],
  [/(^|\s)עד (?:ה?שעה )?(?:שש|שבע|שמונה|תשע)(?=\s*(?:$|[,.!?]))/g, '$1'],
  [/(^|\s)(?:בלי|לא) לבשל (?:יותר מדי|הרבה)(?=\s|$|[,.!?])/g, '$1'],
  [/(^|\s)לא צמחוני(?:ת|ים|ות)?(?=\s|$|[,.!?])/g, '$1'],
  [/(^|\s)(?:אף אחד |אצלנו )*לא אלרג(?:י|ית|ים|יים)(?= (?:אפשר|עם|משהו|אז)|\s*[,.!?]|\s*$)/g, '$1'],
  [/(^|\s)(?:בלי|לא) (?:להדליק|להפעיל) (?:את )?ה?אש(?=\s|$|[,.!?])/g, '$1בלי אש'],
  [/(^|\s)(?:בלי|לא)(?: (?:לערבב|ערבוב)(?: של)?) בשר (?:ו|עם |ו?ב)חלב(?=\s|$|[,.!?])/g, '$1'],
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
  [/(^|\s)(?<!(?:בחיים|פעם|לעולם|בעיקר) )(?:לא|ולא) (?:כבד(?! עוף)|כבדה|יקר|יקרה|מסובך|מסובכת|קשה)(?: מדי)?(?=\s|$|,)/g, '$1'],
  [/(^|\s)לא (?:(?:שוב פעם|שוב|עוד פעם|עוד|הפעם|היום)|(?:מתאימ?ם?(?:ה|ות)?) (?:לי|לו|לה|לנו)) (?=[א-ת]{2})/g, '$1לא '],
  // "הגן לא מרשה בוטנים".
  [/(^|\s)לא (?:מרשה|מרשים|מאשר|מאשרים)(?: (?:להביא|להכניס|לשים))? (?=[א-ת]{2})/g, '$1לא '],
  [/גבינה (?:אבל )?לא צהובה/g, 'גבינה בלי גבינה צהובה'], [/עוף (?:אבל )?לא חזה(?: עוף)?(?=\s|$|,)/g, 'עוף בלי חזה עוף'],
  // Typed in a hurry. חלבה is a word of its own.
  [/(^|\s)([לה]?)(?:חלהב|חללב)(?=\s|$|,)/g, '$1$2חלב'], [/(^|\s)קצוצות(?=\s|$)/g, '$1קציצות'],
  [/(^|\s)(?:אבל )?לא (?:ב|עם )(?=רוטב )/g, '$1בלי '],
];
/** "תחליף לשמנת מתוקה", "במה להחליף ביצים": what has to be replaced is not there. */
const REPLACED = /(^|\s)(?:תחליפ?ף?(?:ים)? (?:ל-?|של )|(?:במה|איך|אפשר|מה) (?:אפשר )?(?:להחליף|מחליפים) (?:את )?|מה שמים במקום )ה?([א-ת׳']+)(?: ([א-ת׳']+))?/g;
/** "בלי שום בצל" is any onion, or garlic and onion. Neither way with onion. */
const NO_GARLIC = /(^|\s)(ו?בלי|ו?ללא) שום ([א-ת׳']+)/g;
const resaid = (text: string) => RESAID.reduce((t, [say, as]) => t.replace(say, as), text)
  .replace(REPLACED, (all, a: string, one: string, next?: string) => { const both = next && stockIdOf(one + ' ' + next), long = both && stockItem(both)?.words?.concat(stockItem(both)!.name).some(w => w.includes(' ')) && both !== stockIdOf(one); return long || (both && next && isNameWithTaste(one, next)) ? a + 'בלי ' + one + ' ' + next : foodOf(one) ? a + 'בלי ' + one + (next ? ' ' + next : '') : all; })
  .replace(/(^|\s)במקום (?:שום(?=\s)\s*|(?=([א-ת׳']+)))/g, (all, a: string, w: string = 'שום', at: number, rest: string) => (foodOf(w) || firstOfTwo(w, all && rest.slice(at + all.length).trim().split(/\s+/)[1]) ? `${a}בלי ${w === 'שום' ? 'שום , ' : ''}` : all))
  .replace(NO_GARLIC, (all, a: string, no: string, w: string) => (foodOf(w) && !w.startsWith('ו') ? a + no + ' שום , ' + w : all));

/** A "no" that refuses nothing: "לא אכפת לי שיהיה בצל", "אין בעיה עם ביצים", "מזמן לא אכלנו דגים", "אין ארוחה בלי לחם". */
const NO_AT_ALL: Array<[RegExp, string]> = [
  [/(^|\s)(?:אין|לא נשאר[הו]?|לא נותר[הו]?)(?: (?:לי|לנו|בבית|במקרר|היום|יותר))* (?:כלום|שום דבר|דבר)(?: (?:לי|לנו|בבית|במקרר|היום))*,? (?:חוץ מ-?|מלבד |למעט |פרט ל-?|רק |אלא )/g, '$1יש '],
  [/(^|\s)(?:זה )?לא (?:אכפת|איכפת|מפריע|מזיז)(?: (?:לי|לנו|לו|לה|להם))?(?: (?:עם|אם|ש?יש|ש?יהיה|ש?יהיו|ש?תהיה|גם|זה|בו|בזה|בלי|ללא))*(?: [א-ת׳']+)?(?=\s|$|[,.!?])/g, '$1'],
  [/(^|\s)(?:זה )?לא (?:חייב|מוכרח|חובה)\S*(?: (?:להיות|שיהיה))? (?:בלי|ללא) [א-ת׳']+(?=\s|$|[,.!?])/g, '$1'],
  [/(^|\s)(?:(?:אין|לא)(?: (?:לי|לנו|לו|לה|להם))?(?: שום)? בעיה(?: (?:לי|לנו))?|(?:עוד |עדיין )?לא (?:נגמר|אזל)\S*)(?: (?:לי|לנו|עם|אם|ש?יש|ש?יהיה|ש?יהיו|גם))* (?!בלי|ללא|אבל|לוותר|להוריד|להוציא|ש?אין)[א-ת׳']+(?=\s|$|[,.!?])/g, '$1'],
  // "לא רק ביצים, גם חלב אסור": both.
  [/(^|\s)[וש]?לא רק (?!ש)(?=[א-ת].*(?:אסור|אלרג|רגיש))/g, '$1בלי '], [/(?<=(?:אסור|בלי|אלרג\S*) .*) אלא גם (?=[א-ת])/g, ' , בלי '],
  [/(^|\s)[וש]?לא רק (?=[א-ת])/g, '$1'], [/(^|\s)למה (?:ש?לא) (?!אוכל|אוהב|יכול)(?=[א-ת])/g, '$1'],
  // What was not eaten for a long time is wanted. "לא קנינו" is something else.
  [/(^|\s)(?:(?:מזמן|אף|פעם|עוד|עדיין|מעולם|כבר) )*לא (?:אכל|ניס|הכנ|בישל|טעמ|עש|אפ|טיגנ)י?(?:תי|נו)(?: (?:אף פעם|מזמן|עדיין))?(?=\s)/g, '$1'],
  [/(^|\s)איך לא ל(?!שים|הוסיף|השתמש|הכניס)[א-ת]+(?=\s)/g, '$1'], [/(^|\s)אין (?:לי )?כמו (?=[א-ת])/g, '$1'], [/(^|\s)לא משנה(?: (?:לי|לנו))?(?: (?:מה|איך|כמה))?(?=\s|$|[,.!?])/g, '$1'],
  [/(^|\s)(?:אני |אנחנו )?לא (?:יודע|מצליח|הצלח|בטוח)\S*(?: ל[א-ת]+)?(?=\s)/g, '$1'],
  [/(^|\s)בלי (ה?[א-ת׳']+) זה לא (?:זה|אותו|שווה|טעים)(?: דבר)?(?=\s|$|[,.!?])/g, '$1עם $2'],
];
const TWICE = /(^|\s)(?:[שו]?(?:אני |אנחנו )?לא רוצ(?:ה|ים|ות)(?: (?:משהו|אוכל|ארוחה|מנה|שבת|חג|חיים|יום|ערב|בוקר)){1,2}|אין (?:ארוחה|שבת|חג|חיים|יום|ערב|בוקר)) (?:בלי|ללא) /g;
const noAtAll = (text: string) => { const t = NO_AT_ALL.reduce((x, [say, as]) => x.replace(say, as), text); return /אלרג|רגיש|צליאק/.test(text) ? t : t.replace(TWICE, '$1עם '); };

/** "לארבעה, בעצם לשישה", "עם גבינה, בעצם בלי": what is said last is what is meant. An allergy is never taken back. */
const CHANGED = /(?:\s*[,.!]\s*|\s+)(?:(?:או|אה|טוב|לא|רגע|אז)\s*,?\s+)*(?:בעצם|סליחה|התכוונתי|טעות|תיקון|רגע)(?:\s*,?\s*(?:סליחה|רגע|לא(?=\s*,)|בעצם))*\s*,?\s+|\s*,\s*(?:אה |טוב )?לא\s*[,!]\s*/;
function meant(said: string): string {
  const text = said.replace(/\s*,(?!\d)\s*/g, ' , '), m = text.match(CHANGED);
  if (!m?.index) return said;
  let was = text.slice(0, m.index), now = meant(text.slice(m.index + m[0].length));
  const isAllergy = /אלרג|רגיש|צליאק/.test(text), names = (t: string) => t.split(/[\s,.!?]+/).flatMap(w => foodOf(w) ?? []);
  if (/^(?:בלי|ללא|לא)[\s.!?]*$/.test(now)) { const ends = was.trim().split(/[\s,]+/).slice(-2), last = ends.length > 1 && firstOfTwo(ends[0]!, ends[1]) ? ends.join(' ') : names(was).at(-1); return last ? was.replace(new RegExp(`(?:עם )?\\S*${last}\\S*\\s*$`), '') + ` בלי ${last}` : text; }
  for (const say of [FOR, new RegExp(LENGTH), /(?:^|\s)(?:פרווה|פרוה|חלבי|בשרי)(?:ת|ים|ות)?(?=\s|$|,)/]) if (say.test(teens(was)) && say.test(teens(now))) was = teens(was).replace(say, ' ');
  if (!isAllergy) for (const [, food, next] of now.matchAll(/(?:^|\s)(?:כן|אפשר|מותר|עם)(?: (?:כן|גם|עם))* ([א-ת׳']+)(?: ([א-ת׳']+))?/g)) {
    const long = firstOfTwo(food!, next), both = `${long ?? food} ${next}`;
    // "בלי חלב, בעצם עם חלב סויה": another thing, and the first is refused still.
    if (next && (!long && DIETS.some(d => d.id !== 'meat' && breaksDiet(food!, [d.id]) && !breaksDiet(both, [d.id])) || (stockIdOf(both) !== null && stockIdOf(food!) !== null && stockIdOf(both) !== stockIdOf(food!) && !long))) continue;
    const name = long ? both : foodOf(food!);
    // Of a list only that one is taken back.
    if (name) was = was.replace(new RegExp(`(ו?(?:בלי|ללא) )?ו?ה?${name}(\\s*,\\s*|\\s+או |\\s+ו(?=[א-ת]))?(?=\\s|$|[א-ת])`), (_, no = '', more = '') => (more ? no : ''));
  }
  return `${was} , ${now}`;
}

/** What an app that reads only the names of foods cannot know. It is said, so that nobody trusts the list with it. */
const UNKNOWABLE = /(?:^|\s)[שלהו]{0,2}((?:דל[תי]?|דלי|דלות) (?:ב)?(?:קלוריות|שומן|פחמימות|נתרן|מלח|סוכר)|עשיר[א-ת]* בחלבון|קטוגני\S*|קיטו|דיאט(?!נ)\S*|בהי?ריון|לתינוק\S*|תינוק\S*|פעוט\S*|כשר לפסח|(?:בלי|ללא|אפס) פחמימ\S*|סו?כרת\S*)(?=[\s,.!?]|$)/;
export const unknowable = (sentence: string): string | null => sentence.match(UNKNOWABLE)?.[1] ?? null;

/** Words that are heard like a food and are something else, unless they are what is refused: "יש לכם", and "בלי לכם". */
const isRight = (w: string, no: boolean) => Boolean(DIET_WORDS[w] || KIND_WORDS[w] || wayFrom(w) || tasteFrom(w)) || FILLER.test(w) || (isSoft(w) && !no) || isListed(w);
const heard = (text: string) => { let last = ''; return text.replace(/[א-ת][א-ת׳']*/g, w => { const no = /^ו?(?:בלי|ללא)$/.test(last) || BEGINS.test(last); last = w; if (/^[לב]ל[והא]$/.test(w)) return w; if (isRight(w, no) || (w.length > 3 && /^[והבלמשכ]/.test(w) && isRight(w.slice(1), no))) return w; const f = w.replace(/[כמנפצ]$/, c => 'ךםןףץ'['כמנפצ'.indexOf(c)]!); if (f !== w && (DIET_WORDS[f] || tasteFrom(f) || wayFrom(f))) return f; const loud = w.replace(/ט/g, 'ת'); return loud !== w && wayFrom(loud) ? loud : heardAs(w, no) ?? w; }); };

/** "אסור לתת לו אגוזים", "אסור משהו עם חלב": whatever stands between, what comes at the end is forbidden. */
const BANNED = /(^|[\s,])[וש]?(?:אסור|אי אפשר)(?: (?:לי|לו|לה|לנו|להם|לילד(?:ה|ים|ות)?|לבן|לבת|לתינוק(?:ת)?|לבעלי|לאשתי)(?: שלי| שלנו)?| לתת| לשים| להכין| להגיש| להביא(?: לגן| לכיתה| לבית הספר)?| לגן| לאכול| לגעת| משהו| מאכל(?:ים)?| אוכל| שום דבר| עם| את)+ (?=[א-ת])(?!(?:[א-ת]+ ){0,3}(?:בלי|ללא) )/g;

/** Warnings, and the ways of refusing that are a whole sentence. Read before anything else. */
const PUT_IN = '(?: (?:להביא|לתת|לאכול|להכניס|לשים|להגיש)(?: לגן| לכיתה| לבית הספר)?| את| עם)*';
const WARNED: Array<[RegExp, string]> = [
  [/(^|\s)(?:(?:ה?גן|הגננת|בית הספר|הרופאה?) )?לא ש?(?:אוסר|שונא)(?:ת|ים|ות)?(?: (?:עלי|עליו|עליה|עלינו))?(?: את)?(?: [א-ת׳']+(?: [א-ת׳']+ ו[א-ת׳']+)?)(?=\s*(?:$|[,.!?]))/g, '$1'],
  [new RegExp(`(^|[\\s,])(?:(?:ה?גן|הגננת|בית הספר|הצהרון|הרופאה?|הדיאטנית) )?ש?אוסר(?:ת|ים|ות)?(?: (?:עלי|עליו|עליה|עלינו|עליהם|לי|לו|לה|לנו|להם))?${PUT_IN} (?=[א-ת])`, 'g'), '$1בלי '],
  // Whoever is allergic to seafood is not offered fish either: many are to both, and nobody is harmed by one dish less.
  [/((?:אלרג|רגיש)[א-ת]*) ל-?פירות[ -]ים(?=\s|$|[,.!?])/g, '$1 לדגים , בלי פירות ים'],
  [/(^|\s)(?:[שהו]{0,2}סובל(?:ת|ים|ות)? )?(?:מ-?)?(אי|חוסר) סבילות ל/g, '$1$2 סבילות ל'],
  [/(^|[\s,])(?:זהירות|אזהרה|אזהרת|סכנת(?: חיים)?)(?: ?[:,!-])?(?: מפני)? (?:מ(?=ה?[א-ת]{3}))?(?=[א-ת])(?!\S*(?:אלרג|רגיש|צליאק))/g, '$1בלי '],
  [/(^|[\s,])ל?(?:ת?סנ[ןנ][יו]?)(?: (?:לי|לנו|החוצה|את|בבקשה))* (?=[א-ת])(?!(?:מתכון|מתכונים|לפי|רק|עם|מנות|משהו|הכל|הכול)(?:\s|$))/g, '$1בלי '],
  // "אין לו בעיה עם חלב, רק עם ביצים": it is the second that is the problem.
  [/((?:^|\s)(?:אין|לא) (?:\S+ )?בעיה [^]*(?:רק|אבל) [^]*) כן(?=\s*(?:$|[,.!?]))/g, '$1'],
  [/(^|\s)(?:אין|לא) (?:(?:לי|לו|לה|לנו|להם) )?בעיה (?:לו |לה )?עם ([א-ת׳']+(?: [א-ת׳']+)?)\s*,? (?:רק|אבל|אלא)(?: כן)?(?: יש)?(?: (?:לי|לו|לה|לנו|להם))?(?: בעיה)? עם (?=[א-ת])/g, '$1בלי '],
  [/(^|\s)(?:תוציא[יו]?|הוצא[יו]?) (?:לי|לנו) (?=(?:\S+ )?(?:מתכון|מתכונים|רעיון|רעיונות|משהו|מנה|מנות)(?:\s|$))/g, '$1'],
  [/(^|\s)(?:אני )?לא (?:כל[- ]כך )?(?:טוב|טובה|חזק|חזקה|מומחה|מומחית) ב(?:בישול|הכנת|אפיית|טיגון|אפייה)(?: של)?(?=\s|$|[,.!?])/g, '$1'],
  // Dictation has no commas: "לא אוהבים בצל שום ופטריות".
  [/((?:^|\s)[שו]?(?:לא (?:אוהב|סובל|אוכל)|שונא)(?:ת|ים|ות)?(?: את)?) ([א-ת׳']+) ([א-ת׳']+) ו([א-ת׳']{2,})(?=\s*(?:$|[,.!?]))/g, '$1 $2 | $3 | $4'],
];
const warned = (text: string) => WARNED.reduce((t, [say, as]) => t.replace(say, as), text).replace(/([א-ת׳']+) \| ([א-ת׳']+) \| ([א-ת׳']+)/g, (_, a: string, b: string, c: string) => (firstOfTwo(a, b) || ![a, b, c].every(w => foodOf(w)) ? `${a} ${b} ו${c}` : `${a}, ${b}, ${c}`));

export function understand(sentence: string): Asked {
  const found: Asked = { text: '', without: [], diets: [], ways: [], noWays: [], noKinds: [], tastes: [], noTastes: [], tasteWords: [], doubts: [] };
  let rest = resaid(meant(noAtAll(warned(heard(english(sentence))).replace(BANNED, '$1בלי ')))).replace(/(^|\s)(?:אני )?לא יודע(?:ת|ים|ות)? (?:מה|איך)(?: (?:לעשות|להכין|לבשל|מכינים|עושים))?(?=\s|$)/g, '$1').replace(/(^|\s)(?:(?:לא|אסור|אי אפשר) (?:(?:יכול|מוכנ|מוכן)[א-ת]* )?לוותר|לא מוותר[א-ת]*) על (?=[א-ת]{2})/g, '$1עם ').replace(/(^|\s)בשום (?:אופן|פנים(?: ואופן)?)\s+(?=לא(?:\s|$|,))/g, '$1').replace(/(^|\s)(?:(?:רק |אוכל(?:ת|ים)? )?מהצומח|על טהרת הצומח)(?=\s|$|,)/g, '$1טבעוני').replace(/(^|\s)(?:לל[והא]|בל[והא]) (?=[א-ת]{2})/g, '$1בלי ').replace(/🚫/gu, ' בלי ').replace(/[🥚🥛🥜🌾🧀🐟🍅🧅🧄🍄]/gu, c => ` ${DRAWN[c]} `).replace(/(^|\s)ארגי(?=(?:ת|ם|ה)?\s+ל)/g, '$1אלרגי').replace(/(^|\s)די עם /g, '$1בלי ').replace(/<[^>]*>/g, ' ').replace(/[#_]/g, ' ').replace(/[()[\]{};]|[–—…]|\.{2,}/g, ' , ').replace(/([א-ת]):/g, '$1 ').replace(/ו\/או/g, 'או').replace(/חלבון (?:של )?ה?חלב(?=\s|$|,)/g, 'חלב').replace(/(\S)\? (?=(?:ממש )?לא(?:\s|$))/g, '$1 ').replace(/, (?:ביצים|אגוזים|בוטנים|שומשום|סויה|דגים|חלב|גלוטן) (?:בסדר|מותר|מותרים)(?=\s*(?:$|,|\.))/g, '').replace(/(^|\s)([שלהו]{0,2})(?:[אעה]ל[אי]?רג|אלגר)(?=[א-ת])/g, '$1$2אלרג').replace(/(^|\s)(?:אי אפשר|לא יכול(?:ה|ים|ות)?(?: לחיות)?) (?:בלי|ללא) /g, '$1עם ').replace(/(גלוטן|לקטוז|דיירי|שוגר)[ -]פרי(?=\s|$|,)/g, (_, w: string) => `בלי ${{ דיירי: 'חלב', שוגר: 'סוכר' }[w] ?? w}`).replace(/(^|\s)בל(?:יי)? (?=[א-ת]{3})/g, '$1בלי ').replace(/(אלרג[א-ת]*|רגיש[א-ת]*) לכל (?:(?:סוגי|מיני|מוצרי) )?ה?/g, '$1 ל').replace(/(^|\s)(ו?בלי|ו?ללא)\s*,\s*/g, '$1$2 ').replace(/((?:^|\s)[שלהו]{0,2}אלרג(?:יה|ית|י))[=:-]\s*/g, '$1 ל').replace(new RegExp(`((?:^|\\s)אלרג(?:יה|ית|י))ל(?=${FOODS})`, 'g'), '$1 ל')
    .replace(/(^|\s)לא טבעוני(?:ת|ים|ות)?(?=\s|$|,)/g, '$1').replace(/(^|\s)(?:אין|נגמרו?) (?:לי|לנו) (?:שום |ה)?(?:רעיון|רעיונות|מושג|דבר)(?=\s|$|,)/g, '$1').replace(/(אין (?:לי|לנו)) שום (?!בבית)(?=[א-הז-ת]{2})/g, '$1 ')
    .replace(/(^|\s)(ו?בלי|ו?ללא) (?:לחמם|להדליק|להפעיל) (?:את )?ה?(?=תנור|מיקסר|כיריים|גז)/g, '$1$2 ').replace(/(^|\s)(ו?בלי|ו?ללא) לטגן(?=\s|$|,)/g, '$1$2 טיגון').replace(/(^|\s)(ו?בלי|ו?ללא) לאפות(?=\s|$|,)/g, '$1$2 תנור')
    .replace(/(^|\s)(?:ו?בלי|ו?ללא) (?:הרבה )?(?:עבודה|בלאגן|בלגן|מאמץ|טרחה|לחץ|פשרות)(?=\s|$|,)/g, '$1').replace(LAST_NO, (all, a: string, one: string, two?: string) => (two?.startsWith('ו') ? all : two && isKnown(`${one} ${two}`) && !(isKnown(two) && !isKnown(one) && stockIdOf(`${one} ${two}`) === stockIdOf(two)) ? `${a}בלי ${one} ${two} ` : isKnown(two ?? one) ? `${a}${two ? `${one} ` : ''}בלי ${two ?? one} ` : all)).replace(/^[^]*$/, firstSaid).replace(PAIR, '$1 ').replace(EVERY, '$1$2 ').replace(AFTER, '$1בלי $2 ').replace(/ן(?=[א-ת])/g, 'ו').replace(/([א-ת])\1{2,}/g, '$1').replace(/\\/g, ' , ').replace(/מוצרי[-־]חלב/g, 'מוצרי חלב').replace(/(^|\s)(ו?בלי|ו?ללא)\s*:/g, '$1$2 ').replace(GLUED, '$1$2 ').replace(/(^|\s)(["״“”'׳])(\S[^"״“”]*?)\2(?=\s|$)/g, '$1$3').replace(/[/+&|•·]|\s-\s/g, ' , ').replace(/(\d)(?=[א-ת]{2})/g, '$1 ').replace(/חצישעה/g, 'חצי שעה')
    .replace(/(^|\s)ל?ה?(?:בן|בת|ילד|ילדה|בעל|חבר|חברה|אח|אחות|אמא|אבא|סבא|סבתא)י? של(?:י|נו|ו|ה)(?=\s|$)/g, '$1')
    // The space between two words is easily missed on a phone: "מרקעוף".
    .replace(/(^|\s)(מרק|עוגת|עוגה|פסטה|סלט|אורז|מגש|קדירת|קציצות|מוקפץ|פשטידת|טוסט|פנקייק|שניצל|פתיתים)([א-ת]{3,})(?=\s|$)/g, (all, a: string, dish: string, of: string) => (isKnown(of) || of === 'ירקות' || of === 'בחושה' ? `${a}${dish} ${of}` : all))
    .replace(/(^|\s)חם (?:לי|לנו|בחוץ|היום)(?=\s|$)/g, '$1קליל')
    .replace(/(^|\s)(?:קר|גשום) (?:לי|לנו|בחוץ|היום)(?=\s|$)/g, '$1חם')
    .replace(/(^|\s)ה?(תנור|מיקסר|בלנדר|מיקרוגל)( שלי| שלנו)? (התקלקל|מקולקל|שבור|לא עובד|נשרף)(?=\s|$)/g, '$1בלי $2')
    .replace(/(^|\s)ל?ה?(?:חולי |חולה |שחולה |סובל |סובלת |שסובל |שסובלת )?[בלמ]?סו?כרת(?:י(?:ת|ים|ות)?)?(?=[\s,.!?]|$)/g, ' בלי סוכר ').replace(/^[^]*$/, thenSaid).replace(LACKS, '$1בלי').replace(ALLERGIC, '$1בלי ').replace(FREE, '$1בלי ').replace(JOINED, '$1, ').replace(PASSOVER, '$1 , בלי חמץ , ').replace(/(^|\s)([שכלהבמ]{0,3}צליאק(י|ית|ים|יות|יים|יקיות)?)(?=[\s,.!?]|$)/g, ' בלי גלוטן ').replace(/(^|\s)(?:ו?בלי|ו?ללא) (?:(?:מוצרים|מרכיבים|מוצר|שום דבר|דברים) )?(?:מן החי|מהחי|מהחיי)(?=[\s,.!?]|$)/g, '$1 טבעוני ').replace(/(^|\s)(ו?בלי|ו?ללא) (?:שום )?(?:דברים|דבר|טיפת|סוג של|להשתמש ב|שימוש ב|שיש בזה)(?: (?:עם|שיש ב(?:ו|הם)))? ?(?=[א-ת])/g, '$1$2 ').replace(/[!?]+|\.(?!\d)/g, ' ').replace(/,(?!\d)/g, ' , ').replace(/\s+/g, ' ');

  if (/(?:^|\s)[שלהובמ]{0,3}(?:ילדי?ם?|ילדה|ילדות|תינוק[א-ת]*|פעוט[א-ת]*|נכד[א-ת]*|גן|כיתה|(?<=ה)(?:בן|בת|קטן|קטנה|תאומים))(?=[\s,.!?]|$)|הי?ריון|(?:^|\s)[לה]?ב(?:ן|ת|ני) (?:שלי|שלנו|\d(?!\d)|1[0-7])(?=\s|$)/.test(sentence)) found.noAlcohol = true;
  const isAllergy = /אלרג|אלגר|[אעה]ל[אי]?רג[א-ת]|צליאק|allerg|אנפיל/i.test(sentence);
  // An hour ago is not an hour that there is.
  rest = rest.replace(new RegExp(`(^|\\s)(?:לפני|כבר) ${LENGTH}(?=\\s|$|,)`, 'g'), '$1').replace(new RegExp(`(^|\\s)${LENGTH} (?=אחרי |לאחר )`, 'g'), '$1');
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
  // "שני ילדים ושלושה מבוגרים", "אני ואשתי": everybody who is counted. Children alone may be only the ones who are allergic.
  const pair = /(^|\s)(?:אני ו(?:אשתי|בעלי|החבר\S*|בן זוגי|בת זוגי)|(?:אשתי|בעלי|החבר\S*) ואני|(?:אנחנו|אנו) (?:זוג|שניים|שנינו))(?=\s|$)/, two = pair.test(rest) ? 2 : 0;
  const counted = [...rest.matchAll(COUNTED)], all = two + counted.reduce((n, m) => n + (Number(m[2]) || MANY[m[2]!]!), 0);
  if (all && (two || counted.length > 1 || (!rest.match(FOR) && !/^(?:ילד|נכד)/.test(counted[0]![3]!)))) { found.servings = all; rest = rest.replace(COUNTED, '$1').replace(pair, '$1'); }
  else if (/(^|\s)(?:לי לבד|רק לי|לעצמי)(?=\s|$)/.test(rest)) { found.servings = 1; rest = rest.replace(/(^|\s)(?:לי לבד|רק לי|לעצמי)(?=\s|$)/, '$1'); }
  const people = found.servings ? null : rest.match(FOR);
  if (people) { const n = Number(people[1] ?? people[3] ?? PEOPLE[people[2]!]); if (n >= 1) { found.servings = n; rest = rest.replace(people[0], ' '); } }
  // "בסיר אחד": one vessel is still that vessel.
  rest = rest.replace(/(^|\s)ב?(סיר|מחבת|תבנית|קערה) אח[דת](?=\s|$)/g, (_, a: string, b: string) => { found.oneVessel = true; if (b === 'מחבת') found.noWays.push('pot'); return b === 'קערה' ? a : `${a}ב${b === 'תבנית' ? 'תנור' : b}`; });
  rest = rest.replace(/(^|\s)(?:ו?בלי|ו?ללא) (?:לשטוף |ללכלך )?(?:הרבה )?כלים(?=\s|$)/g, (_, a: string) => { found.oneVessel = true; return a; });
  // Without a stove an oven is still possible.
  rest = rest.replace(/(^|\s)ו?בלי (כיריים|גז)(?=\s|$)/g, () => { found.noWays.push('pot', 'pan'); return ' '; });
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
  // Whoever ate meat is told of by the meat, and not by a list of dishes: "אכלנו שניצל", "שעתיים אחרי הסטייק", "אנחנו עדיין בשריים".
  rest = rest.replace(/(^|\s)(?:אני|אנחנו|אנו)(?: כבר)? לא בשרי(?:ת|ים|ות)?(?=\s|$)/g, '$1').replace(/(^|\s)(?:אחרי|לאחר) (?:\S+ ){0,3}?ה?חלבי(?:ת)?(?=\s|$)/g, '$1');
  rest = rest.replace(/(^|\s)(?:אני|אנחנו|אנו|כולנו|כולם)(?: (?:עדיין|עוד|עכשיו|כרגע|כבר))* בשרי(?:ת|ים|ות)?(?=\s|$)/g, () => { found.noKinds.push('dairy'); return ' '; });
  rest = rest.replace(/(^|\s)(אחרי|לאחר|אכלנו|אכלתי|אכלו|גמרנו|סיימנו|(?:לא|טרם) עבר\S*)((?: [א-ת׳']+){1,5})/g, (all, a: string, how: string, after: string) => {
    const said = after.trim().split(' '), dish = (w: string) => w.replace(/^מ?ה(?=[א-ת]{3})/, '');
    const at = said.findIndex(w => isMeat(dish(w)) || isMeat(w) || /^(?:בשרי(?:ת|ים)?|חמין|צ׳?ולנט|מנגל|גולש|אסאדו)$/.test(dish(w)));
    if (at < 0 || (!/עבר/.test(how) && !said.slice(0, at).every(w => /^(?:לאכול|את|כבר|היום|בצהריים|ארוחת|הארוחה|ארוחה|צהריים|ערב|רק|הרבה|עכשיו|הרגע)$/.test(w))) || (/^(?:גמר|סיימ)/.test(how) && !/קינוח|מתוק|אחרונה|עוג/.test(rest))) return all;
    found.noKinds.push('dairy'); return `${a}${said.slice(at + 1).join(' ')}`;
  });
  // What is eaten after meat is not dairy.
  rest = rest.replace(/(^|\s)(?:(?:אחרי|לאחר) (?:ה?ארוחה |ארוחת )?ה?(?:בשר(?:ית|י)?|עוף)|(?<=(?:קינוח|מתוק|עוג[הת]|עוגיות).*)לארוחה בשרית)(?=\s|$)/g, () => { found.noKinds.push('dairy'); return ' '; });
  const kosher = rest.match(/(?:^|\s)(?<!לא |בלי )(פרווה|פרוה|חלבי(?:ת|ים|ות)?|בשרי(?:ת|ים|ות)?)(?=\s|$)/);
  if (kosher && !/(לא|בלי|ללא)\s*$/.test(rest.slice(0, kosher.index))) { found.kosher = kosher[1]!.startsWith('פר') ? 'פרווה' : kosher[1]!.startsWith('חלבי') ? 'חלבי' : 'בשרי'; rest = rest.replace(kosher[0], ' '); }

  // Both ways of saying that nothing is cooked.
  if (/(^|\s)(רק לחבר|בלי (בישול|אש|לבשל))(?=\s|$)/.test(rest)) { found.ways.push('cold'); rest = rest.replace(/(^|\s)(רק לחבר|בלי (בישול|אש|לבשל))(?=\s|$)/g, ' '); }

  // "חמוץ-מתוק" is two tastes.
  rest = rest.replace(/([א-ת]+)[־-]([א-ת]+)/g, (all, a: string, b: string) => (tasteFrom(a) && tasteFrom(b) ? `${a} ${b}` : all));
  const tasteOf = (word = '') => tasteFrom(word) ?? (word.startsWith('ו') ? tasteFrom(word.slice(1)) : undefined);

  if (!isAllergy) rest = rest.replace(/(^|\s)[שו]?(?:הוא |היא |זה |אני |אנחנו )?(?:לא|בלי|נמאס)(?: (?:רוצה|רוצים|בא|מתחשק|לי|לנו|משהו|עוד|כמו|שום|את|ה?יום|מ))*? (?:ה|מה)?(מרק|סלט|עוגה|קציצות|פשטידה|תבשיל|טוסט|כריך|מוקפץ|פנקייק|שקשוקה)(?=\s|$)/g, (_, a: string, w: string) => { (found.noDishes ??= []).push(w); return a; });
  const words = rest.trim().split(/\s+/).filter(Boolean);
  const left: string[] = [];
  /** Leaves out what is named at a place, and returns how many words that took. */
  const leaveOut = (at: string[], k: number): number => {
    at = [...at]; at[k] = firstOfTwo(at[k]!, at[k + 1]) ?? core(at[k]!, at[k + 1]);
    let { name, length } = nameAt(at, k);
    if (!isKnown(name) && (isKnown(bare(name)) || isListed(bare(name)))) name = bare(name);
    const diet = /^ה?שוקולד$/.test(name) ? 'cocoa' : DIET_WORDS[name], kind = KIND_WORDS[name], way = wayFrom(name) ?? WORK[name], taste = tasteFrom(name);
    // "בלי פלפל חריף": without anything hot. "בלי שמנת חמוצה": without that cream.
    if (length === 2 && tasteFrom(at[k + 1]!) === 'spicy') found.noTastes.push('spicy');
    else if (taste) found.noTastes.push(taste); else if (diet) found.diets.push(diet); else if (kind) found.noKinds.push(kind); else if (way) found.noWays.push(way); else { const same = FAMILY_OF[stockIdOf(name) ?? '']; // Whoever is allergic to cashews or to cheese is asked about all of the kind.
      const kinds = /אלרג|רגיש/.test(sentence) ? (['nuts', 'sesame', 'milk', 'eggs', 'soy', 'fish', 'gluten', 'cocoa'] as const).filter(d => breaksDiet(name, [d])) : [];
      if (same) found.diets.push(same); else if (kinds.length) found.diets.push(...kinds); else if (nearly(name)) found.diets.push(DIET_WORDS[nearly(name)!]!); else if (!isSoft(name) && !FILLER.test(name) && name.length > 1) found.without.push(name); }
    return length;
  };
  for (let k = 0; k < words.length; k++) {
    const word = words[k]!;
    if (word === ',') continue;
    const no = refusedAfter(words, k);
    if (no > 0) {
      const list = [...words], food = foodOf(list[no]!), long = firstOfTwo(list[no]!, list[no + 1]);
      if (long) list[no] = long; else if (food && !isKnown(list[no]!) && !isKnown(bare(list[no]!)) && !tasteFrom(list[no]!) && !wayFrom(list[no]!)) list[no] = food;
      k = no + leaveOut(list, no) - 1;
      // "לא עוף או הודו".
      while (words[k + 1] === 'או' && words[k + 2] && (foodOf(words[k + 2]!) || tasteFrom(words[k + 2]!) || wayFrom(words[k + 2]!))) k = k + 2 + leaveOut(words, k + 2) - 1;
      continue;
    }
    const taste = tasteOf(word);
    if (taste && !(k && isNameWithTaste(words[k - 1]!, word))) { found.tastes.push(taste); found.tasteWords.push(word); continue; }
    if (!/^(ו?בלי|ו?ללא)$/.test(word) && !(/^ו?אין$/.test(word) && words[k + 1] && isKnown(core(words[k + 1]!, words[k + 2])))) { const way = wayFrom(word); if (way) found.ways.push(way); else if (!(/^ו?(?:אני|אנחנו|אנו)$/.test(words[k - 1] ?? '') && !foodOf(word) && !SIGN.test(word))) left.push(word); continue; }
    // A list goes on after a comma, "או" or ו: "בלי חלב, ביצים ואגוזים".
    for (let first = true; k + 1 < words.length; first = false) {
      let at = k + 1;
      const joined = !first && /^(,|או)$/.test(words[at]!);
      if (joined) { at++; if (words[at] === 'או') at++; }
      let next = words[at];
      if (!next || next === ',' || STOP.test(next) || /^ו(?:אוהב|רוצ|צריכ|צריך|מחפש|מעדיפ|אשמח|אפשר|משהו)/.test(next)) break;
      // "בלי חיטה ואחי בלי דגים": somebody else, and what that one refuses.
      if (!first && /^ו/.test(next) && !foodOf(next) && /^(?:ו?בלי|ללא|לא)$/.test(words[at + 1] ?? '')) break;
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
    const after = rest.slice(alarm.index! + alarm[0].length).split(/\s+/), end = after.findIndex((w, k) => (w === 'יש' && !isAllergy) || (/^(אבל|כן)$/.test(w) && !/^(גם|אסור|לא|בלי)$/.test(after[k + 1] ?? '')) || (w === 'עם' && /^(משהו|אפשר|רק|,)$/.test(after[k - 1] ?? '')));
    for (const w of end < 0 ? after : after.slice(0, end)) {
      const at = left.indexOf(w), thing = core(w.replace(/^ו(?=[א-ת]{3})/, '')), diet = DIET_WORDS[thing], kind = KIND_WORDS[thing];
      if (at < 0 || (!diet && !kind)) continue;
      if (diet) found.diets.push(diet); else found.noKinds.push(kind!);
      left.splice(at, 1);
    }
  }
  // "ביצים היא אלרגית", said first and with anything between: an allergy, and nothing was found that it is to.
  const isHarm = HARM.test(rest);
  if ((isAllergy || isHarm) && !/(?:לא|אין|בלי) \S*אלרג/.test(sentence) && !found.diets.length && !found.noKinds.length && !found.without.length) for (const w of [...left]) {
    const diet = DIET_WORDS[core(w)];
    if (diet) { found.diets.push(diet); left.splice(left.indexOf(w), 1); }
  }
  const isRefusing = Boolean(found.diets.length || found.noKinds.length || found.without.length);
  for (let k = 0; k < left.length; k++) { const { name, length } = nameAt(left, k), food = length > 1 ? name : foodOf(left[k]!); if (food && (found.without.includes(food) || (DIET_WORDS[food] && found.diets.includes(DIET_WORDS[food]!) && length === 1 && !/^(?:סוכר|קמח)$/.test(food) && words.some((w, i) => /^ו?(?:בלי|ללא)$/.test(w) && foodOf(words[i + 1] ?? '') === food)))) left.splice(k--, length); }
  const useful = left.filter(w => !(/^ו[א-ת]{3}/.test(w) && FILLER.test(w.slice(1))) && !FILLER.test(w) && !(isRefusing && COMPLAINT.test(w)));
  // Better to ask than to be silent. "לא" that was understood is no longer here.
  const isSign = SIGN.test(left.join(' '));
  /** "ירדנו מבשר", "תעזבו אותי מעדשים": away from it, by a verb that is not known. "משהו מביצים" and "להכין מעדשים" are made of it. */
  const isAway = (at: number) => /^מ[א-ת]{3}/.test(words[at]!) && (isKnown(words[at]!.slice(1)) || isListed(words[at]!.slice(1)) || isKnown(words[at]!.slice(2))) && [1, 2].some(n => { const w = words[at - n]; return w !== undefined && /^[א-ת]{3,}$/.test(w) && !isSoft(w) && !FILLER.test(w) && !foodOf(w) && !wayFrom(w) && !/^(?:ל?ה?כינ|ל?הכנ|עשוי|עשי|יוצא|יצא|מורכב|מנות|מרק|סלט|עוג|קינוח|קציצ|לביב|פשטיד|תבשיל|רוטב|ממרח)/.test(w); });
  const wordsAfter = (at: number) => { const end = words.findIndex((w, i) => i > at && /^(?:,|אבל|יש|ויש)$/.test(w)); return words.slice(at + 1, end < 0 ? undefined : end); };
  const isWanted = (at: number) => at > 0 && [1, 2].some(n => /^(?:עם|יש|ויש|רק)$/.test(words[at - n] ?? '')) && !wordsAfter(at).some(w => /^ש?לא$|^אסור/.test(w)) && (!words.slice(0, at).some(w => SIGN.test(w)) || (!isAllergy && words.slice(words.findLastIndex((w, i) => i < at && SIGN.test(w)), at).includes(',')));
  for (const word of useful) { const at = words.indexOf(word), name = at >= 0 && (isSign ? !isWanted(at) : isAway(at)) ? foodOf(word) : null; if (name && found.doubts.every(d => d.name !== name)) found.doubts.push({ word, name }); }
  // "עם" by itself may be the beginning of a word.
  found.text = (useful.length || found.kosher || found.maxMinutes || found.servings || found.without.length || found.diets.length || found.ways.length || found.noWays.length || found.noKinds.length || found.tastes.length || found.noTastes.length || rest.trim().split(/\s+/).length > 1 ? useful : left).join(' ');
  found.diets = [...new Set(found.diets)];
  found.without = [...new Set(found.without)];
  found.noWays = [...new Set(found.noWays)];
  found.noKinds = [...new Set(found.noKinds)];
  found.tastes = [...new Set(found.tastes)];
  found.noTastes = [...new Set(found.noTastes)];
  return found;
}

export const dietName = (id: DietId) => DIETS.find(d => d.id === id)!.name;
