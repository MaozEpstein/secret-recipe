import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { breaksDiet, containsOf } from './diet';
import { readText } from './import/text';
import { toImportedForm } from './import/toForm';
import type { Recipe } from './recipe';
import { troublesFor } from './rescue';
import { stockIdOf } from './stock';

/** Found with 160 recipes and 25 messages that no rule was written for. */
const own = (title: string, names: string[], steps: string[]): Recipe =>
  ({ ...recipes[0]!, id: `own-${title}`, title, kosher: 'פרווה', category: 'cakes', parts: [{ ingredients: names.map((name, n) => ({ id: `i${n}`, name, amount: 1, unit: 'cup' })) }], steps: steps.map((s, n) => ({ id: `s${n}`, verb: s.split(' ')[0]!, short: s, detailed: s.split(' ').slice(1).join(' ') })) }) as Recipe;
const read = (lines: string[], steps: string[], page = true) => toImportedForm(readText(['מצרכים:', ...lines, 'אופן ההכנה:', ...steps].join('\n'), 'תבשיל', page)!, { kind: 'web', label: 'אתר', url: 'https://example.com/' });
const list = (lines: string[], steps = ['מערבבים הכול בקערה.', 'מבשלים 20 דקות.']) => read(lines, steps).form.parts.map(p => p.ingredients.map(i => `${i.amount} ${i.unit} ${i.name}`));

describe('what the method says about an allergen', () => {
  it.each([
    ['eggs', 'בלי להפסיק לערבב מוסיפים 2 ביצים', true], ['sesame', 'מתפיחים במקום חם ומפזרים שומשום', true], ['nuts', 'כמו כן מוסיפים שקדים', true], ['nuts', 'מפזרים אגוז מלך קצוץ', true], ['nuts', 'מקשטים בפקאן', true], ['sesame', 'מוסיפים את הטחינה', true], ['gluten', 'מרדדים בצק עלים', true],
    ['sesame', 'לפני הטחינה מוציאים כוס נוזלים', false], ['sesame', 'אפשר להחליף את המיונז בטחינה', false], ['eggs', 'המים יחליפו את הביצה', false], ['eggs', 'מערבבים בלי ביצים', false],
  ] as const)('%s: %s', (diet, step, has) => expect(containsOf(own(step, ['מלח'], [step])).has(diet)).toBe(has));
});

describe('names', () => {
  it('milk stays milk beside its substitute', () => { expect(breaksDiet('חלב, חלב צמחי למי שרגיש', ['milk'])).toBe(true); expect(breaksDiet('חלב צמחי', ['milk'])).toBe(false); });
  it('flour for Passover is not chametz, and plain flour beside it is', () => { expect(breaksDiet('קמח שמרים כשר לפסח', ['chametz'])).toBe(false); expect(breaksDiet('קמח רגיל או קמח כשר לפסח', ['chametz'])).toBe(true); });
  it('grinding is not tahini, beans are not fish, and to bake is not a laffa', () => { expect(breaksDiet('בשר בקר, טחון בטחינה גסה', ['sesame'])).toBe(false); expect(breaksDiet('שעועית ברבוניה', ['fish'])).toBe(false); expect(breaksDiet('שמן לטיגון, ניתן לאפות את החצילים', ['gluten'])).toBe(false); });
  it.each([['פלפל, שחור גרוס', 'פלפל שחור'], ['עגבניות, מרוסקות', 'עגבניות מרוסקות'], ['בשר הודו, אדום טחון', 'בשר טחון'], ['סוכר, חום', 'סוכר חום'], ['מלח, פלפל שחור', 'מלח'], ['דלורית, קלופה ונקייה מגרעינים', 'דלורית'], ['פלפל ירוק, לא חריף', 'פלפל']])('%s is %s', (name, same) => expect(stockIdOf(name)).toBe(stockIdOf(same)));
  it('a soup is not water', () => expect(stockIdOf('מרק או מים')).not.toBe('water'));
});

describe('bringing a recipe in', () => {
  it('a name, a colon and an amount are one thing, whatever comes behind', () => expect(list(['קמח: 3 כוסות', 'ביצים: 4, מופרדות', 'מים פושרים: כ-2 כוסות (לפי הצורך)', 'גזר: 3 יחידות, חתוכות'])).toEqual([['3 cup קמח', '4 piece ביצים, מופרדות', '2 cup מים פושרים', expect.stringMatching(/^3 piece גזר/)]]));
  it('amounts that were turned around, or are only about right', () => expect(list(['½ 1 כף אבקת קארי', '2 כוסות מים 1/2', 'בערך 2 בצלים', 'סוכר (1 כוס, 200 גרם)'])).toEqual([['1½ tbsp אבקת קארי', '2½ cup מים', '2 piece בצלים', '1 cup סוכר']]));
  it('the numbers of the lines are not amounts', () => { const { form } = toImportedForm({ title: 'אסאדו', servings: '', minutes: 60, parts: [{ name: '', lines: ['1. 2 כפות פפריקה', '2. מלח גס', '3. 1/4 כוס שמן זית'] }], steps: ['מערבבים.', 'צולים.'] }, { kind: 'web', label: 'אתר', url: 'https://example.com/' }); expect(form.parts[0]!.ingredients.map(i => i.amount)).toEqual(['2', '1', '¼']); });
  it('the other recipes of the site are not in the dish', () => expect(list(['6 כוסות קמח', '2 כפות סוכר', 'המתכונים הכי נצפים באתר', 'פסטייה פרגיות חגיגית']).flat()).toHaveLength(2));
  it('a long remark does not end the list', () => expect(list(['סוכר - כף', 'שעועית לבנה - כוס וחצי - שהושרתה לפחות 12 שעות במים קרים, ומי שאין לו זמן משרה שעה במים חמים ומחליף אותם', 'ביצים - 4']).flat()).toHaveLength(3));
  it('a cake in the oven without a time does not take a quarter of an hour', () => expect(read(['2 כוסות קמח', '3 ביצים'], ['מקציפים 5 דקות.', 'אופים בחום 170 מעלות, עד שקיסם יוצא יבש.']).form.minutes).toBe(''));
  it('nuts in the line below "add on top –" are not lost', () => expect(read(['2 כוסות חלב', '2 כפיות סוכר'], ['מערבבים היטב את המרכיבים.', 'נעביר לכוסות ונוסיף למעלה –', 'אגוזים, פיסטוק, קינמון']).form.steps.map(s => s.detailed).join(' ')).toContain('אגוזים'));
});

it('a dish without gluten is not saved with breadcrumbs', () => expect(troublesFor(own('עוגיות ללא גלוטן', ['קמח שקדים', 'חמאה', 'סוכר', 'ביצים'], ['מערבבים.', 'אופים 12 דקות.'])).flatMap(t => t.fixes).some(f => /קמח לבצק|פירורי לחם/.test(f.text))).toBe(false));
