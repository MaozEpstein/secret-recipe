import { recipeSchema, type Recipe } from './recipe';

/** A change made on this device, kept until it is part of what is published. */
export interface Change {
  id: string;
  /** The file in the repository. */
  path: string;
  /** null: deleted. */
  recipe: Recipe | null;
  /** What it was before the change, null for a new recipe. */
  before: Recipe | null;
  /** The version on GitHub that this one replaces, or after sending, the version that it became. null: no file. */
  sha: string | null;
  /** waiting: not on GitHub yet. sent: there, but not in this build yet. conflict: someone else changed it too. */
  state: 'waiting' | 'sent' | 'conflict';
  /** In a conflict: what is on GitHub. */
  theirs?: { recipe: Recipe | null; sha: string | null };
  /** Grows with every edit, so that an edit made while the previous one is on its way is not lost. */
  edit: number;
  /** Sending was attempted, so GitHub may have it even if no answer came. */
  tried?: true;
}

/** The recipes as they are with this device's changes. */
export function applyChanges(published: Recipe[], changes: Change[]): Recipe[] {
  const changed = new Map(changes.map(c => [c.id, c]));
  const kept = published.flatMap(r => { const c = changed.get(r.id); changed.delete(r.id); return c ? c.recipe ?? [] : r; });
  return [...kept, ...[...changed.values()].flatMap(c => c.recipe ?? [])];
}

const replace = (changes: Change[], next: Change) => (changes.some(c => c.id === next.id) ? changes.map(c => (c.id === next.id ? next : c)) : [...changes, next]);
export const without = (changes: Change[], id: string) => changes.filter(c => c.id !== id);

/** Adds an edit or a deletion. A recipe that was never sent and is deleted leaves nothing to send. */
export function record(changes: Change[], id: string, recipe: Recipe | null, base: { path: string; recipe: Recipe | null; sha: string | null }): Change[] {
  const was = changes.find(c => c.id === id);
  if (was && !recipe && !was.sha && was.state === 'waiting' && !was.before && !was.tried) return without(changes, id);
  if (was) return replace(changes, { ...was, recipe, before: was.state === 'sent' ? was.recipe : was.before, state: was.state === 'conflict' ? 'conflict' : 'waiting', edit: was.edit + 1 });
  return replace(changes, { id, path: base.path, recipe, before: base.recipe, sha: base.sha, state: 'waiting', edit: 1 });
}

/**
 * Saves a form that was opened from `opened`, while the recipe has become something else: another device or another window
 * changed it. The two are joined when that is safe; otherwise a person chooses, and nothing is lost.
 */
export function recordLate(changes: Change[], id: string, recipe: Recipe | null, opened: Recipe | null, here: { path: string; recipe: Recipe | null; sha: string | null }): Change[] {
  const was = changes.find(c => c.id === id);
  const mine: Change = { id, path: here.path, recipe, before: opened, sha: here.sha, state: 'waiting', edit: (was?.edit ?? 0) + 1 };
  const joined = merge(mine, here.recipe);
  if (joined) return record(changes, id, joined, here);
  return replace(changes, { ...mine, state: 'conflict', theirs: { recipe: here.recipe, sha: here.sha } });
}

/** GitHub took the change. If it was edited again meanwhile, the newer edit still waits, on top of the version just sent. */
export function markSent(changes: Change[], sent: Change, sha: string | null): Change[] {
  const now = changes.find(c => c.id === sent.id);
  if (!now) return changes;
  const same = now.edit === sent.edit;
  return replace(changes, { ...now, sha, state: same ? 'sent' : 'waiting', before: same ? now.before : sent.recipe, theirs: undefined });
}

/** Drops the changes that are already part of this build. */
export const dropPublished = (changes: Change[], shas: Record<string, string>): Change[] =>
  changes.filter(c => !(c.state === 'sent' && (shas[c.path] ?? null) === c.sha));

/** With its fields in the order of the recipe files, so that equal recipes are written alike. */
export const inOrder = <R extends Recipe | null>(recipe: R): R => (recipe ? recipeSchema.parse(JSON.parse(JSON.stringify(recipe))) as R : recipe);
export const sameRecipe = (a: Recipe | null, b: Recipe | null) => JSON.stringify(inOrder(a)) === JSON.stringify(inOrder(b));

/**
 * Joins a change with one made elsewhere, when that is safe: only the notes were changed on one of the sides.
 * null: a person has to choose.
 */
export function merge(change: Change, theirs: Recipe | null): Recipe | null {
  const { recipe: mine, before } = change;
  if (!mine || !theirs || !before) return null;
  if (sameRecipe(mine, theirs)) return theirs;
  const bare = (r: Recipe) => ({ ...r, notes: undefined });
  const body = sameRecipe(bare(mine), bare(before)) ? theirs : sameRecipe(bare(theirs), bare(before)) ? mine : null;
  if (!body) return null;
  const old = new Map((before.notes ?? []).map(n => [n.id, n]));
  const [ours, others] = [mine.notes ?? [], theirs.notes ?? []];
  // A note that one side removed stays removed, unless the other side rewrote it.
  const kept = ours.filter(n => others.some(o => o.id === n.id) || old.get(n.id)?.text !== n.text).map(n => (old.get(n.id)?.text === n.text ? others.find(o => o.id === n.id)! : n));
  const added = others.filter(o => !ours.some(n => n.id === o.id) && old.get(o.id)?.text !== o.text);
  const notes = [...kept, ...added].sort((a, b) => a.date.localeCompare(b.date));
  const { notes: _, ...rest } = body;
  return inOrder(notes.length ? { ...rest, notes } : rest);
}

/** "own-lq3k2x": letters and digits only, and never used before. */
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
