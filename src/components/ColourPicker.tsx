import { useSyncExternalStore } from 'react';
import { CATEGORY_IDS, PALETTES, type PaletteId } from '../theme/categories';
import { choosePalette, onPalette, palette } from '../theme/palette';

const CHOICES: Array<{ id: PaletteId; name: string; about: string }> = [
  { id: 'strong', name: 'חזקים', about: 'הצבעים המקוריים' },
  { id: 'soft', name: 'מעודנים', about: 'אותם צבעים, בהירים ורכים יותר' },
];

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
            <span aria-hidden="true">{CATEGORY_IDS.map(k => <i key={k} style={{ background: PALETTES[c.id][k].hero }} />)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
