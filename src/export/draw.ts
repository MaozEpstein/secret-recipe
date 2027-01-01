import { SHAPES } from '../components/Vessel';
import { pictureOf } from '../components/illustrations';
import type { Recipe } from '../domain/recipe';
import type { Segment } from '../domain/stepText';
import { CATEGORIES } from '../theme/categories';
import type { Content, ExportItem, ExportStep } from './content';
import { A4, pdfOf, type Page } from './pdf';

interface Format { width: number; height: number; /** Pixels in a point. */ sharp: number; edge: number; foot: number; art: number; /** How wide the ingredients are beside the steps. Without it the steps come after them. */ items?: number; /** The last sheet ends where its text does. */ tight?: boolean }
/** Three pixels are 216 to the inch, where small print is still sharp on paper. */
const PAPER: Format = { ...A4, sharp: 3, edge: 40, foot: 44, art: 128, items: 196 };
/** A picture for a phone: narrow, so that the text is large on it, and no larger than what WhatsApp keeps sharp. */
const CARD: Format = { width: 400, height: 566, sharp: 2.7, edge: 22, foot: 34, art: 118 };
const GAP = 26;
const TITLE = '"Fredoka Variable", "Rubik Variable", Arial, sans-serif', TEXT = '"Rubik Variable", Arial, sans-serif';
const font = (size: number, weight = 400, family = TEXT) => `${weight} ${size}px ${family}`;

/** A drawing at a size of its own, since some browsers take an SVG without one for a small picture and blur it. */
async function pictureAt(url: string, height: number, sharp: number): Promise<HTMLImageElement> {
  // Small drawings are part of the app's code, as an address that holds the drawing itself.
  const svg = url.startsWith('data:') ? decodeURIComponent(url.slice(url.indexOf(',') + 1)) : await (await fetch(url)).text();
  const box = /viewBox=["'][\d.-]+[ ,]+[\d.-]+[ ,]+([\d.]+)[ ,]+([\d.]+)["']/.exec(svg);
  const w = Number(box?.[1] ?? 1), h = Number(box?.[2] ?? 1);
  const pixels = height * sharp;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', `<svg width="${Math.round((pixels * w) / h)}" height="${Math.round(pixels)}" `))}`;
  await image.decode();
  return image;
}

type Run = { text: string; font: string; color: string; mark?: string };

/** Draws the recipe on sheets of one format. */
async function draw(recipe: Recipe, content: Content, F: Format, link?: string): Promise<Array<{ canvas: HTMLCanvasElement; links: Page['links'] }>> {
  const { sharp: SHARP, edge: EDGE, foot: FOOT, art: ART } = F, RIGHT = F.width - EDGE, BOTTOM = F.height - FOOT - 14;
  const theme = CATEGORIES[recipe.category], picture = pictureOf(recipe);
  const [art, icon] = await Promise.all([
    pictureAt(picture.url, ART, SHARP), pictureAt('/icon.svg', 20, SHARP),
    ...[font(30, 700, TITLE), font(12, 600, TITLE), font(12, 400), font(12, 600)].map(f => document.fonts.load(f, 'אבג 1½')),
  ]);

  const sheets: { canvas: HTMLCanvasElement; links: Page['links'] }[] = [];
  let c!: CanvasRenderingContext2D;
  const open = (k: number) => {
    while (sheets.length <= k) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(F.width * SHARP); canvas.height = Math.round(F.height * SHARP);
      const x = canvas.getContext('2d', { alpha: false })!;
      x.fillStyle = '#fff'; x.fillRect(0, 0, canvas.width, canvas.height);
      x.scale(SHARP, SHARP);
      x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.lineJoin = x.lineCap = 'round';
      sheets.push({ canvas, links: [] });
    }
    c = sheets[k]!.canvas.getContext('2d')!;
  };
  const line = (x1: number, x2: number, y: number, color: string, width: number) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); };
  const say = (text: string, x: number, y: number, f: string, color: string) => { c.font = f; c.fillStyle = color; c.fillText(text, x, y); };
  const widthOf = (text: string, f: string) => { c.font = f; return c.measureText(text).width; };

  /** Breaks runs of text into lines. Pieces of one run stay together on a line, so that the browser orders them right. */
  function wrap(runs: Run[], width: number): Run[][] {
    const lines: Run[][] = [[]];
    let used = 0;
    for (const run of runs)
      for (const word of run.text.split(/(?<= )/)) {
        const w = widthOf(word.trimEnd(), run.font);
        if (used + w > width && used > 0) { lines.push([]); used = 0; }
        const now = lines.at(-1)!, last = now.at(-1);
        if (last && last.font === run.font && last.color === run.color && last.mark === run.mark) last.text += word; else now.push({ ...run, text: word });
        used += widthOf(word, run.font);
      }
    return lines;
  }
  /** Writes lines from the right, and returns where the next one would be. */
  function write(lines: Run[][], right: number, y: number, step: number): number {
    for (const l of lines) {
      let x = right;
      l.forEach((run, k) => {
        const text = k === l.length - 1 ? run.text.trimEnd() : run.text, w = widthOf(run.text, run.font), inked = widthOf(text.trimEnd(), run.font);
        if (run.mark) { c.fillStyle = run.mark; c.fillRect(x - inked - 1, y - 1.5, inked + 2, 5); }
        // A space at the end of right-to-left text is on its left, so it is drawn without one and only counted.
        const lead = widthOf(text, run.font) - widthOf(text.trimStart(), run.font);
        say(text.trim(), x - lead, y, run.font, run.color);
        x -= w;
      });
      y += step;
    }
    return y;
  }

  function vessels(item: ExportItem, left: number, bottom: number, room: number) {
    const { ingredient: i, value } = item, shape = SHAPES[i.vessel], amount = value / (i.vesselHolds ?? 1);
    const count = Math.max(1, Math.ceil(amount - 1e-6)), width = 17 * shape.size, size = width / shape.w;
    const pitch = count > 1 ? Math.min(width + 2, (room - width) / (count - 1)) : 0;
    if (count > 1 && pitch < 3) return;
    for (let k = 0; k < count; k++) {
      c.save();
      c.translate(left + (count - 1 - k) * pitch, bottom - shape.h * size);
      c.scale(size, size);
      const body = new Path2D(shape.body), full = Math.min(1, Math.max(0, amount - k));
      if (shape.behind) { c.strokeStyle = shape.behindColor ?? theme.deep; c.lineWidth = shape.behindWidth ?? 1.1 / size; c.stroke(new Path2D(shape.behind)); }
      c.fillStyle = '#fff'; c.fill(body);
      c.save(); c.clip(body); c.fillStyle = i.color; c.fillRect(0, shape.top + (1 - full) * (shape.h - 3 - shape.top), shape.w, shape.h); c.restore();
      c.strokeStyle = theme.deep; c.lineWidth = 1.1 / size; c.stroke(body);
      if (shape.detail) { c.globalAlpha = 0.45; c.lineWidth = 0.8 / size; c.stroke(new Path2D(shape.detail)); }
      c.restore();
    }
  }

  /* ---------- the top of the first page ---------- */

  open(0);
  const artWidth = Math.min(F.items ? 190 : 170, (ART * art.width) / art.height), titleWidth = F.width - EDGE * 2 - artWidth - 6;
  let size = F.items ? 34 : 30;
  const most = F.items ? 2 : 3;
  // A dash stays with what comes before it.
  const name = content.title.replace(/ (?=[-–] )/g, '\u00a0');
  let title = wrap([{ text: name, font: font(size, 700, TITLE), color: theme.deep }], titleWidth);
  while (size > 20 && (title.length > most || title.some(l => widthOf(l.map(r => r.text).join('').trim(), l[0]!.font) > titleWidth))) { size -= 2; title = wrap([{ text: name, font: font(size, 700, TITLE), color: theme.deep }], titleWidth); }
  const HERO = 148;
  c.fillStyle = theme.hero; c.fillRect(0, 0, F.width, HERO);
  c.save(); c.beginPath(); c.rect(0, 0, artWidth, HERO); c.clip();
  // The drawings run off the right edge of a screen, so on this side of the page they are turned around.
  if (picture.whole) c.drawImage(art, 14, HERO - ART + 4, artWidth - 14, ((ART - 4) * (artWidth - 14)) / artWidth);
  else { c.scale(-1, 1); c.drawImage(art, -(ART * art.width) / art.height, HERO - ART, (ART * art.width) / art.height, ART); }
  c.restore();
  line(0, F.width, HERO, theme.deep, 2.4);
  const facts = wrap([{ text: content.facts.join(' · '), font: font(13, 500), color: theme.deep }], titleWidth);
  const tall = title.length * size * 1.08 + facts.length * 18 + (content.scaled ? 20 : 0);
  let y = write(title, RIGHT, (HERO - tall) / 2 + size * 0.86, size * 1.08);
  y = write(facts, RIGHT, y - size * 0.86 + 17, 18);
  if (content.scaled) say(content.scaled, RIGHT, y + 1, font(13, 600), theme.deep);

  /* ---------- ingredients ---------- */

  const TOP = HERO + 30, NEXT = EDGE + 12;
  /** Where the ingredients end on each page; the steps leave room for them. */
  const below: number[] = [];
  const headed = (text: string, width: number) => wrap([{ text, font: font(16, 600, TITLE), color: theme.deep }], width);
  const heading = (text: string, right: number, width: number, at: number) => { const lines = headed(text, width), end = at + (lines.length - 1) * 19; write(lines, right, at, 19); line(right - width, right, end + 6, theme.deep, 1.6); return end + 24; };
  function rowOf(item: ExportItem, width: number) {
    const strong = font(12, 600), name = wrap([
      { text: `\u2066${item.amount}\u2069${item.unit && ` ${item.unit}`} `, font: strong, color: theme.deep },
      { text: item.name, font: font(12), color: theme.deep2 },
      // On a phone's picture the weight stands on the same line, so that fewer pictures are needed.
      ...(!F.items && item.aside ? [{ text: ` (${item.aside.replace(/ /g, '\u00a0')})`, font: font(10.5), color: theme.line }] : []),
    ], width - 18 - 52);
    return { name, height: Math.max(name.length * 15 + (item.aside && F.items ? 12 : 0) + 8, 26) };
  }
  function drawItems(parts: Content['parts'], right: number, width: number, place: { page: number; y: number }, turn: () => { right: number }) {
    for (const part of parts) {
      open(place.page);
      if (place.y + 5 + headed(part.name, width).length * 19 + rowOf(part.items[0]!, width).height > BOTTOM) { right = turn().right; open(place.page); }
      place.y = heading(part.name, right, width, place.y);
      for (const item of part.items) {
        const row = rowOf(item, width);
        if (place.y - 12 + row.height > BOTTOM) { right = turn().right; open(place.page); }
        c.strokeStyle = theme.line; c.lineWidth = 1; c.beginPath(); c.arc(right - 5.5, place.y - 4, 5, 0, 7); c.stroke();
        const end = write(row.name, right - 18, place.y, 15);
        if (item.aside && F.items) say(item.aside, right - 18, end - 2, font(10), theme.line);
        vessels(item, right - width, place.y + 3 + (row.height > 30 ? 4 : 0), 48);
        place.y += row.height;
        line(right - width, right, place.y - 14, theme.heroSoft, 0.8);
      }
      place.y += 14;
    }
  }

  const place = { page: 0, y: TOP };
  if (!F.items) {
    drawItems(content.parts, RIGHT, RIGHT - EDGE, place, () => { place.page++; place.y = NEXT; return { right: RIGHT }; });
    place.y += 6;
  } else if (!content.steps.length) {
    // A shopping list: two columns, the right one first.
    const width = (RIGHT - EDGE - GAP) / 2;
    let column = 0;
    const total = content.parts.reduce((sum, p) => sum + 38 + p.items.reduce((s, i) => s + rowOf(i, width).height, 0), 0);
    let deepest = 0;
    const turn = () => {
      deepest = Math.max(deepest, place.y);
      if (column === 0) { column = 1; place.y = place.page ? NEXT : TOP; return { right: RIGHT - width - GAP }; }
      column = 0; place.page++; place.y = NEXT; deepest = 0;
      return { right: RIGHT };
    };
    let right = RIGHT;
    for (const part of content.parts) {
      // The second column starts at a new part, once the first is half of all.
      if (column === 0 && place.page === 0 && part !== content.parts[0] && place.y - TOP > total / 2 - 40) right = turn().right;
      const before = [column, place.page].join();
      drawItems([part], right, width, place, () => { const to = turn(); right = to.right; return to; });
      if (before !== [column, place.page].join()) right = column ? RIGHT - width - GAP : RIGHT;
    }
    place.y = Math.max(place.y, deepest) + 8;
  } else {
    drawItems(content.parts, RIGHT, F.items, place, () => { below[place.page] = BOTTOM; place.page++; place.y = NEXT; return { right: RIGHT }; });
    below[place.page] = place.y;
    place.page = 0; place.y = TOP;
  }

  /* ---------- steps and notes ---------- */

  const right = () => (below[place.page] ? RIGHT - F.items! - GAP : RIGHT);
  const turnIf = (height: number) => { if (place.y - 12 + height > BOTTOM && place.y > (place.page ? NEXT : TOP)) { place.page++; place.y = NEXT; } open(place.page); };
  const plain = (text: string, size = 12, color: string = theme.deep2, weight = 400): Run => ({ text, font: font(size, weight), color });
  const paragraph = (runs: Run[], step: number, after: number) => {
    let lines = wrap(runs, right() - EDGE);
    turnIf(lines.length * step);
    lines = wrap(runs, right() - EDGE);
    place.y = write(lines, right(), place.y, step) + after;
  };
  /** An amount is never parted from its unit. */
  const live = (s: Segment): Run => (s.live ? { ...plain(s.text.replace(/^(\S+) /, '$1\u00a0'), 12, theme.deep, 600), mark: theme.heroSoft } : plain(s.text));

  function drawStep(s: ExportStep, k: number) {
    const parts = () => {
      const width = right() - EDGE;
      return { text: wrap(s.text.map(live), width), note: s.note ? wrap([plain(s.note, 11.5, theme.deep, 500)], width - 16) : [], done: s.done ? wrap([plain('מוכן כש: ', 11.5, theme.deep, 600), plain(s.done, 11.5, theme.line)], width) : [] };
    };
    const tallOf = (p: ReturnType<typeof parts>) => 20 + p.text.length * 17 + (p.note.length ? p.note.length * 15 + 14 : 0) + p.done.length * 15 + 12;
    turnIf(tallOf(parts()));
    const p = parts(), from = right();
    const verb = `${k + 1}. ${s.verb}`;
    say(verb, from, place.y, font(15, 600, TITLE), theme.deep);
    if (s.time) say(s.time, from - widthOf(verb, font(15, 600, TITLE)) - 10, place.y, font(11), theme.line);
    place.y = write(p.text, from, place.y + 18, 17);
    if (p.note.length) {
      c.fillStyle = theme.heroSoft; c.beginPath(); c.roundRect(EDGE, place.y - 11, from - EDGE, p.note.length * 15 + 8, 7); c.fill();
      place.y = write(p.note, from - 8, place.y + 3, 15) + 9;
    }
    if (p.done.length) place.y = write(p.done, from, place.y, 15);
    place.y += 11;
  }

  if (content.steps.length) {
    if (F.items) open(0); else turnIf(110);
    place.y = heading('הכנה', right(), right() - EDGE, place.y);
    paragraph([plain(content.setup, 12, theme.line, 500)], 16, content.warning && !content.steps.some(s => s.note) ? 0 : 9);
    if (content.warning && !content.steps.some(s => s.note)) paragraph([plain(content.warning, 12, theme.deep, 500)], 16, 9);
    content.steps.forEach(drawStep);
  }
  if (content.notes.length) {
    turnIf(60);
    place.y = heading('הערות', right(), right() - EDGE, place.y + 8);
    for (const note of content.notes) paragraph([plain(note)], 17, 5);
  }

  /* ---------- the bottom of every page ---------- */

  const last = F.tight ? Math.min(F.height, place.y + FOOT + 2) : F.height;
  if (last < F.height) {
    const long = sheets.at(-1)!, short = document.createElement('canvas');
    short.width = long.canvas.width; short.height = Math.round(last * SHARP);
    const s = short.getContext('2d', { alpha: false })!;
    s.drawImage(long.canvas, 0, 0);
    s.scale(SHARP, SHARP);
    s.direction = 'rtl'; s.textAlign = 'right'; s.lineJoin = s.lineCap = 'round';
    long.canvas = short;
  }
  sheets.forEach((sheet, k) => {
    open(k);
    const height = k === sheets.length - 1 ? last : F.height, base = height - FOOT + 14;
    line(EDGE, RIGHT, height - FOOT - 4, theme.heroSoft, 1);
    c.save(); c.beginPath(); c.roundRect(RIGHT - 18, base - 13, 18, 18, 5); c.clip(); c.drawImage(icon, RIGHT - 18, base - 13, 18, 18); c.restore();
    say('המתכון הסודי', RIGHT - 25, base, font(11, 600, TITLE), theme.deep);
    if (sheets.length > 1) { c.textAlign = 'center'; say(F.items ? `עמוד ${k + 1} מתוך ${sheets.length}` : `${k + 1} מתוך ${sheets.length}`, F.items ? F.width / 2 : EDGE + 22, base, font(10), theme.line); c.textAlign = 'right'; }
    if (link) {
      const text = 'לפתוח באפליקציה', width = widthOf(text, font(11, 500));
      say(text, EDGE + width, base, font(11, 500), theme.deep);
      line(EDGE, EDGE + width, base + 3, theme.deep, 0.7);
      sheet.links.push({ x: EDGE - 6, y: base - 16, width: width + 12, height: 26, url: link });
    }
  });

  return sheets;
}

const blobOf = (canvas: HTMLCanvasElement, type = 'image/jpeg') => new Promise<Blob>((done, failed) => canvas.toBlob(b => (b ? done(b) : failed(new Error('no picture'))), type, 0.92));

/** The recipe as the pages of a PDF: in its colours, with its drawing and its measuring cups. */
export async function drawPdf(recipe: Recipe, content: Content, link?: string): Promise<{ file: Blob; preview: Blob; pages: number }> {
  const sheets = await draw(recipe, content, PAPER, link);
  const blobs = await Promise.all(sheets.map(s => blobOf(s.canvas)));
  const pages = await Promise.all(sheets.map(async (s, k) => ({ jpeg: new Uint8Array(await blobs[k]!.arrayBuffer()), width: s.canvas.width, height: s.canvas.height, links: s.links })));
  return { file: pdfOf(pages, content.title), preview: blobs[0]!, pages: pages.length };
}

/** The recipe as pictures that are read on a phone, in the order they are read. */
export async function drawCards(recipe: Recipe, content: Content): Promise<Blob[]> {
  return Promise.all((await draw(recipe, content, { ...CARD, tight: true })).map(s => blobOf(s.canvas)));
}

/** All the cards in one picture, the first on the right, since a computer can copy only one. */
export async function drawPoster(recipe: Recipe, content: Content): Promise<Blob> {
  let sheets = await draw(recipe, content, CARD);
  if (sheets.length === 1) sheets = await draw(recipe, content, { ...CARD, tight: true });
  const cards = sheets.map(s => s.canvas), { width: w, height: h } = cards[0]!;
  const across = cards.length === 4 ? 2 : Math.min(3, cards.length), down = Math.ceil(cards.length / across), gap = cards.length > 1 ? 24 : 0;
  const poster = document.createElement('canvas');
  poster.width = across * w + (across + 1) * gap; poster.height = down * h + (down + 1) * gap;
  const c = poster.getContext('2d', { alpha: false })!;
  c.fillStyle = CATEGORIES[recipe.category].heroSoft; c.fillRect(0, 0, poster.width, poster.height);
  cards.forEach((card, k) => c.drawImage(card, poster.width - ((k % across) + 1) * (w + gap), gap + Math.floor(k / across) * (h + gap)));
  return blobOf(poster, 'image/png');
}
