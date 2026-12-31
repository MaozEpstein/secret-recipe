import { describe, expect, it } from 'vitest';
import { ANYTHING, BASICS } from '../stock';
import { choose, diceOf, hints } from './choose';
import { clash, templateOf, TEMPLATES } from './mix';
import { PAIRS, pairsIn, tableOf } from './pairs';

const at = (...ids: string[]) => new Set([...BASICS, ...ids]);
describe('what goes well together', () => {
  it('names only what the templates have', () => { expect(Object.keys(PAIRS).sort()).toEqual(TEMPLATES.map(t => t.id).sort()); for (const t of TEMPLATES) expect(tableOf(t).of.size, t.id).toBeGreaterThan(0); });
  it('never chooses an odd pair when everything is at home, nor fish with milk', () => {
    for (const t of TEMPLATES) for (let k = 0; k <= 60; k++) { const p = choose(t, ANYTHING, k ? diceOf(k) : undefined); expect([...pairsIn(t, p, 'odd'), ...pairsIn(t, p, 'shy')], JSON.stringify(p)).toEqual([]); }
  });
  it('puts mushrooms with cream, and leaves cabbage out of coconut soup', () => {
    expect(choose(templateOf('pasta')!, at('cream', 'garlic', 'pepper', 'eggplant', 'mushrooms', 'spinach', 'pasta')).veg!.sort()).toEqual(['mushrooms', 'spinach']);
    expect(choose(templateOf('soup')!, at('coconutmilk', 'ginger', 'cabbage', 'pumpkin', 'sweetpotato', 'carrot', 'onion')).veg).not.toContain('cabbage');
  });
  it('gives up an optional thing before an odd pair', () => { const p = choose(templateOf('pasta')!, at('tuna', 'eggplant', 'tomato', 'pasta', 'yellowcheese', 'garlic')); expect(p.main).toEqual(['tuna']); expect(p.cheese).toEqual([]); });
  it('suggests only what can be added', () => {
    for (const t of TEMPLATES) for (let k = 1; k <= 40; k++) {
      const p = choose(t, ANYTHING, diceOf(k)), h = hints(t, p, null);
      expect(h.length).toBeLessThanOrEqual(3);
      for (const x of h) expect(clash(t, p, x.slot, t.slots.find(y => y.id === x.slot)!.options.find(o => o.id === x.id)!)).toBeNull();
    }
  });
});
