import { mentions } from '../search';
import { goodOf } from '../shopping';
import { stockIdOf } from '../stock';
import type { Unit } from '../recipe';

/* What to write when a recipe names an ingredient and does not say how much. */

const SEASONING_EN = /^(?:(?:freshly|ground|cracked|kosher|sea|fine|flaky|coarse|table|cooking|black|white) )*(?:salt|pepper|nutmeg)$/i;
const DRY_SPICES = new Set(['salt', 'blackpepper', 'paprika', 'cumin', 'turmeric', 'curry', 'cinnamon', 'chiliflakes', 'oregano', 'thyme', 'rosemary']);
const SPICE = /^(?:אגוז )?מוסקט|^(?:בהרט|הל|ציפורן|סומאק|סומק|קימל|תבלין|פלפל (?:לבן|אנגלי)|אבקת (?:שום|בצל)|שום גבישי|ראס אל)(?![א-ת])/;
const HERBS = new Set(['parsley', 'coriander', 'dill', 'mint', 'basil']);
/** Strewn on top, a spoon of it. */
const STREWN = ['שומשום', 'סומסום', 'זעתר', 'קצח', 'פרג', 'צנוברים', 'עירית'];
const POWDERS = new Set(['icingsugar', 'sugar', 'brownsugar', 'cocoa', 'coconut', 'sesame', 'seeds', 'nuts', 'almonds', 'groundalmonds', 'flour', 'cornflour', 'breadcrumbs']);
/** Bought and used whole, so that one of them is a fair guess. */
const WHOLE = new Set(['onion', 'cucumber', 'pepper', 'hotpepper', 'carrot', 'potato', 'sweetpotato', 'zucchini', 'eggplant', 'cabbage', 'cauliflower', 'broccoli', 'tomato', 'lettuce', 'springonion', 'leek', 'fennel', 'beet', 'lemon', 'apple', 'banana', 'orange', 'eggs', 'bakingpowder']);
const FOR_THE_END = /(?:^|[\s,])(?:ל(?:ה)?(?:הגשה|קישוט|פיזור|עיטור|בזיקה|גלגול|זילוף|ציפוי|זיגוג|גיוון|קימוח|שימון|משיחה|הברשה)|מעל|מלמעלה)(?![א-ת])/;
const TOPS = /^(?:מיץ|קליפת|גרידת|רוטב|סירופ|ציר)(?![א-ת])/;

export interface Guess { amount: number | null; unit: Unit; said?: string }

const isSpice = (name: string) => { const id = stockIdOf(name); return SEASONING_EN.test(name) || SPICE.test(name) || /^פלפל(?=$| שחור| גרוס| טחון)/.test(name) || (id !== null && DRY_SPICES.has(id)); };

/** Whether a list without any amounts is of several ingredients: "מלח, פלפל ומוסקט", "סלרי, כרישה". Not "בצל, קצוץ דק". */
export const areSeveral = (names: string[], comma: boolean) => names.length > 1 && (names.every(isSpice) || (comma && names.every(n => n.split(' ').length < 3 && goodOf(n) && goodOf(n)!.department !== 'other') && new Set(names.map(n => goodOf(n)!.key)).size === names.length));

/** The usual amount of what has none. null where there is no such thing: flour, rice, milk. Then the reader is asked. `onTop`: its part of the recipe is called "להגשה". */
export function guessAmount(name: string, { toTaste = false, little = false, onTop = false } = {}): Guess {
  const id = stockIdOf(name), pinch: Guess = { amount: 1, unit: 'pinch', said: 'קורט' }, spoons = (n: 1 | 2): Guess => ({ amount: n, unit: 'tbsp', said: n === 1 ? 'כף' : '2 כפות' });
  if (isSpice(name)) return pinch;
  // Water up to some height, and a pot full of oil: that depends on the pot.
  if ((/^מים(?![א-ת])/.test(name) && /לכיסוי|לכסות|מעל|ס״מ|גובה/.test(name)) || (/^שמן/.test(name) && /עמוק/.test(name))) return { amount: null, unit: 'piece' };
  if (id === 'oil' || id === 'oliveoil') return spoons(2);
  if (id && HERBS.has(id)) return spoons(2);
  if (id === 'garlic' && !/^ראש/.test(name)) return { amount: 2, unit: 'clove', said: '2 שיניים' };
  if (/^עלי? דפנה/.test(name)) return { amount: 2, unit: 'piece', said: '2' };
  const end = onTop || FOR_THE_END.test(name);
  if (STREWN.some(w => mentions(name, w)) || (end && id && POWDERS.has(id))) return spoons(1);
  // "מים לפי הצורך": nobody has a pinch of water.
  if (toTaste && /^(?:מים|מי|חלב|ציר|מרק|יין|שמנת)(?![א-ת])/.test(name)) return { amount: null, unit: 'piece' };
  if (toTaste) return (id && POWDERS.has(id)) || /^(?:מיץ|רוטב|חומץ|סילאן|דבש|טחינה|קטשופ|מיונז|חרדל|ריבה)(?![א-ת])/.test(name) ? spoons(1) : pinch;
  if (little) return spoons(1);
  if (/^צבעי? מאכל/.test(name)) return pinch;
  if (/^(?:עצם|עוף שלם|ראש|סלרי|כרפס|אבוקדו|קולורבי|שורש)(?![א-ת])/.test(name)) return { amount: 1, unit: 'piece', said: '1' };
  // By its opening: "אבקת מרק בצל" is not an onion.
  if (id && WHOLE.has(id) && !TOPS.test(name) && WHOLE.has(stockIdOf(name.split(/[\s,]+/).slice(0, 2).join(' ')) ?? '')) return /^[א-ת]+(?:ים|ות)(?![א-ת])/.test(name) && !/^תפוחי/.test(name) ? (end ? { amount: 2, unit: 'piece', said: '2' } : { amount: null, unit: 'piece' }) : { amount: 1, unit: 'piece', said: '1' };
  if (/^(?:קליפת|גרידת|גרידה מ|קליפה מ) ?-?(?:ה?לימון|ה?תפוז)/.test(name)) return { amount: 1, unit: 'piece', said: '1' };
  if (/וניל/.test(name)) return { amount: 1, unit: 'tsp', said: 'כפית' };
  return end ? spoons(2) : { amount: null, unit: 'piece' };
}
