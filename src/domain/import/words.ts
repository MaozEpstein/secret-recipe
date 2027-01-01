/** Letters only: one kind of quote mark, one kind of dash, no hidden direction marks. */
export const tidyText = (s: string) => s
  .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]/g, '')
  .replace(/(\d)\ufe0f?\u20e3/g, '$1. ')
  .replace(/[\u00a0\u2000-\u200a\t]/g, ' ')
  .replace(/[\u2010-\u2015\u2212\u05be]/g, m => (m === '\u05be' ? '-' : '–'))
  .replace(/\u2044/g, '/')
  .replace(/(?<=[א-ת])(?:''|["“”„״])(?=[א-ת])/g, '״')
  .replace(/(?<=[א-ת])['’‘`´׳]/g, '׳')
  .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
  .replace(/(^|[^א-ת])א\.\s?(?=(?:אפיי?ה|מרק)(?![א-ת]))/g, '$1אבקת ').replace(/(?<![א-ת])שמ["״]ז(?![א-ת])/g, 'שמן זית')
  .replace(/ {2,}/g, ' ')
  .trim();

/** Each row is one verb: as this book writes it, and the other ways that recipes give the same order. */
const VERBS = `
מוסיפים הוסיפו להוסיף|מערבבים ערבבו לערבב|מערבלים ערבלו לערבל|מחממים חממו לחמם|מטגנים טגנו לטגן|מאדים אדו לאדות|מבשלים בשלו לבשל|אופים אפו לאפות|צולים צלו לצלות|קולים קלו לקלות
קוצצים קצצו לקצוץ|חותכים חתכו לחתוך|פורסים פרסו לפרוס|מגררים גררו לגרר|מגרדים גרדו לגרד|קולפים קלפו לקלוף|מקלפים קלפו לקלף|כותשים כתשו לכתוש|מועכים מעכו למעוך|טוחנים טחנו לטחון|שוטפים שטפו לשטוף|מסננים סננו לסנן|מייבשים ייבשו לייבש
שמים שימו לשים|מניחים הניחו להניח|מסדרים סדרו לסדר|מפזרים פזרו לפזר|זורים זרו לזרות|יוצקים צקו לצקת|יוצקים יצקו לשפוך|שופכים שפכו לשפוך|מזלפים זלפו לזלף|מורחים מרחו למרוח|מברישים הברישו להבריש|מצפים צפו לצפות|עוטפים עטפו לעטוף|ממלאים מלאו למלא|מגלגלים גלגלו לגלגל|מקפלים קפלו לקפל|מרפדים רפדו לרפד|משמנים שמנו לשמן|מקמחים קמחו לקמח
לשים לושו ללוש|מתפיחים התפיחו להתפיח|מרדדים רדדו לרדד|יוצרים צרו ליצור|מעצבים עצבו לעצב|טורפים טרפו לטרוף|מקציפים הקציפו להקציף|מקרימים הקרימו להקרים|מנפים נפו לנפות|ממיסים המיסו להמיס|מאחדים אחדו לאחד|משלבים שלבו לשלב
מביאים הביאו להביא|מרתיחים הרתיחו להרתיח|מנמיכים הנמיכו להנמיך|מגבירים הגבירו להגביר|מכסים כסו לכסות|מכבים כבו לכבות|מצמצמים צמצמו לצמצם|חולטים חלטו לחלוט|משרים השרו להשרות|מצננים צננו לצנן|מקררים קררו לקרר|מקפיאים הקפיאו להקפיא|מפשירים הפשירו להפשיר
מתבלים תבלו לתבל|ממליחים המליחו להמליח|טועמים טעמו לטעום|סוחטים סחטו לסחוט|מכניסים הכניסו להכניס|מוציאים הוציאו להוציא|מעבירים העבירו להעביר|הופכים הפכו להפוך|מורידים הורידו להוריד|מסירים הסירו להסיר|חוצים חצו לחצות|חורצים חרצו לחרוץ|קורעים קרעו לקרוע|פותחים פתחו לפתוח|סוגרים סגרו לסגור|מהדקים הדקו להדק
מגישים הגישו להגיש|מקשטים קשטו לקשט|מכינים הכינו להכין|מתחילים התחילו להתחיל|ממשיכים המשיכו להמשיך|ממתינים המתינו להמתין|מחכים חכו לחכות|משאירים השאירו להשאיר|נותנים תנו לתת|לוקחים קחו לקחת|מחלקים חלקו לחלק|טובלים טבלו לטבול|בוזקים בזקו לבזוק|מפרידים הפרידו להפריד|שומרים שמרו לשמור|מטפטפים טפטפו לטפטף|צורבים צרבו לצרוב|סוגרים סגרו לסגור|מנקים נקו לנקות|מפעילים הפעילו להפעיל|מקפיצים הקפיצו להקפיץ|משטחים שטחו לשטח|חוזרים חזרו לחזור|מנערים נערו לנער|בוחשים בחשו לבחוש|מעמעמים עמעמו לעמעם|מאכסנים אכסנו לאכסן|מבריקים הבריקו להבריק
מוזגים מזגו למזוג|מתקנים תקנו לתקן|מעבדים עבדו לעבד|מרסקים רסקו לרסק|שוברים שברו לשבור|לוחצים לחצו ללחוץ|מחזירים החזירו להחזיר|מותחים מתחו למתוח|מרכיבים הרכיבו להרכיב|מאחסנים אחסנו לאחסן|קולעים קלעו לקלוע|משהים השהו להשהות|מרטיבים הרטיבו להרטיב|דוקרים דקרו לדקור|מפוררים פוררו לפורר|מחליקים החליקו להחליק|ממסים המסו להמס|מנענעים נענעו לנענע|מרססים רססו לרסס|מזליפים הזליפו להזליף|מתיזים התיזו להתיז|מעטרים עטרו לעטר|מנגבים נגבו לנגב|מיישרים יישרו ליישר|מחלישים החלישו להחליש|מעלים העלו להעלות|מדליקים הדליקו להדליק|מחוררים חוררו לחורר|מפלפלים פלפלו לפלפל|חולצים חלצו לחלוץ|מגלענים גלענו לגלען|מצופפים צופפו לצופף|מחדירים החדירו להחדיר|קורצים קרצו לקרוץ|משפשפים שפשפו לשפשף|מזהיבים הזהיבו להזהיב|משחימים השחימו להשחים|מקרמלים קרמלו לקרמל|מקפים קפו לקפות|מטמפרים טמפרו לטמפר|מיישבים יישבו ליישב|מעשנים עשנו לעשן|ממיינים מיינו למיין|מודדים מדדו למדוד|שוקלים שקלו לשקול|אוספים אספו לאסוף|מחברים חברו לחבר|מפסיקים הפסיקו להפסיק|מרוקנים רוקנו לרוקן|מקשקשים קשקשו לקשקש|זורקים זרקו לזרוק|בודקים בדקו לבדוק|נוטלים טלו ליטול|מסובבים סובבו לסובב|משחררים שחררו לשחרר|מושכים משכו למשוך|מוודאים ודאו לוודא|דוחפים דחפו לדחוף|מבליעים הבליעו להבליע|מעמידים העמידו להעמיד|מדללים דללו לדלל|משתמשים השתמשו להשתמש|מצמידים הצמידו להצמיד|מייצרים ייצרו לייצר|מכדררים כדררו לכדרר`
  .trim().split(/[|\n]/).map(row => row.trim().split(' '));

/** "נוסיף", "נקצוץ", "נאפה": the cook who tells what we are going to do. */
const together = (infinitive: string) => infinitive.replace(/^לה?/, 'נ').replace(/ות$/, 'ה');

const BY_FORM = new Map<string, string>(), TO_DO = new Map<string, string>();
for (const [verb, order, infinitive] of VERBS) {
  for (const form of [verb!, order!]) if (!BY_FORM.has(form)) BY_FORM.set(form, verb!);
  if (!TO_DO.has(infinitive!)) TO_DO.set(infinitive!, verb!);
}
for (const [verb, , infinitive] of VERBS) { const form = together(infinitive!); if (form.length > 3 && !BY_FORM.has(form)) BY_FORM.set(form, verb!); }
/** "טוחנות", "מערבבות": where women cook together. Without those that are names of things, or are said of the food. */
const NOT_TOLD = new Set('קולות שמות מסננות שומרות הופכות מכינות משרות מעלות מכסות מגבות זורות צפות עוטפות מצפות מאדות'.split(' '));
const WOMEN = new Map(VERBS.map(([verb]) => [verb!.replace(/ים$/, 'ות'), verb!]).filter(([form]) => form!.length > 4 && !NOT_TOLD.has(form!)) as Array<[string, string]>);
/** Only where a whole method is told that way: "העגבניות מתחילות להתרכך" is said of the tomatoes. */
export const asCooks = (text: string) => {
  const opens = text.split('\n').filter(l => WOMEN.has(/[א-ת]+/.exec(l.replace(/^[^א-ת]*(?:שלב \d+[^א-ת]*)?/, ''))?.[0] ?? '')).length;
  return opens < 2 ? text : text.replace(/(^[^א-ת\n]*|[.!]\s+|,\s+|\sו|ואז\s+)([א-ת]{5,})(?![א-ת])/gm, (all, before: string, w: string) => (WOMEN.has(w) ? before + WOMEN.get(w) : all));
};
for (const [form, verb] of [['נטחן', 'טוחנים'], ['נמרח', 'מורחים'], ['ניקח', 'לוקחים'], ['ניצוק', 'יוצקים'], ['נלוש', 'לשים'], ['נשים', 'שמים']] as const) BY_FORM.set(form, verb);
/** To one person. Only words that are nothing else: "חתוך" and "קצוץ" are also what the vegetable is. */
const TO_ONE = 'הוסף ערבב חמם טגן אפה סנן פזר שים הנח הכנס הוצא הורד העבר הגש הרתח הנמך כסה שפוך תבל לוש טרוף המתן הסר הכן מרח'.split(' ');
for (const [verb, , infinitive] of VERBS) { const form = TO_ONE.find(f => infinitive!.slice(1) === f || infinitive!.slice(1) === f.replace(/^(ה.+)(.)$/, '$1י$2')); if (form && !BY_FORM.has(form)) BY_FORM.set(form, verb!); }
for (const [form, verb] of [['אפה', 'אופים'], ['הכן', 'מכינים'], ['כסה', 'מכסים'], ['מרח', 'מורחים']] as const) BY_FORM.set(form, verb);

/** "והוסיפו" → "מוסיפים". null when the word is not something a cook is told to do. */
export const verbOf = (word: string): string | null => {
  const w = word.replace(/[^א-ת]/g, '');
  return BY_FORM.get(w) ?? (w.startsWith('ו') ? BY_FORM.get(w.slice(1)) ?? null : null);
};
/* ---------- as people talk ---------- */

const END: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const open = (w: string) => w.replace(/[ךםןףץ]$/, c => END[c]!);
/** The same letters are also something else: a lid, a strainer, a notebook, the month. */
const NOT_SAID = new Set('מסננת מכסה מחברת מכינה שומרת נותנת הופכת קולה מעלה משרה מצפה תשרי תקלה תצפה מגבת מפוררת'.split(' '));
/** "תערבבי", "תשפכו", "מטגנת": the same orders in a message to a friend. */
const SAID = new Map<string, string>();
for (const [verb, , infinitive] of VERBS) {
  const f = `ת${together(infinitive!).slice(1)}`, base = f.endsWith('ה') ? f.slice(0, -1) : open(f).replace(/ו([א-ת])$/, '$1'), root = open(verb!.replace(/ים$/, ''));
  for (const form of [f, `${base}י`, `${base}ו`, `${open(f)}י`, `${open(f)}ו`, /ות$/.test(infinitive!) || /י[א-ת]$/.test(root) ? `${root}ה` : `${root}ת`]) if (form.length > 3 && !SAID.has(form) && !NOT_SAID.has(form)) SAID.set(form, verb!);
}
for (const [forms, verb] of [['תיקחי תיקחו תיקח תקחי תקחו קחי', 'לוקחים'], ['תשימי תשימו תשים שימי', 'שמים'], ['תני תתני תתנו', 'נותנים'], ['הוסיפי', 'מוסיפים'], ['הכניסי', 'מכניסים'], ['הוציאי', 'מוציאים'], ['ערבבי', 'מערבבים'], ['שפכי', 'שופכים'], ['חממי', 'מחממים']] as const) for (const f of forms.split(' ')) SAID.set(f, verb);
/** The orders of a message, as this book gives them. Never for a page: there "מטגנת" is a story. */
export const asBook = (text: string) => text.replace(/(?<![א-ת])(אני )?(ו?)([א-ת]{3,})(?![א-ת])/g, (all, me: string | undefined, and: string, w: string) => {
  const verb = SAID.get(w) ?? (and && w === 'מכסה' ? 'מכסים' : me && /^(?:שמה|מכינה|נותנת|שומרת)$/.test(w) ? { שמה: 'שמים', מכינה: 'מכינים', נותנת: 'נותנים', שומרת: 'שומרים' }[w] : undefined);
  return verb ? and + verb : all;
});

/** "לערבב" → "מערבבים". An order only where a sentence opens with it: "אפשר לערבב" is not one. */
export const taskOf = (word: string): string | null => TO_DO.get(word.replace(/[^א-ת]/g, '')) ?? null;
