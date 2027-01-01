import { kindOf } from '../diet';
import { isMix } from '../mix/mix';
import { rootOf, type Ingredient, type Recipe, type Step } from '../recipe';
import { durationsIn } from '../import/text';
import { waysOf } from '../ways';
import { isFrying, weightOf } from './nutrition';

/** What a dish is, for knowing what can be done to it. A cake and a stew that are both asked to be sour are not done the same way. */
export type Kind =
  | 'stew' | 'soup' | 'pan' | 'tray' | 'rice' | 'pasta' | 'eggs' | 'fried' | 'poached' | 'pie' | 'dumpling' | 'porridge'
  | 'salad' | 'mash' | 'spread' | 'bread' | 'pizza' | 'sandwich' | 'filled'
  | 'batter' | 'dough' | 'cookies' | 'cheesecake' | 'cream' | 'compote' | 'liqueur' | 'other'
  | 'breaded' | 'burger' | 'pancake' | 'quiche' | 'baked' | 'puree' | 'drink';

/** The recipes of the booklet, where I know what they are. Whatever is added later is told from its ingredients. */
const KNOWN: Record<string, Kind> = {
  'moroccan-fish': 'stew', 'savta-beef-goulash': 'stew', 'savta-liver-goulash': 'stew', 'savta-spleen': 'stew', 'savta-chraime': 'stew', 'savta-lecho': 'stew', 'savta-tongue': 'stew', 'savta-stuffed-cabbage': 'stew',
  'savta-jerusalem-mix': 'pan', 'savta-vegetable-soup': 'soup', 'savta-kneidlach': 'dumpling', 'savta-soup-dumplings': 'dumpling', 'savta-gefilte-fish': 'poached',
  'savta-falafel': 'fried', 'savta-fish-falafel': 'fried', 'savta-kaizlach': 'fried', 'savta-broccoli-pie': 'pie', 'savta-jerusalem-kugel': 'pie', 'savta-potato-kugel': 'pie',
  'savta-asian-cabbage': 'salad', 'savta-purple-cabbage': 'salad', 'savta-radish': 'salad', 'savta-olive-eggplant': 'salad', 'savta-mayo-eggplant': 'mash', 'savta-romanian-eggplant': 'mash',
  'savta-chrain': 'spread', 'savta-friday-cheese': 'spread', 'savta-ikra': 'spread', 'savta-mamaliga': 'porridge', 'savta-blintzes': 'filled', 'savta-kreplach': 'filled',
  'savta-challah': 'bread', 'savta-pizza': 'pizza', 'savta-fricassee': 'sandwich',
  'savta-apple-cake': 'batter', 'savta-orange-cake': 'batter', 'savta-maayan-cake': 'batter', 'savta-birthday-cake': 'batter',
  'savta-choc-chip-cake': 'dough', 'savta-white-black-white': 'dough', 'savta-yeast-lemon-cake': 'dough', 'savta-coffee-layer-cake': 'dough', 'savta-cheese-pastries': 'dough',
  'savta-date-rolls': 'cookies', 'savta-rose-cookies': 'cookies', 'savta-kichlach': 'cookies',
  'savta-biscuit-cheesecake': 'cheesecake', 'savta-crumb-cheesecake': 'cheesecake', 'savta-sour-cream-cheesecake': 'cheesecake', 'savta-striped-cheesecake': 'cheesecake', 'savta-tall-cheesecake': 'cheesecake',
  'savta-cream-roll': 'cream', 'savta-mocha-roll': 'cream', 'savta-mousse-cake': 'cream', 'savta-naftali-cake': 'cream',
  'savta-quince-compote': 'compote', 'savta-chocolate-liqueur': 'liqueur', 'savta-coffee-liqueur': 'liqueur',
};
const MIXES: Record<string, Kind> = { stirfry: 'pan', tray: 'tray', pasta: 'pasta', ricepot: 'rice', stew: 'stew', soup: 'soup', patties: 'fried', pashtida: 'pie', eggpan: 'eggs', salad: 'salad', cake: 'batter', toast: 'sandwich', ptitim: 'rice', schnitzel: 'breaded', pancake: 'pancake', almondcake: 'batter' };

export const NAMES = {
  onion: /^בצל(ים)?(?! ירוק)( |$|,)/, garlic: /^שום/, oil: /^שמן/, salt: /^מלח/, pepper: /^פלפל שחור/, water: /^מים/, sugar: /^סוכר(?! וניל| חום)|^סוכר חום|^אבקת סוכר|^דבש|^סילאן/,
  paste: /^רסק עגבניות/, crushed: /^(עגבניות מרוסקות|רוטב עגבניות)/, tomato: /^עגבני(ות|ה|יה)/, potato: /^תפוח(י)? אדמה/, carrot: /^גזר/, gamba: /^(גמב|פלפל(ים)? (ירוק|אדו?[מם]|צהוב|כתו?[מם]|מתוק|ב|קצו[צץ])(?!.*חרי[פף])|פלפל(ים)?$)/, zucchini: /^קישוא/, celery: /סלרי|כרפס/, mushroom: /^פטריות/, cabbage: /^כרוב(?!ית)/, eggplant: /^חציל/, cucumber: /^מלפפו/,
  hot: /חריף|חריפ|צ׳ילי|סחוג|אריסה|חריסה|שאטה/, paprika: /^פפריקה(?! חריפה)/, cumin: /^כמון/, lemon: /^מיץ לימון/, vinegar: /^חומץ/, soy: /רוטב (ה)?סויה|^סויה(?=$|,| כהה| בהירה)|^תמרי(?=$|,)/, mayo: /^מיונז/, egg: /^ביצ(ה|ים)(?!.*(להברשה|קשות|קשה| דגים))/, yolk: /^חלמו[נן]/, white: /^חלבו[נן]/, flour: /^קמח(?! מצה| תירס| חומוס| שקדים)/, butter: /^(חמאה|מרגרינה)(?! ל)/,
  herb: /^(פטרוזיליה|כוסברה|שמיר|נענע|בזיליקום|עירית)/, sourcream: /^שמנת חמוצה/, cheese: /^(גבינ|קוטג|ריקוטה|מוצרלה)/, cocoa: /^אבקת קקאו/, chocolate: /^שוקולד/, coffee: /נס קפה/, vanilla: /וניל(?!.*פודינג)/, meat: /^(בשר|פרגיות|חזה|לשון|כבד|טחול|שוק(?!ו)|ירכי|כרע|כנפ|חלקי עוף|נקניק|שניצל(?!.*(תירס|סויה|טבעוני|דג))|שייטל|שפונדרה|אוסו ?בוקו|בריסקט|אונטריב|כתף|צלעות|פרגית|לחי|בקר|עוף|הודו|צלי|שריר|כבש|אסאדו|נתח|לבבות|קציצות|רצועות (בקר|עוף|הודו|בשר)|נתחי (בקר|עוף|בשר)|אנטריקוט|סינטה|קבב|טלה|פילה (בקר|עוף|הודו))/, fish: /^(פרוסות (דג|סלמון)|נתחי (דג|סלמון)|לברק|בורי|מוסר|דג(?!י )|פילה(?! (בקר|עוף|הודו))|פילט|קרפיון|סלמון|דניס|אמנון|נסיכת|בקלה)/, tuna: /^((קופס(ת|אות|ה)|חביל(ה|ת)) )?(טונה|סרדינים)(?! אדומה)/,
} as const;
export type Role = keyof typeof NAMES;
/** What is boiled in a lot of water and then meets its sauce. */
export const PASTA = /^(פסטה|ספגט|אטריות|פנה|פוזילי|מקרוני|נודלס|ריגטוני|לינגוויני|פטוצ|טליאטלה|פפרדלה|פרפלה|קסרצ|אורקייטה|ציטי|לזניה)/;
/** Water that has a work of its own, and is not the water of the pot. */
const OWN_WATER = /לבצק|לבלילה|למילוי|לסירופ|לפירורים|לבשר/;
export const isPotWater = (i: Ingredient) => /^מים/.test(i.name) && i.unit === 'cup' && !OWN_WATER.test(i.name);

export interface Dish {
  r: Recipe;
  /** Whose exceptions are its own: the id of what it was adapted from, or its own. */
  root: string;
  /** An adapted version that was kept. Its words may have been written anew since. */
  kept: boolean;
  kind: Kind;
  all: Ingredient[];
  meat: boolean;
  dairy: boolean;
  /** Typed by somebody or brought from a link: nobody read it for this, and more care is needed. */
  typed: boolean;
  /** How many portions, also when it is counted in pieces. */
  portions: number;
  grams: number;
  /** The first of them, unless a part of the recipe is asked for. */
  get: (role: Role) => Ingredient | undefined;
  every: (role: Role) => Ingredient[];
  byId: (id: string) => Ingredient | undefined;
  /** The step that first speaks of something. */
  at: (i: Ingredient | string | undefined) => string | undefined;
  step: (id: string | undefined) => Step | undefined;
  /** The long cooking, and the last step that is still on the fire. */
  cook: string | undefined;
  lastHot: string | undefined;
  /** Where the oven does its work, and what is left to do after it. */
  bake: string | undefined;
  last: string;
  /** Where the sauce cooks, before anything that must not be stirred or boiled for long goes into it. */
  sauce: string | undefined;
  mix: string | null;
}

const SAUCE: Record<string, string> = { 'savta-tongue': 's5', 'savta-chraime': 's4', 'moroccan-fish': 'sauce', 'savta-lecho': 's3' };
const HOT = /^(מבשלים|מטגנים|מוסיפים|מערבבים|מוזגים|מכסים|מאחדים|מקפיצים|צולים|אופים|שופכים|מכינים|מחזירים|מרתיחים|מחממים|מנמיכים|מצמצמים)$/;
/** "מוסיפים מיץ לימון ומגישים": nothing is cooked or blended after that. */
const SERVES = /(?<![א-ת])ו?(מגישים|להגיש)(?![א-ת])/;
const COLD = /מקררים|מגישים|מסדרים|מפזרים|מניחים|מקשטים|מצפים/;

const mixOf = (root: string) => (isMix(root) ? root.slice(4).split('--')[0]! : null);

function kindFrom(r: Recipe): Kind {
  const mix = mixOf(rootOf(r));
  if (mix && MIXES[mix]) return MIXES[mix]!;
  const all = r.parts.flatMap(p => p.ingredients), ways = waysOf(r), has = (role: Role) => all.some(i => NAMES[role].test(i.name)), text = r.steps.map(s => `${s.verb} ${s.short}`).join(' ');
  const water = all.filter(i => NAMES.water.test(i.name) && i.unit === 'cup').reduce((n, i) => n + i.amount, 0);
  const shaped = /כדורים|קציצות|לביבות|כדור/.test(`${r.title} ${text}`), oven = ways.has('oven'), named = (re: RegExp) => all.some(i => re.test(i.name));
  if (r.category === 'drinks' && !/ליקר/.test(r.title)) return 'drink';
  if (/המבורגר/.test(r.title) || (named(/^(בשר|הודו).*טחון/) && named(/^(לחמני|פית)/))) return 'burger';
  if (/שניצל/.test(r.title) || (named(/^(פירורי|פנקו|קורנפלקס)/) && /טובלים|מצפים|לטבול|לצפות/.test(text) && !shaped)) return 'breaded';
  // A batter in a pan, and nothing in it that is savoury.
  if (/פנקייק|(?<!מס)קרפ|וופל/.test(r.title) || (!oven && !named(/^(?:כף |שקית )?שמרים/) && has('flour') && has('egg') && named(/^(חלב|יוגורט|לבן|גבינ)/) && has('sugar') && /מטגנים|מחבת/.test(text) && !has('onion') && !has('garlic') && !has('meat') && !has('fish'))) return 'pancake';
  // It is in the oven all night, and it is a stew.
  if (/חמין|צ׳ולנט|צולנט/.test(r.title) && !/מקרוני/.test(r.title)) return 'stew';
  if (/לזני/.test(r.title) || named(/לזניה/) || (oven && (named(PASTA) || named(/^קנלוני/)) && !named(/^(אטריות|נודלס)/) && !has('egg'))) return 'baked';
  if (/מקפיצים|להקפיץ/.test(text) && !/קציצ|כדורי|טמפורה/.test(r.title) && !named(PASTA) && !oven) return 'pan';
  if (/פירה/.test(r.title) || (/מועכים|למעוך/.test(text) && has('potato') && !oven && !has('meat') && !has('egg'))) return 'puree';
  if (/קיש/.test(r.title) && oven && has('egg')) return 'quiche';
  if (r.category === 'fish' && !oven && !ways.has('pot') && !ways.has('pan') && !ways.has('grill')) return 'salad';
  switch (r.category) {
    case 'cakes':
      if (/קומפוט|לפתן/.test(r.title)) return 'compote';
      if (/עוגיות|עוגיית|קוקיס/.test(`${r.title} ${r.servings.many}`)) return 'cookies';
      if (has('cheese') && /גבינה/.test(r.title)) return 'cheesecake';
      if (/סופגני/.test(r.title) && named(/שמרים/)) return 'dough';
      if (!oven || !has('flour')) return 'cream';
      return /לשים|מרדדים/.test(text) ? 'dough' : /רולדה|קצפת/.test(text) ? 'cream' : 'batter';
    case 'breads': return has('cheese') && (has('paste') || has('tomato') || has('crushed')) ? 'pizza' : /ממלאים/.test(text) ? 'sandwich' : 'bread';
    case 'drinks': return /ליקר/.test(r.title) ? 'liqueur' : 'other';
    case 'spreads': return 'spread';
    case 'soups': return water >= 3 || /מרק/.test(r.title) ? (/כופתאות|קניידלך|שקדי/.test(r.title) ? 'dumpling' : 'soup') : 'dumpling';
    case 'salads':
      // Chickpeas that are ground are a spread, and what was boiled and cooled for a salad is not a stew.
      if (/טוחנים|לטחון|מעבד מזון|בלנדר/.test(text) && named(/^(גרגרי )?חומוס|^טחינה|^שעועית/) && !has('eggplant')) return 'spread';
      if (named(/^(קינואה|בורגול|קוסקוס|אורז|פתיתים|כוסמת|פריקה|עדשים)/) && !has('eggplant')) return 'salad';
      return ways.has('cold') || !(ways.has('pot') || ways.has('pan') || oven) ? 'salad' : has('eggplant') ? 'mash' : has('tomato') || has('crushed') ? 'stew' : 'salad';
    default: break;
  }
  if (named(PASTA) && !oven) return 'pasta';
  if (shaped && !/פשטיד/.test(r.title) && (ways.has('pan') || all.some(isFrying)) && !has('paste') && !has('crushed')) return 'fried';
  if (oven) return has('egg') && !has('meat') && !has('fish') ? (all.some(i => NAMES.flour.test(i.name) && i.unit === 'cup' && i.amount >= 1) && /מרדדים|בצק/.test(text) ? 'quiche' : 'pie') : 'tray';
  if (all.some(i => /^אורז/.test(i.name)) && r.category === 'sides') return 'rice';
  if (ways.has('pot') || has('paste') || has('crushed') || water >= 0.5) return 'stew';
  if (ways.has('pan')) return 'pan';
  return 'other';
}

const made = new WeakMap<Recipe, Dish>();
/** A step that says how long in its own words, where no step has the time that follows the amount: the longest of the cooking. */
function longest(r: Recipe): string | undefined {
  const all = r.steps.filter(s => /מבשל|אופ|צול|מטגנ|מקפיצ|לבשל|לאפות/.test(`${s.verb} ${s.short}`)).map(s => ({ id: s.id, to: Math.max(0, ...durationsIn(`${s.time ?? ''} ${s.short}`).map(x => x.to)) }));
  return all.reduce<{ id: string; to: number } | undefined>((a, b) => (!a || b.to > a.to ? b : a), undefined)?.id;
}

export function dishOf(r: Recipe): Dish {
  let d = made.get(r);
  if (d) return d;
  const all = r.parts.flatMap(p => p.ingredients), { meat, dairy } = kindOf(r), root = rootOf(r), mix = mixOf(root);
  // What the meat is boiled with is poured away, and says nothing of how the dish tastes.
  // Meat that is sold for cooking says so in its name too, and is not poured away.
  const every = (role: Role) => all.filter(i => NAMES[role].test(i.name) && !(role === 'oil' && isFrying(i)) && (role === 'meat' || !/לבישול|לציר|להמלחה|לתבלינים/.test(i.name) && !(role === 'water' && OWN_WATER.test(i.name))));
  const at = (i: Ingredient | string | undefined) => { const id = typeof i === 'string' ? i : i?.id; return id && r.steps.find(s => new RegExp(`\\{${id}[}:?]`).test(s.short))?.id; };
  const grams = weightOf(mix === 'patties' ? { ...r, parts: r.parts.slice(0, 1) } : r), cook = r.steps.filter(s => s.time === '{time}' || s.short.includes('{time}')).at(-1)?.id ?? longest(r), typed = !mix && !(root in KNOWN);
  const lastHot = r.steps.filter((s, k) => HOT.test(s.verb) && !COLD.test(s.verb) && !SERVES.test(s.short) && k >= r.steps.findIndex(x => x.id === cook)).at(-1)?.id ?? cook;
  const water = all.find(isPotWater), fish = all.find(i => NAMES.fish.test(i.name) || NAMES.tuna.test(i.name));
  made.set(r, d = {
    r, root, kept: root !== r.id && !r.id.includes('--fit-'), kind: KNOWN[root] ?? kindFrom(r), all, meat, dairy, mix, grams, typed,
    portions: /מנ(ות|ה)/.test(r.servings.many) ? r.servings.amount : Math.max(1, grams / 350),
    get: role => every(role)[0], every, byId: id => all.find(i => i.id === id), at,
    step: id => r.steps.find(s => s.id === id), cook, lastHot,
    bake: r.steps.filter(s => s.verb === 'אופים' || (typed && /(?<![א-ת])ו?אופים/.test(s.short))).at(-1)?.id, last: r.steps.at(-1)!.id,
    sauce: r.steps.find(s => s.id === SAUCE[root])?.id ?? (r.steps.some(s => s.id === 'sauce') && mix === 'eggpan' ? 'sauce' : undefined) ?? ((fish && at(water)) || cook),
  });
  return d;
}
