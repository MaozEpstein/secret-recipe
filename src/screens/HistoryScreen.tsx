import { useEffect } from 'react';
import { DishRow } from '../components/Dishes';
import { Back } from '../components/icons';
import { opened, SHOWN, whenText } from '../data/history';
import { useLibrary } from '../data/library';
import { recipeOfId } from '../domain/mix/mix';
import { CATEGORIES } from '../theme/categories';
import { homeMemory } from './homeMemory';

/** The last recipes that were opened here, the newest first. */
export function HistoryScreen() {
  const { recipes } = useLibrary();
  useEffect(() => { homeMemory.fromHistory = true; }, []);
  const now = Date.now();
  const rows = opened().flatMap(({ id, at }) => { const recipe = recipes.find(r => r.id === id) ?? recipeOfId(id); return recipe ? [{ recipe, at }] : []; }).slice(0, SHOWN);
  return (
    <main className="settings history">
      <a className="settings-back" href={homeMemory.hash}><Back />חזרה למתכונים</a>
      <h1>היסטוריה</h1>
      {rows.length
        ? <><p>המתכונים האחרונים שנפתחו במכשיר הזה.</p><ul className="dishes dishes-row">{rows.map(({ recipe, at }) => <DishRow key={recipe.id} recipe={recipe} ready={false} note={`${CATEGORIES[recipe.category].name} · ${whenText(at, now)}`} />)}</ul></>
        : <p>עוד לא נפתח כאן מתכון. כל מתכון שייפתח יופיע במסך הזה, האחרון ראשון.</p>}
    </main>
  );
}
