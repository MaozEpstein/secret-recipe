import { breaksDiet, containsOf, type DietId } from '../diet';
import type { Ingredient, Step } from '../recipe';
import { PASTA, type Dish } from './dish';
import type { DirectionId } from './directions';
import { drop, item, swap, tidy, work, type Edit } from './edits';
import { into, type Rule } from './taste';

/** What each of them leaves out. */
export const WITHOUT: Partial<Record<DirectionId, readonly DietId[]>> = {
  vegetarian: ['meat', 'fish', 'gelatin'], vegan: ['meat', 'fish', 'gelatin', 'milk', 'eggs', 'honey'], nomilk: ['milk'], noeggs: ['eggs'], nogluten: ['gluten'], nonuts: ['nuts'], nosoy: ['soy'], nococoa: ['cocoa'],
};

const same = (i: Ingredient, id: string, name: string, more: Parameters<typeof item>[4] = {}, f = 1) => ({ ...item(id, name, i.amount * f, i.unit, more), ...(f === 1 && { amount: i.amount }) });
const BAKED = ['batter', 'dough', 'cookies', 'cream', 'cheesecake'];

/** Almonds or nuts that are ground stand in for flour, and are not something that crunches. */
const isFlour = (d: Dish, i: Ingredient) => BAKED.includes(d.kind) && /טחונים|^קמח/.test(i.name) && i.amount >= (i.unit === 'gram' ? 80 : 0.75) && i.unit !== 'tbsp' && i.unit !== 'tsp';

/** What was dipped in egg is dipped in what came instead of it. */
const dipped = (s: Step): Step => { const now = (t: string) => t.replace(/(?<![א-ת])ב(?:ה)?ביצ(?:ה|ים)(?![א-ת])/g, 'בתערובת'); return { ...s, short: now(s.short), ...(s.detailed !== undefined && { detailed: now(s.detailed) }), ...(s.doneWhen !== undefined && { doneWhen: now(s.doneWhen) }) }; };
/** "האגוזים הם רשות", "אפשר גם שומשום במקום הפקאן": that is not said when there are none. */
const unsaid = (e: Edit | null, i: Ingredient): Edit | null => { const word = i.name.split(/[ ,]/)[0]!.replace(/(ים|ות|י)$/, ''), idle = (t: string) => /רשות|אפשר|במקום/.test(t) && t.includes(word) && !t.includes('{'); return e && { ...e, retell: s => (s.detailed && s.detailed.split(/(?<=\.) /).some(idle) ? { ...s, detailed: s.detailed.split(/(?<=\.) /).filter(t => !idle(t)).join(' ') } : s) }; };

/** What takes the place of one ingredient, by what it does in this dish. Undefined when nothing does the same work: then the dish is not offered that way. */
function instead(d: Dish, i: Ingredient, diet: DietId): Edit | null | undefined {
  const n = i.name, title = d.r.title;
  switch (diet) {
    case 'milk':
      if (/^חמאה/.test(n)) return BAKED.includes(d.kind) || ['pie', 'pancake', 'quiche'].includes(d.kind)
        ? swap(i, same(i, 'marg', `${n.replace('חמאה', 'מרגרינה פרווה')}`, { short: 'מרגרינה' }), 'אותה כמות ואותו מרקם. הטעם מעט פחות עשיר.')
        : i.unit === 'gram' ? swap(i, item('oliveoil', 'שמן זית', (i.amount / 220) * 16 * 0.8, 'tbsp'), 'קצת פחות מהחמאה, כי שמן הוא כולו שומן.') : undefined;
      if (/^חלב( |$)/.test(n)) { const e = swap(i, same(i, 'oat', n.replace('חלב', 'משקה שיבולת שועל')), 'משקה צמחי בטעם ניטרלי. לבחור לא ממותק.')!; return { ...e, swap: { ...e.swap!, or: { ...same(i, 'rice', n.replace('חלב', 'משקה אורז')), id: i.id } } }; }
      if (/^שמנת מתוקה/.test(n) && d.kind === 'cream') return swap(i, same(i, 'whip', 'שמנת צמחית להקצפה', { short: 'שמנת צמחית' }), 'מוקצפת אותו דבר, ויציבה אפילו יותר. לרוב היא כבר מתוקה, אז טועמים.');
      // On eggs or on pasta the cheese is only on top. When the dish is named for it, there is nothing left of it.
      if (d.mix === 'toast' && i.id === 'cheese' && !/פיצה/.test(title)) return { ...drop(i, 'הגבינה כאן היא תוספת. לוחצים מעט יותר, כדי שהכריך יחזיק.')!, retell: s => ({ ...s, ...(s.detailed && { detailed: s.detailed.replace(' הגבינה צריכה לגעת בלחם, כי היא מדביקה את הכריך.', '') }), ...(s.doneWhen && { doneWhen: s.doneWhen.replace(/, והגבינה (נמסה|מבעבעת)/, ', והפנים חם') }) }) };
      if (/^יוגורט/.test(n) && d.mix === 'pancake') return swap(i, same(i, 'coco', 'קרם קוקוס'), 'סמיך כמו יוגורט, ונותן רכות.');
      if (['eggpan', 'pasta', 'pashtida', 'ptitim'].includes(d.mix ?? '') && i.id === 'cheese' && !/בולגרית|גבינה|מוצרלה|פרמזן/.test(title)) return drop(i, 'הגבינה כאן היא תוספת. טועמים, ואם צריך מוסיפים קורט מלח.');
      if (/^שמנת(?! מתוקה לקצפת)/.test(n) && ['soup', 'pasta', 'stew', 'rice'].includes(d.kind) && !/שמנת/.test(title)) return swap(i, same(i, 'coco', 'קרם קוקוס'), 'קרמי כמו שמנת, עם ריח קל של קוקוס.');
      return undefined;
    case 'eggs': {
      if (/^מיונז/.test(n)) return swap(i, same(i, 'vmayo', 'מיונז טבעוני'), 'אותו מרקם ואותה כמות.');
      if (/חלה/.test(n)) return swap(i, same(i, 'bread', n.replace('חלה ישנה', 'לחם ישן').replace('חלה', 'לחם')), 'לחם רגיל עושה את אותה עבודה. לבדוק באריזה שאין בו ביצים.');
      if (/להברשה/.test(n)) return swap(i, item('washoil', 'שמן זית להברשה', Math.max(1, i.amount), 'tbsp'), 'צבע זהוב עדין, בלי ברק.');
      if (!/^ביצ(ה|ים)/.test(n) || /קשות/.test(n)) return undefined;
      const flour = (each: number) => ({ ...swap(i, item('chickflour', 'קמח חומוס', i.amount * each, 'tbsp'), 'קמח חומוס ומים מחזיקים את התערובת כמו ביצה. המרקם דחוס מעט יותר.', [item('eggwater', 'מים לקמח החומוס', i.amount * each, 'tbsp', { short: 'מים' })])!, retell: dipped });
      if (((d.kind === 'fried' || d.kind === 'breaded') && i.amount <= 3) || d.root === 'savta-stuffed-cabbage' || (d.kind === 'pie' && d.get('potato') && i.amount <= 2)) return flour(3);
      if (['bread', 'pizza'].includes(d.kind) && i.amount <= 2) return swap(i, item('eggwater', 'מים במקום ביצה', i.amount * 3, 'tbsp', { short: 'מים' }), 'הבצק עובד גם בלי ביצה. הוא ייצא פחות צהוב ופחות עשיר.');
      if (d.kind === 'batter' && i.amount <= 3 && !d.every('white').length) return { ...swap(i, item('applesauce', 'רסק תפוחים בלי סוכר', i.amount / 4, 'cup', { short: 'רסק תפוחים' }), 'רבע כוס במקום כל ביצה. העוגה תצא לחה ודחוסה יותר.')!, retell: s => (s.id !== 'whisk' ? s : { ...s, short: s.short.replace('עד בהיר', 'עד שהסוכר נמס'), detailed: s.detailed?.replace('עד שהצבע מתבהר', 'עד שהסוכר נמס'), doneWhen: 'התערובת חלקה, ולא מרגישים גרגירי סוכר.' }) };
      return undefined;
    }
    case 'gluten':
      if (/^קורנפלקס/.test(n)) return swap(i, same(i, 'gfflakes', n.replace('קורנפלקס', 'קורנפלקס ללא גלוטן'), { short: 'קורנפלקס ללא גלוטן' }), 'ברוב סוגי הקורנפלקס יש לתת שעורה. לבחור אחד עם סימון על האריזה.');
      if (/^שיבולת שועל/.test(n) && d.mix === 'pancake') return swap(i, same(i, 'gfoats', 'שיבולת שועל דקה ללא גלוטן', { short: 'שיבולת שועל' }), 'רק עם סימון על האריזה. שיבולת שועל רגילה נארזת ליד חיטה.');
      // The flour under the crumbs is named in the words of the step as well, and a batter of cornflour takes less water.
      if (d.mix === 'schnitzel' && i.id === 'flour' && !/מצה/.test(n)) return { ...swap(i, { ...item('starch', 'קורנפלור', i.amount, i.unit), amount: i.amount }, 'אותה כמות, והציפוי יוצא אפילו פריך יותר.')!, ...(d.byId('batterwater') && { set: { id: 'batterwater', to: 1 / 3 } }), retell: s => (s.id !== 'coat' ? s : { ...s, short: s.short.replace('בקמח', 'בקורנפלור'), detailed: s.detailed?.replace('בקמח', 'בקורנפלור') }) };
      if ((d.typed || d.mix === 'pancake') && /^קמח/.test(n) && !/מצה/.test(n)) {
        const s = d.step(d.at(i)), dusts = d.kind === 'breaded' || Boolean(s && /טובלים|מקמחים|מצפים|לקמח/.test(`${s.verb} ${s.short}`));
        // Dry on something that is fried, or a few spoons that hold a mixture: the same amount, and no water.
        if (dusts || (d.kind === 'fried' && i.unit === 'tbsp' && i.amount <= 6)) return swap(i, { ...item('starch', 'קורנפלור', i.amount, i.unit), amount: i.amount }, dusts ? 'ציפוי יבש, באותה כמות. יוצא אפילו פריך יותר.' : 'מחזיק את התערובת כמו קמח, באותה כמות.');
        if (d.kind === 'pancake' || d.kind === 'quiche') return swap(i, same(i, 'gfflour', 'קמח ללא גלוטן לאפייה', { short: 'קמח ללא גלוטן' }), d.kind === 'quiche' ? 'תערובת שמחליפה קמח ביחס שווה. הבצק נסדק בקלות, אז מהדקים אותו לתבנית ביד.' : 'תערובת שמחליפה קמח ביחס שווה. לתת לבלילה לנוח 10 דקות.');
      }
      if (d.typed && (PASTA.test(n) || /^(לחמני|פית|דפי לזניה|טורטי(?!לי)|פנקו|אורזו)/.test(n))) return swap(i, same(i, 'gf', `${n.split(',')[0]} ללא גלוטן${n.includes(',') ? `,${n.split(',').slice(1).join(',')}` : ''}`), 'אותה כמות. לבדוק שיש סימון על האריזה.');
      if (/^קמח/.test(n) && !/מצה/.test(n)) {
        if (['stew', 'soup', 'pan'].includes(d.kind)) {
          // Cornflour that boils for an hour is thin again, and wet it must not meet hot oil.
          if (d.root === 'savta-stuffed-cabbage') return { ...swap(i, item('starch', 'קורנפלור', 1, 'tbsp'), 'מסמיך כמו קמח, בחצי מהכמות. נכנס רק בסוף, כי בבישול ארוך הוא נחלש.')!, redo: [
            { id: 's6', verb: 'מוסיפים', time: '1 דק׳', short: '{oil} מעל הכרוב.', detailed: '{oil} מעל הכרוב. בגרסה בלי גלוטן אין רביכה, והרוטב מסמיך בסוף.', doneWhen: 'השמן מפוזר מעל.' },
            { id: 's7', verb: 'מבשלים', time: '{time}', short: '{time}, מכוסה, על אש נמוכה. ב-5 הדקות האחרונות להמיס {flour} ב-{water} קרים, ולשפוך לרוטב הרותח.', detailed: '{time}, מכוסה, על אש נמוכה. ב-5 הדקות האחרונות ממיסים {flour} ב-{water} קרים, שופכים לרוטב הרותח ומנענעים את הסיר.', doneWhen: 'הכרוב רך, והרוטב מצפה את הכף.' }] };
          const e = swap(i, item('starch', 'קורנפלור', Math.max(0.5, i.amount / 2), i.unit), i.amount >= 1.9 || i.amount === 1 ? 'מסמיך כמו קמח, בחצי מהכמות.' : 'מסמיך כמו קמח, וצריך ממנו פחות.'), at = d.at(i);
          return e && at ? { ...e, say: { step: at, text: 'להמיס את הקורנפלור בכף או שתיים של מים קרים.', first: true } } : e;
        }
        // A cake that stands on its eggs has only a few spoons of it.
        if (d.kind === 'cream' && i.unit === 'tbsp' && i.amount <= 4) return swap(i, { ...item('starch', 'קורנפלור', i.amount, 'tbsp'), amount: i.amount }, 'העוגה עומדת על הביצים, אז מעט קורנפלור עושה את אותה עבודה.');
        return ['batter', 'cookies'].includes(d.kind) && i.unit === 'cup' ? swap(i, same(i, 'gfflour', 'קמח ללא גלוטן לאפייה', { short: 'קמח ללא גלוטן' }), d.kind === 'cookies' ? 'תערובת שמחליפה קמח ביחס שווה. העוגיות מתפוררות מעט יותר.' : d.all.some(x => /^(ביצ|חלבונ)/.test(x.name)) ? 'תערובת שמחליפה קמח ביחס שווה. המאפה מתפורר מעט יותר, אז חותכים רק כשהוא קר.' : 'תערובת שמחליפה קמח ביחס שווה. לבחור אחת שיש בה קסנטן, כי אין כאן ביצים שמחזיקות את העוגה. חותכים רק כשהיא קרה.') : undefined;
      }
      if (/^פרוסות (חלה|לחם)/.test(n)) return swap(i, same(i, 'gf', n.replace(/(?:חלה|לחם)( ישנה)?,? ?/, (_, old) => `לחם${old ? ' ישן' : ''} ללא גלוטן, `).replace(/, $/, '')), 'אותה כמות. לבדוק שיש סימון על האריזה, וגם אם יש בו ביצים.');
      if (/קמח מצה|פירורי לחם|חלה|לחם|ביסקוויטים|^פסטה|^ספגטי|אבקת מרק/.test(n)) return swap(i, same(i, 'gf', `${n.split(',')[0]} ללא גלוטן${n.includes(',') ? `,${n.split(',').slice(1).join(',')}` : ''}`), 'אותה כמות. לבדוק שיש סימון על האריזה.');
      if (/סויה/.test(n)) return swap(i, same(i, 'tamari', 'רוטב תמרי ללא גלוטן', { short: 'רוטב תמרי' }), 'סויה בלי חיטה, באותו טעם.');
      return undefined;
    case 'soy': return /^רוטב סויה/.test(n) ? swap(i, same(i, 'aminos', 'רוטב קוקוס אמינוס'), 'נראה וטעים כמעט כמו סויה, רק מתוק יותר ומלוח פחות. נמצא בחנויות טבע. טועמים ומוסיפים מלח.') : undefined;
    // Ground, they are the flour of the cake. Without them there is no cake.
    case 'nuts': return /שקדים/.test(title) || isFlour(d, i) ? undefined : unsaid(drop(i, 'האגוזים כאן הם תוספת. המרקם והטעם מחזיקים גם בלעדיהם.'), i);
    case 'cocoa': return /שוקולד|מוקה|שחור|קקאו/.test(title) || d.kind === 'liqueur' || d.r.steps.some(s => /שוקולד/.test(s.short.replace(/\{[^}]*\}/g, ''))) ? undefined : d.mix === 'cake' ? swap(i, item('starch', 'קורנפלור', 4, 'tbsp'), 'ממלא את המקום של הקקאו, כדי שהבלילה לא תצא דלילה.') : drop(i, `${/^שוקולד/.test(n) ? 'השוקולד' : 'הקקאו'} כאן הוא תוספת. הטעם העיקרי נשאר.`);
    case 'fish': case 'meat':
      if (d.root === 'savta-stuffed-cabbage' && /טחון/.test(n)) return swap(i, item('lentils', 'עדשים ירוקות מבושלות', 1.5, 'cup'), 'עדשים מחזיקות את המילוי ונותנות חלבון. עם אורז זה מילוי ותיק.', [item('mushrooms', 'פטריות קצוצות ומטוגנות', 2, 'cup', { short: 'פטריות' })]);
      if (d.root === 'savta-fricassee') return drop(i, 'הביצים, החציל ותפוחי האדמה ממלאים יפה גם בלי טונה.');
      if (/^אבקת מרק/.test(n)) return swap(i, same(i, 'vegpowder', 'אבקת מרק ירקות', { short: 'אבקת מרק' }), 'אותו תפקיד, בלי בשר.');
      return undefined;
    case 'honey': return /דבש/.test(title) ? undefined : { ...swap(i, same(i, 'silan', 'סילאן'), 'סילאן נותן אותה מתיקות, מתמרים.')!, retell: s => (s.detailed ? { ...s, detailed: s.detailed.replace(/ ?דבש לא נותנים לתינוק[^.]*\./, '') } : s) };
    default: return undefined;
  }
}

/** Nuts that cannot simply be left out are changed for seeds, which crunch the same. */
const seeds = (i: Ingredient) => unsaid(swap(i, { ...item('seeds', 'גרעיני חמנייה קלויים', i.amount, i.unit, { short: 'גרעיני חמנייה' }), amount: tidy(i, i.amount) }, 'פריכים כמו אגוזים. לבדוק באריזה שאין בהם שאריות אגוזים.'), i);

const title = (d: Dish) => d.r.title;
const FOR: Partial<Record<DirectionId, string>> = { vegetarian: 'גם לצמחונים', vegan: 'גם לטבעונים', nomilk: 'גם למי שנמנע מחלב', noeggs: 'גם למי שנמנע מביצים', nogluten: 'גם למי שנמנע מגלוטן', nonuts: 'גם למי שנמנע מאגוזים', nosoy: 'גם למי שנמנע מסויה', nococoa: 'גם למי שנמנע מקקאו' };
/** Dough without gluten tears where the other one stretches. */
const roll = (at: string) => work('gentle', 'לרדד בין שני ניירות אפייה', at, 'לרדד את הבצק בין שני ניירות אפייה, כי הוא נסדק בקלות.', 'בלי גלוטן הבצק לא נמתח. הנייר מחזיק אותו.', 'first');
const GENTLE: Record<string, (d: Dish) => Array<Edit | null>> = {
  'savta-date-rolls': () => [roll('s4'), { key: 'dowait', head: 'לחכות 10 דקות לפני החיתוך', why: 'כשהן לוהטות הן מתפוררות.', redo: [{ id: 's7', verb: 'חותכים', time: '15 דק׳', short: 'עד הסוף, 10 דקות אחרי שיצאו מהתנור.', detailed: 'את העוגיות לפי הסימון עד להפרדה מלאה, 10 דקות אחרי שיצאו מהתנור. כשהן לוהטות הן מתפוררות.', doneWhen: 'כל עוגייה נפרדת ושלמה.' }] }],
  'savta-rose-cookies': () => [roll('s5')],
  'savta-kichlach': () => [roll('s3')],
};

export const notRule = (id: DirectionId): Rule => d => {
  const out = WITHOUT[id]!, inside = containsOf(d.r);
  if (!out.some(x => inside.has(x))) return null;
  const edits: Edit[] = [];
  for (const i of d.all) {
    // One thing may break two of them: bread with eggs in it.
    const why = out.find(x => breaksDiet(i.name, [x]));
    if (!why) continue;
    const listed = why === 'nuts' && ['salad', 'cookies'].includes(d.kind) && !isFlour(d, i) ? seeds(i) : instead(d, i, why);
    if (!listed) return null;
    edits.push(listed);
  }
  if (!edits.length) return null;
  const dough = GENTLE[d.root];
  // Without eggs something else has to lift it, and without cocoa something else has to be its taste.
  if (d.mix === 'cake' && edits.some(e => e.swap?.item.id === 'eggs')) edits.push(into(d, 'dry', item('soda', 'סודה לשתייה', 0.5, 'tsp'), 'קודם מערבבים את הקמח עם @.', 'בלי ביצים, הסודה עוזרת לעוגה לתפוח.', 'first')!);
  if (d.mix === 'cake' && id === 'nococoa' && !d.byId('vanilla')) edits.push(into(d, 'wet', item('vanilla', 'תמצית וניל', 1, 'tsp'), 'ובנוסף @.', 'נותן לעוגה טעם, במקום הקקאו.')!);
  if (id === 'nogluten' && dough) edits.push(...(dough(d).filter(Boolean) as Edit[]));
  // What may hide in a package, and nobody sees it in the name.
  const swapped = new Set(edits.map(e => e.swap?.id)), on = (re: RegExp, name: string) => d.all.some(i => re.test(i.name) && !swapped.has(i.id)) && name;
  const look = (id === 'nogluten' ? [on(/^אבקת אפייה/, 'אבקת האפייה'), on(/פודינג/, 'הפודינג'), on(/שוקולד/, 'השוקולד'), on(/חרדל/, 'החרדל'), on(/צ׳ילי מתוק/, 'רוטב הצ׳ילי'), on(/אבקת מרק/, 'אבקת המרק')] : id === 'nomilk' || id === 'vegan' ? [on(/שוקולד/, 'השוקולד'), on(/פודינג/, 'הפודינג')] : id === 'nonuts' ? [on(/שוקולד/, 'השוקולד')] : []).filter(Boolean) as string[];
  const check = look.length ? ` לבדוק שגם על ${look.length > 1 ? `${look.slice(0, -1).join(', ')} ו${look.at(-1)}` : look[0]} ${id === 'nogluten' ? 'יש סימון ללא גלוטן' : id === 'nonuts' ? 'אין אזהרה על אגוזים' : 'כתוב פרווה'}.` : '';
  const plain = edits.every(e => /^מרגרינה/.test(e.swap?.item.name ?? ''));
  const made = id === 'nococoa' && !d.mix ? (edits.some(e => e.drop && /^אבקת/.test(d.byId(e.drop)!.name)) ? 'אותה עוגה, בצבע בהיר יותר.' : 'אותה עוגה, בלי השוקולד.') : plain ? 'אותו מאפה, בטעם מעט פחות עשיר.' : d.kind === 'bread' ? 'אותו מאפה, מעט פחות עשיר.' : d.kind === 'cookies' ? 'אותן עוגיות, עם מרקם קצת אחר.' : BAKED.includes(d.kind) ? (d.typed && !/עוג|רולד/.test(title(d)) ? 'אותו קינוח, עם מרקם קצת אחר.' : 'אותה עוגה, עם מרקם קצת אחר.') : `אותה מנה, ${FOR[id]}.`;
  return { levels: [{ edits, out: `${made}${check}` }] };
};
