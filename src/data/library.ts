import { useSyncExternalStore } from 'react';
import { applyChanges, dropPublished, inOrder, markSent, merge, newId, record, recordLate, sameRecipe, without, type Change } from '../domain/changes';
import { recipeSchema, type Recipe } from '../domain/recipe';
import { createClient, GitHubError, type Client, type Failure } from '../github/client';
import { paths, recipes as published, shas } from './index';

/**
 * The book as this device sees it: the published recipes, with the changes made here on top. A change is kept
 * on the device first and then sent to GitHub, so nothing that was written is lost without a connection.
 */
export interface Library {
  recipes: Recipe[];
  changes: Change[];
  /** Whether this device may change recipes. */
  canEdit: boolean;
  sending: boolean;
  /** Why the last attempt to send did not work. */
  problem: Failure | null;
}

const CHANGES = 'secret-recipe:changes';
const KEY = 'secret-recipe:key';
const read = (name: string) => { try { return localStorage.getItem(name); } catch { return null; } };
/** Returns whether it was stored: a full or closed storage must not look like success. */
const write = (name: string, value: string | null) => { try { if (value === null) localStorage.removeItem(name); else localStorage.setItem(name, value); return true; } catch { return false; } };

/** What a newer version of the app wrote in another window, and this one cannot read. It is not shown and not sent, and never thrown away. */
let unread: Change[] = [];
function loadChanges(): Change[] {
  try {
    const saved = dropPublished(JSON.parse(read(CHANGES) ?? '[]') as Change[], shas);
    // A recipe that this version of the app cannot read would break the screen.
    const isRead = (c: Change) => c.recipe === null || recipeSchema.safeParse(c.recipe).success;
    unread = saved.filter(c => !isRead(c));
    return saved.filter(isRead);
  } catch { return []; }
}

const withChanges = (changes: Change[]) => ({ changes, recipes: changes.length ? applyChanges(published, changes) : published });
let library: Library = { ...withChanges(loadChanges()), canEdit: Boolean(read(KEY)), sending: false, problem: null };

const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const update = (patch: Partial<Omit<Library, 'recipes'>>) => {
  library = { ...library, ...patch, ...(patch.changes && withChanges(patch.changes)) };
  listeners.forEach(f => f());
};
function setChanges(changes: Change[]): boolean {
  const all = [...changes, ...unread.filter(u => !changes.some(c => c.id === u.id))];
  const stored = write(CHANGES, all.length ? JSON.stringify(all) : null);
  update({ changes });
  return stored;
}

export const useLibrary = () => useSyncExternalStore(subscribe, () => library);
export const getLibrary = () => library;
export const findRecipe = (id: string) => library.recipes.find(r => r.id === id);

/** The permission of this device. It never leaves it, except to GitHub. */
export const savedKey = () => read(KEY);

const client = (): Client => createClient(read(KEY));

/* ---------- changing ---------- */

const pathOf = (id: string) => library.changes.find(c => c.id === id)?.path ?? paths[id] ?? `src/data/recipes/${id}.json`;

/**
 * Keeps the change and starts sending it. False when this device has no room to keep it.
 * `opened` is the recipe that a form was filled from: it may have been changed elsewhere while the form was open.
 */
export function saveRecipe(id: string, recipe: Recipe | null, opened?: Recipe | null): boolean {
  const path = pathOf(id), here = findRecipe(id) ?? null;
  if (opened !== undefined && !sameRecipe(opened, here)) {
    const sha = library.changes.find(c => c.id === id)?.sha ?? (library.changes.some(c => c.id === id) ? null : shas[path] ?? null);
    const stored = setChanges(recordLate(library.changes, id, inOrder(recipe), opened, { path, recipe: here, sha }));
    void send();
    return stored;
  }
  const base = published.find(r => r.id === id) ?? null, was = library.changes;
  const stored = setChanges(record(library.changes, id, inOrder(recipe), { path, recipe: base, sha: shas[path] ?? null }));
  // A new recipe that could not be kept: it would look saved until the app is closed.
  // Nor may a change of one: it would be shown, and gone the next time.
  if (!stored) { update({ changes: was }); return false; }
  void send();
  return stored;
}

export function addNote(recipe: Recipe, text: string): boolean {
  const note = { id: newId('n'), date: new Date().toLocaleDateString('en-CA'), text: text.trim() };
  // As it is now: a moment ago another note may have been added to it.
  const now = findRecipe(recipe.id) ?? recipe;
  return saveRecipe(recipe.id, { ...now, notes: [...(now.notes ?? []), note] });
}

export function removeNote(recipe: Recipe, id: string): boolean {
  const { notes, ...rest } = findRecipe(recipe.id) ?? recipe;
  const left = notes?.filter(n => n.id !== id) ?? [];
  return saveRecipe(recipe.id, left.length ? { ...rest, notes: left } : rest);
}

export function resolveConflict(id: string, keep: 'mine' | 'theirs') {
  const change = library.changes.find(c => c.id === id);
  if (!change?.theirs) return;
  const { theirs, ...mine } = change;
  const next: Change = keep === 'mine' ? { ...mine, before: theirs.recipe, sha: theirs.sha, state: 'waiting' } : { ...mine, recipe: theirs.recipe, sha: theirs.sha, state: 'sent' };
  setChanges(dropPublished(library.changes.map(c => (c.id === id ? next : c)), shas));
  void send();
}

/* ---------- GitHub ---------- */

/** Keeps the key once GitHub has confirmed that it may write to the repository. */
export async function connect(key: string): Promise<Failure | 'storage' | null> {
  try { await createClient(key).check(); } catch (e) { return e instanceof GitHubError ? e.failure : 'server'; }
  if (!write(KEY, key)) return 'storage';
  update({ canEdit: true, problem: null });
  void send();
  return null;
}

export function disconnect() {
  write(KEY, null);
  update({ canEdit: false, problem: null });
}

/** Brings the newest version of a recipe before it is edited. Without an answer, the one on the device is edited. */
export async function freshen(id: string): Promise<void> {
  const path = pathOf(id);
  const change = library.changes.find(c => c.id === id);
  if (change && change.state !== 'sent') return;
  try {
    const now = await Promise.race([client().read(path), new Promise<never>((_, reject) => setTimeout(reject, 3000))]);
    const known = change ? change.sha : shas[path] ?? null;
    if ((now?.sha ?? null) === known || (now && !now.recipe)) return;
    const was = change?.recipe ?? findRecipe(id) ?? null;
    const next: Change = { id, path, recipe: now?.recipe ?? null, before: was, sha: now?.sha ?? null, state: 'sent', edit: (change?.edit ?? 0) + 1 };
    setChanges([...without(library.changes, id), next]);
  } catch { /* offline: a clash is found when the change is sent */ }
}

const message = (c: Change) => `${c.recipe ? (c.sha ? 'Edit' : 'Add') : 'Delete'} recipe: ${(c.recipe ?? c.before)?.title ?? c.id}`;

async function sendOne(change: Change): Promise<void> {
  const github = client();
  if (change.recipe && !change.sha && !change.tried) setChanges(library.changes.map(c => (c.id === change.id ? { ...c, tried: true } : c)));
  // A new recipe that was deleted before GitHub answered: it may be there all the same.
  if (!change.recipe && !change.sha && change.tried) {
    const there = await github.read(change.path);
    if (there) change = { ...change, sha: there.sha };
  }
  try {
    let sha: string | null = null;
    if (change.recipe) sha = await github.write(change.path, change.recipe, change.sha, message(change));
    else if (change.sha) await github.remove(change.path, change.sha, message(change));
    // Read only now: the recipe may have been edited again while the answer was on its way.
    setChanges(markSent(library.changes, change, sha));
  } catch (e) {
    if (!(e instanceof GitHubError) || e.failure !== 'changed') throw e;
    const now = await github.read(change.path);
    // Written by a newer version of the app: it is there, and only cannot be read here.
    if (now && !now.recipe) throw new GitHubError('old-app');
    const theirs = { recipe: now?.recipe ?? null, sha: now?.sha ?? null };
    // The answer to an earlier attempt was lost on the way: the change is already there.
    if (sameRecipe(change.recipe, theirs.recipe)) { setChanges(markSent(library.changes, change, theirs.sha)); return; }
    // The file is as expected, and only the branch was busy.
    if (theirs.sha === change.sha) throw new GitHubError('server', 'busy');
    const joined = merge(change, theirs.recipe);
    const latest = library.changes.find(c => c.id === change.id);
    if (!latest) return;
    if (joined && latest.edit === change.edit) setChanges(library.changes.map(c => (c === latest ? { ...latest, recipe: joined, before: theirs.recipe, sha: theirs.sha } : c)));
    else setChanges(library.changes.map(c => (c === latest ? { ...latest, state: 'conflict', theirs } : c)));
  }
}

let again = false;
/** Sends everything that waits, one at a time, in the order it was written. */
export async function send(): Promise<void> {
  if (library.sending) { again = true; return; }
  if (!library.canEdit || !library.changes.some(c => c.state === 'waiting')) return;
  update({ sending: true });
  let problem: Failure | null = null;
  try {
    for (let tries = 0; tries < 50; tries++) {
      const next = library.changes.find(c => c.state === 'waiting');
      if (!next) break;
      await sendOne(next);
    }
  } catch (e) { problem = e instanceof GitHubError ? e.failure : 'server'; }
  update({ sending: false, problem });
  setChanges(dropPublished(library.changes, shas));
  if (again) { again = false; if (!problem) void send(); }
}

/** Changes already sent may since have been changed again elsewhere; this device should not show an old one. */
async function refreshSent(): Promise<void> {
  for (const c of library.changes.filter(x => x.state === 'sent')) {
    try {
      const now = await client().read(c.path);
      const latest = library.changes.find(x => x.id === c.id);
      if (latest !== c || (now?.sha ?? null) === c.sha || (now && !now.recipe)) continue;
      setChanges(dropPublished(library.changes.map(x => (x === c ? { ...c, recipe: now?.recipe ?? null, sha: now?.sha ?? null } : x)), shas));
    } catch { return; }
  }
}

/** Sends what waits now, whenever the connection returns, and whenever the app comes back to the front. */
export function startSending() {
  const go = () => { void send().then(refreshSent); };
  go();
  window.addEventListener('online', go);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') go(); });
  // A second window of the app made a change.
  window.addEventListener('storage', e => {
    if (e.key === CHANGES) update({ changes: loadChanges() });
    if (e.key === KEY) update({ canEdit: Boolean(e.newValue) });
  });
}
