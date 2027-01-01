import { describe, expect, it } from 'vitest';
import { readHtml } from '../../api/import.js';
import { recipes } from '../data';
import { containsOf } from './diet';
import { complete } from './import/complete';
import type { Found } from './import/found';
import { readIngredient } from './import/ingredient';
import { timeOf } from './import/steps';
import { readText } from './import/text';
import { toImportedForm } from './import/toForm';
import type { Recipe } from './recipe';

/** Found with 90 recipes and 20 messages that were read by hand before the app saw them. */
const site = { kind: 'web', label: 'אתר', url: 'https://example.com/' } as const;
const own = (title: string, names: string[], steps: string[]): Recipe =>
  ({ ...recipes[0]!, id: `own-${title}`, title, kosher: 'פרווה', category: 'breads', parts: [{ ingredients: names.map((name, n) => ({ id: `i${n}`, name, amount: 1, unit: 'cup' })) }], steps: steps.map((s, n) => ({ id: `s${n}`, verb: s.split(' ')[0]!, short: s, detailed: s.split(' ').slice(1).join(' ') })) }) as Recipe;
const rows = (found: Found) => toImportedForm(found, site).form.parts.map(p => p.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`));
const list = (line: string) => readIngredient(line).map(i => `${i.amount} ${i.unit} ${i.name}`);
const page = (lines: string[], steps = ['מערבבים הכול בקערה.', 'מבשלים 20 דקות.']) => toImportedForm(readText(['מצרכים:', ...lines, 'אופן ההכנה:', ...steps].join('\n'), 'תבשיל', true)!, site);
const html = (title: string, lines: string[], data?: object) => `<html><head><meta property="og:title" content="${title}">${data ? `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', ...data })}</script>` : ''}</head><body>${lines.map(l => `<p>${l}</p>`).join('')}</body></html>`;
const text = (reply: ReturnType<typeof readHtml>) => ('text' in reply ? reply.text ?? '' : '');

describe('what the method says about an allergen', () => {
  it.each([
    ['eggs', 'לחמניות', 'מברישים בחלמון מעורבב עם מים', true], ['eggs', 'לחמניות', 'מברישים בחלבון ביצה', true], ['fish', 'מאפה סלמון', 'מניחים את הדג על הבצק', true],
    ['sesame', 'סלט', 'מערבבים עם עוד טחינה קטנה של פלפל שחור', false], ['fish', 'קרפ', 'ממלאים בפירות או בגבינה, או סלמון מעושן', false], ['eggs', 'שייק', 'מוסיפים כפית חלבון סויה', false],
  ] as const)('%s in %s: %s', (diet, title, step, has) => expect(containsOf(own(title, ['מלח'], [step])).has(diet)).toBe(has));
});

describe('amounts', () => {
  it.each([
    ['כוס ו 3/4 שמן', '1.75 cup שמן'], ['2 כוסות ו-1/4 קמח', '2.25 cup קמח'], ['1.1/2 כוסות סוכר', '1.5 cup סוכר'], ['0.75שלושתרבע כוס מים קרים', '0.75 cup מים קרים'], ['0.25רבע כפית כורכום', '0.25 tsp כורכום'],
    ['1 כפי׳ שום גבישי', '1 tsp שום גבישי'], ['כליטר וחצי מים', '1500 ml מים'], ['הוספתי גם 4 שיני שום', '4 clove שום'], ['תפו״א 5 גדולים', '5 piece תפו״א גדולים'],
  ])('%s', (line, read) => expect(list(line)).toEqual([read]));
  it('each of several that lost the ends of their lines', () => {
    expect(list('400 גרם כוסמת ירוקה, לא קלויה 3/4 כוס מים 2 כפות שומשום')).toEqual(['400 gram כוסמת ירוקה, לא קלויה', '0.75 cup מים', '2 tbsp שומשום']);
    expect(list('צרור פטרוזיליה, חצי צרור שמיר')).toEqual(['1 piece צרור פטרוזיליה', '0.5 piece צרור שמיר']);
  });
  it.each(['250 גרם קמח או 2 כוסות קמח', '2 כוסות קמח 280 גרם', '3 כפות קמח מדוללות ב-1 כוס מים', 'חומוס מבושל, 1 כוס מתוך 2 כוסות'])('one thing stays one: %s', line => expect(readIngredient(line)).toHaveLength(1));
});

describe('a description that is not as good as its page', () => {
  const steps = ['מערבבים הכול.', 'אופים 40 דקות.'], found = (...lines: string[]): Found => ({ title: 'עוגה', servings: '', minutes: 50, parts: [{ name: '', lines }], steps });
  const shown = (...lines: string[]) => ['מצרכים:', ...lines, 'אופן ההכנה:', ...steps].join('\n');
  it('amounts that it lost', () => expect(rows(complete(found('גרם גבינה צהובה', 'גרם גבינה בולגרית', 'כפות קמח מלא', 'ביצים'), shown('100 גרם גבינה צהובה', '150 גרם גבינה בולגרית', '3 כפות קמח מלא', '4 ביצים')))).toEqual([['100 gram גבינה צהובה', '150 gram גבינה בולגרית', '3 tbsp קמח מלא', '4 piece ביצים']]));
  it('a number that lost what stood before the point', () => expect(rows(complete(found('5 כוסות סולת', '1 כף שמן', '5 כוסות מים', '1 כפית מלח'), shown('3.5 כוסות סולת', '1 כף שמן', '1.5 כוסות מים (או יותר)', '1 כפית מלח')))[0]!.slice(0, 1)).toEqual(['3½ cup סולת']));
  it('a page that draws its fractions does not win', () => expect(rows(complete(found('1/2 כוס סוכר', '2 כוסות קמח', '1/4 כפית מלח', '3 ביצים'), shown('1/212 כוס סוכר', '2 כוסות קמח', '1/414 כפית מלח', '3 ביצים')))[0]![0]).toBe('½ cup סוכר'));
  it('all its lines in one piece', () => expect(rows(complete(found('לעוגה: 300 גרם שוקולד מריר, קצוץ200 גרם חמאה1/2 כוס סוכר6 ביצים', 'לציפוי:150 גרם שמנת מתוקה'), shown('לעוגה:', '300 גרם שוקולד מריר, קצוץ', '200 גרם חמאה', '1/2 כוס סוכר', '6 ביצים', 'לציפוי:', '150 גרם שמנת מתוקה'))).map(p => p.length)).toEqual([4, 1]));
  it('of another recipe', () => {
    const lines = ['מצרכים:', '360 גרם בננות', '2 כוסות קמח', '100 גרם חמאה', '2 כפיות וניל', 'אופן ההכנה:', 'מערבבים.'], data = (name: string) => ({ name, recipeIngredient: ['300 גרם קמח תופח', '50 גרם סוכר', '1 ליטר שמן לטיגון'], recipeInstructions: 'מטגנים.' });
    expect('found' in readHtml(html('עוגת בננות', lines, data('סופגניות מהירות')))).toBe(false);
    expect('found' in readHtml(html('עוגת בננות', lines, data('עוגת הבננות שלי')))).toBe(true);
  });
});

describe('where the list begins', () => {
  it('below the tools', () => expect(text(readHtml(html('סלט', ['מה צריך?', 'קרש חיתוך', 'כותש שום', 'רכיבים לסלט:', '2 אבוקדו', '1 כפית כמון', '2 ביצים', 'אופן ההכנה:', 'מערבבים.'])))).not.toContain('כותש'));
  it('"מרכיבים את המאפה" is a thing to do', () => expect(text(readHtml(html('מאפה', ['מצטיידים ב –', 'חבילת בצק עלים', '1 כף חמאה', '150 גרם חלב', '2 ביצים', 'מרכיבים את המאפה:', 'אופים 45 דקות ב-180 מעלות, ומגישים עם 2 כפות רוטב'])))).toContain('בצק עלים'));
  it('the time and the number of portions above it', () => expect(readHtml(html('עוגה', ['עוגה', 'שעתיים', 'בינוני', 'מתקבלות 10 עוגות קטנות', 'מצרכים:', '2 כוסות קמח', '3 ביצים', '1 כוס סוכר', 'אופן ההכנה:', 'אופים.']))).toMatchObject({ minutes: 120, servings: '10 עוגות' }));
  it('two times above it are of two things', () => expect(readHtml(html('עוגה', ['20 דקות', '40 דקות', 'מצרכים:', '2 כוסות קמח', '3 ביצים', '1 כוס סוכר', 'אופן ההכנה:', 'אופים.']))).not.toHaveProperty('minutes'));
});

describe('bringing a recipe in', () => {
  it('how many come out is not one of the things to buy', () => { const { form } = page(['יוצא: 15 סיגרים', '500 גרם עוף טחון', '1 בצל']); expect([form.servings, form.parts[0]!.ingredients.length]).toEqual(['15', 2]); });
  it('"for about 250 grams of pasta" is not 250 portions', () => expect(toImportedForm({ title: 'רוטב', servings: 'לכ-250 גרם פסטה', minutes: 15, parts: [{ name: '', lines: ['1 סלק', '2 כפות שמן זית'] }], steps: ['טוחנים.'] }, site).form.servings).toBe('4'));
  it('what goes on top, in one line and without amounts', () => expect(page(['1 בננה', '1 גביע יוגורט', 'להגשה:', 'גרנולה, נענע, קוקוס מיובש, פטל מיובש, פירות יער, פירות שאוהבים']).form.parts[1]!.ingredients).toHaveLength(6));
  it('what is in a portion is not in the dish', () => expect(page(['2 כוסות חלב', '1 בננה', '648 קלוריות', '46 גרם חלבון']).form.parts.flatMap(p => p.ingredients)).toHaveLength(2));
  it('how long it may be kept is not how long it takes', () => { expect(timeOf('ממליצה לשמור את הרוטב עד 24 שעות במקרר')).toBe(''); expect(timeOf('שומרים במקרר 4 שעות')).toBe('4 שעות'); });
  it('a night in the oven is not half an hour, and a dough that rises is asked about', () => {
    expect(toImportedForm({ title: 'חמין', servings: '', minutes: 30, parts: [{ name: '', lines: ['1 עוף', '5 תפוחי אדמה'] }], steps: ['מערבבים.', 'מכניסים לתנור 100 מעלות לכל הלילה.'] }, site).form.minutes).toBe('');
    expect(page(['1 קילו קמח', '2 כפות שמרים'], ['לשים 10 דקות.', 'מתפיחים עד הכפלת הנפח.', 'אופים 20 דקות.']).form.minutes).toBe('');
  });
  it('a part with few numbers, after the method of the first', () => expect(page(['1/2 ק״ג בשר טחון', 'כוס פטרוזיליה'], ['לשים את הבשר ומניחים 10 דקות.', 'מטגנים 4 דקות.', 'לירקות', 'טבעות בצל', '2 עגבניות פרוסות', 'פלפלים חריפים', 'שמן זית, מלח', 'צנוברים', 'כוס טחינה מוכנה', 'מפזרים את הירקות ואופים חצי שעה.']).form.parts[1]!.ingredients.map(i => i.name).join(' ')).toMatch(/צנוברים.*טחינה/));
});

it('cookies of sahlab are not a drink', () => expect(toImportedForm({ title: 'עוגיות סחלב', servings: '', minutes: 30, parts: [{ name: '', lines: ['500 גרם קמח', '100 גרם אבקת סחלב'] }], steps: ['אופים 20 דקות.'] }, site).form.category).toBe('cakes'));

describe('messages in other forms', () => {
  const sent = (t: string) => { const f = readText(t); return f && toImportedForm(f, site).form; };
  const flour = (f: ReturnType<typeof sent>) => f?.parts[0]!.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`);
  it('a table', () => {
    expect(flour(sent('עוגת תפוזים\n\n| חומר | כמות |\n|---|---|\n| קמח | 2 כוסות |\n| ביצים | 4 |\n| שמן | 3/4 כוס |\n\nאופים 40 דקות.'))).toEqual(['2 cup קמח', '4 piece ביצים', '¾ cup שמן']);
    expect(flour(sent('לחמניות\nקמח לחם;500;גרם\nמים;320;מ"ל\nסוכר;כף\nללוש 8 דקות ולאפות 18 דקות'))).toEqual(['500 gram קמח לחם', '320 ml מים', '1 tbsp סוכר']);
  });
  it('the whole list behind the name', () => expect(flour(sent('עוגת יוגורט - 2 יוגורט, 3 ביצים, כוס סוכר, 2 וחצי כוסות קמח תופח, חצי כוס שמן\nהכל ביחד בקערה ולתנור ל35 דקות ב180'))).toHaveLength(5));
  it('steps with arrows, and a step without a verb', () => {
    expect(sent('טופו קריספי\n300 גרם טופו\n3 כפות קורנפלור\n2 כפות סויה\n\nקוביות טופו בקורנפלור > לתנור 200 מעלות 18 דקות > מערבבים עם הרוטב')?.steps.length).toBeGreaterThan(1);
    expect(sent('טחינה ירוקה\n1/2 כוס טחינה גולמית\n1/2 כוס מים\n1/4 כפית מלח\nהכל בבלנדר דקה')?.steps[0]!.verb).toBe('מערבבים');
  });
  it('a hundred grams in words', () => expect(flour(sent('מלאווח פיצה. שני מלאווח קפואים. ארבע כפות רוטב עגבניות. מאה גרם גבינה צהובה. מחממים תנור, מורחים רוטב, מפזרים גבינה ואופים עשרים דקות'))).toContain('100 gram גבינה צהובה'));
});
