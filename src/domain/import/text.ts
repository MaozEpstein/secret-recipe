import { parseDuration } from '../duration';
import type { Found } from './found';
import { opensWithQuantity, readIngredient, standsAlone, takeQuantity } from './ingredient';
import { stockIdOf } from '../stock';
import { taskOf, tidyText, verbOf } from './words';

/* Reads a recipe out of plain text: the words under a photo, a message, or what a page says. */

const ITEMS = /^(?:ה?(?:מצרכים|מרכיבים|חומרים|רכיבים)(?![א-ת])|מה צריך|ingredients\b)/i;
const STEPS = /^(?:אופן ה?(?:הכנה|עשייה)|ה?הכנה(?![א-ת])|הוראות|דרך ה?הכנה|שלבי ה?הכנה|איך (?:מכינים|עושים)|ה?שלבים(?![א-ת])|method\b|instructions\b|directions\b|preparation\b)/i;
const DONE = /^(?:הערות|טיפים?(?![א-ת])|שאלות|לחץ|לחצו|תגובות|בתי?אבון|אולי יעניין|המתכון הבא|המתכונים הקודמים|עוד מתכונים|הניוזלטר|notes?\b|tips?\b|enjoy\b|related\b)/i;
const SOCIAL = /עקבו|תייגו|תתייגו|שמרו את|שתפו|לינק ב|קישור ב|follow|link in bio|save this/i;
const TIME_LINE = /^(ה?זמן|משך|סה״כ|total|prep|cook)[^:0-9]*:?\s*(.+)$/i;
const SERVINGS = String.raw`מנות|סועדים|אנשים|פרוסות|עוגיות|חתיכות|יחידות|כוסות|קציצות|פנקייקים|מאפינס|לחמניות|כדורים|servings|people`;
const SERVES = new RegExp(String.raw`(\d+(?:\s*[-–]\s*\d+)?)\s+(${SERVINGS})`, 'i');

const DURATION = String.raw`(?:כ\s?-?\s?)?(?:\d+(?:[.,]\d+)?(?:\s*(?:-|–|עד)\s*\d+(?:[.,]\d+)?)?\s*(?:דקות|דק׳|דקה|שעות|שעה|minutes|minute|mins|min|hours|hour|hrs|hr)|שלושת רבעי שעה|חצי שעה|רבע שעה|שעתיים(?: ו(?:חצי|רבע))?|שעה(?: ו(?:חצי|רבע))?)`;

/** Every length of time in a text, written as this book writes it, in minutes. */
export function durationsIn(text: string): Array<{ said: string; from: number; to: number }> {
  return [...text.replace(/\([^()]*\)/g, ' ').matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:ל-?|ב-?|ה-?|מ-?)?(${DURATION})(?![\\p{L}\\p{N}])`, 'giu'))].flatMap(m => {
    const said = m[1]!.replace(/^כ\s?-?\s?/, '').replace(/\s*(?:-|–|עד)\s*(?=\d)/, '–').replace(/\s*(?:minutes?|mins?)$/i, ' דקות').replace(/\s*(?:hours?|hrs?)$/i, ' שעות').replace(/דק׳$/, 'דקות').replace(/^1 שעות$/, 'שעה');
    const d = parseDuration(said);
    return d ? [{ said, ...d }] : [];
  });
}

/** The parts of a time that a page states: "20 דקות הכנה + שעה אפייה". */
const minutesIn = (text: string) => { const all = durationsIn(text); return all.length ? all.reduce((n, d) => n + d.to, 0) : null; };

interface Line { text: string; numbered: boolean; bullet: boolean }

function linesOf(text: string): Line[] {
  return text.split(/\r?\n/).flatMap(raw => {
    // A line of tags, or of names to follow, says nothing about the dish.
    const plain = tidyText(raw).replace(/(?<!\S)#\S+/g, ' ').replace(/(?!\d)\p{Extended_Pictographic}[\ufe0f\u200d\p{Emoji_Modifier}]*/gu, ' ').replace(/[*_~]{1,2}(?=\S)|(?<=\S)[*_~]{1,2}/g, '').replace(/\[[^\]]*\]/g, ' ').replace(/ {2,}/g, ' ').trim();
    const bullet = /^[-–•·▪◾◽■□☐✔✓✅☑>○●]\s*/.test(plain);
    const bare = plain.replace(/^[-–•·▪◾◽■□☐✔✓✅☑>○●\s]+/, '');
    const number = /^(?:שלב\s+)?\d{1,2}\s?[.)](?!\d)\s*(?=\S)|^שלב\s+\d{1,2}\s*[:–-]\s*/.exec(bare);
    const line = number ? bare.slice(number[0].length) : bare;
    return /[\p{L}\p{N}]/u.test(line) ? [{ text: line, numbered: Boolean(number), bullet }] : [];
  });
}

const isHeading = (l: Line, kind: RegExp) => kind.test(l.text) && (l.text.length < 60 || /^[^:]{0,40}:/.test(l.text));
/** What follows the colon of a heading that has its list in the same line. */
const afterColon = (text: string) => { const at = text.indexOf(':'); return at < 0 ? '' : text.slice(at + 1).trim(); };

/** Splits "2 ביצים, כוס סוכר (200 גרם), מלח" but keeps "בצל, קצוץ דק" together. */
function splitItems(text: string): string[] {
  const out: string[] = [];
  for (const piece of text.split(/[,;]\s+(?![^(]*\))/).map(s => s.trim()).filter(Boolean)) {
    if (!out.length || opensWithQuantity(piece) || standsAlone(piece)) out.push(piece);
    else out[out.length - 1] += `, ${piece}`;
  }
  return out;
}

/** The first word that tells the cook what to do, within the opening of a line. */
export const opensWithVerb = (text: string) => { const w = text.split(/\s+/); return w.slice(0, 2).some(x => verbOf(x)) || Boolean(taskOf(w[0] ?? '')); };
const ordersIn = (text: string, words = Infinity) => text.split(/\s+/).slice(0, words).filter(w => verbOf(w)).length;

/** "מתכון לשקשוקה - כך תכינו את השקשוקה | mako" → "שקשוקה" */
export function cleanTitle(raw: string): string {
  let t = tidyText(raw).replace(/#\S+/g, '').replace(/\p{Extended_Pictographic}\ufe0f?/gu, '').split(/\s[|»]\s/)[0]!.trim();
  const [first, ...rest] = t.split(/\s[-–]\s/);
  // The name of the site.
  if (rest.length && rest.at(-1)!.length <= 12 && t.length > 25) { rest.pop(); t = [first, ...rest].join(' - '); }
  if (rest.length && (/^מתכון/.test(t) || rest.join('').length > 24)) t = first!;
  t = t.replace(/^מתכון (?:של |ל)?-?(?=[א-ת]{3})/, '').replace(/[.!:,\s]+$/, '').trim();
  return t.length <= 70 ? t : `${t.slice(0, 70).replace(/\s+\S*$/, '')}`;
}

/** null when there is no list of ingredients in it. From a page also come advertisements and comments, so there it is stricter. */
export function readText(text: string, title = '', page = false): Found | null {
  const lines = linesOf(text);
  const found: Found = { title: cleanTitle(title), servings: '', minutes: null, parts: [], steps: [] };
  let mode: 'top' | 'items' | 'steps' | 'done' = 'top';
  let name = '', whole = false, idle = 0;
  const prelude: string[] = [];
  const part = (n: string) => {
    name = n.replace(/\([^)]*\)/g, '').replace(/[:\s]+$/, '').trim();
    if (/^ל(?:תבנית|סיר|מחבת)(?![א-ת])/.test(name)) { found.pan = name.slice(1); name = ''; }
    found.parts.push({ name, lines: [] });
  };
  const item = (...many: string[]) => {
    if (!found.parts.length) part(name);
    found.parts.at(-1)!.lines.push(...many.filter(m => !page || opensWithQuantity(m) || (stockIdOf(m) && m.split(' ').length < 8) || readIngredient(m).some(i => i.amount)));
  };
  const step = (t: string) => {
    // Remarks belong to what was said before them.
    const told = ordersIn(t, 14) > 0 || opensWithVerb(t) || /^[a-z]/i.test(t);
    if (told) { found.steps.push(t); idle = 0; return; }
    if (page) { if (++idle >= 2 && found.steps.length > 1) mode = 'done'; return; }
    if (found.steps.length) found.steps[found.steps.length - 1] += ` ${t}`; else found.steps.push(t);
  };
  const facts = (l: Line): boolean => {
    const time = TIME_LINE.exec(l.text), minutes = time && l.text.length < 80 ? minutesIn(time[2]!) : null;
    if (minutes) {
      const all = /סה״כ|כולל|total/i.test(l.text);
      if (!whole) found.minutes = all ? minutes : (found.minutes ?? 0) + minutes;
      whole ||= all;
    }
    const serves = SERVES.exec(l.text) ?? /^(?:כמות|מספר ה?מנות|מנות)\s*:?\s*(\d+(?:\s*[-–]\s*\d+)?)/.exec(l.text);
    if (serves && !found.servings && !opensWithVerb(l.text)) { found.servings = `${serves[1]} ${serves[2] ?? 'מנות'}`; return true; }
    return Boolean(minutes);
  };

  for (const [k, l] of lines.entries()) {
    const t = l.text;
    if (page && (/\d{1,2}[./]\d{1,2}[./]\d{2}/.test(t) || /\?$|^(?:כך|ככה|איך|למה|האם|יכול לעניין)(?![א-ת])/.test(t)) && !isHeading(l, STEPS)) continue;
    if (SOCIAL.test(t) && !opensWithQuantity(t) && !(mode === 'steps' && opensWithVerb(t))) continue;
    if (mode === 'done') { if (found.steps.length || !isHeading(l, STEPS)) continue; }
    if (isHeading(l, ITEMS) && mode !== 'steps') {
      const rest = afterColon(t);
      const label = t.replace(ITEMS, '').replace(/:.*$/, '').trim();
      facts({ ...l, text: label });
      if (mode === 'top' && found.parts.length) { found.parts = []; }
      part(/^ל[א-ת]/.test(label) && !SERVES.test(label) ? label : '');
      if (rest) item(...splitItems(rest));
      mode = 'items';
      continue;
    }
    if (isHeading(l, STEPS) && (mode !== 'steps' || !found.steps.length)) {
      const rest = afterColon(t);
      // "הכנה: 20 דקות" is a time, and "הכנה: מערבבים…" is the first step.
      if (rest && rest.length < 25 && minutesIn(rest)) { found.minutes = (found.minutes ?? 0) + minutesIn(rest)!; continue; }
      mode = 'steps';
      if (rest) step(rest);
      continue;
    }
    if (mode === 'top') {
      if (facts(l)) continue;
      const next = lines[k + 1];
      if (opensWithQuantity(t) && t.length < 70 && next && (opensWithQuantity(next.text) || readIngredient(next.text).some(i => i.check))) { mode = 'items'; if (prelude.at(-1)?.endsWith(':')) name = prelude.at(-1)!.slice(0, -1); item(t); continue; }
      if (!found.title && /\p{L}{2}/u.test(t) && !t.endsWith(':')) found.title = cleanTitle(t.split(/(?<=[.!?])\s/)[0]!);
      prelude.push(t);
      continue;
    }
    if (mode === 'items') {
      const quantity = opensWithQuantity(t), inline = /^([^:\d]{2,30}):\s*(.*\d.*)$/.exec(t);
      if (DONE.test(t) && !quantity) { mode = 'done'; continue; }
      if (!quantity && (((l.numbered || t.length > 25) && opensWithVerb(t)) || (t.length > 45 && ordersIn(t) > 1))) { mode = 'steps'; step(t); continue; }
      if (!quantity && (t.endsWith(':') || (/^ל[א-ת]/.test(t) && !l.bullet && t.split(' ').length <= 3 && !/ה?הגשה|טיגון/.test(t)))) { facts(l); if (found.parts.at(-1)?.lines.length === 0) found.parts.pop(); part(SERVES.test(t) ? '' : t); continue; }
      if (inline && takeQuantity(inline[2]!) && !/^\d/.test(t) && (inline[2]!.includes(',') || !takeQuantity(inline[2]!)!.rest === false)) { part(inline[1]!); item(...splitItems(inline[2]!)); continue; }
      // A long remark in the middle of the list.
      if (!quantity && t.length > 60 && !/\d/.test(t)) continue;
      item(...(t.length > 80 && /[,;]/.test(t) ? splitItems(t) : [t]));
      continue;
    }
    if (mode === 'steps') {
      if (found.steps.length && DONE.test(t)) { mode = 'done'; continue; }
      const wish = t.search(/בתי?אבון/);
      if (wish > 0) { step(t.slice(0, wish).replace(/[\s,–-]+$/, '')); mode = 'done'; continue; }
      if (t.endsWith(':') && t.length < 40 && !opensWithVerb(t)) continue;
      if (facts(l) && !opensWithVerb(t) && t.length < 30) continue;
      step(t);
    }
  }
  found.parts = found.parts.filter(p => p.lines.length);
  found.steps = found.steps.length === 1 ? splitSteps(found.steps[0]!) : found.steps;
  return found.parts.reduce((n, p) => n + p.lines.length, 0) >= 2 ? found : null;
}

/** A whole method in one paragraph: by its own numbers, or else sentence by sentence. */
export function splitSteps(text: string): string[] {
  const t = tidyText(text).replace(/\[[^\]]*\]/g, ' ').replace(STEPS, '').replace(/^[\s:.–-]+/, '');
  const numbered = t.split(/(?:^|\s)\d{1,2}[.)]\s+(?=\D)/).map(s => s.trim()).filter(Boolean);
  if (numbered.length > 2) return numbered;
  if (t.length < 60) return [t.replace(/^\d{1,2}[.)]\s+/, '')].filter(Boolean);
  const out: string[] = [];
  for (const s of t.split(/(?<=[.!?])\s*(?=[^\d\s.)])/).map(x => x.trim()).filter(Boolean)) {
    if (out.length && (!s.split(/\s+/).slice(0, 5).some(w => verbOf(w)) || out.at(-1)!.length < 12)) out[out.length - 1] += ` ${s}`;
    else out.push(s);
  }
  return out;
}
