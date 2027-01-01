import { describe, expect, it } from 'vitest';
import { recipes } from '../../data';
import { ideaNote, ideasFrom, lackOf } from '../ideas';
import { BASICS } from '../stock';
import { diceOf, suggestions, surpriseEvening } from './choose';
import { weight } from './mix';
import type { Recipe } from '../recipe';

/* Whole kitchens: what is offered first, and what is not offered at all. */

const home = (ids: string) => new Set([...BASICS, ...ids.split(' ')]);
const evenings = Array.from({ length: 12 }, (_, k) => 20454 + k);
const seeded = (seed: string) => { let k = 0; return () => diceOf(seed, k++)(); };
const surprises = (have: ReadonlySet<string>, first: string[] = []) => Array.from({ length: 30 }, (_, k) => surpriseEvening(have, [], { first }, seeded(`${k}`))!);

describe('the first idea', () => {
  it('takes the meat that will not wait, and not the potatoes that will', () => {
    const friday = home('chickenparts potato onion carrot zucchini rice paprika garlic honey mustard eggs flour');
    const meat = evenings.filter(evening => suggestions(friday, { evening })[0]!.recipe.kosher === 'בשרי').length;
    expect(meat).toBeGreaterThan(9);
  });
  it('can be made without going to the shop, also when something has to be used up', () => {
    const cabbage = home('cabbage carrot onion rice soy eggs lemon tomatopaste paprika garlic');
    for (const evening of evenings) expect(suggestions(cabbage, { evening }, { first: ['cabbage'] })[0]!.missing, `${evening}`).toEqual([]);
  });
  it('is not an onion in water with rice', () => {
    for (const evening of evenings) expect(suggestions(home('rice eggs onion soy'), { evening })[0]!.template.id).not.toBe('soup');
  });
});

describe('fresh tomatoes', () => {
  const kitchen = 'tomato onion pepper eggs garlic paprika cumin bread';
  const shakshuka = (have: ReadonlySet<string>, limits?: { minutes: number }) => evenings.map(evening => suggestions(have, { evening }, limits && { limits: { diets: [], ...limits } }).find(s => s.picks.style?.includes('shakshuka'))).filter(s => s && !s.missing.length);
  it('make a shakshuka as well as a can does, and it is said', () => {
    const found = shakshuka(home(kitchen));
    expect(found.length).toBeGreaterThan(4);
    const { missing, swaps } = lackOf(found[0]!.recipe, home(kitchen));
    expect(missing).toEqual([]);
    expect(ideaNote(missing, swaps)).toBe('יש הכול, עם תחליף. במקום עגבניות מרוסקות: עגבניות טריות מגוררות');
  });
  it('do not when there is no time to cook them down, nor in a home without them', () => {
    expect(shakshuka(home(kitchen), { minutes: 30 })).toEqual([]);
    expect(shakshuka(home(kitchen.replace('tomato ', '')))).toEqual([]);
  });
  it('change nothing where there is a can', () => expect(lackOf(shakshuka(home(`${kitchen} crushedtomatoes`))[0]!.recipe, home(`${kitchen} crushedtomatoes`))).toEqual({ missing: [], swaps: [] }));
  it('a dish that lacks a spice comes after the same dish with what is there', () => {
    for (const evening of evenings) expect(suggestions(home('eggs milk bread butter tomato cucumber whitecheese'), { evening }).find(s => s.template.id === 'eggpan')!.missing).toEqual([]);
  });
});

describe('a surprise', () => {
  it('is not vegetables with salt and pepper while there is a dish', () => {
    for (const s of surprises(home('eggs milk bread butter tomato cucumber whitecheese'))) expect(['tray', 'soup'], s.recipe.title).not.toContain(s.template.id);
  });
  it('uses up what must be used without sending anyone to buy beef', () => {
    for (const s of surprises(home('zucchini onion eggs feta cottage flour garlic rice oregano yellowcheese tomato lemon'), ['zucchini'])) { expect(s.urgent.length, s.recipe.title).toBe(1); expect(weight(s.missing), s.recipe.title).toBeLessThan(1); }
  });
  it('is never made of nothing that is at home', () => {
    for (const s of surprises(home('pasta garlic'))) expect(['ricepot', 'ptitim'], s.recipe.title).not.toContain(s.template.id);
  });
});

it('a recipe that lacks what it is called by is not nearly ready', () => {
  const sample = recipes[0]!, one = sample.parts[0]!.ingredients[0]!;
  const made = (id: string, title: string, ...names: string[]): Recipe => ({ ...sample, id, title, category: 'meat', totalMinutes: 30, tags: [], parts: [{ name: 'א', ingredients: names.map((name, k) => ({ ...one, id: `i${k}`, name, short: undefined, singular: undefined, substitutes: undefined })) }] });
  const stew = made('spleen', 'תבשיל טחול', 'טחול פרוס', 'בצל', 'שום', 'גזר'), rice = made('rice', 'תבשיל חגיגי', 'צנוברים', 'בצל', 'גזר');
  expect(ideasFrom([stew, rice], home('onion garlic carrot')).map(i => i.recipe.id)).toEqual(['rice', 'spleen']);
});
