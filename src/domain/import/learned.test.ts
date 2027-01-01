import { describe, expect, test } from 'vitest';
import { readHtml } from '../../../api/import.js';
import { labelsOf, toLabels } from '../form';
import { complete } from './complete';
import type { Found } from './found';
import { readIngredient } from './ingredient';
import { durationsIn, readText } from './text';
import { toImportedForm } from './toForm';

/* What went wrong on pages and in messages that nobody had tried before. Every line here was made up for the test. */

const line = (s: string) => readIngredient(s).map(i => `${i.amount} ${i.unit} ${i.name}`).join(' | ');
const check = (s: string) => readIngredient(s).map(i => i.check ?? '').join(' | ');
const recipe = (found: Found | null) => {
  const { form, checks } = toImportedForm(found!, { kind: 'web', label: 'אתר', url: 'https://example.com/' });
  const labels = labelsOf(form);
  return {
    form, checks: checks.map(c => c.text).join('\n'), times: form.steps.map(s => s.time),
    steps: form.steps.map(s => `${s.verb}: ${toLabels(s.detailed, labels)}`), items: form.parts.flatMap(p => p.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`)),
  };
};
const page = (...lines: string[]) => recipe(readText(lines.join('\n'), 'תבשיל הבית', true));
const message = (...lines: string[]) => recipe(readText(lines.join('\n')));
const cook = (lines: string[], ...steps: string[]) => recipe({ title: 'תבשיל', servings: '4 מנות', minutes: 30, parts: [{ name: '', lines }], steps });

describe('a wrong amount is worse than none', () => {
  test.each([
    // A number and a fraction that lost the space between them
    ['11/2 כפיות כמון', '1.5 tsp כמון'], ['21/4 כוסות אורז', '2.25 cup אורז'], ['1.000 גרם קמח', '1000 gram קמח'],
    // The name first
    ['סוכר כוס וחצי', '1.5 cup סוכר'], ['עדשים – כוס וחצי (300 גרם)', '1.5 cup עדשים'], ['אורז – כוס וחצי, שטוף', '1.5 cup אורז, שטוף'], ['קמח – 2 וחצי כוסות', '2.5 cup קמח'], ['דניס – 4 נתחים (800 גרם)', '4 piece נתחי דניס'],
    ['סלרי - 3 גבעולים', '3 piece גבעולי סלרי'], ['שמיר חצי צרור', '0.5 piece צרור שמיר'], ['בצל 1 גדול', '1 piece בצל גדול'], ['גבינה לבנה 500 גרם 5%', '500 gram גבינה לבנה 5%'], ['כמון-כף שטוחה', '1 tbsp כמון'],
    // Nobody has a spoon of 0.38
    ['רבע עד חצי כוס שמן', '0.3333333333333333 cup שמן'],
    // The weight of the cup is not another amount
    ['כוס (200 גרם) סוכר + 2 כפות סוכר', '1 cup סוכר | 2 tbsp סוכר'], ['2 כוסות קמח + חצי כוס לקימוח', '2 cup קמח | 0.5 cup קמח לקימוח'],
    // Sticks, prices and short words
    ['1 cup (2 sticks) butter', '1 cup butter'], ['שוקולד מריר 200 גרם ₪12', '200 gram שוקולד מריר'], ['1 שק׳ אבקת אפייה', '1 piece שקית אבקת אפייה'], ['2 כ׳ סוכר', '2 tbsp סוכר'], ['1 ככפית כמון', '1 tsp כמון'],
    // A bunch and a handful behind a dash
    ['שמיר - צרור', '1 piece צרור שמיר'], ['זרעי דלעת - חופן', '1 piece חופן זרעי דלעת'],
  ])('%s', (written, expected) => expect(line(written)).toBe(expected));

  test('what was read in another way than it was written is said', () => {
    expect(check('11/2 כפיות כמון')).toBe('כמון: היה כתוב 11/2, קראתי 1½');
    expect(check('2 כ׳ סוכר')).toContain('קראתי את זה ככפות');
    expect(check('קצת יותר מחצי כוס חלב')).toContain('ורשמתי בדיוק');
    expect(check('כמה כפות שמנת מתוקה')).toContain('לא היה כתוב כמה');
  });

  test('an amount that hangs on something else is asked for', () => {
    expect(readIngredient('על כל ליטר מים 2 כפות מלח')[0]).toMatchObject({ amount: null, check: expect.stringContaining('על כל ליטר מים') as string });
    for (const bulk of ['מים לפי הצורך', 'מים לכיסוי', 'שמן לטיגון עמוק']) expect(readIngredient(bulk)[0], bulk).toMatchObject({ amount: null });
  });
});

describe('no line disappears without a word', () => {
  test.each([
    ['ניתן להוסיף חצי כוס אגוזים קצוצים', '0.5 cup אגוזים קצוצים, לא חובה'], ['אפשר להוסיף אגוזים לקישוט (פקאן או מלך)', '1 tbsp אגוזים לקישוט, פקאן או מלך, לא חובה'], ['חשוב: 2 ביצים בטמפרטורת החדר', '2 piece ביצים בטמפרטורת החדר'],
    ['8 שיפודי פרגית', '8 piece שיפודי פרגית'], ['500 גרם שיפודי עוף', '500 gram שיפודי עוף'], ['תיבול: כפית כמון, כף פפריקה', '1 tsp כמון | 1 tbsp פפריקה'],
    ['4 קישואים מגורדים, 2 ביצים, גביע קוטג׳, 3 כפות קמח', '4 piece קישואים מגורדים | 2 piece ביצים | 1 piece גביע קוטג׳ | 3 tbsp קמח'],
    // Still not food
    ['אפשר להכין יום מראש', ''], ['12 שיפודי עץ', ''], ['ניתן להחליף את הקמח ב-2 כוסות קמח מלא', ''], ['טבלת המרות', ''], ['אני משתמשת בסיר של 3 ליטר', ''],
  ])('%s', (written, expected) => expect(line(written)).toBe(expected));

  test('a line of the list that gave nothing is reported', () => expect(cook(['2 גזרים', 'כוס אורז', 'אפשר להכין יום מראש'], 'מבשלים את האורז 20 דקות').checks).toContain('״אפשר להכין יום מראש״'));

  test('meat and cheese without an amount stay in the list of a page', () => {
    const { items, form } = page('מצרכים', '2 כוסות עדשים', 'נתח בקר מספר 8 (לצלייה), חתוך לשניים', '3 בצלים', 'מלח', 'אופן ההכנה', 'מבשלים הכול יחד שעתיים.');
    expect(items.some(i => i.includes('נתח בקר'))).toBe(true);
    expect(form.kosher).toBe('בשרי');
  });

  test('another recipe on the page is announced, and not mixed into the first', () => {
    const { items, checks } = page('מצרכים', '2 כוסות אורז', '3 גזרים', 'כף שמן', 'אופן ההכנה', 'מבשלים את האורז 20 דקות.', 'מוסיפים את הגזרים ומערבבים.', 'מצרכים', '4 ביצים', 'כוס סוכר', '2 כוסות קמח', 'אופן ההכנה', 'מקציפים את הביצים.');
    expect(items).toHaveLength(3);
    expect(checks).toContain('בדף יש עוד מתכון');
  });

  test('a list that the page shows twice is one list, and so is its method', () => {
    const one = ['מצרכים', '2 כוסות אורז', '3 גזרים', 'כף שמן', 'קורט מלח', 'אופן ההכנה', 'מבשלים את האורז 20 דקות על אש נמוכה. מוסיפים את הגזרים ומערבבים היטב. מכבים את האש ומגישים חם.'];
    const { items, steps, checks } = page(...one, ...one);
    expect([items.length, steps.length]).toEqual([4, 3]);
    expect(checks).not.toContain('עוד מתכון');
  });
});

describe('what only the method knows', () => {
  test('butter that nobody was told to buy: no word about what it may be eaten with', () => {
    const { form, checks } = cook(['2 כוסות קמח', '3 ביצים'], 'מערבבים את הקמח והביצים', 'מוסיפים חמאה ולשים');
    expect(form.kosher).toBe('');
    expect(checks).toContain('בשלבים כתוב חמאה');
  });
  test('but not what it is served with, and not the flesh of an eggplant', () => {
    for (const step of ['מערבבים ומניחים לצד עוף בתנור', 'מגישים עם שמנת חמוצה', 'מוציאים את בשר החציל בכף']) expect(cook(['2 חצילים', 'כף שמן'], 'קולים את החצילים', step).form.kosher, step).toBe('פרווה');
  });
});

describe('the steps', () => {
  const LIST = ['2 כוסות קמח', '3 ביצים', '150 גרם חמאה', 'קורט מלח'];

  test('times', () => {
    const time = (...steps: string[]) => cook(LIST, ...steps).times;
    expect(time('אופים ½ שעה', 'אופים 1 1/2 שעות', 'מבשלים ¾ שעה', 'מצננים 2-1.5 שעות')).toEqual(['½ שעה', '1½ שעות', '¾ שעה', '1.5–2 שעות']);
    // The sum of several times is none of them, and alone it is the time.
    expect(time('אופים 2 שעות מכוסה ועוד שעה בלי מכסה. סך הכול 3 שעות בתנור', 'צורבים מכל הצדדים, סך הכול 8 דקות')).not.toContain('3 שעות');
    expect(time('צורבים מכל הצדדים, סך הכול 8 דקות')).toEqual(['8 דקות']);
    // What is done after a time is a step of its own.
    expect(time('אופים מכוסה שעה ורבע. אחרי שעה ורבע להוריד את המכסה ולאפות עוד 40 דקות')).toEqual(['שעה ורבע', '40 דקות']);
    expect(time('לשים את הבצק 10 דקות', 'לאחר לישה ארוכה של 10 דקות משמנים קערה')).toEqual(['10 דקות', '']);
    // The half hour was the timer of the step before it. What is in brackets is a time of its own.
    expect(time('מניחים לבצק לנוח חצי שעה', 'לאחר חצי שעה מרדדים את הבצק')).toEqual(['חצי שעה', '']);
    expect(time('מבשלים את הרוטב שעה', 'מוסיפים תבלינים וממשיכים לבשל (כשעה נוספת)')).toEqual(['שעה', 'שעה']);
  });

  test.each([['½ שעה', 30], ['¾ שעה', 45], ['1 1/2 שעות', 90], ['1½ שעות', 90], ['1/2 שעה', 30]])('%s', (said, minutes) => expect(durationsIn(`אופים ${said} בתנור`)[0]?.to).toBe(minutes));

  test('a name is not looked for inside another thing', () => {
    expect(cook(['כוס תבלין פיצה', '2 כוסות קמח'], 'מניחים על תבנית פיצה מקומחת').steps[0]).toBe('מניחים: על תבנית פיצה מקומחת');
    expect(cook(['ליטר מים', '2 כוסות אפונה'], 'מוסיפים את האפונה לאחר סינון המים').steps[0]).toBe('מוסיפים: [אפונה] לאחר סינון המים');
    expect(cook(['50 גרם חמאה או שמן זית', '2 כפות שמן זית', 'בצל'], 'מטגנים את הבצל בחמאה או שמן זית').steps[0]).toContain('[חמאה]');
  });

  test('letters count steps as numbers do', () => expect(message('עוגת תפוחים', '2 כוסות קמח', '3 תפוחים', 'כוס סוכר', 'הכנה:', 'א. קולפים את התפוחים.', 'ב. מערבבים הכול.').steps).toEqual(['קולפים: [תפוחים].', 'מערבבים: הכול.']));
  test('a full stop that touches the next word still ends a sentence', () => expect(cook(LIST, 'אופים 15 דק׳.מוציאים לצינון').steps.join(' ')).not.toContain('דק׳.מ'));
});

describe('a method on a page', () => {
  const LIST = ['מצרכים', '2 כוסות קמח', '3 ביצים', '100 גרם חמאה', 'קורט מלח', 'אופן ההכנה'];

  test('lines without an order in them stay with what was said before', () => {
    const { steps } = page(...LIST, 'מערבבים את הקמח והמלח למשך 5 דקות נוספות', 'במהירות בינונית לבצק חלק', 'מחלקים לכדורים של', '80 גרם כל אחד', 'אופים 20 דקות');
    expect(steps).toEqual(['מערבבים: [קמח] ו-[מלח] למשך 5 דקות נוספות במהירות בינונית לבצק חלק', 'מחלקים: לכדורים של 80 גרם כל אחד', 'אופים: 20 דקות']);
  });
  test('the name of a stage goes with what comes after it', () => {
    const { steps, times } = page(...LIST, 'מערבבים את הקמח והביצים ומניחים לחצי שעה.', 'התפחה שנייה (2 שעות)', 'מעצבים כיכר ומכסים במגבת.');
    expect(steps[1]).toBe('מעצבים: התפחה שנייה (2 שעות): כיכר ומכסים במגבת.');
    expect(times).toEqual(['חצי שעה', '2 שעות']);
  });
  test('a time alone in its line is of what was just said', () => {
    expect(page(...LIST, 'מערבבים את הקמח והביצים.', 'מכניסים לתנור חם.', '30-40 דקות.', 'מצננים על רשת.').times).toEqual(['', '30–40 דקות', '']);
    expect(page(...LIST, 'מערבבים את הקמח והביצים.', 'אפיה 170 מעלות עד הזהבה', 'כ15 או 20 דקות').steps.at(-1)).toBe('אופים: ב-170 מעלות עד הזהבה. כ15 או 20 דקות');
  });
  test('a heading with a number in it is not something to buy', () => {
    const { items, form } = page('מצרכים:', '2 חלות מתוקות:', 'קילו קמח', '3 ביצים', 'כף מלח', 'אופן ההכנה', 'לשים את הקמח והביצים 10 דקות.');
    expect(items).toHaveLength(3);
    expect(form.servings).toBe('2');
  });
  test('what the page goes on with is not cooked', () => {
    const { steps } = page(...LIST, 'מערבבים את הקמח והביצים.', 'אופים 30 דקות.', 'הטיפ של הבית', 'מוסיפים תמיד עוד אהבה.', 'מה חשוב לדעת', 'מחממים את הלב.');
    expect(steps).toHaveLength(2);
  });
  test('a list of dates is no list of ingredients', () => expect(readText(['12 בדצמבר 2026', 'סלט קיץ', '9 בדצמבר 2026', 'מרק חורף', '2 בדצמבר 2026'].join('\n'), 'כל המתכונים', true)).toBeNull());

  test('a description that is cut in the middle is completed from the page', () => {
    const steps = ['מערבבים את הקמח והמלח בקערה גדולה…'], text = [...LIST, 'מערבבים את הקמח והמלח בקערה גדולה ומוסיפים את הביצים.', 'לשים 10 דקות.', 'אופים 30 דקות.'].join('\n');
    expect(complete({ title: 'לחם הבית', servings: '', minutes: null, parts: [{ name: '', lines: LIST.slice(1, 5) }], steps }, text).steps).toHaveLength(3);
  });
  test('a list without a heading is found by its units', () => {
    const html = `<html><head><title>פשטידה</title></head><body><article><p>פשטידה של יום חול</p><p>2 כוסות קמח</p><p>3 כפות שמן</p><p>200 גרם גבינה</p><p>מערבבים הכול בקערה.</p><p>אופים 40 דקות.</p></article></body></html>`;
    const read = readHtml(html) as { text?: string; title?: string };
    expect(recipe(readText(read.text!, read.title, true)).items).toHaveLength(3);
  });
});

describe('a recipe out of a chat', () => {
  const LINES = ['עוגת שיש', '2 כוסות קמח', '3 ביצים', 'כוס סוכר', 'מערבבים הכול ואופים 40 דקות'];
  const WANT = ['2 cup קמח', '3 piece ביצים', '1 cup סוכר'];
  test.each([
    ['[14:22, 12.3.2026] אמא: '], ['12.3.2026, 14:22 - אמא: '], ['[12/03/2026, 14:22:05] אמא: '], ['12/3/26, 2:22 PM - אמא: '], ['\u200f[14:22, 12.3.2026] \u202aאמא\u202c: '], ['[2:22 PM, 3/12/2026] דודה רותי: '],
  ])('%s', stamp => {
    const { form, items, steps } = message(...LINES.map(l => stamp + l));
    expect([form.title, items, steps.length]).toEqual(['עוגת שיש', WANT, 1]);
  });
  test('what the program says is no line of it', () => {
    const { items, checks } = message('12.3.2026, 14:20 - אמא: <המדיה לא נכללה>', '12.3.2026, 14:21 - אמא: ההודעה נמחקה', 'הועבר', ...LINES);
    expect(items).toEqual(WANT);
    expect(checks).not.toContain('הועבר');
  });
  test('a heading with a colon is no sender', () => expect(message('עוגה', 'בצק: 2 כוסות קמח, 100 גרם חמאה', 'לרוטב:', 'כוס חלב', '2 כפות סוכר', 'הכנה:', 'מערבבים ואופים 30 דקות').form.parts.map(p => p.name).join()).toContain('רוטב'));

  test('said in one breath, with the amounts inside the sentences', () => {
    const { items, steps, checks } = message('היי, זה המתכון של עוגת הגזר. לוקחים שתי כוסות קמח כוס סוכר שלוש ביצים וחצי כוס שמן מערבבים הכל ואופים ארבעים דקות במאה שמונים');
    expect(items).toEqual(['2 cup קמח', '1 cup סוכר', '3 piece ביצים', '½ cup שמן']);
    expect(steps.length).toBeGreaterThan(0);
    expect(checks).toContain('המתכון היה כתוב ברצף');
  });
});

/* The rule for every list: a line is an ingredient, or a heading with a colon or one that was announced, or it is in the checks. */
describe('every line of a list is accounted for', () => {
  const FOODS = ['בצק עלים', 'בצק פילו', 'קצפת', 'קצפת צמחית', 'קרם פטיסייר', 'קרם קוקוס', 'קרם וניל', 'גנאש שוקולד', 'ציפוי שוקולד', 'רוטב פסטו', 'רוטב סויה', 'רוטב טריאקי', 'רוטב דגים', 'רוטב לסלט', 'מרק עוף', 'קציצות מוכנות', 'קובה מוכנה', 'מרנג מוכן', 'סירופ מייפל', 'ירקות קפואים', 'ירקות לקישוט', 'תבלינים', 'תבלינים לאורז', 'פירורים', 'פירורי לחם', 'תוספת שומשום', 'תיבול לדגים',
    'בצל', 'מלח', 'פלפל שחור גרוס', 'מלח ופלפל', 'אגוזים קצוצים', 'שמנת מתוקה', 'פרמזן מגורד', 'גבינה בולגרית מפוררת', 'יין לבן חצי יבש', 'אורז', 'מים', 'שמן לטיגון', 'לבן', 'ליצ׳י', 'לינגוויני', 'לואיזה', 'לחם ישן', 'לציפוי: קקאו איכותי', 'רוטב: מיץ לימון', 'עלי לזניה (אין צורך לבשל)', 'חרדלית משובחת'];
  const SHAPES: Record<string, (list: string[]) => string> = {
    headed: l => `תבשיל הבית\n\nמצרכים:\n${l.join('\n')}\n\nאופן ההכנה:\nמערבבים הכול.\nאופים חצי שעה.`,
    'without colons': l => `תבשיל הבית\nמצרכים\n${l.join('\n')}\nהכנה\n1. מערבבים הכול.\n2. אופים חצי שעה.`,
    'without headings': l => `תבשיל הבית\n${l.join('\n')}\nמערבבים הכול.\nאופים חצי שעה.`,
    'what to do in one line': l => `תבשיל הבית\n${l.join('\n')}\n\nיש לערבב את הכול ולאפות 40 דקות.`,
    'as one is told': l => `תבשיל הבית\nמצרכים:\n${l.join('\n')}\nבסיר גדול לבשל את הכול 40 דקות. לקרר ולהגיש.`,
    'orders beside amounts': l => `תבשיל הבית\n${l.join('\n')}\n200 גרם שוקולד ו-150 גרם חמאה ממיסים במיקרו\nכוס סוכר מקציפים עם הכול\nואופים חצי שעה`,
    bullets: l => `תבשיל הבית\nמצרכים:\n${l.map(x => `• ${x}`).join('\n')}\nהכנה:\nמערבבים הכול ואופים חצי שעה.`,
    messages: l => ['תבשיל הבית', ...l, 'תערבבי הכול ותאפי 40 דקות'].map((x, k) => `[12/03/2026, 10:${10 + k}] דנה: ${x}`).join('\n') + '\n[12/03/2026, 11:00] רות: תודה!',
  };
  const LIST = ['2 ביצים', '3 כפות שמן', 'כפית כמון', '100 גרם גזר'];
  const bare = (s: string) => s.replace(/^(?:לציפוי|רוטב): |^\d* ?(?:כפות|כפית|גרם) /, '').replace(/ו(?=פלפל)|[^א-ת ]/g, ' ').trim().split(/\s+/);
  for (const [shape, write] of Object.entries(SHAPES)) test(shape, () => {
    const lost: string[] = [];
    for (const food of FOODS) for (let at = 0; at <= LIST.length; at++) {
      const r = message(write([...LIST.slice(0, at), food, ...LIST.slice(at)]));
      const said = `${r.items.join(' ')} ${r.checks.split('\n').filter(c => /לא הכנסתי שורות|נלקח/.test(c)).join(' ')}`;
      for (const line of [food, ...LIST]) if (!bare(line).every(w => said.includes(w) || said.includes(w.slice(0, -1)))) lost.push(`${food} @${at}: ${line}`);
      if (shape === 'orders beside amounts' && !r.items.some(i => i.includes('סוכר'))) lost.push(`${food} @${at}: סוכר`);
      if (/תודה/.test(r.steps.join(' '))) lost.push(`${food}: thanks`);
    }
    expect(lost).toEqual([]);
  });
});

describe('a part, or something to buy', () => {
  const list = (...lines: string[]) => message('מאפה', 'מצרכים:', ...lines, 'הכנה:', 'מערבבים הכול ואופים חצי שעה.');
  test('what somebody may buy stays in the list, with what it does to the kosher type', () => {
    expect(list('2 ביצים', 'בצק עלים', '3 כפות שמן', '100 גרם גזר').items).toContain(' piece בצק עלים');
    expect(list('2 ביצים', 'קצפת', '3 כפות שמן', '100 גרם גזר').form.kosher).toBe('חלבי');
    expect(list('2 ביצים', 'מרק עוף', '3 כפות שמן', '100 גרם גזר').form.kosher).toBe('בשרי');
  });
  test('a name that stands apart from the list is a heading, and the reader is asked', () => {
    const r = list('2 כוסות קמח', '100 גרם חמאה', '', 'קרם וניל', 'כוס חלב', '2 כפות סוכר');
    expect(r.form.parts.map(p => p.name)).toEqual(['מצרכים', 'קרם וניל']);
    expect(r.checks).toContain('״קרם וניל״ נלקח ככותרת של חלק. אם זה מצרך, להוסיף אותו');
  });
  test('several headings are asked about once, and one with a colon or with ל not at all', () => {
    expect(list('בצק', '2 כוסות קמח', '100 גרם חמאה', 'מילוי', 'כוס חלב', '2 כפות סוכר').checks).toContain('״בצק״, ״מילוי״ נלקחו ככותרות של חלקים');
    expect(list('בצק:', '2 כוסות קמח', '100 גרם חמאה', 'למילוי', 'כוס חלב', '2 כפות סוכר').checks).not.toContain('נלקח');
  });
  test('a heading that may be milk leaves the kosher type open', () => {
    const r = list('2 כוסות קמח', '3 כפות שמן', 'מילוי גבינה', 'כף סוכר', '2 ביצים');
    expect(r.form.kosher).toBe('');
    expect(r.checks).toContain('״מילוי גבינה״ נלקח ככותרת ואולי הוא מצרך');
  });
  test('the same lines under two names are two parts', () => {
    const r = message('עוגה', 'מצרכים לבצק:', '2 כוסות קמח', '100 גרם חמאה', 'ביצה', 'מצרכים למילוי:', '2 כוסות קמח', '100 גרם חמאה', 'ביצה', 'הכנה:', 'מערבבים הכול.');
    expect(r.form.parts.map(p => [p.name, p.ingredients.length])).toEqual([['לבצק', 3], ['למילוי', 3]]);
  });
});

describe('a message that mixes the list with what to do', () => {
  test('a thing in a line of its own is in the list, and what is said of the dough stays in the step', () => {
    const r = message('לחמניות', '200 גרם קמח ו-100 גרם חמאה מערבבים', 'כוס חלב מוסיפים לאט', 'שומשום', 'הבצק צריך להיות רך', 'לא לאפות יותר מדי');
    expect(r.items.join()).toMatch(/קמח.*חמאה.*חלב.*שומשום/);
    expect(r.items.join()).not.toMatch(/בצק|לאפות/);
    expect(r.steps.join(' ')).toMatch(/הבצק צריך להיות רך.*לא לאפות יותר מדי/);
  });
  test('"מפוררת" is how the cheese is, and no order', () => expect(message('סלט', 'מצרכים:', '2 עגבניות', '100 גרם גבינה מפוררת', 'גבינה בולגרית מפוררת (כ-8 כפות)', 'הכנה:', 'מערבבים הכול.').items).toContain('8 tbsp גבינה בולגרית מפוררת'));
  test('"בסיום מוסיפים" among the things is a name of a part', () => {
    const r = message('מרק', 'מצרכים', 'כוס עדשים', '2 בצלים', 'בסיום מוסיפים', 'חצי לימון', 'כף קמח', 'הכנה', '1. מבשלים הכול שעה.');
    expect(r.form.parts.map(p => p.ingredients.length)).toEqual([2, 2]);
  });
  test('"יש לערבב … ולאפות" is told as all the others', () => expect(cook(['2 ביצים'], 'יש לערבב את הכול ולאפות 40 דקות.').steps[0]).toBe('מערבבים: את הכול ואופים 40 דקות.'));
});

describe('the name of the dish behind the occasion', () => {
  test.each([['מתכון לשבת: סלט חצילים', 'סלט חצילים'], ['מתכון לחג - עוגת דבש', 'עוגת דבש'], ['המתכון של סבתא: קציצות ברוטב', 'קציצות ברוטב'], ['מתכון של דודה רותי - סלט חצילים', 'סלט חצילים']])('%s', (first, title) => {
    const r = message(first, '2 חצילים', '4 שיני שום', '3 כפות מיונז', 'קולים את החצילים 20 דקות.', 'מערבבים הכול.');
    expect(r.form.title).toBe(title);
    expect(r.items).toHaveLength(3);
  });
  test('things that are counted right under the name are in the list', () => {
    expect(message('תבשיל', '2 יחידות חצילים', '4 שיני שום', '3 כפות שמן', 'קולים את החצילים 20 דקות.').items).toContain('2 piece חצילים');
    expect(message('תבשיל', '12 יחידות', '4 שיני שום', '3 כפות שמן', 'קולים את השום 2 דקות.').form.servings).toBe('12');
  });
});
