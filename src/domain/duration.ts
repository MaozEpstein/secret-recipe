/** Reads the times that recipes are written with. from: when to check for the first time. to: the latest. In minutes. */
export interface Duration { from: number; to: number }

const WORDS: Array<[RegExp, number]> = [
  [/^רבע שעה$/, 15], [/^(חצי|מחצית ה)\s?שעה$/, 30], [/^שלושת רבעי שעה$/, 45], [/^דקה$/, 1], [/^חצי דקה$/, 0.5],
];
const NUMBER = String.raw`(?:\d+(?:[.,]\d+)?\s?[½¼¾]?|[½¼¾])`;
const PARTS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
const numberOf = (s: string) => Number(s.replace(/\s?[½¼¾]$/, '').replace(',', '.') || 0) + (PARTS[s.at(-1)!] ?? 0);
const MINUTES = String.raw`(?:דק(?:ות|ה|[׳'’])?)`;

/** One time, without a range: "שעה וחצי", "20 דק׳", "שעתיים ו-10 דקות". A bare number is minutes. */
function single(text: string): number | null {
  const t = text.trim();
  for (const [form, minutes] of WORDS) if (form.test(t)) return minutes;
  const plain = t.match(new RegExp(`^(${NUMBER})\\s*${MINUTES}?$`));
  if (plain) return numberOf(plain[1]!);
  const hours = t.match(new RegExp(`^(?:(${NUMBER})\\s*(?:שעות|(?<=[½¼¾]\\s*)שעה)|(שעתיים)|(שעה))(?:\\s+(וחצי|ורבע|ושלושת רבעי)|\\s+ו-?\\s?(\\d+)\\s*${MINUTES})?$`));
  if (!hours) return null;
  const whole = hours[1] ? numberOf(hours[1]) : hours[2] ? 2 : 1;
  const part = hours[4] ? { וחצי: 30, ורבע: 15, 'ושלושת רבעי': 45 }[hours[4]]! : Number(hours[5] ?? 0);
  return whole * 60 + part;
}

/** null when it is not a length of time: "מראש", "לילה". */
export function parseDuration(text: string): Duration | null {
  const clean = text.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/^(כ-|בערך |עד )\s?/, '').trim();
  const sides = clean.split(/\s*[–—]\s*|\s+עד\s+|(?<=[\d½¼¾])\s*-\s*(?=[\d½¼¾])/);
  if (sides.length > 2 || !clean) return null;
  const [from, to] = [single(sides[0]!), single(sides.at(-1)!)];
  if (from === null || to === null || from <= 0) return null;
  // "2–3 שעות": the first number is in hours as well.
  const inHours = sides.length === 2 && new RegExp(`^${NUMBER}$`).test(sides[0]!.trim()) && /שעות/.test(sides[1]!);
  return inHours ? { from: from * 60, to } : { from: Math.min(from, to), to: Math.max(from, to) };
}

/** 75 seconds → "1:15"; 3700 → "1:01:40" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
