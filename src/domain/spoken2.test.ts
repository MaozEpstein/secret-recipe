import { describe, expect, it } from 'vitest';
import { understand } from './ask';
import { DIETS } from './diet';
import { nearOffers, offers } from './instead';
import { doubts, NO_FILTER, refusedIn } from './search';
import { goneIn, heardAs, readList } from './stock';

const ask = (text: string) => ({ ...NO_FILTER, text });
const refuses = (text: string) => { const r = refusedIn(ask(text)); return [...r.diets, ...r.foods]; };

/* Written as frames that every food goes through, so that a rule for one food or one verb is not enough. */
const FOODS: Array<[string, string]> = [['בצל', 'בצל'], ['שום', 'שום'], ['תפוחי אדמה', 'תפוחי אדמה'], ['פטריות', 'פטריות'], ['אורז', 'אורז'], ['ביצים', 'eggs'], ['חלב', 'milk'], ['שומשום', 'sesame'], ['דגים', 'fish']];

describe('every way of saying no, with every food', () => {
  it.each(['לא רוצה X', 'תוותר על הX', 'אפשר לוותר על הX', 'תוריד את הX', 'חלאס עם X', 'אין מצב לX', 'אין סיכוי לX', 'אני פחות בקטע של X', 'לא חולים על X', 'בעלי אינו אוכל X', 'היא איננה אוכלת X', 'בלא X', 'עדיף שלא עם X', 'הX נגמר', 'אסור בהחלט X', 'נטול X',
    'לא אוהב במיוחד X', 'עם X, בעצם בלי', 'עם X, אה לא, בלי X', 'תשכחי מX', 'X זה ממש לא', 'במקום X משהו אחר', 'אסור להגיש לה X'])('%s', frame => { for (const [food, is] of FOODS) expect(refuses(frame.replaceAll('X', food)), frame.replaceAll('X', food)).toContain(is); });
});

describe('a no that refuses nothing', () => {
  it.each(['לא אכפת לי X', 'לא אכפת לי שיהיה X', 'אין בעיה עם X', 'מזמן לא אכלנו X', 'אף פעם לא הכנתי X', 'לא רק X', 'למה לא X', 'אין לי כלום חוץ מX', 'אין בבית כלום רק X', 'איך לא לשרוף X', 'אין כמו X', 'לא חריף, עם X', 'בלי קינמון, עם X', 'לא נגמר הX', 'אין שבת בלי X', 'לא חייב בלי X', 'לא קנינו כלום, יש X', 'אני לא טבחית, משהו עם X'])('%s', frame => {
    for (const [food, is] of FOODS) { const text = frame.replaceAll('X', food); expect(refuses(text), text).not.toContain(is); expect(doubts(ask(text)), text).toEqual([]); }
  });
  it('an allergy is never taken back', () => expect(refuses('אלרגי לביצים, בעצם אפשר עם ביצים')).toContain('eggs'));
  it('of a list only one is taken back', () => expect(refuses('בלי ביצים וחלב, בעצם אפשר ביצים')).toEqual(['milk']));
});

describe('after meat', () => {
  it.each(['אכלנו שניצל, משהו מתוק', 'שעתיים אחרי הסטייק', 'אנחנו עדיין בשריים, קינוח', 'קינוח אחרי החמין', 'עוד לא עברו שש שעות מהבשר', 'גמרנו את הצלי, מה למנה אחרונה'])('%s', text => { expect(refuses(text)).toContain('milk'); expect(understand(text).kosher).toBeUndefined(); });
  it('is not said of a dairy meal', () => expect(refuses('אחרי ארוחת צהריים חלבית, משהו קל')).toEqual([]));
});

describe('by the ear', () => {
  it.each([['תחינה', 'טחינה'], ['בצאל', 'בצל'], ['שמנט', 'שמנת'], ['קמון', 'כמון'], ['אגבניות', 'עגבניות'], ['פילפל', 'פלפל']])('refused %s is %s', (wrong, right) => expect(understand(`בלי ${wrong}`).without).toEqual([right]));
  it.each([['אדשים', 'עדשים'], ['טירס', 'תירס'], ['בטתה', 'בטטה'], ['תפוכי', 'תפוחי']])('asked %s is %s', (wrong, right) => expect(heardAs(wrong)).toBe(right));
  // Each of these is another word, and was made into a food by a first version of the rule.
  it.each(['סליחה', 'תוריד', 'פריחה', 'לשמונה', 'החמין', 'מתכון', 'מטכון', 'פלאפל', 'חולה', 'קרוב', 'לכם', 'לבוקר', 'שעות', 'אדמה', 'מוקרם'])('%s stays', word => expect(heardAs(word)).toBeNull());
});

it('every list that has a name is known by it', () => { for (const d of DIETS) if (!/ |חמץ|בוטנים/.test(d.name)) expect(refuses(`בלי ${d.name}`), d.name).toContain(d.id); });
it('counts everybody', () => { for (const [text, n] of [['שלושה מבוגרים וארבעה ילדים', 7], ['אני ואשתי ושלושה ילדים', 5], ['עשרה אורחים', 10], ['לארבעה, בעצם לשישה', 6]] as const) expect(understand(text).servings, text).toBe(n); expect(understand('שני ילדים אלרגיים לביצים').servings).toBeUndefined(); });
it('an hour ago is not an hour that there is', () => expect(understand('לפני שעה אכלנו').maxMinutes).toBeUndefined());

describe('an empty screen', () => {
  it('says what every dish of the kind has', () => { expect(offers(ask('עוף בלי שמן'), null)).toEqual([]); expect(nearOffers(ask('עוף בלי שמן'), null)).toMatchObject({ mixes: [], because: 'שמן' }); });
  it('is not left empty by who it is that refuses', () => { for (const text of ['התאומים לא סובלים קישואים', 'בלי בצל פליזזז']) expect(nearOffers(ask(text), null).mixes.length, text).toBeGreaterThan(0); expect(nearOffers(ask('פיצה בלי גלוטן'), null).mixes).toEqual([]); });
});

describe('the shelves', () => {
  it.each([['החלב נגמר', 'milk'], ['לא נשארה חמאה', 'butter'], ['זרקתי את התרד', 'spinach'], ['התקלקל הקוטג׳', 'cottage'], ['השתמשתי בכל השמנת', 'cream'], ['תוריד חלב', 'milk']])('%s', (text, id) => { expect(goneIn(text)).toEqual([id]); expect(readList(text)).toEqual([]); });
  it('what is still to be bought is not at home', () => { for (const text of ['שכחנו לקנות בצל', 'צריך לקנות אורז', 'לא קנינו עגבניות']) expect([...readList(text), ...goneIn(text)], text).toEqual([]); });
  it('hears both in one breath', () => { expect(readList('קנינו גזר ונגמר הבצל')).toEqual(['carrot']); expect(goneIn('קנינו גזר ונגמר הבצל')).toEqual(['onion']); expect(goneIn('אין חלב יש ביצים אין חמאה')).toEqual(['milk', 'butter']); expect(readList('לא נגמר החלב')).toEqual(['milk']); });
  it('a market is not a drumstick', () => expect(readList('חזרנו מהשוק עם עגבניות')).toEqual(['tomato']));
});

it.each(['אסור לתת לו אגוזים', 'אסור לתת לילדים אגוזים', 'אסור לתת לו שום דבר עם אגוזים', 'אסור מאכל עם אגוזים', 'אסור להכין עם אגוזים', 'חף מכל אגוזים'])('%s', q => expect(understand(q)).toMatchObject({ text: '', diets: ['nuts'] }));

it('a dish that is not wanted, however it is said, and words that are not foods', () => {
  for (const q of ['לא רוצה מרק, משהו עם עדשים', 'נמאס לי ממרק', 'משהו חם, לא מרק']) expect(understand(q).noDishes, q).toEqual(['מרק']);
  expect(understand('לא רוצה עוף, רוצה מרק')).toMatchObject({ text: 'מרק', without: ['עוף'] });
  expect(understand('חציל בלאדי').without).toEqual([]); expect(understand('בלי שימורים').without).toEqual(['שימורים']); expect(understand('בלי פסאטה').without).toEqual(['פסאטה']);
});
