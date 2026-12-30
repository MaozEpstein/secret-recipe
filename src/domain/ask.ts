import { DIETS, type DietId } from './diet';
import { parseDuration } from './duration';

/** A sentence, taken apart: "עוף בלי ביצים עד 40 דקות" asks for chicken, no eggs, at most 40 minutes. */
export interface Asked {
  /** What is left to look for by its words. */
  text: string;
  maxMinutes?: number;
  without: string[];
  diets: DietId[];
}

const NUMBERS: Record<string, string> = { חמש: '5', עשר: '10', עשרים: '20', שלושים: '30', ארבעים: '40', חמישים: '50' };
const DIET_WORDS: Record<string, DietId> = { גלוטן: 'gluten', חלב: 'milk', חלבי: 'milk', ביצים: 'eggs', ביצה: 'eggs', אגוזים: 'nuts', סוכר: 'sugar' };
/** They join the words of a request and ask for nothing themselves. */
const FILLER = /^(עם|מתכון|מתכונים|למתכון|משהו|אני|רוצה|רוצים|צריך|צריכה|בא|לי|לנו|של|יש|שיש|בו|גם|זה|קצת|לא|יותר|להכין|שלוקח|לוקח|בערך)$/;
const TIME = /(?:^|\s)(?:עד|פחות מ-?|תוך|ב-?(?=\d))\s*((?:חצי שעה|רבע שעה|שלושת רבעי שעה|שעתיים|שעה|\d+|חמש|עשר|עשרים|שלושים|ארבעים|חמישים)(?:\s+(?:וחצי|ורבע|ושלושת רבעי))?(?:\s*(?:דקות|דקה|דק[׳'’]?|שעות))?)(?=\s|$|,)/;

export function understand(sentence: string): Asked {
  const found: Asked = { text: '', without: [], diets: [] };
  let rest = sentence.replace(/[,.!?]+/g, ' ').replace(/\s+/g, ' ');

  const time = rest.match(TIME);
  if (time) {
    const minutes = parseDuration(time[1]!.trim().replace(/^[א-ת]+(?=$|\s+דק)/, w => NUMBERS[w] ?? w));
    // While "עד 4" is still being typed it may become 40, and is not a time to filter by.
    if (minutes && minutes.to >= 5) { found.maxMinutes = Math.round(minutes.to); rest = rest.replace(time[0], ' '); }
  }

  const words = rest.trim().split(/\s+/).filter(Boolean);
  const left: string[] = [];
  for (let k = 0; k < words.length; k++) {
    const word = words[k]!;
    if (!/^(ו?בלי|ו?ללא)$/.test(word)) { left.push(word); continue; }
    // "בלי ביצים וחלב": what follows with ו is left out as well.
    let any = false;
    while (k + 1 < words.length && (!any || /^ו[א-ת]{2}/.test(words[k + 1]!)) && !/^(ו?בלי|ו?ללא|ו?עם|עד)$/.test(words[k + 1]!)) {
      const name = any ? words[k + 1]!.slice(1) : words[k + 1]!;
      const diet = DIET_WORDS[name];
      if (diet) found.diets.push(diet); else found.without.push(name);
      any = true;
      k++;
    }
  }
  const useful = left.filter(w => !FILLER.test(w));
  // "עם" by itself may be the beginning of a word.
  found.text = (useful.length || found.maxMinutes || found.without.length || found.diets.length ? useful : left).join(' ');
  found.diets = [...new Set(found.diets)];
  found.without = [...new Set(found.without)];
  return found;
}

export const dietName = (id: DietId) => DIETS.find(d => d.id === id)!.name;
