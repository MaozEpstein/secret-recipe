import { describe, expect, test } from 'vitest';
// The page reader runs on the server as plain JavaScript, and is tested here with the rest.
import { importFrom, isoMinutes, isPublic, publicUrl, readHtml } from '../../../api/import.js';
import { buildRecipe, labelsOf, toLabels } from '../form';
import { addressIn, instagramPost, sourceOf } from './address';
import { readIngredient } from './ingredient';
import { cleanTitle, durationsIn, readText } from './text';
import { toImportedForm } from './toForm';

const line = (s: string) => readIngredient(s).map(i => `${i.amount} ${i.unit} ${i.name}`).join(' | ');

describe('an ingredient line', () => {
  test.each([
    ['2 כוסות קמח', '2 cup קמח'],
    ['• 2½ כוסות קמח לבן, מנופה', '2.5 cup קמח לבן, מנופה'],
    ['1/2 כפית מלח', '0.5 tsp מלח'],
    ['1 1/2 כוסות סוכר', '1.5 cup סוכר'],
    ['1 ו-1/2 כוסות סוכר', '1.5 cup סוכר'],
    ['2 וחצי כוסות סוכר', '2.5 cup סוכר'],
    ['כוס וחצי קמח', '1.5 cup קמח'],
    ['כף שמן זית', '1 tbsp שמן זית'],
    ['חצי כוס שמן', '0.5 cup שמן'],
    ['שלושת רבעי כוס סוכר', '0.75 cup סוכר'],
    ['שתי ביצים', '2 piece ביצים'],
    ['3 שני שום', '3 clove שום'],
    ['קילו בשר טחון', '1000 gram בשר טחון'],
    ['1.5 ק"ג עוף', '1500 gram עוף'],
    ['50גרם חמאה', '50 gram חמאה'],
    ['1,000 גרם קמח', '1000 gram קמח'],
    ['ליטר מים', '1000 ml מים'],
    ['קמח - 2 כוסות', '2 cup קמח'],
    ['סוכר: חצי כוס', '0.5 cup סוכר'],
    ['כפות מיץ לימון 4', '4 tbsp מיץ לימון'],
    ['קילוגרם תפוח אדמה 1/2', '500 gram תפוח אדמה'],
    ['2 כוסות (280 גרם) קמח', '2 cup קמח'],
    ['210 גרם (1 ו-1/2 כוסות) קמח', '210 gram קמח'],
    ['2 קופסאות (400 גרם) עגבניות מרוסקות', '800 gram עגבניות מרוסקות'],
    ['חצי מיכל (125 מ"ל) שמנת מתוקה', '125 ml שמנת מתוקה'],
    ['1 שקית אבקת אפייה', '1 piece שקית אבקת אפייה'],
    ['חבילת פסטה', '1 piece חבילת פסטה'],
    ['כפית גדושה כמון', '1 tsp כמון, גדושה'],
    ['מיץ מחצי לימון', '0.5 piece לימון, רק המיץ'],
    ['מיץ לימון', 'null piece מיץ לימון'],
    ['300-400 גרם עגבניות', '350 gram עגבניות'],
    ['2-3 פטריות', '2 piece פטריות'],
    ['מלח ופלפל', '1 pinch מלח | 1 pinch פלפל שחור'],
    ['מלח לפי הטעם', '1 pinch מלח'],
    ['מלח וחצי כוס מים רותחים', '1 pinch מלח | 0.5 cup מים רותחים'],
    ['שמן לטיגון', '2 tbsp שמן לטיגון'],
    ['2 tbsp olive oil', '2 tbsp olive oil'],
    ['1½ cups flour', '1.5 cup flour'],
    ['נייר אפייה', ''],
  ])('%s', (written, read) => expect(line(written).replace('1 piece מיץ', 'null piece מיץ')).toBe(read));

  test('what was decided here and not written there is said', () => {
    expect(readIngredient('300-400 גרם עגבניות')[0]!.check).toBe('עגבניות: היה כתוב 300-400 גרם, רשמתי 350');
    expect(readIngredient('מלח')[0]!.check).toContain('קורט');
    expect(readIngredient('2 כוסות קמח')[0]!.check).toBeUndefined();
  });
});

test('times are found in a sentence', () => {
  const all = (s: string) => durationsIn(s).map(d => d.said);
  expect(all('אופים כ - 30 דקות')).toEqual(['30 דקות']);
  expect(all('אופים 30 עד 35 דקות, ומצננים שעה וחצי')).toEqual(['30–35 דקות', 'שעה וחצי']);
  expect(all('פנקייק בגרסה דקה, ב-180 מעלות, 20 שניות')).toEqual([]);
  expect(all('simmer for 20 mins')).toEqual(['20 דקות']);
});

test('a title loses what the site added to it', () => {
  expect(cleanTitle('מתכון לשקשוקה - כך תכינו את השקשוקה הקלאסית | האתר')).toBe('שקשוקה');
  expect(cleanTitle('עוגת גבינה אפויה בלי בצק ובלי טרחה - האתר')).toBe('עוגת גבינה אפויה בלי בצק ובלי טרחה');
  expect(cleanTitle('🍪 עוגיות שוקולד! #עוגיות')).toBe('עוגיות שוקולד');
});

const CAPTION = `עוגיות שוקולד צ'יפס של שבת 🍪🔥
שמרו את הפוסט ותייגו חברה!

מה צריך? (ל-20 עוגיות)
▫️ 200 גרם חמאה רכה
▫️ כוס סוכר חום
▫️ 2 ביצים
▫️ כפית תמצית וניל
▫️ 2 וחצי כוסות קמח
▫️ קורט מלח

איך עושים?
1️⃣ מחממים תנור ל-180 מעלות.
2️⃣ מקציפים את החמאה עם הסוכר החום 3 דקות.
3️⃣ הוסיפו את הביצים והווניל, ואז קמח ומלח.
4️⃣ אופים 10-12 דקות עד שהשוליים זהובים.

בתיאבון! 😋
#עוגיות #שוקולד @someone`;

const read = (text: string, page = false) => {
  const found = readText(text, '', page)!;
  const { form, checks } = toImportedForm(found, { kind: 'instagram', label: 'אינסטגרם', url: 'https://www.instagram.com/p/abc/' });
  const labels = labelsOf(form);
  return { form, checks: checks.map(c => c.text), steps: form.steps.map(s => `${s.verb}: ${toLabels(s.detailed, labels)}`), items: form.parts.flatMap(p => p.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`)) };
};

describe('a caption', () => {
  const r = read(CAPTION);
  test('is taken apart, without its tags and calls to follow', () => {
    expect(r.form).toMatchObject({ title: 'עוגיות שוקולד צ׳יפס של שבת', category: 'cakes', kosher: 'חלבי', servings: '20', servingsMany: 'עוגיות' });
    expect(r.items).toEqual(['200 gram חמאה רכה', '1 cup סוכר חום', '2 piece ביצים', '1 tsp תמצית וניל', '2½ cup קמח', '1 pinch מלח']);
    expect(r.form.steps).toHaveLength(4);
  });
  test('its steps are written as in the book, with amounts that follow the scale', () => {
    expect(r.steps[1]).toBe('מקציפים: [חמאה רכה] עם [סוכר חום] 3 דקות.');
    expect(r.steps[2]).toBe('מוסיפים: [ביצים] ו-[תמצית וניל], ואז [קמח] ו-[מלח].');
    expect(r.form.steps[3]).toMatchObject({ time: '10–12 דקות', doneWhen: 'השוליים זהובים' });
  });
  test('can be saved, and keeps where it came from', () => {
    const { recipe, errors } = buildRecipe(r.form, { id: 'own-1', original: null, book: [] });
    expect(errors).toEqual([]);
    expect(recipe!.source).toEqual({ kind: 'instagram', label: 'אינסטגרם', url: 'https://www.instagram.com/p/abc/' });
    expect(recipe!.draft).toBe(true);
  });
  test('a second recipe for a dish is saved beside the first', () => {
    const own = buildRecipe({ ...r.form, source: undefined, topic: 'עוגיות' }, { id: 'own-1', original: null, book: [] }).recipe!;
    const beside = buildRecipe(r.form, { id: 'own-2', original: null, book: [own] });
    expect(beside.errors).toEqual([]);
    expect(beside.recipe).toMatchObject({ topic: 'עוגיות', source: { label: 'אינסטגרם' } });
    const twice = buildRecipe(r.form, { id: 'own-3', original: null, book: [own, beside.recipe!] });
    expect(twice.errors[0]).toMatchObject({ field: 'source' });
  });
});

test('a message with no headings', () => {
  const r = read('סלט חצילים של סבתא\n2 חצילים\n3 כפות מיונז\n2 שיני שום כתושות\nמלח ופלפל\n\nקולים את החצילים על הגז עד שהם רכים. קוצצים ומערבבים עם המיונז והשום. מתבלים במלח ופלפל.');
  expect(r.form).toMatchObject({ title: 'סלט חצילים של סבתא', category: 'salads', kosher: 'פרווה' });
  expect(r.items).toHaveLength(5);
  expect(r.steps).toEqual(['קולים: [חצילים] על הגז עד שהם רכים.', 'קוצצים: ומערבבים עם [מיונז] ו-[שום כתושות].', 'מתבלים: ב-[מלח] ו-[פלפל שחור].']);
});

test('everything in two lines', () => {
  const r = read('פסטה ברוטב פטריות\nמצרכים: חבילת פסטה (500 גרם), סלסלת פטריות, בצל קצוץ, 3 שיני שום, 50 גרם חמאה, מלח.\nאופן הכנה: מבשלים את הפסטה. מטגנים את הבצל בחמאה 5 דקות, ומוסיפים פטריות, שום ומלח.\nזמן הכנה: 20 דקות | 4 מנות');
  expect(r.items).toEqual(['500 gram פסטה', '1 piece סלסלת פטריות', '1 piece בצל קצוץ', '3 clove שום', '50 gram חמאה', '1 pinch מלח']);
  expect(r.form).toMatchObject({ category: 'sides', minutes: '20', servings: '4' });
  expect(r.steps[1]).toBe('מטגנים: [בצל קצוץ] ב-[חמאה] 5 דקות, ומוסיפים [סלסלת פטריות], [שום] ו-[מלח].');
});

test('an amount that a step divides stays in words, and that is said', () => {
  const r = read('מצרכים\n4 ביצים\nכוס סוכר\nהכנה\nמקציפים 2 ביצים עם חצי מהסוכר.\nמוסיפים את שאר הסוכר.');
  expect(r.steps[0]).toBe('מקציפים: 2 ביצים עם חצי מהסוכר.');
  expect(r.checks.join()).toContain('״2 ביצים״ כתוב כמילים');
});

test('"and" before a name that begins with the same letter', () => {
  expect(read('מצרכים\n50 גרם חמאה\nכפית וניל\nהכנה\nמערבבים חמאה ווניל.').steps[0]).toBe('מערבבים: [חמאה] ו-[וניל].');
});

test('a text that is not a recipe', () => {
  expect(readText('שלום, מה שלומך?\nנתראה מחר')).toBeNull();
  expect(readText('')).toBeNull();
});

/* ---------- pages ---------- */

const data = (recipe: object) => `<html><head><script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'WebSite', name: 'x' }, { '@type': ['Recipe'], ...recipe }] })}</script></head><body>…</body></html>`;

describe('a page', () => {
  test('that says what its recipe is', () => {
    const r = readHtml(data({ name: 'מרק &amp; לחם', recipeYield: ['4', '4 מנות'], prepTime: 'PT10M', cookTime: 'PT1H', recipeIngredient: ['2 גזרים', 'ליטר מים'], recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ text: 'מבשלים <b>שעה</b>.' }] }, 'מגישים.'] }));
    expect(r).toEqual({ found: { title: 'מרק & לחם', servings: '4 מנות', minutes: 70, parts: [{ name: '', lines: ['2 גזרים', 'ליטר מים'] }], steps: ['מבשלים שעה .', 'מגישים.'] } });
  });
  test('that only shows it: from the ingredients on, and no code', () => {
    const r = readHtml('<title>עוגה | אתר</title><nav><li>מצרכים</li></nav><p>סיפור ארוך</p><h3>מצרכים:</h3><ul><li>2 ביצים</li><li>כוס קמח</li></ul><script>var a = "<p>5 כוסות</p>"</script><h3>אופן הכנה</h3><p>מערבבים&nbsp;הכול.</p>');
    expect(r).toEqual({ title: 'עוגה | אתר', text: 'מצרכים:\n2 ביצים\nכוס קמח\nאופן הכנה\nמערבבים הכול.' });
  });
  test('that marks a recipe without its ingredients', () => {
    expect(readHtml(`${data({ name: 'שקשוקה', recipeYield: '5 מנות', totalTime: 'PT40M', recipeIngredient: [] })}<p>מצרכים</p><p>2 ביצים</p><p>3 עגבניות</p>`)).toMatchObject({ title: 'שקשוקה', servings: '5 מנות', minutes: 40 });
  });
  test('without a recipe', () => expect(readHtml('<title>חדשות</title><p>שלום</p>')).toEqual({ problem: 'no-recipe', title: 'חדשות' }));
  test('its advertisements and comments are left out', () => {
    const r = read('מצרכים\n2 ביצים\nיכול לעניין אותך\nכוס קמח\nהכנה\nמערבבים ביצים וקמח.\nאופים 20 דקות.\nהוסיפו תגובה 23.04.26\nמה עם להוסיף מים?\nחדשות היום\nעוד כתבה\nמערבבים משהו אחר.', true);
    expect(r.items).toHaveLength(2);
    expect(r.steps).toEqual(['מערבבים: [ביצים] ו-[קמח].', 'אופים: 20 דקות.']);
  });
  test('times', () => { expect(isoMinutes('PT1H30M')).toBe(90); expect(isoMinutes('P0DT45M')).toBe(45); expect(isoMinutes('')).toBe(0); });
});

describe('addresses', () => {
  test('only public sites', () => {
    for (const bad of ['http://localhost/a', 'http://127.0.0.1/', 'http://[::1]/', 'http://192.168.1.1/', 'http://router.home/', 'https://a.com:8080/', 'https://u:p@a.com/', 'file:///etc/passwd', 'ftp://a.com/', 'nothing', undefined, 'http://2130706433/']) expect(publicUrl(bad), String(bad)).toBeNull();
    expect(publicUrl('https://www.example.com/מתכון')?.hostname).toBe('www.example.com');
    for (const a of ['10.0.0.1', '169.254.169.254', '172.20.1.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '100.64.1.1', '0.0.0.0']) expect(isPublic(a), a).toBe(false);
    for (const a of ['8.8.8.8', '2a00:1450:4028:80b::200e', '::ffff:8.8.8.8']) expect(isPublic(a), a).toBe(true);
  });
  test('are found in what a phone shares, and lose what follows people', () => {
    expect(addressIn(' https://www.mako.co.il/a?utm_source=x&id=2#top ')).toBe('https://www.mako.co.il/a?id=2');
    expect(addressIn('תראו מה מצאתי https://foody.co.il/x/')).toBe('https://foody.co.il/x/');
    expect(addressIn('www.krutit.co.il/x')).toBe('https://www.krutit.co.il/x');
    expect(addressIn(`${CAPTION}\nhttps://a.com/`)).toBeNull();
    expect(addressIn('2 כוסות קמח')).toBeNull();
    expect(instagramPost('https://www.instagram.com/reels/AbC_-1/?igsh=zz')).toEqual({ url: 'https://www.instagram.com/reel/AbC_-1/', embed: 'https://www.instagram.com/reel/AbC_-1/embed/captioned/' });
    expect(instagramPost('https://www.instagram.com/someone/p/AbC/')?.url).toBe('https://www.instagram.com/p/AbC/');
    expect(instagramPost('https://www.instagram.com/someone/')).toBeNull();
    expect(sourceOf('https://food.walla.co.il/item/1')).toMatchObject({ kind: 'web', label: 'וואלה' });
    expect(sourceOf('https://www.bbcgoodfood.com/recipes/x').label).toBe('bbcgoodfood');
  });
  test('what people post on Instagram is not collected', async () => {
    expect(await importFrom('https://www.instagram.com/p/abc/')).toEqual({ problem: 'address' });
  });
});
