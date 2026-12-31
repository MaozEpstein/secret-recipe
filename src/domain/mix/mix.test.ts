import { describe, expect, it } from 'vitest';
import { bookProblems } from '../book';
import { isDairy, isMeat } from '../diet';
import { parseDuration } from '../duration';
import { buildRecipe, toForm } from '../form';
import { inOrder } from '../changes';
import { readingProblems } from '../reading';
import type { Recipe } from '../recipe';
import { renderStepText } from '../stepText';
import { BASICS, STOCK, stockIdOf } from '../stock';
import { choose, suggestions } from './choose';
import { clash, lacking, mixId, mixRecipe, needsOf, pushedOut, readMix, recipeOfId, swapIn, TEMPLATES, templateOf, toggle, type Picks, type Template } from './mix';

/** The same "random" numbers every time. */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const everything = new Set(STOCK.map(i => i.id)), nothing = new Set(BASICS);
const said = (r: Recipe) => r.steps.map(s => `${s.verb} ${renderStepText(s.short, r, 1).map(x => x.text).join('')} | ${renderStepText(s.detailed!, r, 1).map(x => x.text).join('')} | ${s.doneWhen}`.replace(/[\u2066\u2069]/g, ''));

/** Every option at least once with every option of the other single slots, and many random fillings. */
function fillings(t: Template): Picks[] {
  const out = new Map<string, Picks>();
  const add = (p: Picks) => out.set(mixId(t, p), p);
  for (let s = 1; s <= 50; s++) add(choose(t, everything, dice(s * 7919)));
  for (const slot of t.slots) for (const o of slot.options) for (let s = 1; s <= 4; s++) add(toggle(t, choose(t, everything, dice(s * 104729 + o.id.length)), slot.id, o.id));
  add(choose(t, nothing)); add(choose(t, everything));
  return [...out.values()];
}

describe.each(TEMPLATES.map(t => [t.id, t] as const))('%s', (_, t) => {
  const some = fillings(t);
  const all = some.map(p => mixRecipe(t, p));
  it('uses each option, and only things that the shelves have', () => {
    const chosen = new Set(some.flatMap(p => Object.entries(p).flatMap(([s, ids]) => ids.map(i => `${s}/${i}`))));
    for (const s of t.slots) for (const o of s.options) {
      expect(chosen, o.name).toContain(`${s.id}/${o.id}`);
      expect(o.id).toMatch(/^[a-z]+$/);
      for (const n of needsOf(o)) expect(everything, n).toContain(n);
    }
  });
  it('gives a recipe that reads well at every amount', () => { const bad = all.flatMap(r => readingProblems(r).map(p => `${r.id}: ${p}`)); expect(bad.slice(0, 5)).toEqual([]); });
  it('never mixes meat and milk', () => expect(all.filter(r => { const n = r.parts.flatMap(p => p.ingredients.map(i => i.name)); return n.some(isMeat) && n.some(isDairy); }).map(r => r.id)).toEqual([]));
  it('asks at home for exactly what was chosen', () => {
    for (const p of some) {
      const r = mixRecipe(t, p), need = new Set(r.parts.flatMap(x => x.ingredients.map(i => stockIdOf(i.name) ?? `? ${i.name}`)));
      for (const [slot, ids] of Object.entries(p)) for (const id of ids) for (const n of needsOf(t.slots.find(s => s.id === slot)!.options.find(o => o.id === id)!)) expect(need, `${r.id}: ${n}`).toContain(n);
      expect([...need].filter(n => n.startsWith('?')), r.id).toEqual([]);
    }
  });
  it('writes clean Hebrew', () => {
    const bad = all.flatMap(r => [r.title, ...said(r)].filter(s => / {2}| [.,]|,\.|\.\.|, ו-?,|undefined|ב-\s|^\s|,\s*$|: \.|\bו\b\s/.test(s)).map(s => `${r.id}: ${s}`));
    expect(bad.slice(0, 6)).toEqual([]);
  });
  it('has titles that fit, and times that a timer understands', () => {
    for (const r of all) {
      expect(r.title.length, r.title).toBeLessThanOrEqual(30);
      for (const s of r.steps) if (s.time !== 'מראש' && s.time !== '{time}') expect(parseDuration(s.time!), `${r.id} ${s.time}`).toBeTruthy();
      for (const rule of r.scaling) expect(parseDuration(rule.time), rule.time).toBeTruthy();
    }
  });
  it('says when meat is done', () => { for (const r of all) if (r.kosher === 'בשרי') expect(r.steps.some(s => /ורוד/.test(s.doneWhen!)) || (r.id.includes('leftchicken') && (t.id === 'salad' || r.steps.some(s => /מהביל/.test(s.doneWhen!)))), r.id).toBe(true); });
  it('can be edited and saved without losing anything', () => {
    for (const r of all.slice(0, 12)) {
      const own = { ...r, id: 'own-x' };
      expect(inOrder(own)).toEqual(own);
      expect(bookProblems([own])).toEqual([]);
      const back = buildRecipe(toForm(own), { original: own, id: own.id, book: [own] } as never);
      expect(back.errors).toEqual([]);
    }
  });
  it('comes back from its address', () => { for (const p of some) { const id = mixId(t, p); expect(id).toMatch(/^[a-z][a-z0-9-]*$/); expect(mixId(t, readMix(id)!.picks)).toBe(id); } });
});

describe('choosing', () => {
  const at = (...ids: string[]) => new Set([...BASICS, ...ids]);
  it('takes what is at home', () => {
    const picks = choose(templateOf('stirfry')!, at('chickenbreast', 'carrot', 'cabbage', 'soy', 'honey', 'garlic', 'rice'));
    expect(picks).toEqual({ main: ['chickenbreast'], veg: ['carrot', 'cabbage'], taste: ['soy'], grain: ['rice'], hot: [] });
    expect(lacking(mixRecipe(templateOf('stirfry')!, picks), at('chickenbreast', 'carrot', 'cabbage', 'soy', 'honey', 'garlic', 'rice', 'cornflour'))).toEqual([]);
  });
  it('puts first what is possible', () => {
    const s = suggestions(at('eggs', 'crushedtomatoes', 'paprika', 'garlic', 'onion', 'pepper'));
    expect(s[0]!.template.id).toBe('eggpan');
    expect(s[0]!.missing).toEqual([]);
    expect(s).toHaveLength(TEMPLATES.length);
  });
  it('does not put cheese on meat', () => {
    const t = templateOf('pasta')!, meat = choose(t, at('ground', 'parmesan', 'crushedtomatoes', 'garlic', 'pasta'));
    expect(meat.main).toEqual(['ground']);
    expect(meat.cheese).toEqual([]);
    const cheese = t.slots.find(s => s.id === 'cheese')!.options[0]!;
    expect(clash(t, meat, 'cheese', cheese)).toContain('חלבי');
    expect(toggle(t, meat, 'cheese', cheese.id)).toBe(meat);
  });
  it('keeps what a slot must have, and lets go of the oldest when it is full', () => {
    const t = templateOf('stirfry')!, p = { main: [], veg: ['pepper', 'carrot'], taste: ['soy'], grain: [] };
    expect(toggle(t, p, 'veg', 'pepper').veg).toEqual(['carrot']);
    expect(toggle(t, { ...p, veg: ['carrot'] }, 'veg', 'carrot').veg).toEqual(['carrot']);
    expect(toggle(t, p, 'taste', 'lemon').taste).toEqual(['lemon']);
    expect(toggle(t, { ...p, veg: ['pepper', 'carrot', 'cabbage', 'onion'] }, 'veg', 'peas').veg).toEqual(['carrot', 'cabbage', 'onion', 'peas']);
  });
  it('knows three that do not work together, though each two of them do', () => {
    const t = templateOf('patties')!, p = readMix('mix-patties--base-ground--veg-onion--binder-bread--egg-noegg--taste-plain--way-sauce')!.picks, tuna = t.slots[0]!.options.find(o => o.id === 'tuna')!;
    expect(clash(t, p, 'base', tuna)).toContain('לא מתאים יחד');
    const next = swapIn(t, p, 'base', 'tuna', new Set(['tuna', 'cornflour', 'crushedtomatoes']));
    expect(next.base).toEqual(['tuna']);
    expect(next.way![0] === 'sauce' && next.egg![0] === 'noegg').toBe(false);
    expect(pushedOut(t, p, 'base', tuna)).toHaveLength(1);
    for (const egg of ['egg', 'noegg']) for (const binder of ['cornflour', 'bread']) { const r = readMix(`mix-patties--base-chickpeas--binder-${binder}--egg-${egg}--taste-plain--way-pan`)!.picks; expect(r.egg![0] === 'noegg' && r.binder![0] === 'cornflour').toBe(false); }
  });
  it('survives a damaged address', () => {
    expect(readMix('mix-nothing')).toBeNull();
    expect(recipeOfId('lemon-cake')).toBeUndefined();
    expect(recipeOfId('mix-pasta--sauce-cream--main-ground-x--veg-zzz--what-1')!.kosher).toBe('חלבי');
    expect(recipeOfId('mix-cake')!.title).toContain('עוגת');
  });
});
