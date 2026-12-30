import { expect, it } from 'vitest';
import { hasOwnPic } from '../components/Pic';
import { recipes } from '../data';
import { isDairy, kindOf } from './diet';
import { troublesFor } from './rescue';
import { STOCK } from './stock';

it('every recipe has help for when something goes wrong, and none of it brings milk to meat', () => {
  for (const r of recipes) {
    const troubles = troublesFor(r);
    expect(troubles.length, r.id).toBeGreaterThan(1);
    for (const t of troubles) {
      expect(t.fixes.length, `${r.id}: ${t.id}`).toBeGreaterThan(0);
      if (kindOf(r).meat) for (const f of t.fixes) for (const word of f.text.split(/[^א-ת׳]+/)) expect(isDairy(word), `${r.id}: ${f.text}`).toBe(false);
    }
  }
});

it('every item on the shelves is drawn', () => expect(STOCK.filter(i => !hasOwnPic(i)).map(i => i.id)).toEqual([]));
