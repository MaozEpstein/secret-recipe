import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { understand } from './ask';
import { breaksDiet } from './diet';
import { offers } from './instead';
import { couple, choose, suggestions, surpriseEvening, swapsFor } from './mix/choose';
import { mixRecipe, readMix, recipeOfId, templateOf } from './mix/mix';
import { troublesFor } from './rescue';
import { setupFor, timeFor } from './scaling';
import { NO_FILTER, search } from './search';
import { BASICS, goneIn, readList, stockIdOf, unread } from './stock';
import { substitutesFor } from './substitutes';

/* Faults that ten testers found in the improvising, each written down so that it does not come back. */

const at = (...ids: string[]) => new Set([...BASICS, ...ids]);
const stepsOf = (id: string) => recipeOfId(id)!.steps;

describe('two requests in one sentence', () => {
  it.each([
    ['תבשיל צמחוני ולצליאק', ['fish', 'gelatin', 'gluten']], ['בלי גלוטן וצמחוני', ['fish', 'gelatin', 'gluten']], ['עוגה לאלרגיים לחלב', ['milk']], ['עוגה לרגישים לחלב', ['milk']],
    ['עוגה שאין בה ביצים', ['eggs']], ['עוגה בלי: חלב, ביצים', ['eggs', 'milk']], ['יש לו אלרגיה לאגוזים', ['nuts']], ['קציצות לפסח', ['chametz']], ['כשר לפסח', ['chametz']], ['מרק בלי קטניות', ['legumes']],
  ])('%s', (say, diets) => expect([...understand(say).diets].sort()).toEqual(diets));
  it('keeps both sides of it', () => {
    expect(understand('קינוח בלי גלוטן ופרווה')).toMatchObject({ kosher: 'פרווה', diets: ['gluten'], without: [] });
    expect(understand('קדירה בלי גלוטן וצמחוני').noKinds).toEqual(['meat']);
    expect(understand('עוגה בלי חלב ושמן').without).toEqual(['שמן']);
  });
  it.each([['קדירה ל-20', 20], ['מרק לשישה עשר', 16], ['לשנים עשר איש', 12], ['לעשרים איש', 20], ['16 סועדים', 16], ['מרק לשישה', 6]])('%s is for %s', (say, n) => expect(understand(say).servings).toBe(n));
  it('does not take twenty minutes for twenty people', () => { const a = understand('עד עשרים דקות'); expect(a.maxMinutes).toBe(20); expect(a.servings).toBeUndefined(); });
  it('offers nothing with what was left out', () => {
    for (const text of ['קציצות לפסח', 'מרק בלי קטניות', 'עוגה לאלרגיים לחלב', 'תבשיל צמחוני ולצליאק']) {
      const { diets } = understand(text);
      for (const o of offers({ ...NO_FILTER, text }, null)) for (const i of o.recipe.parts.flatMap(p => p.ingredients)) expect(breaksDiet(i.name, diets), `${text}: ${i.name}`).toBe(false);
    }
  });
  it('finds a dish by its own name, also when the name sounds like a limit', () => {
    const quick = { ...recipes[0]!, id: 'x', title: 'פסטה מהירה של אמא', totalMinutes: 45 };
    expect(search([quick], { ...NO_FILTER, text: 'פסטה מהירה' })).toHaveLength(1);
    expect(search([quick], { ...NO_FILTER, text: 'פסטה מהירה', diets: ['gluten', 'milk', 'eggs', 'meat', 'fish', 'sugar', 'nuts', 'soy', 'sesame'] })).toHaveLength(0);
  });
});

describe('what is in a name', () => {
  it.each([['קמח לבן או קמח כוסמת', 'gluten'], ['חלב או חלב קוקוס', 'milk'], ['רוטב סויה או תמרי', 'gluten'], ['פסטו', 'nuts'], ['פסטו', 'milk'], ['אטריות', 'eggs'], ['מקרוני', 'gluten'], ['ממרח חומוס', 'sesame'], ['קצפת', 'milk']] as const)('%s has %s', (name, diet) => expect(breaksDiet(name, [diet])).toBe(true));
  it.each([['אטריות אורז', 'eggs'], ['סוכר לקצפת', 'milk'], ['פירות יער', 'milk'], ['קמח מצה', 'chametz'], ['חלב קוקוס', 'milk']] as const)('%s has no %s', (name, diet) => expect(breaksDiet(name, [diet])).toBe(false));
});

describe('the list of what is at home', () => {
  it.each([['שניצל מאתמול', []], ['אורז לבן מאתמול', ['leftrice']], ['ספגטי מאתמול', ['leftpasta']], ['עוף משבת', ['leftchicken']], ['סלמון מאתמול', []], ['בשר מאתמול, גזר', ['carrot']], ['יש הכול חוץ מביצים', []], ['עגבניות מאתמול', ['tomato']]])('%s', (say, ids) => expect(readList(say)).toEqual(ids));
  it('says what it did not know', () => expect(unread('סלמון מאתמול')).toEqual(['סלמון מאתמול']));
  it('hears that something is gone', () => {
    expect(goneIn('נגמר החלב')).toEqual(['milk']);
    expect(goneIn('אין יותר ביצים, גזר')).toEqual(['eggs']);
    expect(goneIn('חלב, גזר')).toEqual([]);
  });
  it('coconut oil is not the oil that every kitchen has', () => expect(stockIdOf('שמן קוקוס מוצק')).toBeNull());
});

describe('what has to be used up', () => {
  const have = at('leftrice', 'carrot', 'onion', 'eggs', 'soy', 'cabbage', 'honey', 'garlic');
  it('is in a surprise when any dish can take it', () => {
    let with_ = 0;
    for (let k = 0; k < 20; k++) { let n = k * 7919; if (surpriseEvening(have, [], { first: ['leftrice'] }, () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; })!.urgent.length) with_++; }
    expect(with_).toBeGreaterThan(16);
  });
  it('is not said to be impossible while an idea below uses it', () => {
    const home = at('banana', 'pasta', 'crushedtomatoes', 'garlic', 'eggs'), wish = { first: ['banana'] }, { list, left } = couple(suggestions(home, { evening: 3 }, wish), home, { evening: 3 }, wish);
    const user = list.findIndex(s => s.urgent.length > 0);
    if (user < 0) expect(left).toEqual(['banana']); else { expect(left).toEqual([]); expect(user).toBeLessThan(2); }
  });
  it('never fills a group with more than it takes', () => {
    const t = templateOf('ricepot')!, veg = t.slots.find(s => s.id === 'veg')!, p = choose(t, at('onion', 'rice', 'ground', 'sweetpotato', 'cabbage', 'cauliflower'), undefined, { first: ['sweetpotato', 'cabbage', 'cauliflower'] });
    expect(p.veg!.length).toBeLessThanOrEqual(veg.max);
  });
  it('gives more than one idea also under strict limits', () => {
    const rich = at('tomato', 'cucumber', 'pepper', 'cabbage', 'carrot', 'lettuce', 'corn', 'tuna', 'chickpeas', 'feta', 'lemon', 'tahini', 'mustard', 'honey', 'vinegar', 'nuts', 'parsley');
    const all = suggestions(rich, { evening: 5 }, { limits: { diets: [], cold: true } });
    expect(all.length).toBeGreaterThan(1);
    expect(new Set(all.map(s => s.recipe.id)).size).toBe(all.length);
  });
});

describe('cooking for many', () => {
  it('says to divide on the step where it matters', () => {
    for (const id of ['mix-stirfry--main-chickenbreast--veg-carrot-pepper--taste-soy', 'mix-soup--body-lentils--veg-onion-carrot', 'mix-pasta--sauce-tomato', 'mix-stew--main-beef--veg-potato-carrot--taste-tomato', 'mix-ricepot--main-chickenparts--veg-onion']) {
      expect(stepsOf(id).some(s => s.showsScalingNote), id).toBe(true);
      expect(setupFor(recipeOfId(id)!, 4).note, id).toBeTruthy();
    }
  });
  it('does not promise the time of four portions for sixteen', () => {
    const r = recipeOfId('mix-stirfry')!;
    expect(timeFor(r, 1)).toBe(`${r.totalTime} סך הכול`);
    expect(timeFor(r, 4)).toContain('לכמות הרגילה');
  });
  it('bakes a loaf of fruit as long when there are four of them', () => {
    const r = recipeOfId('mix-cake--add-apple--taste-cinnamon')!;
    expect(setupFor(r, 4).time).toBe(setupFor(r, 1).time);
  });
});

describe('in the middle of cooking', () => {
  const patties = recipeOfId('mix-patties--base-ground--veg-onion--binder-cornflour--taste-cumin--way-pan')!;
  const said = (id: string, diets: Parameters<typeof troublesFor>[1] = []) => troublesFor(recipeOfId(id)!, diets).map(t => t.id);
  it('gives no advice to add what is not eaten', () => {
    for (const r of [patties, recipeOfId('mix-soup--body-lentils--veg-onion-carrot')!]) for (const t of troublesFor(r, ['gluten', 'sesame', 'milk'])) for (const f of t.fixes) expect(breaksDiet(f.text, ['gluten', 'sesame', 'milk']), f.text).toBe(false);
  });
  it('knows an oven from a stove, and a bone from no bone', () => {
    expect(said('mix-tray--main-chickenparts--veg-potato')).toContain('rawoven');
    expect(said('mix-tray--main-chickenparts--veg-potato')).not.toContain('raw');
    expect(said('mix-ricepot--main-ground--veg-onion')).not.toContain('ricedone');
    expect(said('mix-ricepot--main-chickenparts--veg-onion')).toContain('ricedone');
    expect(said('mix-salad--veg-tomato--main-tuna')).not.toContain('raw');
    expect(said('mix-salad--veg-tomato--main-tuna--taste-lemon')).not.toContain('tahini');
    expect(said('mix-stew--main-beef--veg-potato--taste-tomato')).toContain('tough');
    expect(said('mix-patties--base-ground--way-pan')).toContain('flatraw');
  });
  it('has no substitute that does not work there', () => {
    const names = (id: string, ingredient: string) => { const r = recipes.find(x => x.id === id) ?? recipeOfId(id)!; return substitutesFor(r.parts.flatMap(p => p.ingredients).find(i => i.name.includes(ingredient))!, r, 1).flatMap(s => s.parts.map(p => p.name)); };
    expect(names('savta-jerusalem-kugel', 'סוכר')).not.toContain('דבש');
    expect(names('mix-stirfry--main-eggs--veg-carrot--taste-soy--grain-leftrice', 'אורז')).toEqual([]);
    expect(names('mix-patties--base-ground--binder-flour', 'קמח')).toEqual([]);
  });
  it('swaps only for what does without the thing that is missing', () => {
    for (const s of swapsFor('mix-pasta--sauce-garlic--veg-mushrooms', 'שמן זית', null)) expect(s.recipe.parts.flatMap(p => p.ingredients.map(i => stockIdOf(i.name)))).not.toContain('oliveoil');
  });
});

describe('as a cook would write it', () => {
  const build = (id: string) => { const { template, picks } = readMix(id)!; return mixRecipe(template, picks); };
  it('gives onions alone the time that a soup of onions needs', () => expect(build('mix-soup--veg-onion--body-potato--taste-thyme').steps.find(s => s.id === 'onion')!.time).toBe('15 דק׳'));
  it('names the meat before the taste when there is no room for both', () => expect(build('mix-ricepot--main-ground--veg-onion--taste-turmeric--hot-paprika').title).toContain('בשר'));
  it('calls fried rice by its name', () => expect(build('mix-stirfry--main-leftchicken--veg-onion--taste-soy--grain-leftrice').title).toMatch(/^אורז מוקפץ/));
  it('mixes the starch before it goes into patties without eggs', () => {
    const r = build('mix-patties--base-chickpeas--veg-onion--binder-cornflour--egg-noegg'), order = r.steps.map(s => s.id);
    expect(order.indexOf('slurry')).toBeLessThan(order.indexOf('mix'));
  });
  it('gives the paste to the rice, and not to lentils that it would keep hard', () => {
    const r = build('mix-ricepot--main-lentils--veg-carrot-onion--taste-tomato');
    expect(r.steps.filter(x => x.short.includes('{paste}')).map(x => x.id)).toEqual(['rice']);
  });
  it('has a pot that the chicken and the water fit in', () => expect(setupFor(build('mix-soup--veg-carrot-potato-onion--body-chickenparts--taste-lemon'), 2).setup).toContain('10 ליטר'));
  it('puts yesterday’s potatoes and pasta into a salad without cooking them', () => {
    for (const left of ['leftpotato', 'leftpasta']) { const r = build(`mix-salad--veg-tomato--grain-${left}--main-tuna--taste-lemon`); expect(r.steps.some(s => s.id === 'grain')).toBe(false); expect(r.steps.at(-1)!.short).toContain('{grain}'); }
  });
});
