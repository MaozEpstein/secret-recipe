import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { understand } from './ask';
import { choicesFor, countOf, NO_FILTER, search, summary } from './search';

const book = recipes.filter(r => r.isSample);
const ids = (text: string) => search(book, { ...NO_FILTER, text }).flatMap(h => h.versions.map(v => v.id)).sort();

describe('a sentence', () => {
  it.each([
    ['עוף בלי ביצים עד 40 דקות', { text: 'עוף', maxMinutes: 40, diets: ['eggs'], without: [] }],
    ['עד חצי שעה', { text: '', maxMinutes: 30, diets: [], without: [] }],
    ['מרק עד שעה וחצי', { text: 'מרק', maxMinutes: 90, diets: [], without: [] }],
    ['עוגה בלי חלב ושמן', { text: 'עוגה', diets: ['milk'], without: ['שמן'] }],
    ['משהו עם עוף ללא גלוטן', { text: 'עוף', diets: ['gluten'], without: [] }],
    ['אורז תוך עשרים דקות', { text: 'אורז', maxMinutes: 20, diets: [], without: [] }],
    ['סלט, בלי בצל', { text: 'סלט', diets: [], without: ['בצל'] }],
    ['עוף עד 4', { text: 'עוף עד 4', diets: [], without: [] }],
    ['חזה עוף', { text: 'חזה עוף', diets: [], without: [] }],
    ['עוף בתנור', { text: 'עוף', diets: [], without: [], ways: ['oven'] }],
    ['חזה עוף מלוח', { text: 'חזה עוף', tastes: ['salty'], tasteWords: ['מלוח'], without: [], diets: [] }],
    ['משהו חריף ומתוק עד שעה', { text: '', maxMinutes: 60, tastes: ['spicy', 'sweet'], tasteWords: ['חריף', 'ומתוק'], without: [], diets: [] }],
    ['דג לא חריף', { text: 'דג', noTastes: ['spicy'], without: [], diets: [] }],
    ['עוף בלי פלפל חריף', { text: 'עוף', noTastes: ['spicy'], without: [], diets: [] }],
    ['שמנת חמוצה', { text: 'שמנת חמוצה', without: [], diets: [] }],
    ['פפריקה חריפה', { text: 'פפריקה חריפה', without: [], diets: [] }],
    ['חמוצים', { text: 'חמוצים', without: [], diets: [] }],
    ['עוגה בלי מיקסר ובלי חלב', { text: 'עוגה', diets: ['milk'], without: [], noWays: ['mixer'] }],
    ['סלט רק לחבר', { text: 'סלט', diets: [], without: [], ways: ['cold'] }],
    ['סיר אורז', { text: 'סיר אורז', diets: [], without: [] }],
    ['עם', { text: 'עם', diets: [], without: [] }],
    ['בלי', { text: '', diets: [], without: [] }],
    ['', { text: '', diets: [], without: [] }],
  ])('"%s"', (sentence, asked) => expect(understand(sentence)).toEqual({ ways: [], noWays: [], tastes: [], noTastes: [], tasteWords: [], ...asked }));

  it('finds what it asks for', () => {
    expect(ids('עוף עד חצי שעה')).toEqual(['lemon-chicken', 'sweet-chicken-crispy', 'sweet-chicken-orange']);
    expect(ids('מרק בלי ביצים')).toEqual(['lentil-soup']);
    for (const id of ids('סלט בלי בצל')) expect(id).not.toBe('chopped-salad');
    expect(ids('בלי')).toHaveLength(book.length);
  });
  it('does not take the name of a category for what is in the dish', () => {
    const all = (text: string) => search(recipes, { ...NO_FILTER, text }).flatMap(h => h.versions.map(v => v.id));
    expect(all('עוף')).toEqual(expect.arrayContaining(['lemon-chicken', 'savta-jerusalem-mix']));
    for (const id of ['savta-liver-goulash', 'savta-spleen', 'savta-beef-goulash']) { expect(all('עוף')).not.toContain(id); expect(all('בשר')).toContain(id); }
    expect(all('אורז')).toContain('savta-stuffed-cabbage');
    expect(all('אורז')).not.toContain('savta-potato-kugel');
  });
  it('says what it understood', () => expect(summary({ ...NO_FILTER, text: 'עוף בלי ביצים עד 40 דקות', kosher: 'בשרי' }).map(s => s.label)).toEqual(['עד 40 דקות', 'בלי ביצים', 'בשרי']));
});

describe('the filter window', () => {
  it('tells the truth about how many are left', () => {
    for (const g of choicesFor(book, { ...NO_FILTER, kosher: 'פרווה' })) for (const c of g.choices) expect(c.count).toBe(countOf(book, c.next));
  });
  it('turns every choice on and off again', () => {
    for (const g of choicesFor(book, NO_FILTER)) for (const c of g.choices) {
      const on = choicesFor(book, c.next).flatMap(x => x.choices).find(x => x.label === c.label && x.isOn);
      expect(on, c.label).toBeTruthy();
      expect(countOf(book, on!.next)).toBe(book.length);
    }
  });
});
