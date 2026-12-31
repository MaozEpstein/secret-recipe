import { z } from 'zod';
import { CATEGORY_IDS } from '../theme/categories';
import { referencedIds } from './stepText';

// Zod's faster mode builds code from text, which the published site's security rules forbid.
z.config({ jitless: true });

export const UNITS = ['cup', 'tbsp', 'tsp', 'pinch', 'gram', 'ml', 'clove', 'piece'] as const;
export type Unit = (typeof UNITS)[number];

export const VESSELS = ['cup', 'tbsp', 'tsp', 'egg', 'lemon', 'onion', 'clove', 'pack', 'tomato', 'pepper', 'cucumber', 'carrot', 'drumstick', 'fish'] as const;
export type VesselKind = (typeof VESSELS)[number];

/** Where a version of a dish came from. */
export const SOURCE_KINDS = ['own', 'family', 'instagram', 'web', 'book', 'ai'] as const;

const id = z.string().regex(/^[a-z][a-z0-9-]*$/);
const text = z.string().trim().min(1);

const ingredientSchema = z.strictObject({
  id,
  name: text,
  /** Name used when the amount is exactly one: "ביצה" for "ביצים". */
  singular: text.optional(),
  /** Shorter name for use inside a step. */
  short: text.optional(),
  shortSingular: text.optional(),
  amount: z.number().positive(),
  unit: z.enum(UNITS),
  /** Weight or volume of one unit, shown beside the amount. */
  metric: z.strictObject({ per: z.number().positive(), unit: z.enum(['גרם', 'מ״ל']) }).optional(),
  vessel: z.enum(VESSELS),
  /** How much of the ingredient one drawn vessel holds, in units. Defaults to 1. */
  vesselHolds: z.number().positive().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i),
  /** What fits this ingredient in this recipe, better than the general table. The amount replaces all of it. */
  substitutes: z.array(z.strictObject({ name: text, amount: z.number().positive(), unit: z.enum(UNITS), note: text })).optional(),
});

const stepSchema = z.strictObject({
  id,
  /** The command that opens the step, one word. */
  verb: text,
  time: text.optional(),
  short: text,
  /** Both may be missing only in a draft. */
  detailed: text.optional(),
  doneWhen: text.optional(),
  /** The scaling note belongs to this step and is repeated in it. */
  showsScalingNote: z.boolean().optional(),
});

const scalingSchema = z.strictObject({
  /** The rule applies to every scale up to and including this one. */
  upTo: z.number().positive(),
  /** How it is cooked at this scale. "{n}" is the number of pans or rounds: the scale as a whole number, at least 2. */
  setup: text,
  time: text,
  note: text.optional(),
});

const noteSchema = z.strictObject({ id, date: z.iso.date(), text });

export const recipeSchema = z
  .strictObject({
    id,
    title: text,
    category: z.enum(CATEGORY_IDS),
    /** What it is about, shared by different dishes: "חזה עוף". */
    topic: text.optional(),
    /** The dish this is one version of. Recipes with the same dish are shown together. Defaults to the title. */
    dish: text.optional(),
    /** The id of the recipe or of the improvised dish that this one was adapted from, for what is known only about that one. */
    root: id.optional(),
    kosher: z.enum(['בשרי', 'חלבי', 'פרווה']),
    tags: z.array(text),
    servings: z.strictObject({ amount: z.number().positive(), one: text, many: text }),
    /** As it is shown: "שעה ורבע". */
    totalTime: text,
    /** The same time as a number, for filtering. */
    totalMinutes: z.number().int().positive(),
    /** Without one, the category's drawing is shown. */
    illustration: z.strictObject({
      id,
      alt: text,
      /** The drawing shows the whole dish, rather than running off the right edge. */
      whole: z.boolean().optional(),
    }).optional(),
    source: z.strictObject({
      kind: z.enum(SOURCE_KINDS),
      /** Names this version beside the others of its dish: "אמא", "אינסטגרם", "AI". */
      label: text,
      url: z.url().optional(),
      story: text.optional(),
      photo: text.optional(),
    }),
    isSample: z.boolean().optional(),
    /** Written in the app and not finished: detailed texts may be missing, and ingredients may be unused. */
    draft: z.boolean().optional(),
    /** What the cook wants to remember next time. */
    notes: z.array(noteSchema).optional(),
    parts: z.array(z.strictObject({ name: text, ingredients: z.array(ingredientSchema).min(1) })).min(1),
    steps: z.array(stepSchema).min(1),
    scaling: z.array(scalingSchema).min(1),
  })
  .superRefine((recipe, ctx) => {
    const ids = recipe.parts.flatMap(p => p.ingredients.map(i => i.id));
    const known = new Set(ids);
    if (known.size !== ids.length) ctx.addIssue({ code: 'custom', message: 'two ingredients share an id' });
    if (new Set(recipe.steps.map(s => s.id)).size !== recipe.steps.length)
      ctx.addIssue({ code: 'custom', message: 'two steps share an id' });

    const used = new Set<string>();
    recipe.steps.forEach(step => {
      const inShort = referencedIds(step.short);
      if (!recipe.draft && !(step.detailed && step.doneWhen))
        ctx.addIssue({ code: 'custom', message: `step ${step.id}: only a draft may lack the detailed text or the sign that it is done` });
      const inDetailed = referencedIds(step.detailed ?? step.short);
      for (const ref of [...inShort, ...inDetailed]) {
        used.add(ref);
        if (!known.has(ref)) ctx.addIssue({ code: 'custom', message: `step ${step.id} refers to unknown ingredient ${ref}` });
      }
      // The short and the detailed text must ask for the same ingredients.
      if (!recipe.draft && [...new Set(inShort)].sort().join() !== [...new Set(inDetailed)].sort().join())
        ctx.addIssue({ code: 'custom', message: `step ${step.id}: short and detailed use different ingredients` });
    });
    if (!recipe.draft) for (const i of ids) if (!used.has(i)) ctx.addIssue({ code: 'custom', message: `ingredient ${i} is never used in a step` });

    recipe.scaling.forEach((rule, k) => {
      const before = recipe.scaling[k - 1];
      if (before && before.upTo >= rule.upTo) ctx.addIssue({ code: 'custom', message: 'scaling rules must be in rising order' });
    });
  });

export type Recipe = z.infer<typeof recipeSchema>;
/** What a recipe is by its origin: a version that was kept has a new id, and is still the same cake. */
export const rootOf = (r: Pick<Recipe, 'id' | 'root'>): string => r.root ?? r.id.split('--fit-')[0]!;
export type Ingredient = Recipe['parts'][number]['ingredients'][number];
export type Note = NonNullable<Recipe['notes']>[number];
export type Step = Recipe['steps'][number];
