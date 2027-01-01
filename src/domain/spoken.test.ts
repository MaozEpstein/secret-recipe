import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { understand } from './ask';
import { containsOf, kindOf } from './diet';
import { offers } from './instead';
import { choose, diceOf, hints, mended, suggestions, surpriseEvening } from './mix/choose';
import { mixRecipe, TEMPLATES } from './mix/mix';
import type { Recipe } from './recipe';
import { doubts, NO_FILTER, refusedIn, search, summary } from './search';
import { ANYTHING, STOCK, stockIdOf } from './stock';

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
  // What people write when they do not write "בלי".
  it.each([
    ['עוגה לצליאק!', 'gluten'], ['משהו לחולי צליאק.', 'gluten'], ['לילד שצליאקי, פסטה', 'gluten'], ['עוגה לסוכרתית, בבקשה', 'sugar'], ['כשר לפסח!', 'chametz'],
    ['ביצים היא אלרגית', 'eggs'], ['ביצים בחיים לא', 'eggs'], ['ביצים גורמות לו לפריחה', 'eggs'], ['חלב = לא', 'milk'], ['בוטנים אסור בגן', 'nuts'], ['חלב לא עושה לי טוב', 'milk'], ['קשה לו עם חלב', 'milk'],
    ['הפסקתי לאכול גלוטן', 'gluten'], ['ויתרתי על סוכר', 'sugar'], ['יש לה חוסר סבילות לחלב', 'milk'], ['ביצים אין לי', 'eggs'], ['שכחתי לקנות חלב', 'milk'], ['עוגה עם 0 ביצים', 'eggs'], ['אין להוסיף אגוזים', 'nuts'],
    ['אלגרית לחלב', 'milk'], ['אלרגילביצים', 'eggs'], ['אלרגיה-ביצים', 'eggs'], ['בלי, ביצים', 'eggs'], ['בלי גלטן', 'gluten'], ['בלי לאקטוז', 'milk'], ['בלי אוגזים', 'nuts'], ['לחם גלוטן-פרי', 'gluten'],
    ['allergy to nuts', 'nuts'], ['cake without the eggs', 'eggs'], ["she can’t eat gluten", 'gluten'], ["doesn't eat eggs", 'eggs'], ['gf pasta', 'gluten'], ['אלרגי לgluten', 'gluten'], ['אלרגית לצ׳דר', 'milk'], ['שקדים לא', 'nuts'],
  ])('%s', (text, diet) => {
    expect(understand(text).diets).toContain(diet);
    for (const r of [...found(text).flatMap(h => h.versions), ...ideas(text).map(o => o.recipe)]) expect(containsOf(r).has(diet as 'eggs'), r.title).toBe(false);
  });
  it('does not take a dish or a way of working for one more refusal', () => {
    expect(understand('אלרגי לביצים, עוף')).toMatchObject({ diets: ['eggs'], text: 'עוף' });
    expect(understand('לא אוכל בשר, עוף').text).toBe('');
    for (const text of ['עוגה בלי להפריד ביצים', 'אלרגי לחלב, ביצים בסדר', 'לא ויתרתי על ביצים', 'משהו לא טבעוני עם ביצים', 'אין לי כיריים, משהו עם ביצים']) expect(understand(text).diets, text).not.toContain('eggs');
    expect(understand('לא יכולה בלי גבינה').without).toEqual([]);
    expect(understand('אין לי שום רעיון')).toMatchObject({ text: '', without: [] });
    expect(understand('בלי לחמם תנור')).toMatchObject({ ways: [], noWays: ['oven'] });
    expect(understand('בלי הרבה כלים').oneVessel).toBe(true);
  });
  it('hears every food, in every order, and for every person', () => {
    for (const text of ['הילד לא סובל עגבניות', 'אל תשימו עגבניות', 'פסטה לילד שלא אוהב עגבניות', 'הרופא אסר עלי עגבניות', 'עגבניות אסור לי', 'עגבניות הוא לא אוכל', '🚫🍅']) expect(refusedIn(by(text)).foods, text).toEqual(['עגבניות']);
    for (const text of ['אחד אלרגי לחלב השני לביצים', 'משהו שאין בו חלב ואין בו ביצים', 'ביצים וחלב אסור לו', 'אמא אלרגית לחלב אבא לביצים']) expect(understand(text).diets.sort(), text).toEqual(['eggs', 'milk']);
    expect(understand('הבן אלרגי לביצים והבת לשום')).toMatchObject({ diets: ['eggs'], without: ['שום'] });
    for (const text of ['עוגה לילדה שחולה בצליאק', 'סובל מצליאק']) expect(understand(text).diets, text).toEqual(['gluten']);
    for (const text of ['עוגה שלא צריך ביצים', 'הביצים נגמרו לי', 'ביצים זה בעיה', 'ביצים? לא תודה', 'נגעל מביצים', 'תחליף ביצים לעוגה', 'אלרגיה ל🥚', 'ביצים בשום אופן לא', 'ארגי לביצים']) expect(understand(text).diets, text).toEqual(['eggs']);
    expect(understand('אלרגיה לחלבון של חלב').diets).toEqual(['milk']);
    // Said about somebody else's cooking, or about how it should come out.
    for (const text of ['לא יכולה לוותר על ביצים', 'לא רק ביצים', 'ביצים לא קשות', 'עוף במקום דג', 'אין בעיה עם ביצים']) expect(refusedIn(by(text)), text).toEqual({ diets: [], foods: [] });
  });
  it('is never silent about a refusal, in any form of the verb', () => {
    const verbs = ['לא אוכלת ', 'לא נוגע ב', 'לא מוכן לאכול ', 'לא מוכנה לגעת ב', 'הפסיק לאכול ', 'הפסיקה לאכול ', 'נגעלת מ', 'לא סובל ', 'שונאת ', 'אלרגי ל', 'נמאס לי מ', 'מתרחק מ', 'אסור לגעת ב', 'אסור להביא לגן ', 'לא מסתדרת עם ', 'נגמר לי ה'];
    for (const verb of verbs) for (const food of ['גבינה', 'עוף', 'דגים', 'ביצים', 'חלב', 'אגוזים', 'עגבניות', 'שום', 'תפוחי אדמה', 'בשר']) {
      const f = by(`הבן שלי ${verb}${food}`), { diets, foods } = refusedIn(f);
      expect(diets.length + foods.length + doubts(f).length, f.text).toBeGreaterThan(0);
    }
    expect(labels('הילד לא נוגע בקטשופ')).toEqual(['לא הכרתי: ״קטשופ״']);
  });
  it('asks when it is not sure, and one press is enough', () => {
    const [d] = doubts(by('יש לו תגובה לביצים'));
    expect(d?.name).toBe('ביצים');
    expect(refusedIn(d!.without).diets).toEqual(['eggs']);
    for (const text of ['עוף בלי גלוטן', 'פסטה לא חריפה', 'קציצות, אלרגי לביצים', 'עוף עד חצי שעה', 'אין לי זמן עם ביצים', 'פרגיות על האש', 'מוקפץ עוף']) expect(doubts(by(text)), text).toEqual([]);
  });
  it('leaves out every thing that has a shelf, by every name of it', () => {
    for (const item of STOCK) for (const name of item.words ?? [item.name]) {
      const said = refusedIn(by(`אלרגי ל${name}`)), hot = understand(`אלרגי ל${name}`).noTastes.length;
      expect(said.diets.length + said.foods.length + hot, name).toBeGreaterThan(0);
      if (!hot && !item.id.startsWith('left') && name === (item.words ?? [item.name])[0]) for (const o of suggestions(ANYTHING, {}, { limits: said })) expect(o.recipe.parts.flatMap(p => p.ingredients.map(i => stockIdOf(i.name))), `${name}: ${o.recipe.title}`).not.toContain(item.id);
    }
  }, 60_000);
  it('is not stopped by any word', () => { for (const text of ['constructor', 'toString', '__proto__', 'בלי constructor', 'valueOf עם ביצים']) { expect(() => [found(text), ideas(text), labels(text)], text).not.toThrow(); } });
  it('leaves out what is not at home, and goes on to what is', () => { expect(labels('אין לי ביצים ויש לי חלב')).toEqual(['בלי ביצים']); expect(labels('אין לי בצל ויש לי גזר ואורז')).toEqual(['בלי בצל']); });
  it('carries on what has no button of its own', () => {
    expect(refusedIn(by('פסטה אלרגי לעגבניות'))).toEqual({ diets: [], foods: ['עגבניות'] });
    expect(refusedIn(by('קינוח פרווה')).diets.sort()).toEqual(['meat', 'milk']);
    const limits = { diets: [], foods: ['עגבניות'] }, isIn = (r: Recipe) => r.parts.some(p => p.ingredients.some(i => i.name.includes('עגבני')));
    const dice = diceOf('no tomato');
    for (let k = 0; k < 40; k++) { const s = surpriseEvening(ANYTHING, [], { limits }, () => dice(String(k), String(Math.trunc(k / 3)))); expect(s && isIn(s.recipe), s?.recipe.title).toBe(false); }
    for (const s of suggestions(ANYTHING, {}, { limits })) expect(isIn(s.recipe), s.recipe.title).toBe(false);
    for (const t of TEMPLATES) { const p = mended(t, choose(t, ANYTHING), ANYTHING, [], ['עגבניות']); if (p) { expect(isIn(mixRecipe(t, p)), t.id).toBe(false); expect(hints(t, p, null, { limits }).some(h => h.name.includes('עגבני'))).toBe(false); } }
  });
  it('says so when it does not know the thing', () => {
    expect(labels('בלי פחמימות')).toEqual(['״בלי פחמימות״: את זה האפליקציה לא יודעת לבדוק']);
    expect(labels('בלי גלאנגל')).toEqual(['לא הכרתי: ״גלאנגל״']);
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
