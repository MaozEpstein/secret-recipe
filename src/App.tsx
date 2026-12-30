import { useEffect, useSyncExternalStore } from 'react';
import { useLibrary } from './data/library';
import { EditScreen } from './screens/EditScreen';
import { HomeScreen } from './screens/HomeScreen';
import { RecipeScreen } from './screens/RecipeScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { CookScreen } from './screens/CookScreen';
import { SubstituteSheet } from './components/SubstituteSheet';
import { TimerDock } from './components/TimerDock';
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from './theme/categories';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const asCategory = (id: string | undefined) => (CATEGORY_IDS.includes(id as CategoryId) ? (id as CategoryId) : null);

/**
 * #/lemon-cake        a recipe
 * #/cook/lemon-cake   the same recipe, one step at a time
 * #/category/meat     the book, open at a category
 * #/edit/lemon-cake   editing; #/new and #/new/meat start a recipe
 * #/settings          this device's permission to edit, and what waits to be sent
 * anything else       the book
 */
export function App() {
  const path = useSyncExternalStore(subscribe, () => window.location.hash).replace(/^#\/?/, '');
  const { recipes, canEdit } = useLibrary();
  const [page, detail] = path.split('/');
  const recipe = recipes.find(r => r.id === (page === 'edit' || page === 'cook' ? detail : path));
  const editing = canEdit && ((page === 'edit' && recipe) || page === 'new');
  const settings = page === 'settings' || ((page === 'edit' || page === 'new') && !canEdit);
  const category = page === 'category' ? asCategory(detail) : null;

  const here = settings ? 'הגדרות עריכה' : page === 'new' ? 'מתכון חדש' : recipe ? recipe.title : category && CATEGORIES[category].name;
  const strip = !settings && recipe ? CATEGORIES[recipe.category].hero : '#fcfcfd';
  useEffect(() => {
    document.title = here ? `${here} · המתכון הסודי` : 'המתכון הסודי';
    // The strip behind the phone's clock continues the colour at the top of the screen.
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', strip);
  }, [here, strip]);

  const screen = settings ? <SettingsScreen />
    : editing ? <EditScreen key={path} id={page === 'edit' ? recipe!.id : null} category={asCategory(detail)} />
    : !recipe ? <HomeScreen category={category} />
    : page === 'cook' ? <CookScreen key={path} recipe={recipe} />
    : <RecipeScreen key={recipe.id} recipe={recipe} />;
  return <><TimerDock /><div className="screen">{screen}</div><SubstituteSheet /></>;
}
