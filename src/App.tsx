import { useEffect, useSyncExternalStore } from 'react';
import { findRecipe } from './data';
import { RecipeListScreen } from './screens/RecipeListScreen';
import { RecipeScreen } from './screens/RecipeScreen';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/** Addresses look like #/lemon-cake; anything else opens the list. */
export function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const recipe = findRecipe(hash.replace(/^#\/?/, ''));

  useEffect(() => {
    document.title = recipe ? `${recipe.title} · המתכון הסודי` : 'המתכון הסודי';
  }, [recipe]);

  return recipe ? <RecipeScreen key={recipe.id} recipe={recipe} /> : <RecipeListScreen />;
}
