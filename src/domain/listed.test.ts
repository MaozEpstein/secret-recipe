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
