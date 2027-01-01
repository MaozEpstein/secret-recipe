import { describe, expect, it } from 'vitest';
import { understand, unknowable } from './ask';
import { recipes as RECIPES } from '../data';
import { nearOffering, nearOffers, notThere, offers } from './instead';
import { NO_FILTER, search, summary } from './search';
import { goneIn, readList } from './stock';

const ask = (text: string) => ({ ...NO_FILTER, text });
const refuses = (text: string) => { const s = understand(text); return [...s.diets, ...s.noKinds, ...s.without]; };

/* Sentences that people say, and that were understood the wrong way round on the night of 1.1.2027. */

describe('what is refused stays refused', () => {
  it.each([
    ['עוגה בלי עקבות של אגוזים', 'nuts'], ['משהו בלי טיפה של חלב', 'milk'], ['בלי בשר עוף או דגים', 'fish'], ['פסטה בילי עגבניות', 'עגבניות'], ['מרק בלי שום בצל', 'בצל'],
    ['לא לתת לה אגוזים', 'nuts'], ['לא מתחשק לי עוף', 'עוף'], ['לא מאכל עם אגוזים', 'nuts'], ['עוגה חפה מגלוטן', 'gluten'],
    ['בלי חלהב', 'milk'], ['הגן לא מרשה בוטנים', 'nuts'], ['תחליף לחמאה', 'חמאה'], ['קינוח אחרי בשרי', 'dairy'], ['עוף לא חזה', 'חזה עוף'],
  ])('%s', (text, what) => expect(refuses(text)).toContain(what));
  it('"nothing with milk" is not a request for milk', () => {
    for (const [text, kind] of [['לא בא לי משהו חלבי', 'dairy'], ['לא משהו בשרי', 'meat']] as const) { const s = understand(text); expect(s.noKinds, text).toEqual([kind]); expect(s.kosher, text).toBeFalsy(); }
    expect(understand('בא לי משהו חלבי').kosher).toBe('חלבי'); expect(understand('מתחשק לי עוף').text).toBe('עוף');
  });
  it('what must not be hot is not asked to be hot', () => {
    for (const text of ['עוף שלא יהיה חריף', 'אסור שיהיה חריף']) { const s = understand(text); expect(s.noTastes).toContain('spicy'); expect(s.tastes).not.toContain('spicy'); }
  });
  it('no oven is no oven', () => { for (const text of ['אין תנור', 'לא בא לי להדליק תנור']) { const s = understand(text); expect(s.noWays).toContain('oven'); expect(s.ways).not.toContain('oven'); } });
  it('no liqueur for a child, and a cake stays', () => {
    const found = search(RECIPES, ask('הילד אלרגי לבוטנים')).flatMap(h => h.versions);
    expect(found.length).toBeGreaterThan(5);
    expect(found.filter(r => /ליקר/.test(r.title))).toEqual([]);
  });
});

describe('what is not refused', () => {
  it('eggs are fine for whoever has a problem with milk only', () => { expect(refuses('אלרגי לחלב אבל לא לביצים')).toEqual(['milk']); expect(refuses('לא אלרגי לביצים')).toEqual([]); });
  it('"not heavy" is not "no liver", and is not a request for it', () => expect(understand('משהו לא כבד').text).not.toContain('כבד'));
});

it('half an hour is not an hour', () => { expect(understand('פסטה כחצי שעה').maxMinutes).toBe(30); expect(understand('כרבע שעה').maxMinutes).toBe(15); expect(understand('כ-20 דקות').maxMinutes).toBe(20); });

describe('the shelf', () => {
  it('salt and pepper are not a vegetable', () => expect(readList('מלח ופלפל').sort()).toEqual(['blackpepper', 'salt']));
  it('what was finished is gone', () => { expect(readList('סיימנו את החלב')).toEqual([]); expect(goneIn('סיימנו את החלב')).toEqual(['milk']); });
  it('ground is meat by itself, and not after a spice', () => { expect(readList('קילו טחון')).toContain('ground'); expect(readList('כמון טחון')).not.toContain('ground'); });
});

describe('when nothing fits, it says what was given up', () => {
  it.each(['סלט', 'טונה', 'מוקפץ', 'עוף', 'תפוחי אדמה', 'בשר'])('%s: "the quickest" is the quickest', food => {
    const { fastest, mixes } = nearOffers(ask(`${food} ב-8 דקות`), null);
    expect(mixes.length).toBeGreaterThan(0);
    for (let t = 10; t < fastest!; t += 5) expect(offers(ask(`${food} ב-${t} דקות`), null), `${food} ${t}`).toEqual([]);
  });
  it('a food that no offer can have is named', () => { expect(notThere('קינואה עם ברווז')).toEqual(['ברווז']); expect(notThere('פסטה עם עגבניות')).toEqual([]); });
  it('what cannot be checked', () => { for (const text of ['עוף בלי פחמימות', 'קינוח לסוכרתיים', 'עוף דל נתרן']) expect(unknowable(text), text).toBeTruthy(); });
  const near = (text: string) => nearOffers(ask(text), null);
  it('a word that is not known', () => { const n = near('משהו מפונפן בלי ביצים'); expect(n.strange).toEqual(['מפונפן']); expect(n.mixes.length).toBeGreaterThan(0); });
  it('a time that is too short', () => { expect(offers(ask('פסטה ב20 דק'), null)).toEqual([]); const n = near('פסטה ב20 דק'); expect(n.fastest).toBeGreaterThan(20); expect(n.mixes[0]!.template.id).toBeTypeOf('string'); });
  it('never a refusal', () => { for (const m of near('משהו מפונפן בלי ביצים').mixes) expect(m.recipe.parts.flatMap(p => p.ingredients.map(i => i.name)).join()).not.toMatch(/ביצ/); expect(near('פיצה בלי גלוטן').mixes).toEqual([]); });
  it('a word that is the whole request is not guessed at', () => expect(near('טורטיה').mixes).toEqual([]));
  it('what it cannot know is said', () => {
    for (const text of ['קטוגני', 'דל נתרן', 'אוכל לתינוק', 'אני בהריון']) { expect(unknowable(text)).not.toBeNull(); expect(near(text).mixes).toEqual([]); expect(summary(ask(text)).some(s => s.label.includes('לא יודעת לבדוק'))).toBe(true); }
    expect(unknowable('עוף עם אורז')).toBeNull();
  });
});

it('works in small pieces, so that the screen of a phone does not stop', () => {
  const work = nearOffering(ask('משהו מלוח לשניים בעשר דקות בלי גבינה'), null);
  let pieces = 0;
  while (!work.next().done) pieces++;
  expect(pieces).toBeGreaterThan(20);
});
