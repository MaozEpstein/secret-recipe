import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { mixRecipe, readMix, TEMPLATES } from './mix/mix';
import { NO_FILTER, search } from './search';
import { tastesOf } from './taste';

const book = recipes.filter(r => r.isSample || r.id === 'moroccan-fish');
const of = (id: string) => [...tastesOf(book.find(r => r.id === id)!)];

describe('how a recipe tastes', () => {
  it.each([
    ['moroccan-fish', ['spicy']], ['sweet-chicken-mom', ['sweet', 'salty']], ['sweet-chicken-crispy', ['sweet', 'salty']], ['sweet-chicken-orange', ['sweet']], ['lemon-chicken', ['sour']], ['lemonade', ['sweet', 'sour']], ['lemon-cake', ['sweet', 'sour']],
    ['hot-cocoa', ['sweet']], ['chocolate-cookies', ['sweet']], ['meatballs', []], ['challah', []], ['almond-rice', []], ['chicken-soup', []], ['cheese-pie', ['creamy']], ['chopped-salad', ['sour']], ['couscous', []],
  ])('%s', (id, tastes) => expect(of(id)).toEqual(tastes));
  it('every option of an improvised dish keeps its promise', () => {
    for (const t of TEMPLATES) for (const slot of t.slots) for (const o of slot.options.filter(x => x.tastes)) {
      const { picks } = readMix(`mix-${t.id}--${slot.id}-${o.id}`)!;
      expect(picks[slot.id]).toEqual([o.id]);
      for (const taste of o.tastes!) expect(tastesOf(mixRecipe(t, picks)), `${t.name}: ${o.name}`).toContain(taste);
    }
  });
});

describe('searching by taste', () => {
  const ids = (text: string, tastes: typeof NO_FILTER.tastes = []) => search(book, { ...NO_FILTER, text, tastes }).flatMap(h => h.versions.map(v => v.id));
  it('finds what tastes so', () => {
    expect(ids('חריף')).toEqual(['moroccan-fish']);
    expect(ids('דג חריף')).toEqual(['moroccan-fish']);
    expect(ids('דג לא חריף').sort()).toEqual(['baked-fish', 'salmon']);
    expect(ids('עוף חמצמץ')).toEqual(['lemon-chicken']);
    expect(ids('', ['sweet', 'sour']).sort()).toEqual(['lemon-cake', 'lemonade']);
  });
  it('does not take sweet paprika for something sweet, nor sweet and salty for salty', () => {
    expect(ids('מתוק')).not.toContain('meatballs');
    expect(ids('עוף מלוח')).toEqual([]);
    const plain = ids('עוף לא מתוק');
    expect(plain).toEqual(expect.arrayContaining(['chicken-soup', 'lemon-chicken']));
    expect(plain.filter(i => i.startsWith('sweet'))).toEqual([]);
  });
  it('puts first what says it in its name', () => expect(ids('מתוק').slice(0, 3).every(i => i.startsWith('sweet-chicken'))).toBe(true));
});
