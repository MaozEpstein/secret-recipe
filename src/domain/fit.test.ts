import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { isDairy, isMeat } from './diet';
import { EATING, eatingOf, inside, isUnfit, isVegan, readRefused } from './fit';
import { NO_LIMITS, suggestions } from './mix/choose';
import { ANYTHING } from './stock';

const names = (r: (typeof recipes)[number]) => r.parts.flatMap(p => p.ingredients.map(i => i.name));

describe('how a home eats', () => {
  it('crosses out every recipe with meat for vegetarians, and the reason is on the ingredient', () => {
    const { without } = eatingOf('vegetarian');
    for (const r of recipes) {
      const why = inside(r, without), by = names(r).filter(n => isUnfit(n, without));
      if (r.kosher === 'בשרי' || names(r).some(isMeat) || r.category === 'fish') expect(why, r.title).not.toBe('');
      if (r.kosher !== 'בשרי') expect(Boolean(why), r.title).toBe(by.length > 0);
    }
  });
  it('is stricter for vegans', () => {
    const vegetarian = recipes.filter(r => inside(r, eatingOf('vegetarian').without)), vegan = recipes.filter(r => inside(r, eatingOf('vegan').without));
    expect(vegan).toEqual(expect.arrayContaining(vegetarian));
    expect(vegan.length).toBeGreaterThan(vegetarian.length);
    for (const r of recipes) if (names(r).some(n => isDairy(n) || /ביצים|חלמון|חלבון|דבש/.test(n))) expect(vegan, r.title).toContain(r);
    expect(vegan.length).toBeLessThan(recipes.length);
  });
  it('promises that it is vegan only when nothing speaks against it', () => {
    const vegan = recipes.filter(isVegan);
    expect(vegan.length).toBeGreaterThan(4);
    for (const r of vegan) { expect(r.kosher).toBe('פרווה'); for (const n of names(r)) expect(n, r.title).not.toMatch(/ביצ|חלמון|חלבון|מיונז|דבש|דג|עוף|בשר|חמאה|גבינ|שמנת|חלב|יוגורט/); }
  });
  it('crosses out nothing when everything is eaten', () => { for (const r of recipes) expect(inside(r, eatingOf('all').without)).toBe(''); });
  it.each(EATING.map(e => e.id))('%s: there is always something to improvise', id => {
    const all = suggestions(ANYTHING, { evening: 1, past: [] }, { limits: { ...NO_LIMITS, diets: eatingOf(id).without } });
    expect(all.length).toBeGreaterThan(3);
    for (const s of all) expect(inside(s.recipe, eatingOf(id).without)).toBe('');
  });
  it('knows what is only called by the name', () => {
    const { without } = eatingOf('vegan');
    for (const n of ['חלב סויה', 'גבינה טבעונית', 'שמן קנולה', 'חמאת בוטנים', 'דבש תמרים', 'ג׳לטין צמחי', 'קרם קוקוס']) expect(isUnfit(n, without), n).toBe(false);
    for (const n of ['ג׳לטין', 'דבש', 'אבקת מרק עוף', 'מיונז', 'רוטב ווסטרשייר']) expect(isUnfit(n, without), n).toBe(true);
  });
});

describe('what is written in the settings', () => {
  it.each([
    ['עגבניות', [], ['עגבניות']], ['עגבניות, חרדל', [], ['עגבניות', 'חרדל']], ['בוטנים', ['peanuts'], []], ['אגוזים, ביצים', ['nuts', 'eggs'], []], ['אלרגי לביצים', ['eggs'], []],
    ['קטניות', ['legumes'], []], ['לקטוז', ['milk'], []], ['קקאו', ['cocoa'], []], ['שוקולד', ['cocoa'], []], ['אלרגי לשוקולד', ['cocoa'], []], ['אלרגיה לקקאו', ['cocoa'], []], ['בשר', ['meat'], []], ['בשר ועוף', ['meat'], []], ['פטריות ובצל', [], ['פטריות', 'בצל']], ['בלי שום', [], ['שום']], ['תותים', [], ['תותים']],
    ['פלפל חריף', [], ['פלפל חריף']], ['כוסברה', [], ['כוסברה']], ['קיווי', [], ['קיווי']], ['סלרי', [], ['סלרי']], ['חריף', [], ['פלפל חריף']],
  ])('%s', (text, diets, foods) => { const r = readRefused(text); expect(r.diets.sort()).toEqual([...diets].sort()); expect(r.foods).toEqual(foods); expect(r.lost).toEqual([]); });
  it('finds cocoa in chocolate of every kind, and not in coffee', () => {
    for (const n of ['אבקת קקאו', 'שוקולד מריר קצוץ', 'שוקולד לבן', 'שוקולד צ׳יפס', 'נוטלה']) expect(isUnfit(n, ['cocoa']), n).toBe(true);
    for (const n of ['נס קפה', 'סוכר חום', 'חרובים', 'חלב קוקוס']) expect(isUnfit(n, ['cocoa']), n).toBe(false);
    const crossed = recipes.filter(r => inside(r, ['cocoa']));
    for (const r of recipes) if (/שוקולד/.test(r.title)) expect(crossed, r.title).toContain(r);
    expect(crossed.length).toBeLessThan(recipes.length / 3);
  });
  it('says what it does not know', () => { expect(readRefused('בלורגים').strange).toEqual(['בלורגים']); expect(readRefused(' , ')).toEqual({ diets: [], foods: [], strange: [], lost: [] }); });
  it('crosses out by name', () => { const r = recipes.filter(x => inside(x, [], ['עגבניות'])); expect(r.length).toBeGreaterThan(2); expect(r.length).toBeLessThan(recipes.length / 2); });
});
