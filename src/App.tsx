import { useEffect, useSyncExternalStore } from 'react';
import { findRecipe } from './data';
import { HomeScreen } from './screens/HomeScreen';
import { RecipeScreen } from './screens/RecipeScreen';
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from './theme/categories';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/** #/lemon-cake is a recipe, #/category/meat the book open at a category, anything else the book. */
export function App() {
  const path = useSyncExternalStore(subscribe, () => window.location.hash).replace(/^#\/?/, '');
  const recipe = findRecipe(path);
  const asked = path.replace(/^category\//, '');
  const category = path.startsWith('category/') && CATEGORY_IDS.includes(asked as CategoryId) ? (asked as CategoryId) : null;

  useEffect(() => {
    const here = recipe?.title ?? (category && CATEGORIES[category].name);
    document.title = here ? `${here} · המתכון הסודי` : 'המתכון הסודי';
    // The strip behind the phone's clock continues the colour at the top of the screen.
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', recipe ? CATEGORIES[recipe.category].hero : '#fcfcfd');
  }, [recipe, category]);

  return recipe ? <RecipeScreen key={recipe.id} recipe={recipe} /> : <HomeScreen category={category} />;
}
