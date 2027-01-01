import { describe, expect, it } from 'vitest';
import { understand } from './ask';
import { isDairy } from './diet';
import { goodOf } from './shopping';
import { goneIn, readList } from './stock';

/** Found by reading the newest rules against sentences that were not written for them. */
const no = (q: string) => { const a = understand(q); return [...a.diets, ...a.without, ...a.noKinds].sort(); };

describe('a refusal is never heard as a request', () => {
  it.each([
    ['אין משהו בלי ביצים?', ['eggs']], ['אין אוכל בלי חלב?', ['milk']], ['אין מנה בלי גלוטן?', ['gluten']],
    ['אין בעיה להוריד את החלב', ['milk']], ['איך לא לשים ביצים בקציצות', ['eggs']],
    ['בלי חלב, בעצם אפשר עם חלב סויה', ['milk']], ['בלי חלב, בעצם אפשר עם חלב שקדים', ['milk']], ['בלי בצל, בעצם אפשר בצל ירוק', ['בצל']],
    ['אסור לו לא רק חלב אלא גם סויה', ['milk', 'soy']], ['לא רק ביצים, גם חלב אסור', ['eggs', 'milk']],
    ['הגן אוסר להביא אגוזים', ['nuts']], ['אלרגי לפירות ים', ['fish', 'פירות ים']], ['סובל מאי סבילות לגלוטן', ['gluten']],
    ['זהירות בוטנים', ['nuts']], ['אין לו בעיה עם חלב, רק עם ביצים', ['eggs']], ['אין לי בעיה עם עוף אבל עם דגים כן', ['fish']], ['סכנת חיים בוטנים', ['nuts']], ['תסנני ביצים', ['eggs']], ['חלב מזיק לה', ['milk']],
    ['לא אוהבים בצל שום ופטריות', ['בצל', 'פטריות', 'שום']], ['לא אוהבים תפוחי אדמה ופטריות', ['פטריות', 'תפוחי אדמה']], ['בלי תמר', ['תמר']],
  ])('%s', (q, out) => { expect(no(q)).toEqual([...out].sort()); });

  it.each(['מתכונים עם ביצים לא מתאימים לנו', 'כל דבר עם חלב לא טוב לו', 'משהו עם ביצים לא יעבור אצלנו'])('asks when it is not sure: %s', q => { const a = understand(q); expect(a.doubts.length + a.diets.length).toBeGreaterThan(0); });
});

describe('what is wanted is not refused', () => {
  it.each(['הוצאתי עוף מהמקפיא', 'הוצאתי בשר טחון מהמקפיא, מה להכין', 'תוציאי לי מתכון עם עוף', 'תוציאו לי רעיונות עם ביצים', 'עזוב, תן לי עוף', 'כמה שפחות כלים עוף בתנור', 'לא סתם עוף', 'משהו לא רגיל עם עוף', 'אני לא בררנית משהו עם עוף', 'אני לא טובה בבישול דגים', 'אין לי בעיה עם חלב', 'הגן לא אוסר אגוזים', 'לא שונא בצל שום ופטריות', 'בלי עגבניות, בעצם כן עגבניות'])('%s', q => { expect(no(q).filter(x => x !== 'כלים')).toEqual([]); });
});

it('a cake is not refused by asking for one without eggs', () => { const a = understand('אי אפשר להכין עוגה בלי ביצים?'); expect(a.noDishes ?? []).toEqual([]); expect(a.diets).toEqual(['eggs']); });

describe('the list of what is at home', () => {
  it.each([
    ['החלב נגמר יש ביצים', ['eggs'], ['milk']], ['הבצל והשום נגמרו יש גזר', ['carrot'], ['garlic', 'onion']], ['יש מלפפונים העגבניות נגמרו', ['cucumber'], ['tomato']],
    ['יש ביצים צריך לקנות חלב', ['eggs'], []], ['אין בעיה יש חלב', ['milk'], []], ['התקלקל המקרר יש רק עגבניות', ['tomato'], []],
    ['החלב נגמר וקניתי חדש', ['milk'], []], ['נגמר החלב, קניתי חדש', ['milk'], []], ['נגמר האורז קניתי עוד פסטה', ['pasta'], ['rice']],
    ['השתמשתי בחצי מהשמנת', ['cream'], []], ['השתמשתי בכל השמנת', [], ['cream']],
    ['אין חלב, ביצים ולחם', [], ['bread', 'eggs', 'milk']], ['נגמרו החלב, הביצים והלחם', [], ['bread', 'eggs', 'milk']], ['אין חלב, יש ביצים ולחם', ['bread', 'eggs'], ['milk']],
  ])('%s', (text, here, gone) => { expect([readList(text).sort(), goneIn(text).sort()]).toEqual([here, gone]); });
  it('reads ziti as pasta, and not as olives', () => expect(readList('פסטה זיטי')).toEqual(['pasta']));
});

it('does not call berries a cheese', () => {
  for (const name of ['בלק ברי', 'קראן ברי', 'תערובת ברי קפואה', 'מיקס ברי']) expect(isDairy(name), name).toBe(false);
  expect(isDairy('גבינת ברי')).toBe(true); expect(isDairy('ברי')).toBe(true);
});

describe('a package is bought as what it is, and not as what its name mentions', () => {
  it.each([['שקית מרק בצל', 'onion'], ['חבילת מרק פטריות', 'mushroom'], ['קופסת סרדינים בשמן זית', 'oliveoil'], ['קופסת סלט ביצים', 'eggs'], ['חבילת וופלים בטעם לימון', 'lemon'], ['חבילת קרקר מלח', 'salt'], ['בקבוק מיץ לימון', 'lemon']])('%s', (name, not) => { const good = goodOf(name); expect(good).not.toBeNull(); expect(good!.stock).toBeNull(); expect(good!.key).not.toBe(not); });
  it.each(['שקית קמח', 'קופסת טונה', 'חבילת פטריות', 'חבילת עלי תרד', 'שקית שקדים טחונים'])('%s is still the thing itself', name => expect(goodOf(name)!.stock).not.toBeNull());
});
