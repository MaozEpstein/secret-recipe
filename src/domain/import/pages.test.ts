import { describe, expect, test } from 'vitest';
import { isoMinutes, linesOf, readHtml } from '../../../api/import.js';
import { isDairy, isMeat } from '../diet';
import { labelsOf, toLabels } from '../form';
import { complete } from './complete';
import type { Found } from './found';
import { readIngredient } from './ingredient';
import { durationsIn, readText } from './text';
import { toImportedForm } from './toForm';
import { taskOf, verbOf } from './words';

/* What was learned from many pages, by kind. Every line here was made up for the test. */

const line = (s: string, onTop = false) => readIngredient(s, onTop).map(i => `${i.amount} ${i.unit} ${i.name}`).join(' | ');
const recipe = (found: Found) => {
  const { form, checks } = toImportedForm(found, { kind: 'web', label: 'אתר', url: 'https://example.com/' });
  const labels = labelsOf(form);
  return { form, checks: checks.map(c => c.text), steps: form.steps.map(s => `${s.verb}: ${toLabels(s.detailed, labels)}`), items: form.parts.flatMap(p => p.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`)) };
};
const read = (text: string, title = '') => recipe(readText(text, title, true)!);
const found = (more: Partial<Found>): Found => ({ title: 'תבשיל', servings: '4 מנות', minutes: 30, parts: [{ name: '', lines: ['2 גזרים', 'כוס אורז'] }], steps: ['מבשלים את הגזרים.'], ...more });

describe('an ingredient line, as sites write it', () => {
  test.each([
    // Ranges
    ['רבע עד חצי כפית קינמון', '0.3333333333333333 tsp קינמון'], ['1 או 2 גזרים', '1 piece גזרים'], ['10-8 שיני שום', '8 clove שום'], ['בין 2 ל 3 כוסות מים', '2.5 cup מים'],
    // What programs add
    ['0 יחידות מלח', '1 pinch מלח'], ['3 יחידות 2 כפות סילאן', '2 tbsp סילאן'], ['½1 כוסות קמח', '1.5 cup קמח'], ['2 cups flour ($0.40)', '2 cup flour'], ['2 and 1/4 cups sugar', '2.25 cup sugar'], ['3 garlic cloves, minced', '3 clove garlic, minced'],
    // The amount after the name
    ['גרגירי חומוס – 250 גרם', '250 gram גרגירי חומוס'], ['שמן זית 3 כפות', '3 tbsp שמן זית'], ['כתף בקר מספר 5', 'null piece כתף בקר מספר 5'],
    // Several in one
    ['כפית כמון + כפית כורכום', '1 tsp כמון | 1 tsp כורכום'], ['מלח, פלפל וכמון', '1 pinch מלח | 1 pinch פלפל שחור | 1 pinch כמון'], ['כוס + 1/4 כוס מים', '1.25 cup מים'], ['בצל, קצוץ דק', '1 piece בצל, קצוץ דק'],
    // Said twice, in two measures
    ['240 מ"ל (כוס) מים', '240 ml מים'], ['400 גרם קמח או 3 כוסות', '400 gram קמח'],
    // Words around it
    ['לתיבול: מלח, כמון', '1 pinch מלח | 1 pinch כמון'], ['נצטרך ל-2 כוסות אורז', '2 cup אורז'], ['ו-2 כוסות מים', '2 cup מים'], ['קליפה מגוררת דק מ-2 לימונים', '2 piece לימונים, רק הגרידה'], ['כוס קמח. קמח כזה סופג יותר נוזלים מכל קמח אחר במטבח', '1 cup קמח'],
    // Only a unit is missing
    ['שמנת מתוקה 250', '250 ml שמנת מתוקה'],
    // Not food, and not ingredients
    ['30 דקות', ''], ['אפשר להכין יום מראש', ''], ['שיפודים', ''],
  ])('%s', (written, expected) => expect(line(written)).toBe(expected));

  test('an amount that was not written is guessed only where there is a usual one', () => {
    for (const bulk of ['קמח', 'סוכר', 'אורז', 'חלב', 'טחינה', 'גבינה לבנה', 'עגבניות']) expect(readIngredient(bulk)[0], bulk).toMatchObject({ amount: null, check: `${bulk}: לא היה כתוב כמה` });
    expect([line('שומשום'), line('פטרוזיליה'), line('בצל'), line('סלרי'), line('כרישה'), line('אגוז מוסקט')]).toEqual(['1 tbsp שומשום', '2 tbsp פטרוזיליה', '1 piece בצל', '1 piece סלרי', '1 piece כרישה', '1 pinch אגוז מוסקט']);
    expect(line('אבקת מרק בצל')).toBe('null piece אבקת מרק בצל');
    expect([line('אבקת סוכר'), line('אבקת סוכר לקישוט'), line('אבקת סוכר', true)]).toEqual(['null piece אבקת סוכר', '1 tbsp אבקת סוכר לקישוט', '1 tbsp אבקת סוכר']);
  });
});

test('meat and milk that are only in the spelling', () => {
  for (const no of ['תבלין לעוף', 'בצלי שאלוט', 'גבינת כבשים']) expect(isMeat(no), no).toBe(false);
  for (const yes of ['כתף מספר 5', 'נתח בקר לצלייה', 'חזה עוף']) expect(isMeat(yes), yes).toBe(true);
  expect([isDairy('מחלב טחון'), isDairy('יוגורט סויה'), isDairy('גבינה מחלב כבשים')]).toEqual([false, false, true]);
});

test('orders: of a cook who says "we", of one who says "you", and what only looks like one', () => {
  expect([verbOf('נוסיף'), verbOf('ונערבב'), verbOf('נאפה'), verbOf('מוזגים'), verbOf('הוסף'), verbOf('שפוך')]).toEqual(['מוסיפים', 'מערבבים', 'אופים', 'מוזגים', 'מוסיפים', 'יוצקים']);
  expect([verbOf('חתוך'), verbOf('קצוץ'), verbOf('שמן'), verbOf('והקצף')]).toEqual([null, null, null, null]);
  expect(taskOf('לקרמל')).toBe('מקרמלים');
});

test('times in words, and from right to left', () => {
  const all = (s: string) => durationsIn(s).map(d => d.said);
  expect(all('מטגנים כשש דקות')).toEqual(['6 דקות']);
  expect(all('אופים 20-15 דקות')).toEqual(['15–20 דקות']);
  expect(isoMinutes('PT90S')).toBe(2);
});

describe('the text of a page', () => {
  test('parts: a heading of one word, one at the end of a line, and a list after the first method', () => {
    const r = read('מצרכים\nלבצק\n2 כוסות קמח\n100 גרם חמאה לקרם:\n2 ביצים\nכוס חלב\nלקרמל\n100 גרם סוכר\n20 מ״ל מים\nאופן ההכנה\nמערבבים קמח וחמאה.\nלציפוי:\n100 גרם שוקולד\nחצי כוס שמנת מתוקה\nאופן ההכנה\nממיסים שוקולד עם שמנת.');
    expect(r.form.parts.map(p => [p.name, p.ingredients.length])).toEqual([['לבצק', 2], ['לקרם', 2], ['לקרמל', 2], ['לציפוי', 2]]);
    expect(r.steps).toEqual(['מערבבים: [קמח] ו-[חמאה].', 'ממיסים: [שוקולד] עם [שמנת מתוקה].']);
  });
  test('another recipe further down is not mixed in, and that is said', () => {
    const r = read('מצרכים\n2 ביצים\nכוס קמח\nהכנה\nמערבבים ביצים וקמח.\nאופים 20 דקות.\nמצרכים\n3 גזרים\nליטר מים\nהכנה\nמבשלים גזרים.');
    expect(r.items).toHaveLength(2);
    expect(r.steps).toHaveLength(2);
    expect(r.checks).toContain('בדף יש עוד מתכון, או עוד חלק של המתכון. לקחתי רק את הראשון');
  });
  test('what is written twice is taken once', () => {
    const once = '2 כוסות קמח תופח\nקמח תופח\n2 ביצים\n';
    expect(read(`מצרכים\n${once}למתכון:\n${once}הכנה\nמערבבים קמח וביצים.\nאופים 20 דקות.`).items).toEqual(['2 cup קמח תופח', '2 piece ביצים']);
  });
  test('a line that is no ingredient is not lost without a word, and food that nobody knows is kept', () => {
    const r = read('מצרכים\n2 גזרים\nאבקת מרק\nדנה כהן\nליטר מים\nקראו עוד\nהכנה\nמבשלים גזרים במים.');
    expect(r.items).toEqual(['2 piece גזרים', ' piece אבקת מרק', '1000 ml מים']);
    expect(r.checks).toContain('לא הכנסתי שורות שלא נראו כמו מצרכים: ״דנה כהן״');
  });
  test('how many it makes: in a line of the list, between the lines, and in a step', () => {
    const with_ = (list: string, step = 'אופים 20 דקות.') => { const { form } = read(`מצרכים\n${list}\n2 ביצים\nכוס קמח\nהכנה\nמערבבים ביצים וקמח.\n${step}`); return `${form.servings} ${form.servingsMany}`; };
    expect(with_('ל-30 עוגיות')).toBe('30 עוגיות');
    expect(with_('כמות\n6 פנקייקים')).toBe('6 יחידות');
    expect(with_('8-6 מנות')).toBe('6 מנות');
    expect(with_('כפית מלח', 'מחלקים את הבצק ל-12 לחמניות.')).toBe('12 יחידות');
    expect(with_('כפית מלח', 'מוסיפים 3 כוסות מים.')).toBe('4 מנות');
  });
  test('what comes after the method stays out', () => {
    const r = read('מצרכים\n2 ביצים\nכוס קמח\nהכנה\nמערבבים ביצים וקמח.\nאופים 20 דקות.\nגרסה טבעונית: מוסיפים טופו.\nמוסיפים עוד משהו.');
    expect(r.steps).toHaveLength(2);
    expect(read('מצרכים\n2 ביצים\nכוס קמח\nהכנה\nמערבבים ביצים וקמח.\nלהורדה באפליקציה לחצו כאן\nאופים 20 דקות.').steps).toHaveLength(2);
  });
  test('a small heading stays with its step, and a remark with the step before it', () => {
    const r = read('מצרכים\n2 ביצים\nכוס קמח\nהכנה\nהבצק:\nבקערה מערבבים ביצים וקמח.\nאפשר להכין יום מראש ולשמור במקרר.\nאופים 20 דקות.');
    expect(r.steps[0]).toBe('מערבבים: הבצק: בקערה [ביצים] ו-[קמח]. אפשר להכין יום מראש ולשמור במקרר.');
    expect(r.steps).toHaveLength(2);
  });
});

describe('steps', () => {
  const steps = (lines: string[], ...how: string[]) => recipe(found({ parts: [{ name: '', lines }], steps: how }));
  test('numbers of the site go, and a step of an infinitive stays', () => {
    expect(steps(['2 גזרים', 'כוס אורז'], '1. מקלפים גזרים.', 'לקערה גדולה להוסיף את האורז.').steps).toEqual(['מקלפים: [גזרים].', 'מוסיפים: לקערה גדולה [אורז].']);
  });
  test('"it is ready when" is a sign and not a step', () => {
    const r = steps(['2 גזרים', 'ליטר מים'], 'מבשלים את הגזרים.', 'המנה מוכנה כשהגזר רך.');
    expect(r.form.steps).toHaveLength(1);
    expect(r.form.steps[0]!.doneWhen).toBe('הגזר רך');
  });
  test('the name goes with what the list says of it, and only where it is meant', () => {
    expect(steps(['2 בצלים סגולים', '50 גרם חמאה'], 'מטגנים את הבצלים הסגולים עם קוביות חמאה קטנות.').steps[0]).toBe('מטגנים: [בצלים סגולים] עם [חמאה].');
    expect(steps(['חופן זיתים', '3 כפות שמן זית'], 'מחממים שמן זית ומוסיפים זיתים.').steps[0]).toBe('מחממים: [שמן זית] ומוסיפים [חופן זיתים].');
    expect(steps(['כוס יין לבן', '4 תאנים'], 'מניחים תאנים בין הפרוסות.').steps[0]).toBe('מניחים: [תאנים] בין הפרוסות.');
    expect(steps(['2 כוסות מים', 'כוס אורז'], 'שוטפים את האורז במים.', 'מוסיפים מים.').steps).toEqual(['שוטפים: [אורז] במים.', 'מוסיפים: [מים].']);
  });
});

test('what kind of dish', () => {
  const kind = (title: string, ...lines: string[]) => recipe(found({ title, parts: [{ name: '', lines }] })).form;
  expect(kind('פאי לימון', 'כוס סוכר', '3 לימונים').category).toBe('cakes');
  expect(kind('פאי בשר', '500 גרם בשר טחון', 'בצל').category).toBe('meat');
  expect(kind('ריבת תותים', 'קילו תותים', 'כוס סוכר').category).toBe('spreads');
  const r = recipe(found({ title: 'תבשיל בשר חגיגי' }));
  expect(r.form.kosher).toBe('');
  expect(r.checks.join()).toContain('במצרכים לא מצאתי בשר');
});

describe('the description of a page, and the page', () => {
  const given = found({ parts: [{ name: '', lines: ['2 כוסות קמח', '100 גרם חמאה'] }] });
  test('a part that only the page shows is added', () => {
    const all = complete(given, 'מצרכים\nלבצק:\n2 כוסות קמח\n100 גרם חמאה\nלקרם:\n2 ביצים\nכוס חלב\nהכנה\nמערבבים.');
    expect(all.parts.map(p => [p.name, p.lines.length])).toEqual([['לבצק', 2], ['לקרם', 2]]);
    expect(all.steps).toEqual(given.steps);
  });
  test('the list of some other recipe is not', () => {
    expect(complete(given, 'מצרכים\nלמרק:\n3 גזרים\nליטר מים\nלהגשה:\nכוס אורז\n2 ביצים\nהכנה\nמבשלים.').parts).toEqual(given.parts);
    expect(complete(given).parts).toEqual(given.parts);
  });
  test('steps that tell nobody to do anything give way to those of the page', () => {
    const page = 'מצרכים\n2 כוסות קמח\n100 גרם חמאה\nהכנה\nמערבבים קמח וחמאה.\nאופים 20 דקות.';
    expect(complete({ ...given, steps: ['הקמח הזה הוא הטוב ביותר שיש.'] }, page).steps).toHaveLength(2);
    expect(complete({ ...given, steps: [] }, page).steps).toHaveLength(2);
  });
});

describe('the reader of pages', () => {
  const data = (r: object) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', ...r })}</script>`;
  const text = (html: string) => { const r = readHtml(html); return 'text' in r ? r.text : null; };
  test('gives the data with the text beside it', () => {
    expect(readHtml(`${data({ name: 'עוגה', recipeIngredient: ['2 ביצים', 'כוס קמח'], recipeInstructions: 'מערבבים.' })}<p>מצרכים</p><p>2 ביצים</p><p>כוס קמח</p>`)).toMatchObject({ found: { title: 'עוגה' }, text: 'מצרכים\n2 ביצים\nכוס קמח' });
  });
  test('finds a list that has no heading', () => {
    expect(text('<p>סיפור</p><p>1-2 כפות סילאן</p><p>כוס קמח</p><p>2 ביצים</p><p>אופן ההכנה</p><p>מערבבים.</p>')).toBe('מצרכים:\n1-2 כפות סילאן\nכוס קמח\n2 ביצים\nאופן ההכנה\nמערבבים.');
    expect(text('<p>2 ביצים</p><p>שלום</p><p>אופן ההכנה</p>')).toBeNull();
  });
  test('joins an amount, a unit and a name that each have a cell', () => {
    expect(text('<h3>מצרכים</h3><div>2</div><div>כוסות</div><div>קמח</div><div>1/2</div><div>כפית</div><div>מלח</div><div>3</div><div>ביצים</div><h3>אופן ההכנה</h3><p>מערבבים.</p>')).toBe('מצרכים\n2 כוסות קמח\n1/2 כפית מלח\n3 ביצים\nאופן ההכנה\nמערבבים.');
  });
  test('keeps the lines of a list that is plain text, and not the lines of the code', () => {
    expect(linesOf('<p>2 ביצים\nכוס קמח\n3 כפות סוכר</p>')).toEqual(['2 ביצים', 'כוס קמח', '3 כפות סוכר']);
    expect(linesOf('<p>אופים\n20 דקות\nבתנור</p>')).toEqual(['אופים 20 דקות בתנור']);
  });
  test('reads an article whose lines are glued together', () => {
    const body = 'הקדמה. מצרכים: 2 כוסות קמח (כוס קמח מלא וכוס לבן)3 כפות סוכר ביצה אופן ההכנה: 1. מערבבים הכול.2. אופים 20 דקות.';
    expect(text(`<title>עוגה</title><script type="application/ld+json">{"@type":"NewsArticle","articleBody":${JSON.stringify(body)}}</script>`)).toBe('מצרכים:\n2 כוסות קמח (כוס קמח מלא וכוס לבן)\n3 כפות סוכר ביצה\nאופן ההכנה:\n1. מערבבים הכול.\n2. אופים 20 דקות.');
  });
  test('the name of the site is not in the title', () => {
    expect(readHtml('<meta property="og:title" content="עוגת תפוחים - המטבח של דנה"><meta property="og:site_name" content="המטבח של דנה"><p>מצרכים</p><p>2 ביצים</p><p>כוס קמח</p>')).toMatchObject({ title: 'עוגת תפוחים' });
  });
});
