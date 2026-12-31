import { recipeSchema, type Recipe } from '../domain/recipe';

const REPOSITORY = 'https://api.github.com/repos/MaozEpstein/secret-recipe';
/** What only the owner's devices share: the shopping list, what is at home, hearts. Nobody else may see it. */
const PRIVATE_REPOSITORY = `${REPOSITORY}-private`;

/** A recipe file as it is on GitHub now. `recipe` is null when this version of the app cannot read it. */
export interface Remote { recipe: Recipe | null; sha: string }

/**
 * offline     no answer
 * key         the key is wrong, expired or cancelled
 * permission  the key is good, but may not write to this repository
 * changed     the file is not the version that was sent along
 * old-app     the file was written by a newer version of the app than this one
 * server      anything else, worth trying again later
 */
export type Failure = 'offline' | 'key' | 'permission' | 'changed' | 'old-app' | 'server';
export class GitHubError extends Error {
  constructor(readonly failure: Failure, detail = '') { super(`${failure} ${detail}`.trim()); }
}

export interface Client {
  read(path: string): Promise<Remote | null>;
  /** Returns the new version. `sha` is the version being replaced, null for a new file. */
  write(path: string, recipe: Recipe, sha: string | null, message: string): Promise<string>;
  remove(path: string, sha: string, message: string): Promise<void>;
  /** Fails unless the key may write to the repository. Changes nothing there. */
  check(): Promise<void>;
}

/** Exactly how the files in the repository are written, so that a change shows only what changed. */
export const toFile = (recipe: Recipe) => `${JSON.stringify(recipe, null, 2)}\n`;

const toBase64 = (text: string) => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''));
const fromBase64 = (data: string) => new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, '')), c => c.charCodeAt(0)));

export function parseRecipe(text: string): Recipe | null {
  try { return recipeSchema.safeParse(JSON.parse(text)).data ?? null; } catch { return null; }
}

type Call = (method: string, path: string, body?: unknown, withKey?: string | null) => Promise<Response>;
/** `isOpen`: whoever has no key may read it as well. */
function caller(repository: string, key: string | null, isOpen: boolean): Call {
  return async function call(method, path, body, withKey = key) {
    let response: Response;
    try {
      const text = body === undefined ? undefined : JSON.stringify(body);
      response = await fetch(repository + path, {
        // The app is being put away: what was just marked still goes out. A browser takes only small ones along.
        keepalive: method === 'PUT' && text!.length < 60_000 && document.visibilityState === 'hidden',
        method, cache: 'no-store', signal: AbortSignal.timeout(20_000),
        headers: { Accept: 'application/vnd.github+json', ...(withKey && { Authorization: `Bearer ${withKey}` }) },
        body: text,
      });
    } catch { throw new GitHubError('offline'); }
    if (response.ok || (response.status === 404 && method === 'GET')) return response;
    const { status } = response;
    // The recipes are open to everyone. Only a key that is no longer good is refused, so reading goes on without it.
    if (status === 401 && method === 'GET' && withKey && isOpen) return call(method, path, body, null);
    if (status === 401) throw new GitHubError('key');
    // 403 is also how GitHub asks to slow down; that passes by itself.
    if (status === 403 && response.headers.get('X-RateLimit-Remaining') !== '0' && !response.headers.get('Retry-After')) throw new GitHubError('permission');
    if (status === 404 && method !== 'DELETE') throw new GitHubError('permission');
    if (status === 404 || status === 409 || status === 422) throw new GitHubError('changed', String(status));
    throw new GitHubError('server', String(status));
  };
}

export function createClient(key: string | null): Client {
  const call = caller(REPOSITORY, key, true);
  return {
    async read(path) {
      const response = await call('GET', `/contents/${path}`);
      if (response.status === 404) return null;
      const file = (await response.json()) as { content: string; sha: string };
      return { recipe: parseRecipe(fromBase64(file.content)), sha: file.sha };
    },
    async write(path, recipe, sha, message) {
      const response = await call('PUT', `/contents/${path}`, { message, content: toBase64(toFile(recipe)), branch: 'main', ...(sha && { sha }) });
      return ((await response.json()) as { content: { sha: string } }).content.sha;
    },
    async remove(path, sha, message) { await call('DELETE', `/contents/${path}`, { message, sha, branch: 'main' }); },
    // Uploading loose text needs the same permission as saving a recipe, and adds nothing to the repository's files.
    async check() { await call('POST', '/git/blobs', { content: 'key check', encoding: 'utf-8' }); },
  };
}

/* ---------- what the devices of one home share ---------- */

/** What stands in the private repository. `rev` grows with every change, and `marks` are the names of the last ones. */
export interface Shared { rev: number; marks: string[]; stores: Record<string, unknown> }
export type SyncFailure = Failure | 'no-repository' | 'not-private' | 'unreadable' | 'storage';
export class SyncError extends Error {
  constructor(readonly failure: SyncFailure) { super(failure); }
}
export interface Cloud {
  /** Fails unless the repository is there, and is closed to others. */
  check(): Promise<void>;
  /** Null when nothing was shared yet. */
  read(): Promise<{ shared: Shared; sha: string } | null>;
  write(shared: Shared, sha: string | null): Promise<string>;
}

const FILE = '/contents/kitchen.json';
const FORMAT = 1;

export function createCloud(key: string): Cloud {
  const call = caller(PRIVATE_REPOSITORY, key, false);
  const check = async () => {
    const response = await call('GET', '');
    // This is also the answer to a key that was not allowed to see it.
    if (response.status === 404) throw new SyncError('no-repository');
    if (((await response.json()) as { private?: boolean }).private !== true) throw new SyncError('not-private');
  };
  return {
    check,
    async read() {
      const response = await call('GET', FILE);
      // No such file, or no longer any such repository: that is not the same.
      if (response.status === 404) { await check(); return null; }
      const file = (await response.json()) as { content: string; sha: string };
      let saved: { format?: unknown } & Partial<Shared>;
      try { saved = (JSON.parse(fromBase64(file.content)) ?? {}) as typeof saved; } catch { throw new SyncError('unreadable'); }
      if (typeof saved.format === 'number' && saved.format > FORMAT) throw new GitHubError('old-app');
      const { rev, marks, stores } = saved;
      if (saved.format !== FORMAT || typeof rev !== 'number' || !Array.isArray(marks) || !stores || typeof stores !== 'object') throw new SyncError('unreadable');
      return { shared: { rev, marks, stores }, sha: file.sha };
    },
    // No branch is named: in a repository that is still empty there is none, and GitHub makes it.
    async write(shared, sha) {
      const response = await call('PUT', FILE, { message: 'Update', content: toBase64(`${JSON.stringify({ format: FORMAT, ...shared }, null, 1)}\n`), ...(sha && { sha }) });
      return ((await response.json()) as { content: { sha: string } }).content.sha;
    },
  };
}
