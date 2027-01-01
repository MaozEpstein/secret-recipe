import { useState } from 'react';
import { whenText } from '../data/history';
import { useLibrary } from '../data/library';
import { isFit } from '../domain/adapt/adapt';
import { isMix } from '../domain/mix/mix';
import type { Recipe } from '../domain/recipe';
import { answerHow, dropCooked, HOW, markCooked, recentOf, saidOf, samePot, useCooked, type Cooked } from '../kitchen/cooked';
import { toggleLoved, useLoved } from '../kitchen/loved';
import { Heart } from './icons';
import { draftOf, Notes } from './Notes';
import { AddPhoto } from './Photos';

/** Whether a note about this recipe goes into the recipe. Otherwise it stays on this device. */
export const writesInto = (recipe: Recipe, canEdit: boolean) => canEdit && !recipe.isSample && !isMix(recipe.id) && !isFit(recipe.id);

/** The one question at the end. An answer is also what says that it was cooked. */
export function HowWasIt({ recipe, about, atEnd = false }: { recipe: Recipe; /** A time from before; otherwise it is about now. */ about?: Cooked; /** At the end of the cooking there is also room for the notes that were there. */ atEnd?: boolean }) {
  const { canEdit } = useLibrary(), times = useCooked(recipe.id), loved = useLoved();
  const made = about ? times.find(c => c.at === about.at) : recentOf(times);
  // It is offered once there is a reason to, and does not jump away under the finger.
  const [offered, setOffered] = useState(false), isLoved = loved.has(recipe.id);
  if (about && !made) return null;
  return (
    <section className="how" aria-label="איך יצא">
      <h2>איך יצא?</h2>
      <div className="tonight-chips">
        {HOW.map(h => <button key={h.id} type="button" aria-pressed={made?.how === h.id} onClick={() => { answerHow(made ?? markCooked(recipe.id), h.id); if (h.id === 'great' && !isLoved) setOffered(true); }}>{h.name}</button>)}
      </div>
      <div className="how-said">
        <p role="status">{made && `נרשם שהכנת ${whenText(made.at, Date.now())}`}</p>
        {made && <button type="button" onClick={() => dropCooked(made)}>לבטל</button>}
        {made?.how === 'great' && offered && <button type="button" className="how-love" aria-pressed={isLoved} onClick={() => toggleLoved(recipe.id)}><Heart on={isLoved} />{isLoved ? 'במועדפים' : 'להוסיף למועדפים'}</button>}
      </div>
      {atEnd && <div className="how-said"><AddPhoto recipe={recipe} name="להוסיף תמונה של מה שיצא" /></div>}
      {(atEnd || made) && <Notes recipe={recipe} canEdit={writesInto(recipe, canEdit)} own after onlyAdd={!atEnd} wanted={made?.how === 'change'} />}
    </section>
  );
}

/** For whoever cooked without the cooking screen. The press itself says that it was made. */
export function MadeIt({ recipe }: { recipe: Recipe }) {
  const times = useCooked(recipe.id);
  // A note that was being written here when the app was closed is still here, and is seen.
  const [at, setAt] = useState<number | null>(() => (draftOf(recipe.id, 'after') ? recentOf(times)?.at ?? null : null)), made = samePot(times, at);
  return <><button type="button" aria-expanded={Boolean(made)} onClick={() => setAt(made ? null : markCooked(recipe.id).at)}>הכנתי את זה</button>{made && <HowWasIt recipe={recipe} about={made} />}</>;
}

/** When it was made last and how it came out. Small, and only for what was made. */
export function CookedLine({ recipe }: { recipe: Recipe }) {
  const times = useCooked(recipe.id), [since] = useState(Date.now), [fixing, setFixing] = useState(false);
  // What is marked while the page is open is said where it was marked. A line that comes in above would move the text.
  const last = times.find(c => c.at < since), count = times.filter(c => c.at < since).length;
  if (!last) return null;
  const day = whenText(last.at, Date.now()).split(',')[0];
  return (
    <div className="cooked">
      <p>{[count > 1 ? `הכנת ${count === 2 ? 'פעמיים' : `${count} פעמים`}, לאחרונה ${day}` : `הכנת ${day}`, saidOf(last)].filter(Boolean).join(' · ')}<button type="button" aria-expanded={fixing} onClick={() => setFixing(f => !f)}>{fixing ? 'לסגור' : 'לתקן'}</button></p>
      {fixing && <HowWasIt recipe={recipe} about={last} />}
    </div>
  );
}
