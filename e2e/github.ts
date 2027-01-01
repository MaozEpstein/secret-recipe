import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { BrowserContext } from '@playwright/test';

const API = 'https://api.github.com/repos/MaozEpstein/secret-recipe';
const shaOf = (text: string) => { const data = Buffer.from(text); return createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex'); };

/** The private repository that the devices of one home share. The same one is given to each of them. */
export const privateRepository = () => ({ is: 'private' as 'missing' | 'private' | 'public', text: null as string | null, writes: 0, photos: new Map<string, Buffer>() });
/** What is in it now. */
export const sharedStores = (home: { text: string | null }) => (JSON.parse(home.text ?? '{"stores":{}}') as { stores: Record<string, any> }).stores;

/** A stand-in for GitHub: files with versions, a key that may fail, and a connection that may drop. Nothing real is called. */
export async function fakeGitHub(context: BrowserContext, { key = 'good-key', home = { ...privateRepository(), is: 'missing' as 'missing' | 'private' | 'public' } } = {}) {
  const files = new Map<string, string>();
  const state = { mode: 'ok' as 'ok' | 'offline' | 'expired' | 'readonly' | 'lost-answer', log: [] as string[] };
  const published = (path: string) => { try { return readFileSync(path, 'utf8'); } catch { return undefined; } };
  const deleted = new Set<string>();
  const get = (path: string) => (deleted.has(path) ? undefined : files.get(path) ?? published(path));

  await context.route(`${API}/**`, async route => {
    const request = route.request();
    const method = request.method();
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    const answer = (status: number, body: unknown = {}) => route.fulfill({ status, headers, json: body });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (state.mode === 'offline') return route.abort('internetdisconnected');
    if (state.mode === 'expired' || request.headers().authorization !== `Bearer ${key}`) return answer(401);
    if (state.mode === 'readonly' && method !== 'GET') return answer(403);
    const path = decodeURIComponent(request.url().slice(API.length));
    if (path === '/git/blobs') return answer(201, { sha: 'x' });
    const file = path.replace('/contents/', '');
    const now = get(file);
    if (method === 'GET') return now === undefined ? answer(404) : answer(200, { content: Buffer.from(now).toString('base64'), sha: shaOf(now) });
    const body = request.postDataJSON() as { content?: string; sha?: string; message: string };
    if ((now === undefined ? undefined : shaOf(now)) !== body.sha) return answer(now === undefined && method === 'DELETE' ? 404 : body.sha ? 409 : 422);
    state.log.push(body.message);
    if (method === 'DELETE') { deleted.add(file); return answer(200); }
    const text = Buffer.from(body.content!, 'base64').toString('utf8');
    files.set(file, text); deleted.delete(file);
    if (state.mode === 'lost-answer') { state.mode = 'ok'; return route.abort('connectionreset'); }
    return answer(200, { content: { sha: shaOf(text) } });
  });
  await context.route(url => url.href.startsWith(`${API}-private`), async route => {
    const request = route.request(), method = request.method();
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    const answer = (status: number, body: unknown = {}) => route.fulfill({ status, headers, json: body });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (state.mode === 'offline') return route.abort('internetdisconnected');
    if (state.mode === 'expired' || request.headers().authorization !== `Bearer ${key}`) return answer(401);
    if (home.is === 'missing') return answer(404);
    const path = request.url().slice(`${API}-private`.length);
    if (path === '') return answer(200, { private: home.is === 'private' });
    if (path.startsWith('/contents/photos/')) {
      const name = path.slice('/contents/photos/'.length), now = home.photos.get(name), sha = now && shaOf(now.toString('base64'));
      if (method === 'GET') return !now ? answer(404) : request.headers().accept?.includes('raw') ? route.fulfill({ status: 200, headers: { ...headers, 'Content-Type': 'application/vnd.github.raw+json' }, body: now }) : answer(200, { sha, size: now.length });
      if (state.mode === 'readonly') return answer(403);
      const sent = request.postDataJSON() as { content?: string; sha?: string };
      if (sent.sha !== sha) return answer(sent.sha ? 409 : 422);
      if (method === 'DELETE') { home.photos.delete(name); return answer(200); }
      home.photos.set(name, Buffer.from(sent.content!, 'base64'));
      if (state.mode === 'lost-answer') { state.mode = 'ok'; return route.abort('connectionreset'); }
      return answer(201, { content: { sha: 'x' } });
    }
    if (path !== '/contents/kitchen.json') return answer(500);
    if (method === 'GET') return home.text === null ? answer(404) : answer(200, { content: Buffer.from(home.text).toString('base64'), sha: shaOf(home.text) });
    if (state.mode === 'readonly') return answer(403);
    const body = request.postDataJSON() as { content: string; sha?: string };
    if ((home.text === null ? undefined : shaOf(home.text)) !== body.sha) return answer(body.sha ? 409 : 422);
    home.text = Buffer.from(body.content, 'base64').toString('utf8'); home.writes++;
    if (state.mode === 'lost-answer') { state.mode = 'ok'; return route.abort('connectionreset'); }
    return answer(200, { content: { sha: shaOf(home.text) } });
  });
  return {
    ...state, state, files, key, home,
    /** Someone changed a recipe from another device. */
    change: (path: string, how: (recipe: any) => void) => { const recipe = JSON.parse(get(path)!); how(recipe); files.set(path, `${JSON.stringify(recipe, null, 2)}\n`); },
    recipe: (path: string) => JSON.parse(get(path) ?? 'null'),
  };
}

/** Starts the app as on a device that was already allowed to edit. */
/** A device with a key joins the others by itself. Where a test is about something else it stays out, so that nothing else is sent meanwhile. */
export const allowEditing = (context: BrowserContext, { joins = false, key = 'good-key' } = {}) => context.addInitScript(({ joins, key }) => {
  if (!localStorage.getItem('secret-recipe:key')) localStorage.setItem('secret-recipe:key', key);
  if (!joins && !localStorage.getItem('secret-recipe:sync')) localStorage.setItem('secret-recipe:sync', '{"left":true}');
}, { joins, key });
