import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { containsOf, isDairy } from './diet';
import { readIngredient } from './import/ingredient';
import { readText } from './import/text';
import { toImportedForm } from './import/toForm';
import { goneIn, readList } from './stock';
import { timeOf } from './import/steps';

/** What was in the list of a page and did not reach the form. */
const site = { kind: 'web', label: 'אתר', url: 'https://example.com/' } as const;
const list = (line: string) => readIngredient(line).map(i => `${i.amount} ${i.unit} ${i.name}`);
const page = (lines: string[], ...steps: string[]) => toImportedForm(readText(['מצרכים:', ...lines, 'אופן ההכנה:', ...steps].join('\n'), 'תבשיל', true)!, site);
const names = (r: ReturnType<typeof page>) => r.form.parts.flatMap(p => p.ingredients.map(i => i.name));
const said = (r: ReturnType<typeof page>) => r.checks.map(c => c.text).join(' ');

describe('a line that nobody knows, and the method uses', () => {
  const lines = ['2 בצלים', '1 ק״ג בשר לגולש', '2 כפות שמן'];
  it.each([
    ['עצם מח גדולה (לא חובה, מומלץ)', 'מניחים את הבשר ועצם המח ומטגנים.'], ['צבע מאכל', 'מוסיפים כמה טיפות של צבע מאכל.'], ['גבעולי סלרי', 'קוצצים את הבצל וגבעולי הסלרי.'],
    ['ממרח פסטו – ראו מתכון נפרד', 'מורחים בממרח פסטו.'], ['בול אחד של מנקאי', 'מערבבים את המנקאי.'],
  ])('%s', (line, step) => {
    const r = page([lines[0]!, line, lines[1]!, lines[2]!], step, 'מבשלים שעה.');
    // It stands where it stood, and its amount is guessed or asked for.
    expect(names(r)[1]).toContain(line.split(/ [(–]/)[0]!);
    expect(said(r)).toContain('לא היה כתוב כמה');
    expect(said(r)).not.toContain('לא הכנסתי שורות');
  });
  it.each([
    ['אל תשכחו את הרוטב!', 'מוסיפים את הרוטב.'], ['סיר עמוק למרק', 'מחממים שמן בסיר.'], ['מסננת קטנה', 'מסננים במסננת.'], ['החמאה החומה שהכנו קודם', 'מוסיפים את החמאה החומה.'],
    ['אופציה ללא גלוטן: אורז עגול במקום גריסים', 'מוסיפים אורז.'], ['הכנת הקציצות', 'יוצרים קציצות.'],
  ])('not %s', (line, step) => expect(names(page([...lines, line], step, 'מבשלים שעה.'))).toHaveLength(3));
  it('and not when the method does not know it', () => expect(said(page([...lines, 'עצם מח גדולה'], 'מטגנים את הבצל.', 'מבשלים שעה.'))).toContain('עצם מח גדולה'));
});

describe('one line of several things', () => {
  it.each([
    ['3 כפות קמח מדוללות ב- 1 כוס מים', ['3 tbsp קמח', '1 cup מים']], ['2 כפות סילאן מדוללות ב-1/4 כוס חלב סויה', ['2 tbsp סילאן', '0.25 cup חלב סויה']], ['כפית קפה נמס מומסת ב-2 כפות מים חמים', ['1 tsp קפה נמס', '2 tbsp מים חמים']],
    ['1/2 כוס מכל אחד מהעלים הבאים: סלרי, פטרוזיליה וכוסברה', ['0.5 cup סלרי', '0.5 cup פטרוזיליה', '0.5 cup כוסברה']], ['בצל קצוץ, לטגן עד לשקיפות בחצי כוס שמן', ['1 piece בצל קצוץ, מטוגן', '0.5 cup שמן']],
    ['1 כוס אורז (רצוי אורז אדום) + 2 כוסות מים + 1 כפית מלח', ['1 cup אורז', '2 cup מים', '1 tsp מלח']],
  ])('%s', (line, read) => expect(list(line)).toEqual(read));
  it('the milk of soy is not lost', () => {
    const { form } = page(['500 גרם קמח', 'כף שמרים', '2 כפות סילאן מדוללות ב-1/4 כוס חלב סויה'], 'לשים.', 'אופים 20 דקות.');
    expect(containsOf({ ...recipes[0]!, id: 'own-x', kosher: 'פרווה', parts: [{ name: '', ingredients: form.parts[0]!.ingredients.map(i => i.original!) }], steps: [] }).has('soy')).toBe(true);
  });
  // What stands in brackets may come instead, and is not added.
  it.each(['1 כוס קמח תופח (או כוס קמח לבן מעורבב עם כפית אבקת אפייה)', '3 כפות רכז רימונים (או במקום: כף סילאן + שליש כוס מיץ לימון)'])('one: %s', line => expect(readIngredient(line)).toHaveLength(1));
});

describe('how else a line is written', () => {
  it.each([
    ['עלים מ- 2-3 גבעולי תימין', '2 piece גבעולי תימין, רק העלים'], ['אגסים קלופים 8 אגסים בינוניים', '8 piece אגסים קלופים בינוניים'], ['בצל 2 מטוגן', '2 piece בצל, מטוגן'], ['ביצה 1 למלית', '1 piece ביצה, למלית'],
    ['מיץ מחצי לימון (לא חייב אבל הוא מוסיף רעננות', '0.5 piece לימון, רק המיץ, לא חובה'], ['כוס חלב 3%: מספקת חלבון, סידן ושומן.', '1 cup חלב 3%'], ['בננה אחת בינונית: מעניקה מתיקות טבעית ומרקם', '1 piece בננה בינונית'],
  ])('%s', (line, read) => expect(list(line)).toEqual([read]));
  it.each(['חלב סויה? לא צריך', 'שומשום? אין צורך'])('nobody buys: %s', line => expect(readIngredient(line)).toEqual([]));
  it('a name with its list keeps the list', () => expect(list('תבלינים: מלח, פלפל').length).toBe(2));
  it.each([['ממרח סויה בטעם גבינה, יש מתכון לגבינת סויה בהמשך', false], ['ממרח גבינה בטעם זיתים', true], ['גבינת סויה', false], ['חטיף בטעם גבינה', true]])('milk in %s: %s', (name, milk) => expect(isDairy(name)).toBe(milk));
});

describe('what people write to each other', () => {
  it('how hot, and how long', () => { expect(timeOf('מכניסים לתנור 190 שעה')).toBe('שעה'); expect(timeOf('אופים ב-180 מעלות חצי שעה')).toBe('חצי שעה'); expect(timeOf('אופים 40 דקות ב-180')).toBe('40 דקות'); });
  it('what a dish needs', () => {
    const found = readText('טוב אז לגולאש את צריכה קילו וחצי בשר לגולאש שלושה בצלים גדולים ארבע שיני שום שתי כפות פפריקה מטגנים את הבצל עשר דקות ומבשלים על אש קטנה שעתיים')!;
    expect(found.title).toBe('גולאש');
    expect(found.parts[0]!.lines[0]).toContain('בשר');
  });
  it('eggs of two uses', () => expect(list('ביצה 1 למלית ו1 למריחה')).toEqual(['2 piece ביצה, למלית ולמריחה']));
  it('two that are gone', () => {
    expect(goneIn('הביצים נגמרו וגם החלב').sort()).toEqual(['eggs', 'milk']);
    expect(goneIn('הביצים נגמרו וגם יש חלב')).toEqual(['eggs']);
    expect(readList('הביצים נגמרו וגם קניתי חלב')).toEqual(['milk']);
  });
});

describe('what only the method knows', () => {
  const lines = ['500 גרם תפוחי עץ', '2 כוסות מים', '3 כפות סוכר'];
  it.each([['מוסיפים 2 עלי דפנה ומבשלים שעה.', 'עלי דפנה'], ['מוסיפים כפית פפריקה ומבשלים שעה.', 'פפריקה'], ['מפזרים קינמון ומגישים.', 'קינמון'], ['מוסיפים את האטריות ומערבבים.', 'אטריות']])('%s', (step, what) => expect(said(page(lines, 'מערבבים.', step))).toContain(`בשלבים כתוב ${what}`));
  it.each(['מועכים בעזרת מועך תפוחי אדמה.', 'אופים ב-180 מעלות וממשיכים עוד 20 דקות.', 'מוסיפים 2 כוסות מים ומבשלים.', 'אפשר להוסיף כפית פפריקה.', 'שומרים כוס אחת מתערובת הסוכר.'])('not: %s', step => expect(said(page(lines, 'מערבבים.', step))).not.toContain('בשלבים כתוב'));
});

/** Found with 60 more pages and 20 messages, again read by hand before the app saw them. */
describe('a third time', () => {
  it.each([
    ['שלושה רבעים כוס שמן', '0.75 cup שמן'], ['½1 כוס מים מציר הבשר', '1.5 cup מים מציר הבשר'], ['גזרים – 2 גדולים מקולפים וחתוכים', '2 piece גזרים, גדולים מקולפים וחתוכים'], ['לימון וחצי', '1.5 piece לימון'],
    ['550-600 מ״ל (בערך 2 ושליש עד 2 וחצי כוסות) מים', '575 ml מים'], ['ומלח לפי הטעם', '1 pinch מלח'], ['1 כפית סודה לשתיה – חצי להשריה וחצי לבישול', '1 tsp סודה לשתיה, חצי להשריה וחצי לבישול'],
  ])('%s', (line, read) => expect(list(line)).toEqual([read]));
  it.each([['2 כפות שמן זית ומלח', ['2 tbsp שמן זית', '1 pinch מלח']], ['2 שקיות סוכר וניל+כפית תמצית וניל', ['2 piece שקיות סוכר וניל', '1 tsp תמצית וניל']]])('%s', (line, read) => expect(list(line)).toEqual(read));

  it.each([
    // The egg is there, whatever a vegan may put instead.
    ['ביצים, למתכון טבעוני אפשר להחליף לטחינה', 'eggs', true], ['חלב, לגרסה טבעונית חלב סויה', 'milk', true], ['חמאה, למי שטבעוני אפשר שמן', 'milk', true], ['מיונז טבעוני', 'eggs', false], ['מיונז, טבעוני', 'eggs', false],
    // And the milk is not, when it is only for who wants it.
    ['קרם קוקוס, או שמנת מתוקה לגרסה חלבית', 'milk', false], ['נטורינה, מי שרוצה גרסה חלבית שיחליף בחמאה', 'milk', false], ['גבינה חלבית', 'milk', true], ['שמנת מתוקה, לגרסה חלבית', 'milk', true], ['קמח, לגרסה ללא גלוטן קמח אורז', 'gluten', true],
  ] as const)('%s: %s %s', (name, diet, has) => expect(containsOf({ ...recipes[0]!, id: 'own-x', kosher: 'פרווה', parts: [{ name: '', ingredients: [{ id: 'i1', name, amount: 1, unit: 'cup', vessel: 'cup', color: '#fff' }] }], steps: [] }).has(diet)).toBe(has));
  it('the colour of tahini is not tahini', () => expect(containsOf({ ...recipes[0]!, id: 'own-x', kosher: 'פרווה', parts: [{ name: '', ingredients: [{ id: 'i1', name: 'מלח', amount: 1, unit: 'cup', vessel: 'cup', color: '#fff' }] }], steps: [{ id: 's1', verb: 'מבשלים', short: 'עד שהרוטב מזכיר צבע של טחינה', detailed: 'עד שהרוטב מזכיר צבע של טחינה' }] }).has('sesame')).toBe(false));
  it('chicken powder, and butter for who wants it: the reader decides', () => {
    const r = page(['אבקת מרק עוף: כפית', '2 כפות שמן (או חמאה לגרסה חלבית)', '4 תפוחי אדמה'], 'מערבבים.', 'מבשלים 20 דקות.');
    expect(r.form.kosher).toBe('');
    expect(said(r)).toContain('אפשרות חלבית');
  });

  it('the name of the list before every line of it', () => {
    const head = '🛒 מצרכים (לכ-20 עוגיות בוטנים): ';
    const r = toImportedForm({ title: 'עוגיות', servings: '', minutes: null, parts: [{ name: '', lines: [`${head}110 גרם סוכר`, `${head}2 ביצים`, `${head}250 גרם בוטנים`] }], steps: ['מערבבים.', 'אופים 20 דקות.'] }, site);
    expect(names(r)).toEqual(['סוכר', 'ביצים', 'בוטנים']);
  });
  it('or before the first', () => {
    const r = toImportedForm({ title: 'עוגיות', servings: '', minutes: null, parts: [{ name: '', lines: ['מצרכים ל120 עוגיות(אפשר לעשות רק חצי)', '900 גרם קמח', '3 ביצים'] }], steps: ['מערבבים.', 'אופים 20 דקות.'] }, site);
    expect(names(r)).toEqual(['קמח', 'ביצים']);
    expect(r.form.servings).toBe('120');
  });
  it('women who cook together', () => expect(page(['250 גרם פיסטוקים', 'כף שמן זית'], 'טוחנות את הפיסטוקים עם שמן הזית.', 'מגרדות את הדפנות.', 'ממשיכות לטחון 10 דקות.').form.steps.map(s => s.verb)).toEqual(['טוחנים', 'מגרדים', 'ממשיכים']));
  it('but tomatoes that soften are no cooks', () => expect(page(['3 עגבניות', 'כף שמן זית'], 'מטגנים את העגבניות.', 'העגבניות מתחילות להתרכך ומשחררות נוזלים.', 'מבשלים 10 דקות.').form.steps.map(s => s.verb)).toEqual(['מטגנים', 'מבשלים']));
  it('the heat of the room is not tempeh', () => expect(containsOf({ ...recipes[0]!, id: 'own-x', kosher: 'חלבי', parts: [{ name: '', ingredients: [{ id: 'i1', name: 'חמאה בטמפ׳ החדר', amount: 1, unit: 'cup', vessel: 'cup', color: '#fff' }] }], steps: [] }).has('soy')).toBe(false));
  it('twenty minutes that are only of the work', () => {
    const r = toImportedForm({ title: 'לחמניות', servings: '', minutes: 20, parts: [{ name: '', lines: ['קילו קמח', '2 כפות שמרים'] }], steps: ['לשים 15 דקות.', 'מתפיחים 45 דקות.', 'אופים 20 דקות.'] }, site);
    expect(Number(r.form.minutes)).toBeGreaterThanOrEqual(80);
    expect(said(r)).toContain('היה כתוב 20 דקות');
  });
  it('rice without its water', () => {
    expect(said(page(['2 כוסות אורז', 'בצל', '2 כפות שמן'], 'מטגנים את הבצל.', 'מוסיפים 3 כוסות מלאות מים רותחים ומבשלים 20 דקות.'))).toContain('בשלבים כתוב מים');
    expect(said(page(['2 כוסות אורז', '3 כוסות מים', '2 כפות שמן'], 'מטגנים את האורז.', 'מוסיפים את המים ומבשלים 20 דקות.'))).not.toContain('בשלבים כתוב');
  });
  it('a part that is called הרכבה', () => {
    const r = toImportedForm(readText('טירמיסו\n\nקרם: 500 גר מסקרפונה, 3 חלמונים, 100 גר סוכר\nהרכבה: 2 חבילות בישקוטים, כוס וחצי אספרסו קר, 2 כפות אמרטו\n\nמקציפים חלמונים וסוכר, מוסיפים מסקרפונה. 3 שעות במקרר')!, site);
    expect(names(r).join()).toContain('בישקוטים');
    expect(r.form.steps[0]!.verb).toBe('מקציפים');
  });
  it('a line that was left out, and somebody must not eat', () => {
    const r = page(['עלי חסה', 'בצל סגול', '2 מלפפונים', '2 עגבניות', 'קרוטונים גדולים ועבים – קרוטונים ביתיים'], 'מערבבים הכול.', 'מגישים מיד.');
    if (!names(r).some(n => n.includes('קרוטונים'))) expect(said(r)).toMatch(/לרגישים: .*גלוטן/);
  });
  it('a list of what goes in, one after the other', () => {
    const r = page(['3 בצלים', '2 גזרים', 'בטטה', 'קולורבי'], 'מטגנים את הבצל.', 'מוסיפים את הגזר', 'אח״כ את הבטטה', 'את הקולורבי', 'מוסיפים את המים ומבשלים חצי שעה.');
    expect(r.form.steps.at(-1)!.detailed).toContain('חצי שעה');
    expect(said(r)).toContain('בשלבים כתוב מים');
  });
  it('one of several things is not how it was cut', () => expect(list('2 כוסות כרישה, פרוסה דק ומאודה בשמן זית')).toHaveLength(1));
  it('for how many, in the first line', () => expect(toImportedForm(readText('צלי כתף לראש השנה, כמות ל-8\n2 קילו כתף\nבצל - 3\nשום - ראש\nלצרוב מכל הצדדים ולאפות 3 שעות')!, site).form.title).toBe('צלי כתף לראש השנה'));
});
