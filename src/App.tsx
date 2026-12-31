import { useSyncExternalStore } from 'react';
import { useLibrary } from './data/library';
import { EditScreen } from './screens/EditScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ImportScreen } from './screens/ImportScreen';
import { RecipeScreen } from './screens/RecipeScreen';
import { ShoppingScreen } from './screens/ShoppingScreen';
import { loadKept } from './screens/formMemory';
import { useHead } from './screens/useHead';
import { GoneScreen } from './screens/GoneScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { MixScreen } from './screens/MixScreen';
import { PantryScreen } from './screens/PantryScreen';
import { CookScreen } from './screens/CookScreen';
import { Rescue } from './components/Rescue';
import { SubstituteSheet } from './components/SubstituteSheet';
import { TimerDock } from './components/TimerDock';
import { afterSwap } from './kitchen/swapped';
import { findRecipe } from './domain/adapt/find';
import { isMix } from './domain/mix/mix';
import { onPalette, palette } from './theme/palette';
import { fieldOf } from './theme/themeStyle';
import { CATEGORIES, CATEGORY_IDS, type CategoryId } from './theme/categories';

/** Counts the visits. The address of an improvised dish follows its choices, and only a real visit starts it over. */
let visit = 0;
window.addEventListener('hashchange', e => { visit++; const to = afterSwap(e.oldURL, e.newURL); if (to) location.replace(`#${to}`); });
const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
/** An address that was passed on may have picked something up on the way: "%2D", a slash at the end, "?fbclid=…". */
const cleaned = (hash: string) => {
  let path = hash.replace(/^#\/?/, '').replace(/[?&].*$/, '');
  try { path = decodeURIComponent(path); } catch { /* as it is */ }
  return path.trim().replace(/^dish\//, '').replace(/\/+$/, '');
};
const asCategory = (id: string | undefined) => (CATEGORY_IDS.includes(id as CategoryId) ? (id as CategoryId) : null);

/**
 * #/lemon-cake        a recipe
 * #/lemon-cake--fit-sour1   the same, as somebody asked to have it
 * #/cook/lemon-cake   the same recipe, one step at a time
 * #/category/meat     the book, open at a category
 * #/edit/lemon-cake   editing; #/new and #/new/meat start a recipe
 * #/import           a recipe from a link or from text, on its way to #/new
 * #/pantry           what is at home; #/pantry/ideas is what can be made of it
 * #/improvise/mix-…   choosing what goes into an improvised dish; #/mix-… is its recipe
 * #/shopping         what to buy for the chosen recipes
 * #/history          the last recipes that were opened; #/history/cooked what was made, #/history/shopping the last shopping lists
 * #/settings          the timer's sound, this device's permission to edit, and what waits to be sent
 * #/ and #/category   the book; anything else is a recipe that is not here
 */
export function App() {
  const path = useSyncExternalStore(subscribe, () => cleaned(window.location.hash));
  // The same address again is a visit as well.
  useSyncExternalStore(subscribe, () => visit);
  const { recipes, canEdit } = useLibrary();
  // Another palette: everything is drawn again.
  useSyncExternalStore(onPalette, palette);
  const [page, detail] = path.split('/');
  const id = (page === 'edit' || page === 'cook' || page === 'improvise' ? detail : path) ?? '';
  const recipe = page === 'edit' ? recipes.find(r => r.id === id) : findRecipe(recipes, id);
  const editing = canEdit && ((page === 'edit' && (recipe || (id && loadKept(id)))) || page === 'new');
  const settings = page === 'settings' || ((page === 'edit' || page === 'new' || page === 'import') && !canEdit);
  const category = page === 'category' ? asCategory(detail) : null;

  const here = settings ? 'הגדרות' : page === 'new' ? 'מתכון חדש' : page === 'import' ? 'לייבא מתכון' : page === 'pantry' ? 'מה יש בבית' : page === 'history' ? 'היסטוריה' : page === 'shopping' ? 'רשימת קניות' : recipe ? recipe.title : category && CATEGORIES[category].name;
  const strip = settings || !recipe ? '#fcfcfd' : ['edit', 'cook', 'improvise'].includes(page!) ? CATEGORIES[recipe.category].hero : fieldOf(recipe.category);
  useHead(here || null, strip);

  const screen = settings ? <SettingsScreen editing={page !== 'settings'} />
    : editing ? <EditScreen key={path} id={page === 'edit' ? recipe?.id ?? id : null} category={asCategory(detail)} />
    : page === 'import' ? <ImportScreen />
    : page === 'pantry' ? <PantryScreen ideas={detail === 'ideas'} />
    : page === 'history' ? <HistoryScreen part={detail === 'shopping' || detail === 'cooked' ? detail : 'opened'} />
    : page === 'shopping' ? <ShoppingScreen />
    : !recipe ? (path && page !== 'category' ? <GoneScreen draft={canEdit && page !== 'cook' && loadKept(id) ? id : null} /> : <HomeScreen category={category} />)
    : page === 'improvise' && isMix(recipe.id) ? <MixScreen key={visit} id={recipe.id} />
    : page === 'cook' ? <CookScreen key={path} recipe={recipe} />
    : <RecipeScreen key={recipe.id} recipe={recipe} />;
  return <Rescue path={path}><TimerDock /><div className="screen">{screen}</div><SubstituteSheet /></Rescue>;
}
