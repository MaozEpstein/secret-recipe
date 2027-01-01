import { stockIdOf } from '../stock';
import { COUNTED_BY, GLYPH, MEASURED, NUMBER, PACKS, opensWithQuantity, takeQuantity, WORD } from './quantity';

const rx = (s: string, flags = 'u') => new RegExp(s, flags);
const MANY = 'כוסות|כפות|כפיות|גרם|ק״ג|קילו|ליטר|מ״ל|גביעים|מיכלים|מכלים|חבילות|שקיות|קופסאות|cups|tablespoons|teaspoons';
const PACK = [...PACKS].join('|');
const AMOUNT = `(?:${NUMBER}|${WORD})`;
const PACK_IN = rx(PACK);
/** "11/2 כפיות", "21/4 כוסות": nobody measures eleven halves. The number and the fraction were written without a space. */
export const GLUED = /(?<![\d/.,])([1-9])([1-3])\/([2-4])(?![\d/])/;
/** "גבעולים" of what follows: "גבעולי סלרי". */
const of = (by: string) => by.replace(/^(גבעול|ענפ|נתח|על|ראש|מיכל|מכל|גביע)ים$/, '$1י').replace(/^(חביל|קופס|פרוס|חתיכ|אגוד|סלסל|חפיס|טבל)ה$/, '$1ת');
const unglue = (all: string, whole: string, a: string, b: string) => (Number(a) < Number(b) ? `${whole} ${a}/${b}` : all);

export const ALMOST = rx(String.raw`^(?:קצת|מעט|טיפה) (?:יותר|פחות) מ-?\s?(?=${AMOUNT}|${MEASURED})`);

/** A spoon, or a small one? Only the reader can tell. */
export const SHORT = rx(String.raw`^(${AMOUNT})\s?כפ?[׳.]\s+(?=[א-ת])`);
/** "ניתן להוסיף חצי כוס אגוזים", "אפשר גם 100 גרם בוטנים": still something to eat, which not everybody adds. */
const MAY_ADD = /^(?:אפשר|ניתן|מומלץ|רצוי|כדאי)(?: גם)?( להוסיף| לשים)?(?: גם)?(?:\s*:)?\s+(.+)$/;
/** The line opens with something to eat: "אגוזים לקישוט", "תבלין פיצה למי שאוהב". */
const opensWithFood = (s: string) => { const w = s.replace(/\([^()]*\)/g, ' ').trim().split(/\s+/); return w.length < 7 && !/^ל/.test(w[0]!) && [1, 2, 3].some(n => w.length >= n && stockIdOf(w.slice(0, n).join(' '))); };
const mayAdd = (all: string, add: string | undefined, rest: string) => { const what = rest.replace(/^(?:מעט|קצת|גם) /, ''); return opensWithQuantity(rest) || (add && /^תבלין /.test(what)) || opensWithFood(what) ? `${rest} (לא חובה)` : all; };

/** "בננה אחת בינונית: מעניקה מתיקות טבעית", "כוס חלב 3%: מספקת חלבון, סידן ושומן": what each thing is good for is not a part of its name. */
export const unpraised = (line: string) => line.replace(/^([^:]{4,60}[^:\s]):\s+(?:ה?מספק|מכיל|מעניק|ה?מוסיפ|מוסיף|נותנ|נותן|תורמ|תורם|עשיר|מקור |ה?מרכיב ה|טוב[הי]? ל|יוצר|מאזנ|מאזן|מדגיש)[^\d]*$/, (all, thing: string) => (opensWithQuantity(thing) || / אחד| אחת|^(?:חופן|שקית|קורט|מעט|קצת) /.test(thing) ? thing : all));

/** What sites do to a line, and is not part of the ingredient. Each row: what is found, and what is written instead. */
const FIXES: Array<[RegExp, string | ((all: string, ...parts: string[]) => string)]> = [
  // Brackets inside brackets, twice for those that are three deep.
  ...Array.from({ length: 2 }, (): [RegExp, string] => [/\(([^()]*)\(([^()]*)\)([^()]*)\)/g, '($1, $2$3)']),
  [/\(\s*(?:,\s*)+/g, '('], [/(?:\s*,)*\s*\)/g, ')'],
  [GLUED, unglue],
  // "שלושה רבעים כוס", "3 רבעים כוס"
  [/^(?:שלושה|3) רבעים?(?: של)?(?= )/, 'שלושת רבעי'],
  // "2 שקיות סוכר וניל+כפית תמצית וניל"
  [/(?<=[א-ת)])\+(?=[א-ת\d])/g, ' + '],
  // "כדקה-שתיים", "צהובה 200 מגורדת"
  [/כ?דקה-שתיים/g, '1-2 דקות'], [/^צהובה(?= \d| מגור|$)/, 'גבינה צהובה'],
  // "מיץ מחצי לימון (לא חייב": the page lost the end.
  [/^([^()]+)\(([^()]{2,})$/, '$1($2)'],
  // "עלים מ-3 גבעולי תימין"
  [rx(String.raw`^ה?עלים מ-?\s?(?:כ-?\s?)?(${NUMBER}(?:\s*[-–]\s*${NUMBER})?) (גבעולי|ענפי) (.+)$`), '$1 $2 $3 (רק העלים)'],
  // "אגסים קלופים 8 אגסים בינוניים"
  [/^([א-ת]{3,})((?: [א-ת]+){0,2}) (\d+) \1(?![א-ת])(.*)$/, '$3 $1$2$4'],
  // "1.1/2 כוסות", "0.25רבע כפית", "0.75שלושתרבע כוס": the same number, written in two ways without a space.
  [/^(\d{1,2})\.([1-3])\/([2-4])(?!\d)/, '$1 $2/$3'], [/^(\d*\.\d+)\s?(?:רבע|חצי|שליש|שני שליש|שלושת? ?רבעי?)(?=\s)/, '$1'],
  // "כוס ו 3/4 שמן", "2 כוסות ו-1/4 קמח": the part is of the same cup. But "כוס ו-1/2 כפית" is not.
  [rx(String.raw`^((?:\d+\s*)?)(כוס|כוסות|כף|כפות|כפית|כפיות)\s+ו-?\s?(\d\/\d|${GLYPH})\s+(?!${MEASURED}(?![\p{L}]))(?=[\p{L}(])`), (_, n, by, part) => `${n!.trim() || '1'} ${part} ${by} `],
  // "1 כפי׳ שום", "כליטר וחצי מים", "הוספתי גם 4 שיני שום"
  [/(^|\d\s?)כפי׳(?=\s)/, '$1כפית'], [/^כ-?(?=(?:ליטר|כוס|קילו)(?![א-ת]))/, ''], [/^(?:אני )?(?:הוספתי|שמתי) (?:גם |עוד )?(?=(?:\d|[½¼¾]|חצי |רבע |כוס |כף |כפית ))/, ''],
  // "1.000 גרם"
  [/(?<![\d.])([1-9]\d{0,2})\.(\d{3})(?=\s?(?:גרם|גר|ג׳|מ״ל))/g, '$1$2'],
  // "350 גרם קמח תופח או 2 כוסות קמח תופח"
  [rx(String.raw`^(${AMOUNT}\s*${MEASURED}\s(.{2,40}?)) או (?:${AMOUNT}(?:\s(?:וחצי|ורבע))?\s*${MEASURED}) \2$`), '$1'],
  // "בערך 2 בצלים", "בערך קילו שניצלים"
  [rx(String.raw`^בערך (?=(?:${AMOUNT}|${MEASURED}|חבילה|שקית|צרור)(?![\p{L}]))`), ''],
  // "ביצים (4 ביצים גדולות)", "סוכר (1 כוס, 200 גרם)"
  [/^([א-ת]{3,}) \((\d+) \1(?![א-ת])([^()]*)\)$/, '$2 $1$3'], [rx(String.raw`^([^\d(),]{2,40}?)\s*\((?:כ-)?(${AMOUNT}\s*${MEASURED}), (?:כ-)?${AMOUNT}\s*${MEASURED}\)$`), '$2 $1'],
  // "גזר: 3 יחידות, חתוכות", "ביצים: 4 מופרדות", "תפוחי אדמה - 4-5 קלופים"
  [/^([א-ת]{3,}(?: [א-ת]{3,}){0,2}): (\d+(?:\s?[-–]\s?\d+)?) יחיד(?:ה|ות)(?=,|$)/, '$2 $1'],
  [/^([א-ת]{3,}(?: [א-ת]{3,})?)(?::| [–-]) (\d+(?:\s?[-–]\s?\d+)?),? ([א-ת]+ים|[א-ת]+ות)(?: היטב| דק| גס)?$/, (all, name, n, how) => (stockIdOf(name!) && !stockIdOf(how!) && takeQuantity(`${n} ${how}`)?.quantity.unit === 'piece' && !PACK_IN.test(how!) ? `${n} ${name === 'שום' ? 'שיני שום' : name}, ${how}` : all)],
  // "בצל 1 גדול"
  [/^([א-ת]{2,}(?:״א)?(?: [א-ת]+)?)(?: [–-])? (\d+) ((?:גדול|קטנ|קטן|בינוני|שלמ|שלם|אדומ|אדום|ירוק)(?:ים|ות|ה|ת)?)$/, '$2 $1 $3'],
  // "בצל 2 מטוגן", "ביצה 1 למלית", "גבינה צהובה 200 מגורדת"
  [/^([א-ת]{2,}(?: [א-ת]{2,}){0,2}) (\d+) ([א-ת]{3,})$/, (all, name, n, how) => (stockIdOf(name!) && !stockIdOf(how!) && takeQuantity(`${n} ${how}`)?.quantity.unit === 'piece' && !PACK_IN.test(how!) && !/^(?:דקות|מעלות|אחוז|יחיד)/.test(how!) ? `${n} ${name}, ${how}` : all)],
  // "ביצה 1 למלית ו1 למריחה"
  [/^([א-ת]{3,}) (\d+) (ל[א-ת]{3,}) ו-?\s?(\d+) (ל[א-ת]{3,})$/, (all, name, a, one, b, other) => (stockIdOf(name!) ? `${Number(a) + Number(b)} ${name}, ${one} ו${other}` : all)],
  // "לימון וחצי", "שום - ראש"
  [/^([א-ת]{3,}) וחצי$/, (all, name) => (stockIdOf(name!) ? `1.5 ${name}` : all)], [/^שום(?: [–-])? ראש(?= שלם|$)/, '1 ראש שום'],
  // "גזרים – 2 גדולים מקולפים וחתוכים"
  [/^([א-ת]{3,}(?: [א-ת]{3,}){0,2}) [–-] (\d+) ((?:גדול|קטנ|בינוני|שלמ|קלופ|מקולפ|קצוצ|חתוכ|פרוס)[א-ת]{1,2}(?: [א-ת]+){1,6})$/, (all, name, n, how) => (stockIdOf(name!) ? `${n} ${name}, ${how}` : all)],
  // "בננה אחת בינונית"
  [/^([א-ת]{3,}) (?:אחת|אחד)((?: [א-ת]+)?)$/, (all, name, how) => (stockIdOf(name!) ? `1 ${name}${how}` : all)],
  // "גבינה לבנה 500 גרם 5%"
  [rx(String.raw`^([א-ת ]{3,40}) (${AMOUNT}\s*${MEASURED}) (\d+(?:\.\d+)?%)$`), '$2 $1 $3'],
  // "1/2 לימון סחוט- אפשרי"
  [/(?<=[א-ת)])- (?=[א-ת]{2})(?!כוס|כף|כפית|כפות|כפיות|חצי|רבע|שליש|גרם|קורט)/g, ' – '],
  // "קצת יותר מחצי כוס חלב"
  [ALMOST, ''],
  // "כורכום-כף שטוחה", "מרק עוף- כף": a dash that touches a word.
  [rx(String.raw`^([^\d(:–]*?[א-ת]{2}\)?)(?:-\s?|\s-)(?=(?:${AMOUNT}\s*)?${MEASURED}(?![\p{L}]))`), (all, name) => (takeQuantity(name!) ? all : `${name} – `)],
  // "סוכר כוס וחצי", "חלב שקדים כוס"
  [rx(String.raw`^([^\d(:,–-]{2,40}?)\s(כוס|כף|כפית)(?:\s(וחצי|ורבע))?$`), (all, name, unit, more) => (takeQuantity(name!) || /(?:^|\s)(?:או|של|עם|על|כל|ל)$/.test(name!) ? all : `${unit} ${more ? `${more} ` : ''}${name}`)],
  // "כוסברה קצוצה חצי צרור", "סלרי - 3 גבעולים", "רסק עגבניות 1 קופסה"
  [rx(String.raw`^([^\d(:–]{2,40}?)\s*(?:\s[–-]|:)?\s(${AMOUNT})\s(${COUNTED_BY})(\s*[(,].*)?$`), (all, name, amount, by, more = '') => (takeQuantity(name!) ? all : `${amount} ${of(by!)} ${name}${more}`)],
  // "כמה כפות שמנת": how many was not said.
  [/^כמה (?=(?:כוסות|כפות|כפיות) )/, ''],
  // "כוסברה - צרור", "זרעי חמניה - חופן"
  [/^([א-ת]{3,}(?: [א-ת]+){0,2})(?: [–-]|:) (צרור|חופן|חבילה|שקית|קופסה|גביע)(?=$| \()/, (_, name, by) => `1 ${by!.replace(/^(חביל|קופס)ה$/, '$1ת')} ${name}`],
  // "1 ככפית", "ככף"
  [/^((?:\d+ )?)ככ(?=(?:ף|פית|פות|פיות) )/, '$1כ'],
  // "2 כ׳ סוכר", "2 כפ׳ סוכר"
  [SHORT, '$1 כפות '], [/(^|\s)שק׳(?=\s)/, '$1שקית'],
  // "שוקולד מריר ₪12": what it costs is not how much of it.
  [/\s*(?:₪\s?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s?(?:₪|ש״ח))/g, ''],
  // "מיץ לימון סחוט (מחצי לימון או לפי הטעם)"
  [rx(String.raw`^מיץ (?:לימון|תפוז|ליים)[^\d(]*\(\s*(?:של |מ-?\s?)(${AMOUNT}\s(?:לימון|לימונים|תפוז|תפוזים|ליים))(?![א-ת])[^()]*\)$`), 'מיץ מ-$1'],
  // "0.25 יחידות 2 כפיות שמרים", "10 יחידות שיני שום": the site puts pieces before every line.
  [/^0 יחידות (?=\S)/, ''], [rx(String.raw`^\d+(?:\.\d+)? יחידות (?=${AMOUNT} ?${MEASURED}|קורט)`), ''], [/^(\d+) יחידות (?=שיני )/, '$1 '],
  // "2 (כ-30 גרם) כפות", "1 (או לפי הטעם) פלפל"
  [rx(String.raw`^(${AMOUNT})\s*(\([^()]*\))\s*(${MEASURED})(?=\s)`), '$1 $3 $2'],
  [/^(מיכל|מכל|גביע|חבילה|שקית|קופסה) וחצי /, '1.5 $1 '],
  // "כדי להכין את המנה תזדקקו ל-1 כוס אורז", "לתיבול נשתמש ב-2 כפות שמן"
  [/^[^\d]*(?<![א-ת])(?:תזדקקו|נזדקק|תצטרכו|נצטרך|נשתמש|תשתמשו) (?:ל|ב)?-?\s?(?=\d)/, ''],
  // "ו-2 כוסות מים", "בין 2 ל 4 ביצים"
  [rx(String.raw`^ו-?\s?(?=${NUMBER}\s)`), ''], [/^בין (\d+) ל-?\s?(\d+) (?=\S)/, '$1-$2 '],
  // "$1.20"
  [/,?\s*\$\d+(?:\.\d+)?(?=\))/g, ''], [/\s*\(\)/g, ''],
  // "½1 כוסות", "1/3 1 כוסות": the page drew the fraction on the other side.
  [rx(String.raw`(^|\()\s*(${GLYPH}|\d\/\d)\s?(\d{1,2})(?=\s+(?:${MANY})(?![\p{L}]))`), '$1$3 $2'],
  [rx(String.raw`^(${GLYPH}|\d\/\d)\s?([1-9])(?=\s(?:כוס|כף|כפית)\s)`), '$2 $1'],
  // "2 כוסות מים 1/2"
  [rx(String.raw`^([1-9]) (כוסות|כפות|כפיות) ([^\d()]{2,30}) (\d\/\d|${GLYPH})$`), '$1 $4 $2 $3'], [/^([1-9])-?([¼½¾])\1(?=\s)/, '$1 $2'],
  [rx(String.raw`^((?:${MANY}|משקפיים|כוס|כף|כפית)\s.+?)\s(\d\/\d)\s(\d{1,2})$`), '$1 $3 $2'],
  // "2 and 1/4", "1+1/4", "1-1/2"
  [/^(\d+) (?:and|&) (?=\d\/\d|[½¼¾⅓⅔⅛])/i, '$1 '], [rx(String.raw`(^|\()(\d+)\s*(?:\+\s*|-)(?=\d\/\d|${GLYPH})`), '$1$2 '],
  [/^(optional|אופציונלי|אפשרי(?: (?:ו|אבל |אך )?לא חובה)?|לא חובה|רשות)(?:\s*:|\s[–-])\s*(.+)$/i, '$2 ($1)'], [MAY_ADD, mayAdd as (all: string, ...parts: string[]) => string],
  // "חשוב: 2 ביצים בטמפרטורת החדר"
  [/^(?:חשוב|שימו לב)(?: להוסיף)?\s*:?\s+(.+)$/, (all, rest) => (opensWithQuantity(rest!) ? rest! : all)],
  [/^(?:heaped|heaping|scant|level) (?=t)/i, ''], [/^([\d½¼¾⅓⅔/ ]+) (?:heaped|heaping|scant|level) (?=t)/i, '$1 '],
  [/^([\d½¼¾⅓⅔/ -]+) (?:(?:small|medium|large) )?(?:garlic cloves?|cloves? of garlic|cloves? garlic)(?=$|[\s,(])/i, '$1 cloves garlic'],
  // "1 cup (2 sticks) butter"
  [/^([\d½¼¾⅓⅔./ ]+(?:cups?|g|grams?|tbsp|tablespoons?|oz|ounces?|lbs?|pounds?))\s*\([\d½¼¾⅓⅔./ ]+sticks?\)/i, '$1'],
  // "600 g / 1.2 lb chicken"
  [/^(\d+(?:\.\d+)?(?: ?- ?\d+)? ?(?:g|ml|kg|lb|oz)|[\d/½¼¾ ]+ cups?)\s*\/\s*[\d½¼¾⅓⅔./ -]+ ?(?:g|ml|kg|lb|oz|cups?|tbsp|tsp|sticks?)\b/i, '$1'],
  // "כפית מלח (או לפי הטעם)", "1/2 teaspoon salt (or to taste)", "1 כפית מלח או לפי טעם"
  [/\s*\((?:או |או יותר,? ?|or |plus (?:more|extra),? ?)(?:לפי ה?(?:טעם|צורך)|to taste|as needed)[^()]*\)/i, ''],
  [/^(.*\d.*|(?:כף|כפית|כוס) .*)\s(?:או|or)\s(?:לפי ה?(?:טעם|צורך)|to taste)$/i, '$1'],
  // "5 גרם או 1 1/2 כפיות שמרים", "400 גרם קמח או 3 כוסות": two ways to measure the same thing. A weight is the better of them.
  [rx(String.raw`^((?:${AMOUNT})?\s*(?:${PACK}|${MEASURED}))\s+או\s+(${AMOUNT}\s*${MEASURED})\s+(?=[\p{L}])`, 'iu'), (_, a, b) => `${PACK_IN.test(a) ? b : a} `],
  [rx(String.raw`^(${AMOUNT}\s*${MEASURED}\s.+?)\s+או\s+(?:כ-)?${AMOUNT}\s*${MEASURED}$`), '$1'],
  // "אבקת אפייה שקית אחת"
  [/^([^\d(]+?) (שקית|שקיק|חבילה|קופסה|קופסא|פחית|גביע|מיכל|מכל) (?:אחת|אחד)$/, '1 $2 $1'],
  // "לחם: 4 פרוסות"
  [/^([^\d:(]{2,30}?)\s*(?::|\s[–-])\s*(\d+) (פרוסות|חתיכות|ענפים|גבעולים|עלים)$/, '$2 $3 $1'],
  // "פלפלים – 12 פלפלים אדומים"
  [/^([א-ת]{3,}) [–-] (?=(?:כ-)?\d+ \1(?![א-ת]))/, ''],
  [/^מלח פלפל(?= (?!שחור|לבן|גרוס|טחון|אנגלי|לפי)[א-ת])/, 'מלח, פלפל,'], [/^מלח פלפל(?= |$)/, 'מלח, פלפל'],
  // "מיץ לימון - מחצי לימון", "מיץ וגרידת לימון מ-1/2 לימון"
  [/^מיץ (?:לימון|תפוז|ליים) (?:[–-] )?מ-?\s?(?=\d|[½¼¾]|חצי|לימון|תפוז|ליים|שני)/, 'מיץ מ-'], [/^מיץ וגרידת (?:לימון|תפוז) מ-?\s?(.+)$/, '$1 (מיץ וגרידה)'],
];

export const straighten = (line: string): string => FIXES.reduce((s, [from, to]) => s.replace(from, to as string), line);
