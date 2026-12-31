import type { Ingredient } from '../recipe';
import { ing, step, type Option, type Picks } from './kit';

/* What several templates have in common: the main thing, cheeses, grains and herbs. */

export const first = (p: Picks, slot: string) => p[slot]?.[0];
export const NO_PINK = 'אין ורוד במרכז (במדחום: 74°)';
/** Whoever opens the fridge does not always know since when it is there. */
export const KEPT = ' משתמשים רק במה שנכנס למקרר תוך שעתיים, ונשמר שם יומיים לכל היותר.';

export const RAW: Record<string, () => Ingredient> = {
  chickenbreast: () => ing('main', 'חזה עוף ברצועות', 500, 'gram', { short: 'חזה עוף' }),
  ground: () => ing('main', 'בשר טחון', 400, 'gram'),
  tuna: () => ing('main', 'טונה מסוננת', 280, 'gram'),
  chickpeas: () => ing('main', 'גרגרי חומוס מבושלים', 2, 'cup'),
  tofu: () => ing('main', 'טופו קשה בקוביות', 400, 'gram', { short: 'טופו' }),
  salmon: () => ing('main', 'סלמון בקוביות', 400, 'gram', { short: 'סלמון' }),
  lentils: () => ing('main', 'עדשים ירוקות או שחורות', 1, 'cup', { short: 'עדשים' }),
  eggs: () => ing('main', 'ביצים', 4, 'piece', { singular: 'ביצה' }),
  leftchicken: () => ing('main', 'עוף מבושל מאתמול, קרוע לחתיכות', 350, 'gram', { short: 'עוף מאתמול' }),
};
/** Fish and milk are allowed together, but many do not eat them so. Therefore it takes a person to put them together. */
export const FISHES = ['tuna', 'salmon', 'fish'];
export const MAIN: Record<string, { title: string; the: string }> = {
  chickenbreast: { title: 'עוף', the: 'העוף' }, chickenparts: { title: 'עוף', the: 'העוף' }, ground: { title: 'בשר', the: 'הבשר' }, tuna: { title: 'טונה', the: 'הטונה' },
  chickpeas: { title: 'חומוס', the: 'החומוס' }, tofu: { title: 'טופו', the: 'הטופו' }, eggs: { title: 'ביצים', the: 'הביצים' }, feta: { title: 'בולגרית', the: 'הבולגרית' }, fish: { title: 'דג', the: 'הדג' }, salmon: { title: 'סלמון', the: 'הסלמון' }, lentils: { title: 'עדשים', the: 'העדשים' }, leftchicken: { title: 'עוף', the: 'העוף' },
};
export const O: Record<string, Option> = {
  chickenbreast: { id: 'chickenbreast', name: 'חזה עוף', kosher: 'בשרי' }, chickenparts: { id: 'chickenparts', name: 'שוקי עוף', kosher: 'בשרי' }, ground: { id: 'ground', name: 'בשר טחון', kosher: 'בשרי' },
  tuna: { id: 'tuna', name: 'טונה' }, chickpeas: { id: 'chickpeas', name: 'חומוס' }, tofu: { id: 'tofu', name: 'טופו' }, eggs: { id: 'eggs', name: 'ביצים' },
  leftchicken: { id: 'leftchicken', name: 'עוף מאתמול', kosher: 'בשרי', left: true },
};
export const PLAIN: Option = { id: 'plain', name: 'מלח ופלפל', needs: ['blackpepper'], plain: true };
export const pepper = (tsp: number) => ing('blackpepper', 'פלפל שחור', tsp, 'tsp');
export const dairy = (id: string, name: string): Option => ({ id, name, kosher: 'חלבי', shy: FISHES });
export const CHEESE: Option[] = [dairy('yellowcheese', 'גבינה צהובה'), dairy('mozzarella', 'מוצרלה'), { ...dairy('feta', 'בולגרית'), tastes: ['salty'] }, { ...dairy('parmesan', 'פרמזן'), tastes: ['salty'] }];
export const cheese = (id: string | undefined, cups: number): Ingredient | undefined => {
  const name = { yellowcheese: 'גבינה צהובה מגוררת', mozzarella: 'מוצרלה מגוררת', feta: 'בולגרית מפוררת', parmesan: 'פרמזן מגורר' }[id ?? ''];
  return name ? ing('cheese', name, id === 'parmesan' ? cups / 2 : cups, 'cup') : undefined;
};

/** Rice and the like, cooked beside the pan. */
export const GRAINS: Option[] = [{ id: 'rice', name: 'אורז' }, { id: 'pasta', name: 'פסטה' }, { id: 'couscous', name: 'קוסקוס' }, { id: 'bulgur', name: 'בורגול' }, { id: 'quinoa', name: 'קינואה' }];
export function grain(id: string | undefined, cups: number, cold = false) {
  if (!id) return null;
  // Cooked yesterday: it only comes into the bowl.
  if (id === 'leftpasta') return { items: [ing('grain', 'פסטה מאתמול', cups * 3, 'cup')], minutes: 0, step: null };
  if (id === 'leftpotato') return { items: [ing('grain', 'תפוחי אדמה מאתמול, בקוביות', cups * 4, 'piece', { singular: 'תפוח אדמה מאתמול, בקוביות', short: 'תפוחי אדמה', shortSingular: 'תפוח אדמה' })], minutes: 0, step: null };
  if (id === 'pasta') {
    const items = [ing('grain', 'פסטה קצרה', Math.round(cups * 4) * 50, 'gram', { short: 'פסטה' })];
    return { items, minutes: 12, step: step('grain', 'מבשלים', '10 דק׳', `{grain} במים רותחים ומלוחים. ${cold ? 'לסנן ולשטוף במים קרים' : 'לסנן'}.`, `{grain} בסיר גדול עם מים רותחים ומלוחים, לפי הזמן שעל האריזה. ${cold ? 'מסננים, שוטפים במים קרים ומסננים שוב, כי בסלט היא צריכה להיות קרה.' : 'מסננים ומערבבים עם מעט שמן, כדי שלא תידבק.'}`, 'הפסטה רכה, ועדיין מעט נגיסה.') };
  }
  const [name, ratio, minutes] = ({ rice: ['אורז', 1.5, 18], couscous: ['קוסקוס', 1, 5], bulgur: ['בורגול', 1.5, 20], quinoa: ['קינואה', 1.75, 15] } as const)[id as 'rice' | 'couscous' | 'bulgur' | 'quinoa'];
  const boiled = id === 'rice' || id === 'quinoa';
  const items = [ing('grain', name, cups, 'cup'), ing('grainwater', boiled ? 'מים' : 'מים רותחים', cups * ratio, 'cup', { short: 'מים' }), ing('grainsalt', 'מלח לבישול', cups / 3, 'tsp', { short: 'מלח' })];
  return {
    items, minutes: minutes + 5,
    step: boiled
      ? step('grain', 'מבשלים', `${minutes} דק׳`, `{grain}${id === 'quinoa' ? ' שטופה' : ''}, {grainwater} ו-{grainsalt}, מכוסה, אש נמוכה.`, `${id === 'quinoa' ? 'שוטפים היטב את הקינואה, אחרת היא מרירה. ' : ''}{grain}, {grainwater} ו-{grainsalt} בסיר עם מכסה. מביאים לרתיחה, מכסים, מנמיכים ומבשלים ${minutes} דקות. מכבים ומשאירים מכוסה. בינתיים ממשיכים בשאר.`, id === 'rice' ? 'המים נספגו והאורז רך.' : 'המים נספגו, והגרגרים שקופים ורכים.')
      : step('grain', 'משרים', `${minutes} דק׳`, '{grain}, {grainwater} ו-{grainsalt}, מכוסה. לפורר במזלג.', `{grain}, {grainwater} ו-{grainsalt} בקערה, מכסים ומחכים ${minutes} דקות. בינתיים ממשיכים בשאר. בסוף מפוררים במזלג.`, 'המים נספגו והגרגרים נפרדים.'),
  };
}

/** Fresh herbs over the finished dish. */
export const HERBS: Option[] = [{ id: 'parsley', name: 'פטרוזיליה' }, { id: 'coriander', name: 'כוסברה' }, { id: 'dill', name: 'שמיר' }, { id: 'mint', name: 'נענע' }, { id: 'basil', name: 'בזיליקום' }, { id: 'springonion', name: 'בצל ירוק' }];
export const herbOf = (id: string | undefined, cups: number) => id && ing('herb', { parsley: 'פטרוזיליה קצוצה', coriander: 'כוסברה קצוצה', dill: 'שמיר קצוץ', mint: 'נענע קצוצה', basil: 'בזיליקום קצוץ', springonion: 'בצל ירוק קצוץ' }[id]!, cups, 'cup');
export const FISH: Option = { id: 'fish', name: 'דג לבן' }, SALMON: Option = { id: 'salmon', name: 'סלמון' };
/** What the dish tastes of, for the title: without it six dishes have one name. */
export const IN: Record<string, Record<string, string>> = {
  stirfry: { soy: 'בסויה ודבש', chili: 'בצ׳ילי מתוק', lemon: 'בלימון ושום', coconut: 'בקוקוס וקארי', soygarlic: 'בסויה ושום', sweetsour: 'חמוץ־מתוק' },
  tray: { lemon: 'בלימון ושום', honey: 'בחרדל ודבש', silan: 'בסילאן וסויה', rosemary: 'ברוזמרין', oregano: 'באורגנו' },
  ricepot: { turmeric: 'בכורכום', tomato: 'בעגבניות', curry: 'בקארי', dill: 'בלימון ושמיר', soy: 'בסויה', raisins: 'בצימוקים' },
  ptitim: { tomato: 'בעגבניות', garlic: 'בשום', turmeric: 'בכורכום', curry: 'בקארי', lemon: 'בלימון ושמיר', soy: 'בסויה' },
  stew: { tomato: 'בעגבניות', paste: 'באורגנו', cumin: 'בכמון', silan: 'בסילאן', coconut: 'בקוקוס וקארי', rosemary: 'ברוזמרין', garlic: 'בשום' },
  soup: { cumin: 'בכמון', tomato: 'בפפריקה', thyme: 'בתימין', coconut: 'בקוקוס', lemon: 'בלימון' },
  salad: { lemon: 'בלימון', tahini: 'בטחינה', mustard: 'בחרדל ודבש', yogurt: 'ביוגורט' },
};
export const taking = (template: string, p: Picks) => { const w = IN[template]![first(p, 'taste')!]; return w ? ` ${w}` : ''; };
export const garlicOf = (n: number) => ing('garlic', 'שום כתוש', n, 'clove', { short: 'שום' });
