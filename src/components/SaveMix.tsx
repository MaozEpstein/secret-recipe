import { useRef, useState } from 'react';
import { saveMix } from '../data/saveMix';
import type { Recipe } from '../domain/recipe';
import { renameRecipe } from '../kitchen/shopping';
import { renameOpened } from '../data/history';
import { carryPlace, carryState } from '../screens/useRecipeState';

export function SaveMix({ recipe, scale }: { recipe: Recipe; scale: number }) {
  const [failed, setFailed] = useState(false);
  // Two quick presses are one recipe.
  const done = useRef(false);
  const save = () => {
    if (done.current) return;
    const id = saveMix(recipe);
    if (!id) return setFailed(true);
    done.current = true;
    carryState(recipe.id, id, scale);
    carryPlace(recipe.id, id);
    renameOpened(recipe.id, id);
    renameRecipe(recipe.id, id);
    location.replace(`#/${id}`);
  };
  return <><button type="button" className="main-btn" onClick={save}>לשמור במתכונים שלי</button>{failed && <p role="alert">אין במכשיר מקום לשמור. המתכון יישאר רק עד שהאפליקציה תיסגר.</p>}</>;
}
