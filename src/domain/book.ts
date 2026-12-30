import { CATEGORY_IDS, type CategoryId } from '../theme/categories';
import { SOURCE_KINDS, type Recipe } from './recipe';

/** One dish, with every version of it: Mom's, the one from Instagram, the AI's. */
export interface Dish {
  name: string;
  category: CategoryId;
  topic: string | undefined;
  versions: Recipe[];
}

/** Dishes about the same thing ("חזה עוף"). `name` is set only when there are at least two. */
export interface TopicGroup {
  name: string | undefined;
  dishes: Dish[];
}

const byName = (a: string, b: string) => a.localeCompare(b, 'he');
export const dishName = (recipe: Recipe) => recipe.dish ?? recipe.title;

/** Family versions first, then the others. */
const byKind = (a: Recipe, b: Recipe) => SOURCE_KINDS.indexOf(a.source.kind) - SOURCE_KINDS.indexOf(b.source.kind) || byName(a.source.label, b.source.label);

export function groupDishes(recipes: Recipe[]): Dish[] {
  const dishes = new Map<string, Dish>();
  for (const r of recipes) {
    const key = `${r.category}/${dishName(r)}`;
    const dish = dishes.get(key);
    if (dish) dish.versions.push(r);
    else dishes.set(key, { name: dishName(r), category: r.category, topic: r.topic, versions: [r] });
  }
  for (const d of dishes.values()) d.versions.sort(byKind);
  return [...dishes.values()].sort((a, b) => byName(a.name, b.name));
}

/** Single dishes first, then topics: a dish that follows a topic would look like a part of it. */
export function groupTopics(dishes: Dish[]): TopicGroup[] {
  const groups = new Map<string, TopicGroup>();
  for (const d of dishes) {
    const alone = !d.topic || dishes.filter(x => x.topic === d.topic).length < 2;
    const key = alone ? `dish:${d.name}` : `topic:${d.topic}`;
    const group = groups.get(key);
    if (group) group.dishes.push(d);
    else groups.set(key, { name: alone ? undefined : d.topic, dishes: [d] });
  }
  return [...groups.values()].sort((a, b) => Number(Boolean(a.name)) - Number(Boolean(b.name)) || byName(a.name ?? a.dishes[0]!.name, b.name ?? b.dishes[0]!.name));
}

export interface CategoryPage {
  id: CategoryId;
  count: number;
  groups: TopicGroup[];
}

export const buildBook = (recipes: Recipe[]): CategoryPage[] => CATEGORY_IDS.map(id => {
  const own = recipes.filter(r => r.category === id);
  return { id, count: own.length, groups: groupTopics(groupDishes(own)) };
});

/** The other versions of the same dish, this one included. */
export const versionsOf = (recipe: Recipe, recipes: Recipe[]): Recipe[] =>
  recipes.filter(r => dishName(r) === dishName(recipe) && r.category === recipe.category).sort(byKind);

/**
 * Two devices may each add a version with the same name, or move a dish while the other adds to it, before they hear of
 * each other. Such a pair is settled here: the first one decides for the dish, and the second gets a number.
 */
export function settled(recipes: Recipe[]): Recipe[] {
  if (!bookProblems(recipes).length) return recipes;
  const first = new Map<string, Recipe>(), labels = new Set<string>();
  return recipes.map(r => {
    const name = dishName(r), lead = first.get(name);
    let next = r;
    if (!lead) first.set(name, r);
    else if (lead.category !== r.category || lead.topic !== r.topic) { const { topic: _, ...rest } = r; next = { ...rest, category: lead.category, ...(lead.topic && { topic: lead.topic }) }; }
    const { label } = r.source;
    for (let n = 2; labels.has(`${name}/${next.source.label}`); n++) next = { ...next, source: { ...next.source, label: `${label.slice(0, 11)} ${n}` } };
    labels.add(`${name}/${next.source.label}`);
    return next;
  });
}

/** What must hold between recipes, which no single recipe file can check. */
export function bookProblems(recipes: Recipe[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const dishes = new Map<string, Recipe>();
  const labels = new Set<string>();
  for (const r of recipes) {
    if (ids.has(r.id)) problems.push(`two recipes have the id ${r.id}`);
    ids.add(r.id);
    const first = dishes.get(dishName(r));
    if (!first) dishes.set(dishName(r), r);
    else {
      if (first.category !== r.category) problems.push(`${r.id} and ${first.id} are the same dish in two categories`);
      if (first.topic !== r.topic) problems.push(`${r.id} and ${first.id} are the same dish under two topics`);
    }
    const label = `${dishName(r)}/${r.source.label}`;
    if (labels.has(label)) problems.push(`${r.id}: "${dishName(r)}" already has a version called "${r.source.label}"`);
    labels.add(label);
  }
  return problems;
}
