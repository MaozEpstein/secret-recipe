/** What a recipe with one of something calls two of it. Only for names that were written in the singular: "1 ביצה", and for twice as much "2 ביצים". */
const MEN: Record<string, string> = { בצל: 'בצלים', גזר: 'גזרים', מלפפון: 'מלפפונים', קישוא: 'קישואים', חציל: 'חצילים', פלפל: 'פלפלים', לימון: 'לימונים', תפוז: 'תפוזים', תפוח: 'תפוחים', אגס: 'אגסים', חבוש: 'חבושים', צנון: 'צנונים', כרוב: 'כרובים', סלק: 'סלקים', שומר: 'שומרים', אבוקדו: 'אבוקדו', עוף: 'עופות', חלמון: 'חלמונים', חלבון: 'חלבונים', שניצל: 'שניצלים', צרור: 'צרורות', גביע: 'גביעים', מיכל: 'מיכלים', ראש: 'ראשים', חופן: 'חופנים', גבעול: 'גבעולים', כדור: 'כדורים' };
const WOMEN: Record<string, string> = { ביצה: 'ביצים', לשון: 'לשונות', עגבנייה: 'עגבניות', עגבניה: 'עגבניות', גמבה: 'גמבות', בטטה: 'בטטות', בננה: 'בננות', כרובית: 'כרוביות', דלעת: 'דלעות', קופסה: 'קופסאות', קופסת: 'קופסאות', חבילה: 'חבילות', חבילת: 'חבילות', שקית: 'שקיות', חסה: 'חסות', לחמנייה: 'לחמניות', לחמניה: 'לחמניות', פיתה: 'פיתות', פרוסה: 'פרוסות', פרוסת: 'פרוסות', דלורית: 'דלוריות', כרישה: 'כרישות', סלסלה: 'סלסלות', סלסלת: 'סלסלות', פחית: 'פחיות', קובייה: 'קוביות', קוביית: 'קוביות' }
/** A measure of something: what is inside it stays as it is. */
const HOLDS = /^(צרור|גביע|מיכל|ראש|חופן|גבעול|כדור)$/;
const HOW = ['גדול', 'קטן', 'בינוני', 'סגול', 'לבן', 'אדום', 'ירוק', 'צהוב', 'כתום', 'שלם', 'קצוץ', 'חריף', 'טרי', 'קלוף', 'מגורר', 'מגורד', 'פרוס', 'חתוך', 'טרוף', 'בשל', 'חמוץ', 'יבש', 'קשה', 'מתוק'];
const FINAL: Record<string, string> = { ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ', ך: 'כ' };
const open = (w: string) => w.replace(/[םןףץך]$/, c => FINAL[c]!);

export function manyOf(name: string): string {
  // "בצל בינוני, קלוף": what is after the comma is told of each one.
  const comma = name.indexOf(',');
  if (comma > 0) { const main = name.slice(0, comma), all = manyOf(main); return all === main ? name : all + name.slice(comma); }
  const [head = '', ...rest] = name.split(' '), woman = WOMEN[head], many = MEN[head] ?? woman;
  if (!many) return name;
  if (HOLDS.test(head)) return [many, ...rest].join(' ');
  // "תפוח אדמה" is potatoes in the plural, and the rest of a package stays: "קופסאות טונה".
  if (head === 'תפוח' && rest[0] === 'אדמה') return ['תפוחי אדמה', ...rest.slice(1).map(w => (HOW.includes(w) ? `${open(w)}ים` : w))].join(' ');
  if (/ת$/.test(head) && woman && !/^(כרובית|שקית|דלעת|דלורית)$/.test(head)) return [many, ...rest].join(' ');
  const how = rest.map(w => { if (!woman) return HOW.includes(w) ? (w === 'קשה' ? 'קשים' : `${open(w)}ים`) : null; const base = HOW.find(h => w === (h === 'קשה' ? h : `${open(h)}ה`)); return base ? (base === 'קשה' ? 'קשות' : `${open(base)}ות`) : null; });
  if (head === 'לשון') return [many, ...how.map((h, k) => h ?? rest[k]!)].join(' ');
  // Eggs are feminine too, whatever their ending looks like.
  return how.every(Boolean) ? [many, ...how].join(' ') : head === 'קופסה' || head === 'חבילה' || head === 'שקית' ? [many, ...rest].join(' ') : name;
}
