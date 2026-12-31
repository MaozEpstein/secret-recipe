import { isolate, scaleIngredient, toFraction } from '../domain/amounts';
import { fitOf, wantedText } from '../domain/adapt/adapt';
import { wasCooked } from '../kitchen/cooked';
import { isMix } from '../domain/mix/mix';
import type { Ingredient, Recipe } from '../domain/recipe';
import { servingsLabel, setupFor } from '../domain/scaling';
import { byDepartment, type Row } from '../domain/shopping';
import { renderStepText, type Segment } from '../domain/stepText';

/** The same three ways in which a recipe is shown in the app. */
export type ExportView = 'items' | 'short' | 'detailed';

export interface ExportItem { ingredient: Ingredient; amount: string; unit: string; name: string; /** "350 גרם", or what a count was rounded from. */ aside: string; value: number }
export interface ExportStep { verb: string; time: string; text: Segment[]; done?: string; note?: string }

/** A recipe as it leaves the app: at the chosen amount, with nothing left to press or to open. */
export interface Content {
  title: string;
  facts: string[];
  /** "הכמויות פי 2", when it is not as written. */
  scaled: string;
  parts: { name: string; items: ExportItem[] }[];
  setup: string;
  /** What to watch for at this amount. */
  warning: string;
  steps: ExportStep[];
  notes: string[];
}

export function contentOf(recipe: Recipe, scale: number, view: ExportView, withNotes = false): Content {
  const { setup, note, time } = setupFor(recipe, scale);
  const detailed = view === 'detailed', fit = fitOf(recipe);
  return {
    title: recipe.title,
    facts: [recipe.kosher, servingsLabel(recipe, scale), recipe.totalTime],
    scaled: scale === 1 ? '' : scale === 0.5 ? 'חצי מהכמות הרגילה' : `הכמויות פי ${isolate(toFraction(scale))}`,
    parts: recipe.parts.map(p => ({
      name: p.name,
      items: p.ingredients.map(ingredient => {
        const s = scaleIngredient(ingredient, scale);
        return { ingredient, amount: s.amount, unit: s.unit, name: s.name, aside: s.roundedFrom ? isolate(`עיגלנו מ-${s.roundedFrom}`) : s.metric, value: s.value };
      }),
    })),
    setup,
    warning: note,
    steps: view === 'items' ? [] : recipe.steps.map(s => ({
      verb: s.verb,
      time: isolate((s.time ?? '').replace('{time}', time)),
      text: renderStepText((detailed && s.detailed) || s.short, recipe, scale),
      ...(detailed && s.doneWhen && { done: s.doneWhen }),
      ...(s.showsScalingNote && note && { note }),
    })),
    notes: [...(fit ? [`מותאם: ${wantedText(fit.base, fit.wanted.picks)}. לפי יחסים מקובלים${wasCooked(recipe.id) ? '' : ', ועוד לא נוסה'}.`] : []), ...(isMix(recipe.id) ? [`אלתור לפי יחסים מקובלים. ${wasCooked(recipe.id) ? 'כ' : 'השילוב לא נוסה, אז כ'}דאי לטעום בדרך.`] : []), ...(withNotes ? (recipe.notes ?? []).map(n => n.text) : [])],
  };
}

/** A star or an underline inside a name would be read by WhatsApp as the end of the bold. */
const plain = (t: string) => t.replace(/[*_~]/g, '').trim();
const bold = (t: string) => `*${plain(t)}*`;

/**
 * WhatsApp on a computer makes a list of lines that begin with "• ", "- " or "1. ", and sets it to the left even in Hebrew.
 * So an item begins with a mark that says right-to-left, and then a square that is not a list to it.
 */
const ITEM = '\u200f▪️ ';

/** A message for WhatsApp, which also reads well anywhere else. */
export function messageOf(c: Content, link?: string): string {
  const block = (...lines: (string | false | undefined)[]) => lines.filter(Boolean).join('\n');
  return [
    block(bold(c.title), c.facts.join(' · '), c.scaled),
    ...c.parts.map((p, k) => block(
      k === 0 && `🛒 ${bold('מצרכים')}${c.parts.length > 1 ? '\n' : ''}`,
      c.parts.length > 1 && bold(p.name),
      ...p.items.map(i => `${ITEM}${isolate(i.amount)}${i.unit && ` ${i.unit}`} ${i.name}${i.aside && ` (${i.aside})`}`),
    )),
    c.steps.length > 0 && block(`🍳 ${bold('הכנה')}`, c.setup, c.warning && !c.steps.some(s => s.note) && c.warning),
    ...c.steps.map((s, k) => block(
      `${bold(`${k + 1}. ${s.verb}`)}${s.time && ` · ${s.time}`}`,
      s.text.map(t => t.text).join(''),
      s.note,
      s.done && `_מוכן כש: ${plain(s.done)}_`,
    )),
    c.notes.length > 0 && block(`📝 ${bold('הערות')}`, ...c.notes.map(n => `${ITEM}${n}`)),
    link && `📖 המתכון באפליקציה, עם כמויות שמשתנות:\n${link}`,
  ].filter(Boolean).join('\n\n');
}

/** What goes with a picture of the recipe, which already says the rest. */
export const captionOf = (c: Content, link?: string) => [bold(c.title), link].filter(Boolean).join('\n');

/** The shopping list as a message: by the departments of the shop, and at the end what is only worth checking at home. */
export function shoppingMessage(buy: Row[], home: Row[], recipes: string[]): string {
  const line = (r: Row) => `${ITEM}${plain(r.name)}${r.amount && `: ${r.amount}`}`;
  return [
    [`🛒 ${bold('רשימת קניות')}`, recipes.length > 0 && `בשביל: ${recipes.map(plain).join(', ')}`].filter(Boolean).join('\n'),
    ...byDepartment(buy).map(d => [bold(d.name), ...d.rows.map(line)].join('\n')),
    home.length > 0 && [bold('לבדוק אם יש בבית'), ...home.map(line)].join('\n'),
  ].filter(Boolean).join('\n\n');
}

export const whatsAppLink = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;

/** The name of the file, without what some systems do not allow in one. */
export const fileName = (title: string, kind = 'pdf') => `${title.replace(/[\\/:*?"<>|]/g, '').trim()}.${kind}`;
