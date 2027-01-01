import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { isolate, scaleIngredient } from './amounts';
import { parseDuration } from './duration';
import { durationsIn } from './import/text';
import { readingProblems } from './reading';
import { parseAmount } from './scaling';
import { goneIn } from './stock';

/* What was found by pressing everything, on the night of 1.1.2027. */

const said = (s: string) => isolate(s).replace(/\u2066/g, '<').replace(/\u2069/g, '>');

it('a range stays in order, with everything that is in its numbers', () => {
  expect(said('1.5–2 ליטר')).toBe('<1.5–2> ליטר'); expect(said('2–2½ כוסות')).toBe('<2–2½> כוסות'); expect(said('2½ כוסות')).toBe('<2½> כוסות'); expect(said('45–50 דקות')).toBe('<45–50> דקות'); expect(said('1.5 ליטר')).toBe('1.5 ליטר');
});
it('grams are as they were written, and rounded only when they change', () => {
  const g = (amount: number, scale: number) => scaleIngredient({ id: 'x', name: 'קקאו', amount, unit: 'gram' } as never, scale).amount;
  expect([g(12, 1), g(33, 1), g(412, 1), g(12, 2), g(33, 1.5)]).toEqual(['12', '33', '412', '25', '50']);
});
describe('times', () => {
  it.each([['1½ שעות', 90, 90], ['1½ שעה', 90, 90], ['½ שעה', 30, 30], ['שעה עד שעתיים', 60, 120], ['20 עד 30 דקות', 20, 30], ['1.5–2 שעות', 90, 120], ['2–2½ שעות', 120, 150], ['עד 20 דקות', 20, 20], ['20-30 דקות', 20, 30]])('%s', (text, from, to) => expect(parseDuration(text)).toEqual({ from, to }));
  it('an imported range with a point keeps its order', () => expect(durationsIn('אופים 1.5-2 שעות')).toMatchObject([{ from: 90, to: 120 }]));
});
it('amounts that people type', () => { expect(parseAmount('⅜')).toBe(0.375); expect(parseAmount('1⅜')).toBe(1.375); });
it('two whole cabbages', () => {
  const cabbage = recipes.find(r => r.id === 'savta-stuffed-cabbage')!.parts.flatMap(p => p.ingredients).find(i => i.id === 'cabbage')!;
  expect(scaleIngredient(cabbage, 1).name).toBe('כרוב שלם'); expect(scaleIngredient(cabbage, 2).name).toBe('כרובים שלמים');
  const tongue = recipes.find(r => r.id === 'savta-tongue')!.parts.flatMap(p => p.ingredients).find(i => i.id === 'tongue')!;
  expect(scaleIngredient(tongue, 2).name).toBe('לשונות בקר שלמות');
});
it('what is gone is heard without commas', () => {
  expect(goneIn('תפוחי אדמה ונגמר השמן')).toEqual(['oil']); expect(goneIn('אין לי בצל ונגמר השמן').sort()).toEqual(['oil', 'onion']); expect(goneIn('אין לי ביצים אבל יש חלב')).toEqual(['eggs']);
});

it('half a sachet may be written in a recipe', async () => {
  const { recipes } = await import('../data'), base = recipes.find(r => r.id === 'savta-orange-cake')!;
  const i = { id: 'half', name: 'שקית אבקת אפייה', amount: 0.5, unit: 'piece' as const };
  expect(readingProblems({ ...base, parts: [...base.parts, { name: 'עוד', ingredients: [{ ...base.parts[0]!.ingredients[0]!, ...i }] }] })).toEqual([]);
});
