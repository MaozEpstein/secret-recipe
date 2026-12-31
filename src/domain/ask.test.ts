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
    // Lists, longer names, and what is said with "לא".
    ['בלי אגוזים, ביצים', { text: '', diets: ['nuts', 'eggs'], without: [] }],
    ['בלי חלב, ביצים ואגוזים', { text: '', diets: ['milk', 'eggs', 'nuts'], without: [] }],
    ['בלי חלב או ביצים', { text: '', diets: ['milk', 'eggs'], without: [] }],
    ['סלט בלי בצל, עגבניות', { text: 'סלט', diets: [], without: ['בצל', 'עגבניות'] }],
    ['עוגה בלי מוצרי חלב', { text: 'עוגה', diets: ['milk'], without: [] }],
    ['בלי שמן זית', { text: '', diets: [], without: ['שמן זית'] }],
    ['בלי תפוחי אדמה', { text: '', diets: [], without: ['תפוחי אדמה'] }],
    ['בלי הגלוטן', { text: '', diets: ['gluten'], without: [] }],
    ['לא חלבי', { text: '', diets: [], without: [], noKinds: ['dairy'] }],
    ['מרק בלי בשר', { text: 'מרק', diets: [], without: [], noKinds: ['meat'] }],
    ['לא מטוגן', { text: '', diets: [], without: [], noWays: ['pan'] }],
    ['אני לא רוצה עוף', { text: '', diets: [], without: ['עוף'] }],
    ['עוף לא חריף ולא מתוק', { text: 'עוף', diets: [], without: [], noTastes: ['spicy', 'sweet'] }],
    ['מתוק ולא חריף', { text: '', diets: [], without: [], tastes: ['sweet'], tasteWords: ['מתוק'], noTastes: ['spicy'] }],
    // Times.
    ['חצי שעה', { text: '', maxMinutes: 30, diets: [], without: [] }],
    ['מוכן ב-20 דקות', { text: '', maxMinutes: 20, diets: [], without: [] }],
    ['בפחות משעה', { text: '', maxMinutes: 60, diets: [], without: [] }],
    ['עד שלוש שעות', { text: '', maxMinutes: 180, diets: [], without: [] }],
    ['עד 1.5 שעות', { text: '', maxMinutes: 90, diets: [], without: [] }],
    ['עד שעה ו-20 דקות', { text: '', maxMinutes: 80, diets: [], without: [] }],
    ['עד 5 מצרכים', { text: 'עד 5 מצרכים', diets: [], without: [] }],
    ['עם', { text: 'עם', diets: [], without: [] }],
    ['בלי', { text: '', diets: [], without: [] }],
    ['', { text: '', diets: [], without: [] }],
  ])('"%s"', (sentence, asked) => expect(understand(sentence)).toEqual({ doubts: [], ways: [], noWays: [], noKinds: [], tastes: [], noTastes: [], tasteWords: [], ...asked }));

  it('finds what it asks for', () => {
    expect(ids('עוף עד חצי שעה')).toEqual(['lemon-chicken', 'sweet-chicken-crispy', 'sweet-chicken-orange']);
    expect(ids('מרק בלי ביצים')).toEqual(['lentil-soup']);
    for (const id of ids('סלט בלי בצל')) expect(id).not.toBe('chopped-salad');
    expect(ids('בלי')).toHaveLength(book.length);
  });
  it('leaves out what it was asked to be without, whatever its last letter', () => {
    for (const [word, has] of [['שום', /(^|\s)שום/], ['שמן', /שמן/], ['לימון', /לימו/], ['שקדים', /שקד/], ['עוף', /עוף|פרגי/]] as const) {
      const left = search(recipes, { ...NO_FILTER, text: `בלי ${word}` }).flatMap(h => h.versions);
      expect(left.length).toBeGreaterThan(5);
      expect(left.length).toBeLessThan(recipes.length);
      for (const r of left) for (const i of r.parts.flatMap(p => p.ingredients)) expect(i.name, `${word}: ${r.title}`).not.toMatch(has);
    }
    // Black pepper is not a pepper.
    expect(search(recipes, { ...NO_FILTER, text: 'בלי פלפל' }).flatMap(h => h.versions).some(r => r.parts.some(p => p.ingredients.some(i => i.name === 'פלפל שחור')))).toBe(true);
  });
  it('finds a word in every form of it, and not another word that begins like it', () => {
    const all = (text: string) => search(recipes, { ...NO_FILTER, text }).flatMap(h => h.versions);
    const names = (text: string) => all(text).map(r => r.title);
    expect(names('פשטידה')).toContain('פשטידת ברוקולי');
    expect(names('אגוזים')).toContain('עוגת תפוחי עץ בחושה');
    expect(names('תפוחים')).not.toContain('קיגל תפוחי אדמה');
    expect(names('פלפל שחור').length).toBeGreaterThan(10);
    expect(all('לשבת').every(r => r.tags.includes('שבת') || /שבת/.test(r.title))).toBe(true);
    expect(all('קל').every(r => r.tags.includes('קל'))).toBe(true);
    for (const r of all('יין')) expect(r.parts.some(p => p.ingredients.some(i => /יין/.test(i.name.split(' ')[0]!)))).toBe(true);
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
