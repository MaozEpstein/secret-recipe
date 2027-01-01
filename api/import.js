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

const AMOUNT_FIRST = /^(?:\d|[½¼¾⅓⅔]|(?:חצי|רבע|כף|כפית|כוס|קורט|מעט)\s)/;

/** @param {string} html @returns {string[]} */
export function linesOf(html) {
  let body = html;
  for (const tag of ['script', 'style', 'noscript', 'svg', 'nav', 'footer', 'template', 'select']) body = without(body, tag);
  // A list that is written as plain lines, and shown as such by the style of the page.
  body = body.replace(/>([^<>]*\n[^<>]*)</g, (all, t) => (t.split('\n').filter((/** @type {string} */ l) => AMOUNT_FIRST.test(l.trim())).length > 2 ? `>${t.replace(/\n/g, '<br>')}<` : all));
  return plain(body.replace(/\s+/g, ' ').replace(/<(?:br|\/?(?:p|div|li|h[1-6]|tr|ul|ol|table|section|article|dd|dt))\b[^<>]*>/gi, '\n').replace(/<[^<>]*>/g, ''))
    .split('\n').map(s => s.trim()).filter(Boolean);
}

/** @param {unknown} v @returns {string} */
const str = v => (typeof v === 'string' ? plain(v.replace(/<[^<>]*>/g, ' ')) : typeof v === 'number' ? String(v) : Array.isArray(v) ? v.map(str).filter(Boolean).join(', ') : '').replace(/\s+/g, ' ').trim();
/** @param {unknown} v @returns {any[]} */
const list = v => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);

/** "PT1H30M" → 90 @param {unknown} v */
export function isoMinutes(v) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(str(v));
  return m ? Math.round(Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60) : 0;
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
      minutes: Math.max(isoMinutes(r.totalTime), isoMinutes(r.cookTime)) === isoMinutes(r.totalTime) && isoMinutes(r.totalTime) || isoMinutes(r.prepTime) + isoMinutes(r.cookTime) || null,
      parts: lines.length > 1 ? [{ name: '', lines: lines.slice(0, 100) }] : [],
      steps: stepsOf(r.recipeInstructions).slice(0, 60),
    };
  }
  return null;
}

/** @param {string} html @param {string} name */
const metaOf = (html, name) => str(new RegExp(`<meta[^<>]+property=["']og:${name}["'][^<>]*content=(?:"([^"]*)"|'([^']*)')`, 'i').exec(html)?.slice(1).find(Boolean));
/** Without the name of the site at its end. @param {string} html */
function titleOf(html) {
  const title = metaOf(html, 'title') || str(/<title[^<>]*>([^<]*)/i.exec(html)?.[1]), site = metaOf(html, 'site_name');
  return site && title.endsWith(site) && title.length > site.length + 3 ? title.slice(0, -site.length).replace(/[\s|:–—-]+$/, '') : title;
}

const HEADING = /^[^א-ת\w]*(?:ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)(?![א-ת]| את(?![א-ת]))|מצטיידים ב(?![א-ת])|מה\s*[:?]?$|[א-ת][א-ת ]{3,40} [–-] ?ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)\s*:?$|(?:כל )?מה ש?(?:צריך|תצטרכו)|רשימת ה?(?:מצרכים|מרכיבים|קניות)|(?:ל[א-ת]+|[א-ת]+) ?[–:-] ?ה?(?:מצרכים|מרכיבים|חומרים)|ingredients\b)/i;
const METHOD = /^[^א-ת\w]*(?:איך\s*[:?]?$|אופן ה?(?:הכנה|עשייה)|הוראות ה?הכנה|דרך ה?הכנה|שלבי ה?הכנה|ה?הכנה\s*:?$|איך מכינים)/;
const AMOUNT = /(?:^|\s)(?:\d|[½¼¾⅓⅔]|חצי |כף |כפית |כוס |רבע )/;

/** An amount with its unit: surely a line of a recipe. */
const MEASURED = /^[^א-ת\w½¼¾⅓⅔]*(?:כ-?\s?)?(?:(?:\d+(?:[.,/]\d+)?(?: ?[-–] ?\d+)?|[½¼¾⅓⅔]|חצי|רבע)\s?)?(?:כוס|כוסות|כף|כפות|כפית|כפיות|גרם|מ["״]ל|ק["״]ג|ליטר|שיני|בננות|ביצים|בצלים)(?![א-ת])/;
/** A menu or a shop, and not a recipe. @param {string[]} lines */
const isShop = lines => lines.filter(l => /₪|ש["״]ח/.test(l)).length > 2;

/** From the heading of the ingredients on. A page has much more than its recipe, and only this much is passed on. @param {string} html */
export const readPage = html => pageText(linesOf(html));

const UNIT = /^(?:כוס|כוסות|כף|כפות|כפית|כפיות|גרם|ק["״]ג|מ["״]ל|ליטר|קורט|יחידות|יחידה|שיני|חבילה|חבילות|שקית|שקיות|מיכל|גביע|צנצנת|בקבוק|קופסה|צרור)$/;
/** Where the amount, the unit and the name each have a line: "2", "כפות", "שמרים יבשים". @param {string[]} lines */
function joined(lines) {
  const alone = (/** @type {string | undefined} */ l) => /^(?:\d+(?:[.,/]\d+)?(?: \d\/\d)?|\d? ?[½¼¾⅓⅔])$/.test(l ?? '');
  const end = lines.findIndex(l => METHOD.test(l)), list = lines.slice(0, end < 0 ? undefined : end);
  if (list.filter((l, k) => alone(l) && UNIT.test(list[k + 1] ?? '')).length < 2) return lines;
  /** @type {string[]} */
  const out = [];
  for (let k = 0; k < list.length; k++) {
    let l = /** @type {string} */ (list[k]);
    if (alone(l) && list[k + 1] && !alone(list[k + 1])) l += ` ${list[++k]}`;
    if (UNIT.test(l.replace(/^[\d.,/ ½¼¾⅓⅔]+ /, '')) && list[k + 1] && !alone(list[k + 1])) l += ` ${list[++k]}`;
    out.push(l);
  }
  return [...out, ...(end < 0 ? [] : lines.slice(end))];
}

/** @param {string[]} lines */
function pageText(lines) {
  // "מצרכים", then "בצל", "גזר", "פטריות" without amounts, and then "אופן הכנה": the two headings say it all.
  const alone = (/** @type {string} */ l, /** @type {number} */ k) => /^[^א-ת\w]*(?:אז )?(?:ה?(?:מצרכים|מרכיבים|חומרים)|מה צריך)\s*[:?]*$/.test(l) && lines.slice(k + 3, k + 45).some(x => METHOD.test(x)) && lines.slice(k + 1, k + 4).every(x => x.length < 70);
  const first = lines.findIndex((l, k) => alone(l, k) || (HEADING.test(l) && l.length < 400 && [l, ...lines.slice(k + 1, k + 7)].filter(x => AMOUNT.test(x)).length >= 2));
  // "מה צריך?" may open a list of tools, and the food comes below it: "רכיבים לסלט:".
  const food = first >= 0 && /מה ש?(?:צריך|תצטרכו)/.test(lines[first] ?? '') ? lines.slice(first + 1, first + 16).findIndex((l, k, near) => l.length < 60 && /^[^א-ת\w]*ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)(?![א-ת])/.test(l) && near.slice(0, k).filter(x => MEASURED.test(x)).length === 0 && lines.slice(first + k + 2, first + k + 8).filter(x => AMOUNT.test(x)).length >= 2) : -1;
  const from = first + (food < 0 ? 0 : food + 1);
  if (from < 0) {
    // No heading at all: five lines out of six that open with an amount are a list of ingredients. The line above them names the part.
    const opens = /^[^א-ת\w½¼¾⅓⅔]*(?:כ-?\s?)?(?:\d+(?:[.,/]\d+)?(?: ?[-–] ?\d+)?|[½¼¾⅓⅔]|חצי|רבע|שליש|כף|כפית|כוס|קורט|מעט)(?:\s|[½¼¾⅓⅔]|$)/;
    const opened = (/** @type {number} */ k, /** @type {number} */ n) => lines.slice(k, k + n).filter(x => opens.test(x) && x.length < 90).length;
    // Fewer are enough when the method follows them by its name, or when each of them has a unit.
    const at = lines.findIndex((l, k) => opens.test(l) && l.length < 90 && !isShop(lines.slice(k, k + 12)) && (opened(k, 6) >= 5 || lines.slice(k, k + 3).filter(x => MEASURED.test(x)).length === 3 || (opened(k, 5) >= 3 && lines.slice(k, k + 25).some(x => METHOD.test(x)))));
    if (at < 0) return '';
    const name = lines[at - 1] ?? '';
    return ['מצרכים:', ...(name.length < 40 && /:$/.test(name) ? [name] : []), ...lines.slice(at, at + 90)].map(l => l.slice(0, 1200)).join('\n').slice(0, 14_000);
  }
  // "לזניה מקמח עדשים – רכיבים:" is a heading, and names no part.
  const named = / [–-] ?ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)\s*:?$/.test(lines[from] ?? '') && (lines[from] ?? '').split(' ').length > 3;
  return joined([...(named ? ['מצרכים:'] : lines.slice(from, from + 1)), ...lines.slice(from + 1, from + 220)]).slice(0, 90).map(l => l.slice(0, 1200)).join('\n').slice(0, 14_000);
}

/** What some sites put between the headings of an article only by a program, and tell in full in its description. @param {string} html */
function readArticle(html) {
  for (const m of html.matchAll(/"articleBody"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/g)) {
    let body;
    try { body = plain(JSON.parse(`"${/** @type {string} */ (m[1]).replace(/[\u0000-\u001f]+/g, ' ')}"`)); } catch { continue; }
    // What stands in brackets stays whole.
    const lines = body.replace(/<[^<>]*>/g, '\n').replace(/\([^()]*\)/g, s => s.replace(/[ \u00a0]/g, '\u2003')).replace(/\s*•\s*|[ \u00a0]{3,}/g, '\n')
      // "סוכר לבן – 1/3 כוסשמן – 1/2 כוס"
      .replace(/(– (?:אחת|אחד|\d[^–\n]{0,8}?(?:כוסות|כוס(?!ות)|כפות|כפיות|כפית|ק"ג|גרם|יחידות))(?:\s?\([^()]*\))?)(?=[א-ת]{2}| ל[א-ת]{3,}:)/g, '$1\n')
      // Its lines are glued to each other: "סוכר3 כפות טחינה 1 ביצה".
      .replace(/(?<=[א-ת)])(?=(?:\d|[½¼¾⅓⅔]))/g, '\n').replace(/(?<![–\d \u00a0])[ \u00a0]+(?=(?:\d+(?:[.,/]\d+)?|[½¼¾⅓⅔]) (?:כוס|כף|כפ|גרם|מ"ל|ק"ג|ביצ|יחיד|שקית|חביל))/g, '\n')
      .replace(/(?=(?:ה?(?:מצרכים|מרכיבים|חומרים)(?:\s*\([^()]*\))?|אופן ה?הכנה|הוראות ה?הכנה|דרגת ה?קושי|סוג המנה)\s*:)/g, '\n').replace(/(אופן ה?הכנה|הוראות ה?הכנה)\s*:/g, '$1:\n')
      .replace(/(?<=[.!)])\s*(?=\d{1,2}\.\s*[א-ת])|(?=צילום\s*:)/g, '\n').replace(/\u2003/g, ' ').split('\n').map(s => s.trim()).filter(Boolean);
    const text = pageText(lines);
    if (text) return text;
  }
  return '';
}

/** Where the list begins on the page. Its heading may be ours: then the line below it. @param {string[]} lines @param {string} text */
const startOf = (lines, text) => { const [one, two] = text.split('\n'), at = lines.indexOf(one ?? ''); return at < 0 ? lines.indexOf(two ?? '') : at; };

/** The whole time, when it stands alone in a line above the list: "קל", "60 דקות". Two such lines are of two things, and then nobody can tell. @param {string} html @param {string} text */
function minutesAbove(html, text) {
  const lines = linesOf(html), at = startOf(lines, text);
  const all = at < 0 ? [] : lines.slice(Math.max(0, at - 12), at).flatMap((l, k, near) => {
    const m = /^(?:כ-?\s?)?(?:(\d{1,3}) ?(?:דקות|דק['׳]?)|(שעה|שעתיים|\d{1,2} שעות)( וחצי| ורבע)?)$/.exec(l);
    if (!m) return [];
    // "זמן עבודה", and only then the number: a part of the time.
    if (/זמן|הכנה|בישול|אפיי?ה|עבודה|המתנה/.test(near[k - 1] ?? '')) return [0];
    return [m[1] ? Number(m[1]) : (m[2] === 'שעה' ? 60 : m[2] === 'שעתיים' ? 120 : parseInt(/** @type {string} */ (m[2]), 10) * 60) + (m[3] === ' וחצי' ? 30 : m[3] ? 15 : 0)];
  });
  return all.length === 1 && all[0] ? all[0] : null;
}

/** How many it is for, when that is said above the list and not in it. @param {string} html @param {string} text */
function servingsAbove(html, text) {
  const lines = linesOf(html), at = startOf(lines, text);
  for (const l of lines.slice(Math.max(0, at - 12), Math.max(0, at)).reverse()) {
    const m = l.length < 70 && /(?:^|[\s:/–-])(\d{1,3}(?:\s*[-–]\s*\d{1,3})?)\s+(מנות|סועדים|אנשים|עוגיות|יחידות|לחמניות|סופגניות|פרוסות)(?![א-ת])/.exec(l);
    if (m) return `${m[1]} ${m[2]}`;
    // "מתקבלות 10 פטריות ממולאות", "יוצא: 15 סיגרים"
    const out = l.length < 90 && /^(?:כמה )?(?:יוצא(?:ים|ות)?|מתקבל(?:ים|ות)?)\s*:?\s*(?:כ-?\s?)?(\d{1,3}(?:\s*[-–]\s*\d{1,3})?)\s+(?!גרם|ק["״]ג|מ["״]ל|כוס|דקות|שעות)([א-ת]{3,})/.exec(l);
    if (out) return `${out[1]} ${out[2]}`;
  }
  return '';
}

/** The description is of another recipe, left there from the page that this one was copied from: another name, and not one of its lines is on the page. @param {Found} found @param {string} html @param {string} shown */
function isStray(found, html, shown) {
  const words = (/** @type {string} */ t) => (t.match(/[א-ת]{3,}/g) ?? []).map(w => w.replace(/^[והבלמש](?=[א-ת]{3})/, '').replace(/(?:ים|ות|ה|ת)$/, '')), bare = (/** @type {string} */ t) => t.replace(/[^א-ת\d]/g, '');
  const title = new Set(words(titleOf(html))), lines = found.parts.flatMap(p => p.lines).map(bare).filter(l => l.length > 7);
  if (!shown || lines.length < 3 || !title.size || !words(found.title).length || words(found.title).some(w => title.has(w))) return false;
  const all = bare(linesOf(html).join(''));
  return !lines.some(l => all.includes(l)) && shown.split('\n').slice(0, 20).filter(l => MEASURED.test(l)).length > 3;
}

/** @param {string} html @returns {ImportReply} */
export function readHtml(html) {
  const shown = readPage(html), data = readData(html), found = data && isStray(data, html, shown) ? null : data;
  // The page itself is sent as well: the description of the recipe may have only a part of it.
  if (found?.parts.length) return { found, ...(shown && { text: shown }) };
  // Some sites mark the recipe but leave its ingredients out, and show them only on the page.
  const text = shown || readArticle(html), title = (found?.title || titleOf(html)).slice(0, 200);
  const servings = found?.servings || (text && servingsAbove(html, text));
  return text ? { title, text, ...((found || minutesAbove(html, text)) && { minutes: found?.minutes || minutesAbove(html, text) }), ...((found || servings) && { servings }) } : { problem: 'no-recipe', title };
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
