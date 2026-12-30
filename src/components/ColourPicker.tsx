import { useSyncExternalStore } from 'react';
import { CATEGORIES, type CategoryId, type PaletteId } from '../theme/categories';
import { choosePalette, onPalette, palette } from '../theme/palette';
import { themeStyle } from '../theme/themeStyle';
import { categoryArtUrl } from './illustrations';

const CHOICES: Array<{ id: PaletteId; name: string; about: string }> = [
  { id: 'soft', name: 'מעודנים', about: 'הצבע סביב הציור, הרקע בהיר' },
  { id: 'strong', name: 'חזקים', about: 'המראה המקורי, צבע בכל השטח' },
];

/** The cards that show each look, as they are on the home screen. */
const SHOWN: CategoryId[] = ['meat', 'salads', 'dairy'];

/** Both looks stay in the app, so trying one never loses the other. */
export function ColourPicker() {
  const now = useSyncExternalStore(onPalette, palette);
  return (
    <section className="colours">
      <h2>צבעים</h2>
      <p>לחיצה מחליפה מיד בכל האפליקציה, ואפשר לחזור מתי שרוצים. הבחירה נשמרת במכשיר הזה.</p>
      <div className="sounds-list colours-list" role="radiogroup" aria-label="צבעים">
        {CHOICES.map(c => (
          <button key={c.id} type="button" role="radio" aria-checked={now === c.id} onClick={() => choosePalette(c.id)}>
            <b>{c.name}</b><small>{c.about}</small>
            <span className={`look look-${c.id}`} aria-hidden="true">{SHOWN.map(k => <i key={k} style={themeStyle(k, c.id)}>{CATEGORIES[k].name}<img src={categoryArtUrl(k)} alt="" /></i>)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
