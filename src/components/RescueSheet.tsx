import type { Recipe } from '../domain/recipe';
import { troublesFor } from '../domain/rescue';
import { useSaidFoods, useWithout } from '../kitchen/tonight';
import { themeStyle } from '../theme/themeStyle';
import { useSheet } from './useSheet';

/** For the moment when something goes wrong: what to do now, and not what should have been done. */
export function RescueSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const diets = useWithout(), foods = useSaidFoods();
  return (
    <dialog className="sheet rescue-sheet" style={themeStyle(recipe.category)} aria-labelledby="rescue-title" {...useSheet(onClose)}>
      <div>
        <h2 id="rescue-title">מה קרה?</h2>
        {troublesFor(recipe, diets, foods).map(t => (
          <details key={t.id} name="rescue">
            <summary>{t.name}</summary>
            <ol>{t.fixes.map(f => <li key={f.text}>{f.text}</li>)}</ol>
          </details>
        ))}
        <button type="button" className="sheet-close" onClick={onClose}>סגירה</button>
      </div>
    </dialog>
  );
}
