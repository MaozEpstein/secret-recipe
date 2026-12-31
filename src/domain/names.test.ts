import { expect, it } from 'vitest';
import { breaksDiet, isMeat } from './diet';

it.each([
  ['בישקוטים', 'eggs'], ['ביצת עין', 'eggs'], ['חביתה', 'eggs'], ['עלי פילו', 'gluten'], ['פתיבר', 'gluten'], ['וופלים', 'gluten'], ['גלידת וניל', 'milk'], ['גבינת צפתית', 'milk'], ['בריי', 'milk'], ['טל העמק', 'milk'], ['לבנה', 'milk'], ['במבה', 'nuts'], ['רוטב ווסטרשייר', 'fish'],
] as const)('%s has %s', (name, diet) => expect(breaksDiet(name, [diet])).toBe(true));
it('is not fooled by a likeness', () => {
  expect(breaksDiet('כפית סוכר', ['gluten'])).toBe(false);
  expect(breaksDiet('יין לבן', ['milk'])).toBe(false);
  expect(breaksDiet('שוקולד לבן', ['milk'])).toBe(true);
  expect(isMeat('טל העמק')).toBe(false);
});
