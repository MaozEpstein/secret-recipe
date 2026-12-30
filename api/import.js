// @ts-check
/*
 * Reads the page of a recipe on another site, for the import screen. A browser may not do that by itself.
 * It answers only with what it understood of the recipe, never with the page. Plain JavaScript, so that
 * Vercel runs it as it is. In development and in tests, vite.config.ts serves the same file.
 */
import { lookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';

/** @typedef {import('../src/domain/import/found.ts').Found} Found */
/** @typedef {import('../src/domain/import/found.ts').ImportReply} ImportReply */
/** @typedef {import('../src/domain/import/found.ts').ImportProblem} ImportProblem */

const MAX_BYTES = 6_000_000;
const TIMEOUT = 9000;
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; RecipeImporter/1.0)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'he,en;q=0.8', 'accept-encoding': 'gzip, br, deflate' };

/* ---------- addresses ---------- */

const PRIVATE = new BlockList();
for (const [net, bits] of /** @type {Array<[string, number]>} */ ([['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]])) PRIVATE.addSubnet(net, bits, 'ipv4');

/** @param {string} address */
export function isPublic(address) {
  if (isIP(address) === 4) return !PRIVATE.check(address, 'ipv4');
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return !PRIVATE.check(/** @type {string} */ (mapped[1]), 'ipv4');
  // Of the newer kind, only the range that is given to public sites.
  return isIP(address) === 6 && /^[23]/.test(address) && !/^(2001:db8|2002|64:ff9b)/i.test(address);
}

/** @param {unknown} text @returns {URL | null} */
export function publicUrl(text) {
  if (typeof text !== 'string' || text.length > 2000) return null;
  let url;
  try { url = new URL(text); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.port || url.username || url.password) return null;
  const host = url.hostname;
  return isIP(host.replace(/^\[|\]$/g, '')) || !host.includes('.') || /\.(local|localhost|internal|home|lan|test|invalid)\.?$/i.test(host) ? null : url;
}

/** The address is checked at the moment of connecting, so a name cannot change its meaning in between.
 * @type {import('node:net').LookupFunction} */
const publicLookup = (host, options, done) => lookup(host, { ...options, all: true }, (error, found) => {
  const good = error ? [] : found.filter(f => isPublic(f.address));
  if (!good.length) return done(error ?? Object.assign(new Error('not a public address'), { code: 'EPRIVATE' }), '', 4);
  // @ts-expect-error Node asks for a list when `all` is set.
  return options.all ? done(null, good) : done(null, good[0].address, good[0].family);
});

/** @param {URL} url @param {AbortSignal} signal @returns {Promise<{ status: number, headers: http.IncomingHttpHeaders, body: Buffer }>} */
const get = (url, signal) => new Promise((resolve, reject) => {
  const request = (url.protocol === 'https:' ? https : http).get(url, { headers: HEADERS, lookup: publicLookup, signal }, response => {
    /** @type {Buffer[]} */
    const chunks = [];
    let size = 0;
    response.on('data', (/** @type {Buffer} */ c) => { size += c.length; if (size > MAX_BYTES) request.destroy(new Error('too large')); else chunks.push(c); });
    response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks) }));
    response.on('error', reject);
  });
  request.on('error', reject);
});

/** @param {URL} start @returns {Promise<{ html: string } | { problem: ImportProblem }>} */
async function download(start) {
  const signal = AbortSignal.timeout(TIMEOUT);
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    const { status, headers, body } = await get(url, signal);
    if (status >= 300 && status < 400 && headers.location) {
      const next = publicUrl(new URL(headers.location, url).href);
      if (!next) return { problem: 'address' };
      url = next;
      continue;
    }
    if (status === 404 || status === 410) return { problem: 'missing' };
    if (status !== 200) return { problem: status >= 500 ? 'offline' : 'refused' };
    const type = headers['content-type'] ?? '';
    if (type && !/html|xml/i.test(type)) return { problem: 'no-recipe' };
    const packed = headers['content-encoding'], limit = { maxOutputLength: MAX_BYTES * 3 };
    const bytes = packed === 'gzip' ? gunzipSync(body, limit) : packed === 'br' ? brotliDecompressSync(body, limit) : packed === 'deflate' ? inflateSync(body, limit) : body;
    const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 3000).toString('latin1'))?.[1] ?? 'utf-8';
    let decoder;
    try { decoder = new TextDecoder(charset); } catch { decoder = new TextDecoder(); }
    return { html: decoder.decode(bytes) };
  }
  return { problem: 'missing' };
}

/* ---------- reading the page ---------- */

/** @type {Record<string, string>} */
const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', ndash: '–', mdash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', bull: '•', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', rlm: '', lrm: '', shy: '' };
/** @param {string} s */
const entities = s => s.replace(/&(?:#(x?)([0-9a-f]{1,6})|([a-z][a-z0-9]{1,8}));/gi, (all, hex, code, name) => {
  if (name) return ENTITIES[name.toLowerCase()] ?? all;
  const n = parseInt(code, hex ? 16 : 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
});
/** Some sites write "&amp;#39;", which has to be read twice. @param {string} s */
const plain = s => entities(entities(s));

/** Cuts out whole elements. Without a pattern that has to search again and again in a long page. @param {string} html @param {string} tag */
function without(html, tag) {
  const lower = html.toLowerCase(), open = `<${tag}`, close = `</${tag}`;
  let out = '', at = 0;
  for (;;) {
    const from = lower.indexOf(open, at);
    if (from < 0) return out + html.slice(at);
    if (/[a-z0-9-]/.test(lower[from + open.length] ?? '')) { out += html.slice(at, from + open.length); at = from + open.length; continue; }
    const to = lower.indexOf(close, from);
    if (to < 0) return out + html.slice(at, from);
    out += `${html.slice(at, from)} `;
    at = lower.indexOf('>', to) + 1 || html.length;
  }
}

/** @param {string} html @returns {string[]} */
export function linesOf(html) {
  let body = html;
  for (const tag of ['script', 'style', 'noscript', 'svg', 'nav', 'footer', 'template', 'select']) body = without(body, tag);
  return plain(body.replace(/\s+/g, ' ').replace(/<(?:br|\/?(?:p|div|li|h[1-6]|tr|ul|ol|table|section|article|dd|dt))\b[^<>]*>/gi, '\n').replace(/<[^<>]*>/g, ''))
    .split('\n').map(s => s.trim()).filter(Boolean);
}

/** @param {unknown} v @returns {string} */
const str = v => (typeof v === 'string' ? plain(v.replace(/<[^<>]*>/g, ' ')) : typeof v === 'number' ? String(v) : Array.isArray(v) ? v.map(str).filter(Boolean).join(', ') : '').replace(/\s+/g, ' ').trim();
/** @param {unknown} v @returns {any[]} */
const list = v => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);

/** "PT1H30M" → 90 @param {unknown} v */
export function isoMinutes(v) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:[\d.]+S)?)?$/i.exec(str(v));
  return m ? Math.round(Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)) : 0;
}

/** Finds the recipe among everything that the page says about itself. @param {any} node @param {number} [depth] @returns {any} */
function findRecipe(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findRecipe(n, depth + 1); if (r) return r; } return null; }
  if (list(node['@type']).some(t => /(^|\/)Recipe$/i.test(String(t))) && node.name) return node;
  return findRecipe(node['@graph'], depth + 1) ?? findRecipe(node.mainEntity, depth + 1) ?? findRecipe(node.mainEntityOfPage, depth + 1);
}

/** @param {any} how @returns {string[]} */
function stepsOf(how) {
  if (typeof how === 'string') return linesOf(how.replace(/\r?\n/g, '<br>'));
  return list(how).flatMap(s => (typeof s === 'string' ? [str(s)] : s?.itemListElement ? stepsOf(s.itemListElement) : [str(s?.text) || str(s?.name) || str(s?.description)])).filter(Boolean);
}

/** @param {string} html @returns {Found | null} */
export function readData(html) {
  for (const m of html.matchAll(/<script[^<>]*ld\+json[^<>]*>/gi)) {
    const from = m.index + m[0].length, to = html.indexOf('</script', from);
    const text = html.slice(from, to < 0 ? undefined : to).replace(/^\s*(?:<!--|\/\*<!\[CDATA\[\*\/|<!\[CDATA\[)|(?:-->|\/\*\]\]>\*\/|\]\]>)\s*$/g, '');
    let data;
    // Line breaks inside a text are not allowed in JSON, and common in what sites write.
    try { data = JSON.parse(text); } catch { try { data = JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; } }
    const r = findRecipe(data);
    if (!r) continue;
    const lines = list(r.recipeIngredient ?? r.ingredients).flatMap(i => (typeof i === 'string' && /<br|<li|\n/i.test(i) ? linesOf(i.replace(/\r?\n/g, '<br>')) : [str(i)])).filter(Boolean);
    return {
      title: str(r.name) || str(r.headline),
      servings: list(r.recipeYield ?? r.yield).map(str).sort((a, b) => b.length - a.length)[0] ?? '',
      minutes: isoMinutes(r.totalTime) || isoMinutes(r.prepTime) + isoMinutes(r.cookTime) || null,
      parts: lines.length > 1 ? [{ name: '', lines: lines.slice(0, 100) }] : [],
      steps: stepsOf(r.recipeInstructions).slice(0, 60),
    };
  }
  return null;
}

/** @param {string} html */
const titleOf = html => str(/<meta[^<>]+property=["']og:title["'][^<>]*content=(?:"([^"]*)"|'([^']*)')/i.exec(html)?.slice(1).find(Boolean) ?? /<title[^<>]*>([^<]*)/i.exec(html)?.[1] ?? '');

const HEADING = /^[^א-ת\w]*(?:ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)(?![א-ת])|ingredients\b)/i;
const AMOUNT = /(?:^|\s)(?:\d|[½¼¾⅓⅔]|חצי |כף |כפית |כוס |רבע )/;

/** From the heading of the ingredients on. A page has much more than its recipe, and only this much is passed on. @param {string} html */
export function readPage(html) {
  const lines = linesOf(html);
  const from = lines.findIndex((l, k) => HEADING.test(l) && l.length < 400 && [l, ...lines.slice(k + 1, k + 7)].filter(x => AMOUNT.test(x)).length >= 2);
  return from < 0 ? '' : lines.slice(from, from + 90).map(l => l.slice(0, 1200)).join('\n').slice(0, 14_000);
}

/** @param {string} html @returns {ImportReply} */
export function readHtml(html) {
  const found = readData(html);
  if (found?.parts.length) return { found };
  // Some sites mark the recipe but leave its ingredients out, and show them only on the page.
  const text = readPage(html), title = (found?.title || titleOf(html)).slice(0, 200);
  return text ? { title, text, ...(found && { servings: found.servings, minutes: found.minutes }) } : { problem: 'no-recipe', title };
}

/** @param {unknown} address @returns {Promise<ImportReply>} */
export async function importFrom(address) {
  const url = publicUrl(address);
  // These sites forbid collecting what people post in them. The import screen shows such a post itself.
  if (!url || /(^|\.)(instagram|facebook|tiktok)\.com$/i.test(url.hostname)) return { problem: 'address' };
  try {
    const page = await download(url);
    return 'html' in page ? readHtml(page.html) : page;
  } catch (e) {
    return { problem: /** @type {any} */ (e)?.code === 'EPRIVATE' ? 'address' : 'offline' };
  }
}

export default {
  /** @param {Request} request */
  async fetch(request) {
    const reply = (/** @type {ImportReply} */ body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
    // Only for this app: other sites have no business here.
    const from = request.headers.get('sec-fetch-site');
    if (request.method !== 'GET' || (from && from !== 'same-origin')) return reply({ problem: 'refused' }, 403);
    return reply(await importFrom(new URL(request.url).searchParams.get('url')));
  },
};
