import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { understand } from './ask';
import { containsOf, kindOf } from './diet';
import { offers } from './instead';
import { NO_FILTER, search, summary } from './search';

const by = (text: string) => ({ ...NO_FILTER, text });
const labels = (text: string) => summary(by(text), recipes).map(s => s.label);
const ideas = (text: string) => offers(by(text), null);
const found = (text: string) => search(recipes, by(text));

describe('what is said to be left out', () => {
  it.each([
    ['אלרגית לביצים ולחלב', ['eggs', 'milk']], ['אלרגי לשומשום ולבוטנים', ['sesame', 'nuts']], ['אלרגי מאוד לאגוזים', ['nuts']], ['אלרגי ביצים', ['eggs']], ['נגמרו הביצים', ['eggs']], ['אסור לי ביצים', ['eggs']],
    ['לא יכול לאכול ביצים', ['eggs']], ['חוץ מביצים', ['eggs']], ['בלי-ביצים', ['eggs']], ['בליביצים', ['eggs']], ['cake gluten free', ['gluten']], ['בלי גלוטין', ['gluten']], ['בלי לקטוזה', ['milk']], ['עוגה לסוכרתיים', ['sugar']],
    ['עוגה לילד שלא אוכל ביצים', ['eggs']], ['ביצים לא', ['eggs']], ['היא לא אוכלת שום דבר עם חלב', ['milk']], ['אחד אלרגי לחלב ואחד לביצים', ['milk', 'eggs']], ['אלרגית לחלב לסויה לביצים ולגלוטן', ['milk', 'soy', 'eggs', 'gluten']],
    ['קציצות (בלי ביצים)', ['eggs']], ['קציצות דגים אלרגי לביצים', ['eggs']], ['אלרגי לכל סוגי האגוזים', ['nuts']], ['אלרגית לטחינה', ['sesame']], ['אסור לילדה לאכול גלוטן', ['gluten']], ['ביצים עושות לה פריחה', ['eggs']], ['לא נשארו ביצים', ['eggs']],
    ['בלי בייצים', ['eggs']], ['#ללא_חלב', ['milk']], ['cake allergic to milk and eggs', ['milk', 'eggs']], ['egg allergy pasta', ['eggs']], ['אלרגי לחלב, משהו עם ביצים', ['milk']], ['אלרגי לחלב אבל אוכל ביצים', ['milk']],
  ])('%s', (text, diets) => {
    expect(understand(text).diets.sort()).toEqual(diets.sort());
    for (const r of [...found(text).flatMap(h => h.versions), ...ideas(text).map(o => o.recipe)]) for (const d of diets) expect(containsOf(r).has(d as 'eggs'), r.title).toBe(false);
  });
  it('says so when it does not know the thing', () => {
    expect(labels('בלי פחמימות')).toEqual(['לא הכרתי: ״פחמימות״']);
    // No shelf has yeast, and recipes do.
    expect(labels('בלי שמרים')).toEqual(['בלי שמרים']);
  });
  it('says so when it does not know what the allergy is to', () => expect(labels('יש לי ילד אלרגי')[0]).toContain('לא הבנתי'));
  it('does not hear a refusal where there is none', () => { for (const text of ['לא יותר מחצי שעה עם ביצים', 'אין לי זמן עם ביצים', 'סלט לא חריף עם ביצים', 'מרק לא כבד עם עוף', 'עוגה עם חלב', 'בלילה פסטה', 'constructor']) { const said = understand(text); expect([...said.diets, ...said.noKinds, ...said.without], text).toEqual([]); } });
  it('has no dairy after meat', () => { for (const text of ['עוגה אחרי בשר', 'קינוח לארוחה בשרית', 'vegan cake', 'עוגה לטבעונים']) { const all = [...found(text).flatMap(h => h.versions), ...ideas(text).map(o => o.recipe)]; expect(all.length).toBeGreaterThan(0); for (const r of all) expect(kindOf(r).dairy, `${text}: ${r.title}`).toBe(false); } });
  it('has no honey for a baby', () => { for (const text of ['פרגיות לתינוק', 'מרק לתינוקת']) for (const o of ideas(text)) expect(o.recipe.parts.flatMap(p => p.ingredients.map(i => i.name)).join()).not.toContain('דבש'); });
  it('does not ask for what is refused', () => { const said = understand('בלי שום דבר חריף'); expect(said.tastes).toEqual([]); expect(said.noTastes).toEqual(['spicy']); });
  it('knows that a broken oven is no oven', () => { expect(understand('התנור התקלקל')).toMatchObject({ noWays: ['oven'], ways: [] }); });
});

describe('who and when', () => {
  it('has nothing left to look for', () => { for (const text of ['הבת שלי צמחונית', 'אין לי כוח לבשל', 'בן שלי אלרגי לביצים', 'לבעל שלי בלי מלח']) { expect(understand(text).text, text).toBe(''); expect(found(text).length, text).toBeGreaterThan(0); } });
  it('has an idea for a mood', () => { for (const text of ['אני חולה', 'קר לי', 'חם בחוץ', 'ארוחת צהריים', 'ילדים בררנים', 'תפתיע אותי', 'משהו לגן', 'מנה לשבת', 'משהו קר']) expect(ideas(text).length, text).toBeGreaterThan(0); });
  it('is cool when it is hot outside', () => { const t = (text: string) => ideas(text).map(o => o.template.id); expect(t('חם בחוץ')).toContain('salad'); expect(t('קר בחוץ')).toContain('soup'); });
});

describe('what a name means', () => {
  it.each([['המבורגר', 'בשר'], ['קבב', 'בשר'], ['בולונז', 'בשר'], ['חריימה', 'דג'], ['שניצל', 'עוף'], ['שווארמה', 'עוף'], ['שניצל טופו', 'טופו'], ['מרקעוף', 'עוף']])('%s is made of %s', (text, of) => expect(ideas(text)[0]!.recipe.title).toContain(of));
  it('puts beside the meat something that is not meat', () => { for (const text of ['תוספת לעוף', 'משהו ליד הבשר']) { const all = [...found(text).flatMap(h => h.versions), ...ideas(text).map(o => o.recipe)]; expect(ideas(text).length).toBe(3); for (const r of all) expect(kindOf(r), r.title).toEqual({ meat: false, dairy: false }); } });
  it('has the soup before what goes into it', () => expect(found('מרק')[0]!.name).toMatch(/^מרק/));
  it('is not fooled by a beginning', () => { for (const text of ['פירה', 'קרפ', 'דל קלוריות']) expect(found(text), text).toEqual([]); });
});
