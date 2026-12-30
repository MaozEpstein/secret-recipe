import { useEffect, useState } from 'react';
import { chooseSound, chosenSound, stopTrying, trySound, type Choice } from '../kitchen/bell';
import { SOUND_IDS, SOUNDS, VOLUMES } from '../kitchen/sounds';

/** A press on a sound plays it and chooses it: there is no other way to know what one is choosing. */
export function SoundPicker() {
  const [choice, setChoice] = useState(chosenSound);
  useEffect(() => stopTrying, []);
  const choose = (next: Choice) => { setChoice(next); chooseSound(next); trySound(next); };
  return (
    <section className="sounds">
      <h2>צליל הטיימר</h2>
      <p>לחיצה משמיעה את הצליל ובוחרת אותו. הבחירה נשמרת במכשיר הזה.</p>
      <div className="sounds-list" role="radiogroup" aria-label="צליל הטיימר">
        {SOUND_IDS.map(id => <button key={id} type="button" role="radio" aria-checked={choice.sound === id} onClick={() => choose({ ...choice, sound: id })}><b>{SOUNDS[id].name}</b><small>{SOUNDS[id].about}</small></button>)}
      </div>
      <div className="sounds-volume" role="radiogroup" aria-label="עוצמה">
        <span>עוצמה</span>
        {VOLUMES.map(v => <button key={v.id} type="button" role="radio" aria-checked={choice.volume === v.id} onClick={() => choose({ ...choice, volume: v.id })}>{v.name}</button>)}
      </div>
      <p className="settings-small">העוצמה תלויה גם במכשיר עצמו. לא שומעים? כדאי להגביר אותו.</p>
    </section>
  );
}
