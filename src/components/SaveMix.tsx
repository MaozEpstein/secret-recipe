import { useState } from 'react';
import { saveMix } from '../data/saveMix';
import type { Recipe } from '../domain/recipe';

export function SaveMix({ recipe }: { recipe: Recipe }) {
  const [failed, setFailed] = useState(false);
  const save = () => { const id = saveMix(recipe); if (id) location.replace(`#/${id}`); else setFailed(true); };
  return <><button type="button" className="main-btn" onClick={save}>לשמור במתכונים שלי</button>{failed && <p role="alert">אין במכשיר מקום לשמור.</p>}</>;
}
