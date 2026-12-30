import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { toFile } from '../github/client';
import { amountText, buildRecipe, dropIngredient, emptyForm, eraseWholeLabel, fromLabels, insertLabel, labelsOf, timeText, toForm, toLabels, unlinked, type Form } from './form';
import { lookOf } from './pantry';

const get = (id: string) => recipes.find(r => r.id === id)!;
const cake = get('lemon-cake');
const edit = (form: Form, original = cake, versionLabel?: string) => buildRecipe(form, { id: versionLabel ? 'mine' : original.id, original, versionLabel, book: recipes });

describe('opening and saving without a change', () => {
  it.each(recipes.map(r => [r.id, r] as const))('%s stays exactly the same', (_, r) => {
    const { recipe, errors, missing } = edit(toForm(r), r);
    expect({ errors, missing }).toEqual({ errors: [], missing: [] });
    expect(toFile(recipe!)).toBe(toFile(r));
  });
  it.each(recipes.map(r => [r.id, r] as const))('%s: labels lead back to the same text', (_, r) => {
    const labels = labelsOf(toForm(r));
    expect(new Set(labels.values()).size).toBe(labels.size);
    for (const t of r.steps.flatMap(s => [s.short, s.detailed!, s.time ?? ''])) {
      const shown = toLabels(t, labels);
      expect(shown).not.toMatch(/[{}]/);
      expect(fromLabels(shown, labels)).toBe(t);
      expect(toLabels(fromLabels(shown, labels), labels)).toBe(shown);
    }
  });
  it('writes files exactly as they are in the repository', () => {
    const dir = 'src/data/recipes/samples';
    for (const f of readdirSync(dir)) {
      const text = readFileSync(`${dir}/${f}`, 'utf8');
      expect(toFile(get((JSON.parse(text) as { id: string }).id)), f).toBe(text);
    }
  });
});

describe('labels', () => {
  const labels = labelsOf(toForm(cake));
  it('follow a new name of the ingredient', () => {
    const form = toForm(cake);
    form.parts[0]!.ingredients.find(i => i.id === 'sugar')!.name = 'סוכר חום';
    expect(toLabels('{eggs} + {sugar}', labelsOf(form))).toBe('[ביצים] + [סוכר חום]');
  });
  it('keep what is still being typed', () => expect(fromLabels('עם [סוכ', labels)).toBe('עם [סוכ'));
  it('number two ingredients with one name', () => {
    const form = emptyForm();
    form.parts[0]!.ingredients.forEach(i => { i.name = 'סוכר'; });
    expect([...labelsOf(form).values()]).toEqual(['סוכר', 'סוכר 2', 'סוכר 3']);
  });
  it('are erased whole', () => {
    expect(eraseWholeLabel('עם [סוכר] ומים', 'עם [סוכר ומים', 8)).toEqual({ text: 'עם  ומים', caret: 3 });
    expect(eraseWholeLabel('עם [סוכר] ומים', 'עם [סוכר] ומי', 13)).toEqual({ text: 'עם [סוכר] ומי', caret: 13 });
  });
  it('take the place of a name that is already written', () => {
    expect(insertLabel('מערבבים קמח וסוכר', 0, 'סוכר').text).toBe('מערבבים קמח ו-[סוכר]');
    expect(insertLabel('מערבבים את הקמח היטב', 0, 'קמח').text).toBe('מערבבים את [קמח] היטב');
    expect(insertLabel('מוסיפים', 7, 'קמח')).toEqual({ text: 'מוסיפים [קמח]', caret: 13 });
    expect(insertLabel('[קמח מצה] ועוד', 14, 'קמח').text).toBe('[קמח מצה] ועוד [קמח]');
  });
  it('are offered for names that are not linked yet', () => {
    expect(unlinked('טורפים סוכר עם {eggs}', labels)).toEqual(['sugar']);
  });
  it('turn into plain words when the ingredient is removed', () => {
    const form = dropIngredient(toForm(cake), 'sugar');
    expect(form.steps.find(s => s.id === 'whisk')!.short).toBe('{eggs} + סוכר, עד בהיר.');
    expect(edit(form).recipe!.parts[0]!.ingredients.some(i => i.id === 'sugar')).toBe(false);
  });
});

describe('editing', () => {
  it('changes an amount and nothing else', () => {
    const form = toForm(cake);
    form.parts[0]!.ingredients.find(i => i.id === 'sugar')!.amount = '¾';
    const { recipe } = edit(form);
    const expected = structuredClone(cake);
    expected.parts[0]!.ingredients.find(i => i.id === 'sugar')!.amount = 0.75;
    expect(recipe).toEqual(expected);
  });
  it('gives a renamed ingredient its own colour and weight', () => {
    const form = toForm(cake);
    form.parts[0]!.ingredients.find(i => i.id === 'sugar')!.name = 'סוכר חום';
    expect(edit(form).recipe!.parts[0]!.ingredients.find(i => i.id === 'sugar')).toMatchObject({ color: '#C98B4A', metric: { per: 200, unit: 'גרם' } });
  });
  it('makes a version beside the original', () => {
    const form = toForm(cake);
    form.title = 'עוגת לימון פחות מתוקה';
    const { recipe } = edit(form, cake, 'שלי');
    expect(recipe).toMatchObject({ id: 'mine', dish: cake.title, title: 'עוגת לימון פחות מתוקה', source: { kind: 'own', label: 'שלי' } });
    expect(recipe).not.toHaveProperty('isSample');
    const again = buildRecipe(form, { id: 'mine2', original: cake, versionLabel: 'שלי', book: [...recipes, recipe!] });
    expect(again.errors[0]!.field).toBe('version');
  });
  it('keeps versions together when one of them gets a new name', () => {
    const mom = get('sweet-chicken-mom');
    const form = toForm(mom);
    form.title = 'שם אחר';
    expect(edit(form, mom).recipe).toMatchObject({ title: 'שם אחר', dish: 'חזה עוף מתוק' });
    form.category = 'soups';
    expect(edit(form, mom).errors[0]!.field).toBe('category');
  });
  it('refuses the name of another dish', () => {
    const form = toForm(cake);
    form.title = 'חלה';
    expect(edit(form).errors[0]!.field).toBe('title');
  });
  it('becomes a draft when a detailed text is erased', () => {
    const form = toForm(cake);
    form.steps[1]!.detailed = '';
    const { recipe, missing } = edit(form);
    expect(recipe!.draft).toBe(true);
    expect(missing).toEqual(['שלב 2: חסר נוסח מפורט']);
  });
  it('drops signs that would break the text', () => {
    const form = toForm(cake);
    form.steps[1]!.short = '{eggs}  + {sugar} | # }';
    expect(edit(form).recipe!.steps[1]!.short).toBe('{eggs} + {sugar}');
  });
});

describe('a recipe from scratch', () => {
  const filled = () => {
    const form = emptyForm('salads');
    Object.assign(form, { title: 'סלט עגבניות', kosher: 'פרווה', minutes: '10', tags: 'קל, קל ,שבת' });
    const [a, b] = form.parts[0]!.ingredients;
    Object.assign(a!, { name: 'עגבניות', unit: 'piece', amount: '4' });
    Object.assign(b!, { name: 'שמן זית', unit: 'tbsp', amount: '2' });
    Object.assign(form.steps[0]!, { verb: 'חותכים', short: '{i1} לקוביות.' });
    return form;
  };
  const create = (form: Form) => buildRecipe(form, { id: 'own-1', original: null, book: recipes });
  it('needs only the short text', () => {
    const { recipe, errors, missing } = create(filled());
    expect(errors).toEqual([]);
    expect(recipe).toMatchObject({ draft: true, totalTime: '10 דקות', tags: ['קל', 'שבת'], source: { kind: 'own', label: 'שלי' } });
    expect(recipe!.parts[0]!.ingredients).toMatchObject([{ vessel: 'tomato', singular: 'עגבנייה' }, { vessel: 'tbsp', metric: { per: 15, unit: 'מ״ל' } }]);
    expect(missing).toContain('שמן זית: הכמות לא מופיעה באף שלב');
  });
  it('is not a draft once everything is there', () => {
    const form = filled();
    Object.assign(form.steps[0]!, { short: '{i1} + {i2}', detailed: 'חותכים {i1} ומוסיפים {i2}.', doneWhen: 'הכול מבריק.' });
    expect(create(form)).toMatchObject({ missing: [], errors: [] });
    expect(create(form).recipe).not.toHaveProperty('draft');
  });
  it('says what is missing, and where', () => {
    expect(create(emptyForm()).errors.map(e => e.field)).toEqual(['title', 'category', 'kosher', 'minutes', 'name:i1', 'short:s1']);
    const form = filled();
    form.parts[0]!.ingredients[1]!.amount = 'קצת';
    form.steps[0]!.short = '[עגבניה] לקוביות';
    expect(create(form).errors.map(e => e.field)).toEqual(['short:s1', 'amount:i2']);
  });
  it('refuses a name that is already in the book', () => {
    const form = filled();
    form.title = 'חלה';
    expect(create(form).errors[0]!.field).toBe('title');
  });
});

describe('words and numbers', () => {
  it('writes times the way people say them', () =>
    expect([1, 15, 30, 40, 60, 75, 90, 100, 120, 150, 180].map(timeText)).toEqual(['דקה', 'רבע שעה', 'חצי שעה', '40 דקות', 'שעה', 'שעה ורבע', 'שעה וחצי', 'שעה ו-40 דקות', 'שעתיים', 'שעתיים וחצי', '3 שעות']));
  it('writes amounts that can be read back', () => expect([0.5, 1 / 3, 2.25, 600, 1.4].map(amountText)).toEqual(['½', '⅓', '2¼', '600', '1.4']));
  it('knows ingredients by name', () => {
    expect(lookOf('שומשום', 'tbsp', 1).color).not.toBe(lookOf('שום', 'tbsp', 1).color);
    expect(lookOf('בצלים קצוצים', 'piece', 2)).toMatchObject({ vessel: 'onion' });
    expect(lookOf('בצלים קצוצים', 'piece', 2)).not.toHaveProperty('singular');
    expect(lookOf('ביצים', 'piece', 2)).toMatchObject({ vessel: 'egg', singular: 'ביצה' });
    expect(lookOf('קמח מלא', 'cup', 2)).toMatchObject({ metric: { per: 140, unit: 'גרם' } });
    expect(lookOf('חמאת בוטנים', 'tbsp', 2)).toMatchObject({ color: '#D9BE8C' });
    expect(lookOf('משהו לא מוכר', 'cup', 1)).not.toHaveProperty('metric');
  });
});
