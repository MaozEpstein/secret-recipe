import type { CategoryId } from '../theme/categories';
import { toFraction } from './amounts';
import { bookProblems, dishName, versionsOf } from './book';
import { lookOf } from './pantry';
import { readingProblems } from './reading';
import { recipeSchema, type Ingredient, type Recipe, type Unit } from './recipe';
import { parseAmount } from './scaling';
import { mentions } from './search';
import { referencedIds } from './stepText';

/* A recipe as it is typed. Step texts keep their references to ingredients ({flour}) and are shown with labels ([קמח]). */

export interface FormIngredient { id: string; amount: string; unit: Unit; name: string; original?: Ingredient }
export interface FormPart { id: string; name: string; ingredients: FormIngredient[] }
export interface FormStep { id: string; verb: string; time: string; short: string; detailed: string; doneWhen: string }
export interface FormRule { upTo: number; setup: string; time: string; note: string }
export interface Form {
  title: string;
  category: CategoryId | '';
  kosher: Recipe['kosher'] | '';
  servings: string;
  servingsMany: string;
  minutes: string;
  topic: string;
  tags: string;
  parts: FormPart[];
  steps: FormStep[];
  rules: FormRule[];
  /** Where an imported recipe came from. */
  source?: Recipe['source'];
}

export const UNIT_LABELS: Record<Unit, string> = { cup: 'כוס', tbsp: 'כף', tsp: 'כפית', pinch: 'קורט', gram: 'גרם', ml: 'מ״ל', clove: 'שן', piece: 'יחידה' };
export const SERVINGS: Record<string, string> = { מנות: 'מנה אחת', פרוסות: 'פרוסה אחת', עוגיות: 'עוגייה אחת', כוסות: 'כוס אחת', חתיכות: 'חתיכה אחת', יחידות: 'יחידה אחת' };
const DEFAULT_RULE: FormRule = { upTo: 4, setup: 'בוחרים כלי שמתאים לכמות', time: '', note: '' };

/* ---------- numbers and times ---------- */

/** An amount as it is typed and read: "2½", "600", "1.3". */
export function amountText(n: number): string {
  const nearest = parseAmount(toFraction(n));
  return n >= 0.12 && nearest !== null && Math.abs(nearest - n) < 0.02 ? toFraction(n) : String(Math.round(n * 100) / 100);
}

/** 75 → "שעה ורבע" */
export function timeText(minutes: number): string {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (!h) return m === 30 ? 'חצי שעה' : m === 15 ? 'רבע שעה' : m === 1 ? 'דקה' : `${m} דקות`;
  const hours = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
  return hours + (!m ? '' : m === 30 ? ' וחצי' : m === 15 ? ' ורבע' : ` ו-${m} דקות`);
}

/* ---------- labels ---------- */

const TIME_LABEL = 'זמן הבישול';
const cleanLabel = (s: string) => s.replace(/[[\]|:{}]/g, '').trim();

/** What each ingredient is called inside the brackets. Two with one name are numbered. */
export function labelsOf(form: Pick<Form, 'parts'>): Map<string, string> {
  const labels = new Map<string, string>();
  const taken = new Set<string>([TIME_LABEL]);
  for (const i of form.parts.flatMap(p => p.ingredients)) {
    const base = cleanLabel((i.name === i.original?.name && i.original.short) || i.name) || 'מצרך';
    let label = base;
    for (let n = 2; taken.has(label); n++) label = `${base} ${n}`;
    taken.add(label);
    labels.set(i.id, label);
  }
  return labels;
}

/** "{flour} ו-{zest?מלימון אחד|מ-# לימונים}" → "[קמח] ו-[גרידה: מלימון אחד | מ-# לימונים]" */
export function toLabels(text: string, labels: Map<string, string>): string {
  return text.replace(/\{([a-z][a-z0-9-]*)(?::(amount)|\?([^|{}]*)\|([^{}]*))?\}/g, (all, id: string, amount, one, many) => {
    if (id === 'time') return `[${TIME_LABEL}]`;
    const label = labels.get(id);
    if (!label) return all;
    return amount ? `[${label}: כמות]` : one === undefined ? `[${label}]` : `[${label}: ${one} | ${many}]`;
  });
}

/** The way back. Brackets with an unknown name stay as they were typed. */
export function fromLabels(text: string, labels: Map<string, string>): string {
  const ids = new Map([...labels].map(([id, label]) => [label, id]));
  return text.replace(/[{}]/g, '').replace(/\[([^[\]]*)\]/g, (all, inside: string) => {
    if (inside === TIME_LABEL) return '{time}';
    const at = inside.indexOf(': ');
    const id = ids.get(at < 0 ? inside : inside.slice(0, at));
    if (!id) return all;
    if (at < 0) return `{${id}}`;
    const rest = inside.slice(at + 2);
    if (rest === 'כמות') return `{${id}:amount}`;
    const forms = rest.split(' | ');
    return forms.length === 2 ? `{${id}?${forms[0]}|${forms[1]}}` : all;
  });
}

/** One character was erased inside a label: the whole label goes, as if it were a single character. */
export function eraseWholeLabel(before: string, after: string, caret: number): { text: string; caret: number } {
  if (before.length - after.length === 1)
    for (const m of before.matchAll(/\[[^[\]]*\]/g))
      if (m.index <= caret && caret < m.index + m[0].length && before.slice(0, caret) + before.slice(caret + 1) === after)
        return { text: before.slice(0, m.index) + before.slice(m.index + m[0].length), caret: m.index };
  return { text: after, caret };
}

/** Puts an ingredient's label into a text: in place of its name when that is already written, or else at the caret. */
export function insertLabel(text: string, caret: number, label: string): { text: string; caret: number } {
  const chip = `[${label}]`;
  const outside = text.replace(/\[[^[\]]*\]/g, m => '\0'.repeat(m.length));
  const name = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const written = new RegExp(`(?<![\\p{L}\\p{N}])(?:(ה|ו|ב|ל|מ|ש|וה|וב|ול|ומ)-?)?${name}(?![\\p{L}\\p{N}])`, 'u').exec(outside);
  if (written) {
    const joint = written[1] && written[1] !== 'ה' ? `${written[1].replace('ה', '')}-` : '';
    const at = written.index;
    return { text: text.slice(0, at) + joint + chip + text.slice(at + written[0].length), caret: at + joint.length + chip.length };
  }
  const before = text.slice(0, caret), after = text.slice(caret);
  const gap = before && !/[\s\-(+]$/.test(before) ? ' ' : '';
  return { text: before + gap + chip + after, caret: caret + gap.length + chip.length };
}

/* ---------- opening ---------- */

const unique = (prefix: string, taken: Iterable<string>) => { const used = new Set(taken); let n = 1; while (used.has(`${prefix}${n}`)) n++; return `${prefix}${n}`; };

export function newIngredient(form: Pick<Form, 'parts'>): FormIngredient {
  return { id: unique('i', form.parts.flatMap(p => p.ingredients.map(i => i.id))), amount: '', unit: 'cup', name: '' };
}
export const newPart = (form: Pick<Form, 'parts'>): FormPart => ({ id: unique('p', form.parts.map(p => p.id)), name: '', ingredients: [newIngredient(form)] });
export const newStep = (form: Pick<Form, 'steps'>): FormStep => ({ id: unique('s', form.steps.map(s => s.id)), verb: '', time: '', short: '', detailed: '', doneWhen: '' });

export function emptyForm(category: CategoryId | '' = ''): Form {
  const parts: FormPart[] = [{ id: 'p1', name: 'מצרכים', ingredients: [] }];
  for (let k = 0; k < 3; k++) parts[0]!.ingredients.push(newIngredient({ parts }));
  return { title: '', category, kosher: '', servings: '4', servingsMany: 'מנות', minutes: '', topic: '', tags: '', parts, steps: [newStep({ steps: [] })], rules: [{ ...DEFAULT_RULE }] };
}

export const toForm = (r: Recipe): Form => ({
  title: r.title, category: r.category, kosher: r.kosher,
  servings: amountText(r.servings.amount), servingsMany: r.servings.many, minutes: String(r.totalMinutes),
  topic: r.topic ?? '', tags: r.tags.join(', '),
  parts: r.parts.map((p, k) => ({ id: `p${k + 1}`, name: p.name, ingredients: p.ingredients.map(i => ({ id: i.id, amount: amountText(i.amount), unit: i.unit, name: i.name, original: i })) })),
  steps: r.steps.map(s => ({ id: s.id, verb: s.verb, time: s.time ?? '', short: s.short, detailed: s.detailed ?? '', doneWhen: s.doneWhen ?? '' })),
  rules: r.scaling.map(s => ({ upTo: s.upTo, setup: s.setup, time: s.time, note: s.note ?? '' })),
});

/** Removes an ingredient. Where a step referred to it, its name stays as plain words. */
export function dropIngredient(form: Form, id: string): Form {
  const label = labelsOf(form).get(id) ?? '';
  const plain = (t: string) => t.replace(new RegExp(`\\{${id}(?::amount|\\?[^{}]*)?\\}`, 'g'), label);
  return {
    ...form,
    parts: form.parts.map(p => ({ ...p, ingredients: p.ingredients.filter(i => i.id !== id) })),
    steps: form.steps.map(s => ({ ...s, short: plain(s.short), detailed: plain(s.detailed) })),
  };
}

/* ---------- saving ---------- */

export interface Problem {
  /** The field it is about, as in the form's own ids: "title", "amount:i2", "short:s1". */
  field: string;
  text: string;
}

export interface Built {
  /** null while something must still be fixed. */
  recipe: Recipe | null;
  errors: Problem[];
  /** Not an obstacle: what keeps the recipe a draft. */
  missing: string[];
  /** An imported recipe for a dish that is already in the book joins it, as another version. */
  beside?: Recipe;
}

export interface Target {
  id: string;
  /** The recipe being edited, or the one a new version is made from. */
  original: Recipe | null;
  /** Set when it is saved as a new version beside the original. */
  versionLabel?: string;
  /** All recipes of the book, to keep versions of one dish together. */
  book: Recipe[];
}

const tidy = (s: string) => s.replace(/(?<=[א-ת])['’‘`´]/g, '׳').replace(/[{}|#]/g, ' ').replace(/\s+/g, ' ').trim();
/** Step texts keep their references, which may hold | and #. */
const tidyStep = (s: string) => s.split(/(\{[^{}]*\})/).map((t, k) => (k % 2 ? t : t.replace(/[|#{}]/g, ' '))).join('').replace(/\s+/g, ' ').trim();

/** What is known about a recipe by its origin holds as long as it is made of mostly the same things. */
const stillIt = (r: Recipe, form: Form) => { const was = r.parts.flatMap(p => p.ingredients), now = new Set(form.parts.flatMap(p => p.ingredients.map(i => i.id))); return r.category === form.category && was.filter(i => now.has(i.id)).length >= was.length / 2; };

/** A number, or the word for one: "חצי". */
const amountOf = (s: string) => parseAmount(s) ?? AMOUNT_WORDS[tidy(s)] ?? null;
const AMOUNT_WORDS: Record<string, number | undefined> = { חצי: 1 / 2, רבע: 1 / 4, שליש: 1 / 3, 'שני שליש': 2 / 3, 'שלושת רבעי': 3 / 4, אחד: 1, אחת: 1, 'אחד וחצי': 1.5, 'אחת וחצי': 1.5, שניים: 2, שתיים: 2, שני: 2, שתי: 2, שלוש: 3, שלושה: 3 };

export function buildRecipe(form: Form, { id, original, versionLabel, book }: Target): Built {
  const errors: Problem[] = [];
  const fail = (field: string, text: string) => { errors.push({ field, text }); };
  const labels = labelsOf(form);

  const title = tidy(form.title);
  if (!title) fail('title', 'חסר שם למתכון');
  if (!form.category) fail('category', 'לא נבחרה קטגוריה');
  if (!form.kosher) fail('kosher', 'לא נבחר בשרי, חלבי או פרווה');
  const servings = parseAmount(form.servings);
  if (!servings) fail('servings', 'כמה יוצא? צריך מספר, למשל 4');
  const minutes = Math.round(Number(form.minutes));
  if (!(minutes > 0 && minutes < 100_000)) fail('minutes', 'כמה זמן לוקח? צריך מספר דקות');

  const parts = form.parts.map(p => ({ ...p, ingredients: p.ingredients.filter(i => i.name.trim() || i.amount.trim()) })).filter(p => p.ingredients.length);
  if (!parts.length) fail(`name:${form.parts[0]?.ingredients[0]?.id ?? ''}`, 'צריך לפחות מצרך אחד');
  const ingredientsOf = (p: FormPart) => p.ingredients.map((i): Ingredient => {
    const name = tidy(i.name), was = i.original;
    const amount = was && amountText(was.amount) === i.amount.trim() ? was.amount : amountOf(i.amount);
    if (!name) fail(`name:${i.id}`, 'חסר שם של מצרך');
    if (!amount) fail(`amount:${i.id}`, /טעם|קצת|מעט/.test(i.amount) ? `${name || 'מצרך'}: במקום ״${tidy(i.amount)}״ כותבים 1, ובוחרים קורט` : /\d\s*[-–]\s*\d/.test(i.amount) ? `${name || 'מצרך'}: צריך מספר אחד, כדי שאפשר יהיה להכפיל אותו` : `${name || 'מצרך'}: חסרה כמות, למשל 2 או ½`);
    if (was && was.name === name && was.unit === i.unit) return { ...was, amount: amount ?? 1 };
    return { id: i.id, name, amount: amount ?? 1, unit: i.unit, ...lookOf(name, i.unit, amount ?? 1) };
  });

  const steps = form.steps.filter(s => s.verb.trim() || s.short.trim() || s.detailed.trim());
  if (!steps.length) fail(`short:${form.steps[0]?.id ?? ''}`, 'צריך לפחות שלב הכנה אחד');
  const builtSteps = steps.map((s, k) => {
    const where = `שלב ${k + 1}`;
    const verb = tidy(s.verb), short = tidyStep(s.short);
    if (!verb) fail(`verb:${s.id}`, `${where}: חסרה מילה שפותחת, למשל ״מערבבים״`);
    if (!short) fail(`short:${s.id}`, `${where}: חסר מה עושים`);
    for (const [field, text] of [['short', s.short], ['detailed', s.detailed]] as const) {
      const unknown = text.match(/\[[^[\]]*\]?/);
      if (unknown) fail(`${field}:${s.id}`, `${where}: אין מצרך בשם ${unknown[0]}`);
    }
    const was = original?.steps.find(o => o.id === s.id);
    const time = tidyStep(s.time), detailed = tidyStep(s.detailed), doneWhen = tidy(s.doneWhen);
    return { id: s.id, verb, ...(time && { time }), short, ...(detailed && { detailed }), ...(doneWhen && { doneWhen }), ...(was?.showsScalingNote && { showsScalingNote: true }) };
  });

  const usesTime = builtSteps.some(s => [s.time, s.short, s.detailed].some(t => t?.includes('{time}')));
  form.rules.forEach((r, k) => {
    if (!r.setup.trim()) fail(`setup:${k}`, 'חסר באיזה כלי מכינים');
    if (usesTime && !r.time.trim()) fail(`time:${k}`, 'חסר זמן הבישול. הוא מופיע באחד השלבים');
  });
  const rule = (s: string) => s.replace(/\{n\}/g, '\0').replace(/[{}|#]/g, ' ').replace(/\0/g, '{n}').replace(/\s+/g, ' ').trim();

  const siblings = original && !versionLabel ? versionsOf(original, book).filter(r => r.id !== original.id) : [];
  if (siblings.length && form.category && form.category !== original!.category) fail('category', 'למתכון יש עוד גרסאות. כדי שיישארו יחד, הקטגוריה לא משתנה כאן');
  const label = versionLabel === undefined ? undefined : tidy(versionLabel);
  if (label === '') fail('version', 'חסר שם לגרסה');

  // Another recipe for a dish that is already here, from somewhere else, is one more version of it.
  const twinOf = form.source && !original ? book.find(r => r.id !== id && dishName(r) === title) : undefined;
  if (twinOf && form.category && form.category !== twinOf.category) fail('category', `כבר יש ״${title}״ בקטגוריה אחרת. צריך לבחור את אותה קטגוריה, או שם אחר`);
  if (twinOf && versionsOf(twinOf, book).some(r => r.source.label === form.source!.label)) fail('source', `כבר יש ״${title}״ מהמקור ״${form.source!.label}״. צריך שם אחר למקור`);

  // What the form does not show is carried over from the original.
  const { isSample: _sample, draft: _draft, notes, ...kept } = original ?? ({} as Partial<Recipe>);
  const dish = versionLabel !== undefined && original ? dishName(original) : siblings.length ? dishName(original!) : original?.dish;
  const topic = twinOf ? twinOf.topic : siblings.length ? original!.topic : tidy(form.topic) || undefined;
  const many = tidy(form.servingsMany) || 'מנות';
  const base = {
    ...kept, root: original && stillIt(original, form) ? original.root : undefined, id, title, category: form.category, topic, dish: dish === title && !original?.dish ? undefined : dish, kosher: form.kosher,
    tags: [...new Set(form.tags.split(',').map(tidy).filter(Boolean))],
    servings: original && original.servings.many === many ? { ...original.servings, amount: servings } : { amount: servings, one: SERVINGS[many] ?? `1 ${many}`, many },
    totalTime: original?.totalMinutes === minutes ? original.totalTime : timeText(minutes), totalMinutes: minutes,
    source: label !== undefined ? { kind: 'own', label, story: original ? `גרסה שלי, לפי ״${original.title}״.` : undefined } : original?.source ?? (form.source && { ...form.source, label: tidy(form.source.label) || 'שלי' }) ?? { kind: 'own', label: 'שלי' },
    ...(original?.isSample && versionLabel === undefined && { isSample: true }),
    ...(notes?.length && versionLabel === undefined && { notes }),
    parts: parts.map(p => ({ name: tidy(p.name) || 'מצרכים', ingredients: ingredientsOf(p) })),
    steps: builtSteps,
    scaling: form.rules.map(r => ({ upTo: r.upTo, setup: rule(r.setup), time: rule(r.time) || timeText(minutes || 1), ...(r.note.trim() && { note: rule(r.note) }) })),
  };
  if (errors.length) return { recipe: null, errors, missing: [] };

  const missing: string[] = [];
  builtSteps.forEach((s, k) => {
    if (!s.detailed) missing.push(`שלב ${k + 1}: חסר נוסח מפורט`);
    else {
      const [a, b] = [new Set(referencedIds(s.short)), new Set(referencedIds(s.detailed))];
      const only = [...a].filter(x => !b.has(x)).map(x => `${labels.get(x)} רק בקצר`).concat([...b].filter(x => !a.has(x)).map(x => `${labels.get(x)} רק במפורט`));
      if (only.length) missing.push(`שלב ${k + 1}: ${only.join(', ')}`);
    }
    if (!s.doneWhen) missing.push(`שלב ${k + 1}: חסר ״מוכן כש״`);
  });
  const used = new Set(builtSteps.flatMap(s => referencedIds(s.short + (s.detailed ?? ''))));
  for (const i of parts.flatMap(p => p.ingredients)) if (!used.has(i.id)) missing.push(`${labels.get(i.id)}: הכמות לא מופיעה באף שלב`);

  const clean = JSON.parse(JSON.stringify(missing.length ? { ...base, draft: true } : base)) as unknown;
  const parsed = recipeSchema.safeParse(clean);
  if (!parsed.success) return { recipe: null, errors: [{ field: '', text: `משהו במתכון לא תקין: ${parsed.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}` }], missing };

  const others = book.filter(r => r.id !== id);
  if (label !== undefined && others.some(r => r.category === parsed.data.category && dishName(r) === dishName(parsed.data) && r.source.label === label))
    return { recipe: null, errors: [{ field: 'version', text: `כבר יש גרסה בשם ״${label}״. צריך שם אחר` }], missing };
  const twin = versionLabel === undefined && !twinOf && others.find(r => dishName(r) === dishName(parsed.data) && !siblings.includes(r));
  if (twin)
    return { recipe: null, errors: [{ field: 'title', text: `כבר יש מתכון בשם ״${dishName(twin)}״. אפשר לפתוח אותו ולשמור כגרסה חדשה, או לבחור שם אחר` }], missing };
  const clash = [...bookProblems([...others, parsed.data]), ...readingProblems(parsed.data)];
  if (clash.length) return { recipe: null, errors: [{ field: '', text: `אי אפשר לשמור כך: ${clash.join('; ')}` }], missing };
  return { recipe: parsed.data, errors: [], missing, ...(twinOf && { beside: twinOf }) };
}

/** Ingredients whose name is written in the text but not yet as a label, so that its amount can be linked. */
export const unlinked = (text: string, labels: Map<string, string>): string[] => {
  const outside = text.replace(/\{[^{}]*\}|\[[^[\]]*\]/g, ' ');
  return [...labels].filter(([id, label]) => !referencedIds(text).includes(id) && mentions(outside, label)).map(([id]) => id);
};
