import { recipeSchema, type Recipe } from '../domain/recipe';

const REPOSITORY = 'https://api.github.com/repos/MaozEpstein/secret-recipe';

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

export function createClient(key: string | null): Client {
  async function call(method: string, path: string, body?: unknown, withKey = key): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(REPOSITORY + path, {
        method, cache: 'no-store', signal: AbortSignal.timeout(20_000),
        headers: { Accept: 'application/vnd.github+json', ...(withKey && { Authorization: `Bearer ${withKey}` }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch { throw new GitHubError('offline'); }
    if (response.ok || (response.status === 404 && method === 'GET')) return response;
    const { status } = response;
    // The recipes are open to everyone. Only a key that is no longer good is refused, so reading goes on without it.
    if (status === 401 && method === 'GET' && withKey) return call(method, path, body, null);
    if (status === 401) throw new GitHubError('key');
    // 403 is also how GitHub asks to slow down; that passes by itself.
    if (status === 403 && response.headers.get('X-RateLimit-Remaining') !== '0' && !response.headers.get('Retry-After')) throw new GitHubError('permission');
    if (status === 404 && method !== 'DELETE') throw new GitHubError('permission');
    if (status === 404 || status === 409 || status === 422) throw new GitHubError('changed', String(status));
    throw new GitHubError('server', String(status));
  }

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
