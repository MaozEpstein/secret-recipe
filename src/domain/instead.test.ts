import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { containsOf } from './diet';
import { nearest, offers } from './instead';
import { recipeOfId } from './mix/mix';
import { itemsOf, NO_FILTER, search, type Filter } from './search';
import { tastesOf, type TasteId } from './taste';
import { waysOf } from './ways';

const book = recipes.filter(r => r.isSample);
const ask = (text: string, more: Partial<Filter> = {}): Filter => ({ ...NO_FILTER, text, ...more });
const near = (f: Filter) => nearest(book, f);
const mix = (f: Filter) => offers(f, null);

describe('the nearest recipes', () => {
  it('say which word none of them has', () => {
    const n = near(ask('חזה עוף כוסמת'));
    expect(n.lost).toEqual(['כוסמת']);
    expect(n.rows.length).toBeGreaterThan(1);
    for (const r of n.rows) expect(itemsOf(r.recipe).has('chickenbreast')).toBe(true);
  });
  it('say how they taste instead, the opposite last', () => {
    const n = near(ask('חזה עוף מלוח'));
    expect(n.rows.map(r => [r.recipe.id, r.differs[0]])).toEqual([['lemon-chicken', 'חמצמץ, לא מלוח'], [expect.stringContaining('sweet-chicken'), expect.stringContaining('מתוק')]]);
  });
  it('say what else is different', () => expect(near(ask('עוף עד 15 דקות')).rows[0]!.differs[0]).toMatch(/^לוקח /));
  it('are never something that was asked to be left out, or of another kind', () => {
    for (const r of near(ask('עוף בלי ביצים עד 10 דקות')).rows) expect(containsOf(r.recipe).has('eggs')).toBe(false);
    for (const r of near(ask('סלמון בלי תנור')).rows) expect(waysOf(r.recipe).has('oven')).toBe(false);
    for (const r of near(ask('עוגה', { kosher: 'חלבי' })).rows) expect(r.recipe.kosher).toBe('חלבי');
  });
  it('are none when there is nothing in common', () => { expect(near(ask('סושי')).rows).toEqual([]); expect(near(ask('פסטה')).rows).toEqual([]); });
});

describe('what can be improvised', () => {
  it.each([['חזה עוף מלוח', 'עוף'], ['מרק דלעת', 'מרק'], ['עוגת תפוחים', 'תפוח'], ['שקשוקה', 'שקשוקה'], ['קציצות דגים', 'דג'], ['פסטה', 'פסטה'], ['טופו', 'טופו'], ['חביתה', ''], ['קיש', 'פשטיד'], ['המבורגר', 'קציצות']])('%s', (text, title) => {
    const found = mix(ask(text));
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]!.recipe.title).toContain(title);
    expect(new Set(found.map(f => f.template.id)).size).toBe(found.length);
  });
  it('fits everything else that was asked, and keeps meat from milk', () => {
    const asks: Filter[] = [ask('עוף בלי ביצים עד 40 דקות'), ask('פסטה', { kosher: 'חלבי' }), ask('עוף', { kosher: 'חלבי' }), ask('פסטה שמנת עוף'), ask('עוגה בלי חלב'), ask('טופו', { diets: ['gluten', 'eggs'] }), ask('כרובית בלי תנור'), ask('עוף', { diets: ['gluten'], maxMinutes: 60 })];
    for (const f of asks) for (const o of mix(f)) {
      expect(search([o.recipe], { ...f, text: f.text.replace(/^\S+( שמנת עוף)?/, '') }).length, `${f.text}: ${o.recipe.title}`).toBe(1);
      expect([...itemsOf(o.recipe)].some(i => /chicken|ground|beef/.test(i)) && containsOf(o.recipe).has('milk'), o.recipe.title).toBe(false);
      expect(recipeOfId(o.recipe.id)?.title).toBe(o.recipe.title);
    }
  });
  it.each<[string, Partial<Filter>, TasteId[]]>([['חזה עוף מלוח', {}, ['salty']], ['עוף חריף', {}, ['spicy']], ['משהו חריף', {}, ['spicy']], ['שקשוקה חריפה', {}, ['spicy']], ['עוף חמוץ-מתוק', {}, ['sweet', 'sour']], ['מרק חמצמץ', {}, ['sour']], ['פסטה', { tastes: ['salty'], kosher: 'פרווה' }, ['salty']], ['עוף חריף ומלוח', {}, ['salty', 'spicy']], ['אורז מתוק', {}, ['sweet']], ['טופו', { tastes: ['creamy', 'spicy'] }, ['creamy', 'spicy']], ['', { tastes: ['spicy'] }, ['spicy']]])('tastes as it was asked: %s %o', (text, more, tastes) => {
    const found = mix(ask(text, more));
    expect(found.length).toBeGreaterThan(0);
    for (const o of found) {
      for (const t of tastes) expect(tastesOf(o.recipe), `${text}: ${o.recipe.title}`).toContain(t);
      if (tastes.includes('salty')) expect(tastesOf(o.recipe).has('sweet'), o.recipe.title).toBe(false);
    }
  });
  it('is not hot or sweet when that was asked', () => {
    for (const o of mix(ask('עוף לא מתוק'))) expect(tastesOf(o.recipe).has('sweet')).toBe(false);
    for (const o of mix(ask('פסטה לא חריפה'))) expect(tastesOf(o.recipe).has('spicy')).toBe(false);
  });
  it('is the same every time', () => expect(mix(ask('כרובית')).map(o => o.recipe.id)).toEqual(mix(ask('כרובית')).map(o => o.recipe.id)));
  it('prefers what is at home', () => expect(offers(ask('עוף'), new Set(['chickenbreast', 'rice', 'onion', 'cumin', 'turmeric', 'oil', 'salt', 'blackpepper', 'oliveoil']))[0]!.template.id).toBe('ricepot'));
  it('is nothing when no template has it', () => expect(mix(ask('סושי'))).toEqual([]));
});
