import { useMemo } from 'react';
import { currentId } from '../domain/adapt/find';
import { newId } from '../domain/changes';
import type { Note } from '../domain/recipe';
import { kept } from './kept';

/* What was really cooked here, and how it came out. An improvised dish was tried by nobody, until somebody says so here. */

export const HOW = [
  { id: 'great', name: 'מצוין', said: 'יצא מצוין' },
  { id: 'good', name: 'טוב', said: 'יצא טוב' },
  { id: 'change', name: 'יש מה לשנות', said: 'היה מה לשנות' },
] as const;
export type HowId = (typeof HOW)[number]['id'];
export const saidOf = (c: Cooked) => HOW.find(h => h.id === c.how)?.said ?? '';

/** One time that a dish was made. */
export interface Cooked { id: string; at: number; how?: HowId }

const MOST = 500;
const log = kept<Cooked[]>('secret-recipe:cooked', saved => (Array.isArray(saved) ? saved : [])
  .filter((c): c is Cooked => typeof c?.id === 'string' && typeof c.at === 'number')
  .map(({ id, at, how }) => ({ id: currentId(id), at, ...(HOW.some(h => h.id === how) && { how }) }))
  .sort((a, b) => b.at - a.at).slice(0, MOST));

/** An answer that is changed later the same evening is about the same pot. */
const HOURS_12 = 12 * 3_600_000;
/** The same pot may have been marked on another device some minutes earlier. */
export const samePot = (times: readonly Cooked[], at: number | null) => (at === null ? undefined : times.find(c => Math.abs(c.at - at) < HOURS_12));
export const recentOf = (times: readonly Cooked[], now = Date.now()) => times.find(c => now - c.at < HOURS_12);

export const cookedLog = log.get, useCookedLog = log.use;
/** Every time this dish was made, the last one first. */
export function useCooked(id: string): Cooked[] {
  const all = log.use();
  return useMemo(() => all.filter(c => c.id === id), [all, id]);
}
export const wasCooked = (id: string) => log.get().some(c => c.id === id);

/** Notes that it was made now. Within the same evening it is still the same time. */
export function markCooked(id: string): Cooked {
  const recent = recentOf(log.get().filter(c => c.id === id));
  if (recent) return recent;
  const made: Cooked = { id, at: Date.now() };
  log.set([made, ...log.get()].slice(0, MOST));
  return made;
}
const is = (c: Cooked, x: Cooked) => c.id === x.id && c.at === x.at;
/** The same answer again takes it back. */
export const answerHow = (made: Cooked, how: HowId) => log.set(log.get().map(c => (!is(c, made) ? c : c.how === how ? { id: c.id, at: c.at } : { ...c, how })));
export const dropCooked = (made: Cooked) => log.set(log.get().filter(c => !is(c, made)));

/* ---------- notes of whoever cannot write into the recipe itself ---------- */

interface OwnNote extends Note { recipe: string }
const MOST_NOTES = 200;
const text = (x: unknown): x is string => typeof x === 'string' && x !== '';
const notes = kept<OwnNote[]>('secret-recipe:own-notes', saved => (Array.isArray(saved) ? saved : [])
  .filter((n): n is OwnNote => text(n?.recipe) && text(n.id) && text(n.text) && /^\d{4}-\d\d-\d\d$/.test(n.date))
  .map(n => ({ ...n, recipe: currentId(n.recipe) })).slice(-MOST_NOTES));

/** Where a dish went when it was saved. A note that was still being written follows it there. */
const moved = new Map<string, string>();

export function useOwnNotes(recipe: string): Note[] {
  const all = notes.use();
  return useMemo(() => all.filter(n => n.recipe === recipe), [all, recipe]);
}
/** Returns whether there was room for it. */
export const addOwnNote = (recipe: string, words: string) => notes.set([...notes.get(), { id: newId('n'), date: new Date().toLocaleDateString('en-CA'), text: words.trim(), recipe: moved.get(recipe) ?? recipe }].slice(-MOST_NOTES));
export const removeOwnNote = (id: string) => notes.set(notes.get().filter(n => n.id !== id));

/** An improvised or adapted dish that was saved is the same dish, under its new name. */
export function renameCooked(from: string, to: string) {
  if (from === to) return;
  moved.set(from, to);
  if (log.get().some(c => c.id === from)) log.set(log.get().map(c => (c.id === from ? { ...c, id: to } : c)));
  if (notes.get().some(n => n.recipe === from)) notes.set(notes.get().map(n => (n.recipe === from ? { ...n, recipe: to } : n)));
}
