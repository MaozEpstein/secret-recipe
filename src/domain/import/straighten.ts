import { GLYPH, MEASURED, NUMBER, PACKS, WORD } from './quantity';

const rx = (s: string, flags = 'u') => new RegExp(s, flags);
const MANY = 'כוסות|כפות|כפיות|גרם|ק״ג|קילו|ליטר|מ״ל|גביעים|מיכלים|מכלים|חבילות|שקיות|קופסאות|cups|tablespoons|teaspoons';
const PACK = [...PACKS].join('|');
const AMOUNT = `(?:${NUMBER}|${WORD})`;
const PACK_IN = rx(PACK);

/** What sites do to a line, and is not part of the ingredient. Each row: what is found, and what is written instead. */
const FIXES: Array<[RegExp, string | ((all: string, ...parts: string[]) => string)]> = [
  // Brackets inside brackets, twice for those that are three deep.
  ...Array.from({ length: 2 }, (): [RegExp, string] => [/\(([^()]*)\(([^()]*)\)([^()]*)\)/g, '($1, $2$3)']),
  [/\(\s*(?:,\s*)+/g, '('], [/(?:\s*,)*\s*\)/g, ')'],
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
  [rx(String.raw`(^|\()(${GLYPH}|\d\/\d)\s?(\d{1,2})(?=\s+(?:${MANY})(?![\p{L}]))`), '$1$3 $2'],
  [rx(String.raw`^((?:${MANY})\s.+?)\s(\d\/\d)\s(\d{1,2})$`), '$1 $3 $2'],
  // "2 and 1/4", "1+1/4", "1-1/2"
  [/^(\d+) (?:and|&) (?=\d\/\d|[½¼¾⅓⅔⅛])/i, '$1 '], [rx(String.raw`^(\d+)\s*(?:\+\s*|-)(?=\d\/\d|${GLYPH})`), '$1 '],
  [/^(optional|אופציונלי|אפשרי|רשות)\s*:\s*(.+)$/i, '$2 ($1)'], [/^אפשר (?:גם )?להוסיף (?:גם )?(.+)$/, '$1 (לא חובה)'],
  [/^(?:heaped|heaping|scant|level) (?=t)/i, ''], [/^([\d½¼¾⅓⅔/ ]+) (?:heaped|heaping|scant|level) (?=t)/i, '$1 '],
  [/^([\d½¼¾⅓⅔/ -]+) (?:(?:small|medium|large) )?(?:garlic cloves?|cloves? of garlic|cloves? garlic)(?=$|[\s,(])/i, '$1 cloves garlic'],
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
  [/^מלח פלפל(?= |$)/, 'מלח, פלפל'],
  // "מיץ לימון - מחצי לימון", "מיץ וגרידת לימון מ-1/2 לימון"
  [/^מיץ (?:לימון|תפוז|ליים) [–-] מ-?\s?/, 'מיץ מ-'], [/^מיץ וגרידת (?:לימון|תפוז) מ-?\s?(.+)$/, '$1 (מיץ וגרידה)'],
];

export const straighten = (line: string): string => FIXES.reduce((s, [from, to]) => s.replace(from, to as string), line);
