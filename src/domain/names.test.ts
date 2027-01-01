import { expect, it } from 'vitest';
import { breaksDiet, isDairy, isMeat, type DietId } from './diet';
import { isRefused } from './search';
import { goodOf } from './shopping';
import { stockIdOf } from './stock';

it.each([
  ['בישקוטים', 'eggs'], ['ביצת עין', 'eggs'], ['חביתה', 'eggs'], ['עלי פילו', 'gluten'], ['פתיבר', 'gluten'], ['וופלים', 'gluten'], ['גלידת וניל', 'milk'], ['גבינת צפתית', 'milk'], ['בריי', 'milk'], ['טל העמק', 'milk'], ['לבנה', 'milk'], ['במבה', 'nuts'], ['רוטב ווסטרשייר', 'fish'],
] as const)('%s has %s', (name, diet) => expect(breaksDiet(name, [diet])).toBe(true));
it('is not fooled by a likeness', () => {
  expect(breaksDiet('כפית סוכר', ['gluten'])).toBe(false);
  expect(breaksDiet('יין לבן', ['milk'])).toBe(false);
  expect(breaksDiet('שוקולד לבן', ['milk'])).toBe(true);
  expect(isMeat('טל העמק')).toBe(false);
});

it.each<[string, DietId]>([
  ['קוואקר', 'gluten'], ['מחמצת', 'gluten'], ['סמולינה', 'gluten'], ['ריגטוני', 'gluten'], ['קונכיות', 'gluten'], ['באגט', 'gluten'], ['פירורי לחם, אפשר פירורי לחם ללא גלוטן', 'gluten'], ['רוויון', 'milk'], ['פקורינו', 'milk'], ['חלב (אפשר סויה)', 'milk'], ['שמנת מתוקה (או תחליף צמחי)', 'milk'],
  ['ברי צרפתי', 'milk'], ['פלפל ודוקה', 'sesame'], ['אגוזי מלך וקוקוס', 'nuts'], ['פסטה מבושלת ברוטב עגבניות', 'gluten'], ['קמח לבן ושעועית', 'gluten'], ['חלה וקמח', 'eggs'], ['פילה אמנון בתבלין דגים', 'fish'], ['אבקת חלבון ביצה', 'eggs'], ['חמאת בוטנים וחמאה', 'milk'], ['טמפורה', 'gluten'], ['אלבומין', 'eggs'],
  ['קוד', 'fish'], ['פילה הייק', 'fish'], ['קאשיו', 'nuts'], ['רוטב הולנדייז', 'eggs'], ['חלווה', 'sesame'], ['יין אדום', 'alcohol'], ['רום', 'alcohol'],
])('%s has %s in it', (name, diet) => expect(breaksDiet(name, [diet])).toBe(true));
it.each<[string, DietId]>([
  ['גוג׳י ברי', 'milk'], ['קמח תפו"א', 'gluten'], ['חסה בדוקה', 'sesame'], ['קמח אורז', 'gluten'], ['שברי פיסטוק', 'milk'], ['קמח ארורוט', 'gluten'], ['קמח טף', 'gluten'], ['אגוז מוסקט', 'nuts'], ['זעתר טרי', 'sesame'], ['קורנפלור במקום ביצה', 'eggs'], ['שיני שום', 'alcohol'], ['חומץ בן יין', 'alcohol'], ['שוקולד מריר ללא סוכר', 'sugar'], ['סולת', 'fish'], ['בסיס לפיצה', 'fish'],
])('%s has no %s', (name, diet) => expect(breaksDiet(name, [diet])).toBe(false));
it.each(['סינטה', 'בריסקט', 'קבנוס', 'חזה עוף וכרובית', 'חזה עוף ברוטב סויה', 'נקניקיות עוף ותירס', 'בשר טחון, אפשר טבעוני'])('%s is meat', name => expect(isMeat(name)).toBe(true));
it.each(['סטייק כרובית', 'לבבות חסה', 'לחמניות המבורגר', 'המבורגר צמחוני', 'מלח לבשר', 'בצלי שאלוט', 'שוקולד'])('%s is not meat', name => expect(isMeat(name)).toBe(false));
it.each(['שמנת קוקוס', 'קצפת צמחית', 'גבינת טופו'])('%s is not dairy', name => expect(isDairy(name)).toBe(false));
it('gives nobody what they refused under another name', () => {
  for (const [name, food] of [['בשר בקר טחון', 'בקר'], ['כרפס', 'סלרי'], ['שמפיניון', 'פטריות'], ['בצלי שאלוט', 'בצל'], ['גבינת עיזים', 'גבינות']] as const) expect(isRefused(name, food), name).toBe(true);
  for (const [name, food] of [['שום', 'בצל'], ['עוף', 'בקר']] as const) expect(isRefused(name, food), name).toBe(false);
});
it('does not take one word for another that sounds like it', () => {
  expect(stockIdOf('תירס משומר')).toBe('corn');
  expect(stockIdOf('מלח, כפית')).toBe('salt');
  expect(goodOf('סרדינים במים')).not.toBeNull();
  expect(goodOf('לחם')?.department).toBe('bread');
});
it('buys a special package for what is without something', () => {
  for (const name of ['פירורי לחם ללא גלוטן', 'חלב ללא לקטוז', 'יוגורט סויה', 'מיונז טבעוני', 'גבינה צהובה טבעונית', 'פסטה ללא גלוטן']) expect(goodOf(name), name).toMatchObject({ key: name, stock: null });
  expect(goodOf('חמאה ללא מלח')?.key).toBe('butter');
  expect(goodOf('סויה, כהה')?.key).toBe('soy');
});
