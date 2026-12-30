import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { applyChanges, dropPublished, inOrder, markSent, merge, record, recordLate, type Change } from './changes';
import type { Recipe } from './recipe';

const [a, b] = recipes as [Recipe, Recipe];
const titled = (title: string, r = a): Recipe => ({ ...r, title });
const noted = (r: Recipe, ...texts: string[]): Recipe => inOrder({ ...r, notes: texts.map((text, k) => ({ id: `n-${text}`, date: `2026-01-0${k + 1}`, text })) });
const base = { path: 'p.json', recipe: a, sha: 'v1' };
const change = (over: Partial<Change> = {}): Change => ({ id: a.id, path: 'p.json', recipe: titled('חדש'), before: a, sha: 'v1', state: 'waiting', edit: 1, ...over });

describe('changes on this device', () => {
  it('replace, add and remove recipes', () => {
    const own = { ...a, id: 'own-1' };
    const list = applyChanges([a, b], [change(), { ...change(), id: b.id, recipe: null }, { ...change(), id: 'own-1', recipe: own }]);
    expect(list.map(r => [r.id, r.title])).toEqual([[a.id, 'חדש'], ['own-1', a.title]]);
  });
  it('join when a recipe is edited twice before it is sent', () => {
    const twice = record(record([], a.id, titled('א'), base), a.id, titled('ב'), base);
    expect(twice).toMatchObject([{ recipe: { title: 'ב' }, before: a, sha: 'v1', state: 'waiting', edit: 2 }]);
  });
  it('leave nothing when a new recipe is deleted before it was sent', () => {
    const made = record([], 'own-1', { ...a, id: 'own-1' }, { path: 'x', recipe: null, sha: null });
    expect(record(made, 'own-1', null, { path: 'x', recipe: null, sha: null })).toEqual([]);
  });
  it('keep the deletion of a new recipe that GitHub may already have', () => {
    const made = record([], 'own-1', { ...a, id: 'own-1' }, { path: 'x', recipe: null, sha: null }).map(c => ({ ...c, tried: true as const }));
    expect(record(made, 'own-1', null, { path: 'x', recipe: null, sha: null })).toMatchObject([{ recipe: null, state: 'waiting', tried: true }]);
    // The answer came after it was deleted: what is there is what has to go.
    expect(markSent(record(made, 'own-1', null, { path: 'x', recipe: null, sha: null }), made[0]!, 'v1')).toMatchObject([{ recipe: null, state: 'waiting', sha: 'v1' }]);
  });
  it('never replace unseen what was changed elsewhere while a form was open', () => {
    const here = { path: 'p.json', recipe: titled('שלהם'), sha: 'v3' };
    const sent = [change({ state: 'sent', sha: 'v3', recipe: here.recipe })];
    expect(recordLate(sent, a.id, titled('שלי'), a, here)).toMatchObject([{ state: 'conflict', recipe: { title: 'שלי' }, before: { title: a.title }, theirs: { recipe: { title: 'שלהם' }, sha: 'v3' } }]);
    expect(recordLate([], a.id, null, a, here)).toMatchObject([{ state: 'conflict', recipe: null }]);
    // Only a note was added there: both are kept, on top of the newest version.
    const note = noted(a, 'theirs');
    expect(recordLate([change({ state: 'sent', sha: 'v3', recipe: note })], a.id, titled('שלי'), a, { ...here, recipe: note })).toMatchObject([{ state: 'waiting', sha: 'v3', recipe: { title: 'שלי', notes: [{ text: 'theirs' }] } }]);
  });
  it('keep an edit that was made while the previous one was on its way', () => {
    const first = record([], a.id, titled('א'), base);
    const second = record(first, a.id, titled('ב'), base);
    expect(markSent(second, first[0]!, 'v2')).toMatchObject([{ state: 'waiting', sha: 'v2', recipe: { title: 'ב' }, before: { title: 'א' } }]);
    expect(markSent(first, first[0]!, 'v2')).toMatchObject([{ state: 'sent', sha: 'v2' }]);
  });
  it('are dropped only when this build has exactly that version', () => {
    const sent = change({ state: 'sent', sha: 'v2' });
    expect(dropPublished([sent], { 'p.json': 'v1' })).toHaveLength(1);
    expect(dropPublished([sent], { 'p.json': 'v2' })).toHaveLength(0);
    const gone = change({ state: 'sent', sha: null, recipe: null });
    expect(dropPublished([gone], { 'p.json': 'v1' })).toHaveLength(1);
    expect(dropPublished([gone], {})).toHaveLength(0);
    expect(dropPublished([change({ sha: 'v2' })], { 'p.json': 'v2' })).toHaveLength(1);
  });
});

describe('the same recipe changed in two places', () => {
  it('joins notes from both', () => {
    const before = noted(a, 'x');
    const joined = merge(change({ before, recipe: noted(a, 'x', 'mine') }), noted(a, 'x', 'theirs'));
    expect(joined!.notes!.map(n => n.text).sort()).toEqual(['mine', 'theirs', 'x']);
  });
  it('keeps a note removed on either side removed', () => {
    const before = noted(a, 'x', 'y');
    expect(merge(change({ before, recipe: noted(a, 'x') }), noted(a, 'x', 'y', 'z'))!.notes!.map(n => n.text)).toEqual(['x', 'z']);
    expect(merge(change({ before, recipe: noted(a, 'x', 'y', 'z') }), noted(a, 'x'))!.notes!.map(n => n.text)).toEqual(['x', 'z']);
  });
  it('joins a note with an edit of the recipe', () => {
    expect(merge(change({ recipe: noted(a, 'mine') }), titled('שלהם'))).toMatchObject({ title: 'שלהם', notes: [{ text: 'mine' }] });
    expect(merge(change({ recipe: titled('שלי') }), noted(a, 'theirs'))).toMatchObject({ title: 'שלי', notes: [{ text: 'theirs' }] });
  });
  it('leaves two different edits, and a deletion, to a person', () => {
    expect(merge(change({ recipe: titled('שלי') }), titled('שלהם'))).toBeNull();
    expect(merge(change(), null)).toBeNull();
    expect(merge(change({ recipe: null }), titled('שלהם'))).toBeNull();
  });
});
