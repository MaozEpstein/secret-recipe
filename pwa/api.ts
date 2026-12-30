import type { Connect, Plugin } from 'vite';
import handler from '../api/import.js';

/** Serves the page reader the way Vercel does, so that the app on this computer is the same as the published one. */
export function api(): Plugin {
  const answer: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/import')) return next();
    const headers = new Headers(Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : [])));
    void handler.fetch(new Request(new URL(req.url, 'http://localhost'), { method: req.method, headers })).then(async reply => {
      res.statusCode = reply.status;
      reply.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(await reply.text());
    });
  };
  return { name: 'api', configureServer: s => { s.middlewares.use(answer); }, configurePreviewServer: s => { s.middlewares.use(answer); } };
}
