import { useState } from 'react';
import { DIETS, type DietId } from '../domain/diet';
import { SPOILS, stockItem } from '../domain/stock';
import { forgetTonight, MOST_FIRST, setLimits, toggleFirst, toggleWithout, useFirst, useLimits, useWithout } from '../kitchen/tonight';
import { useStock } from '../kitchen/stock';
import { Chevron } from './icons';

const nameOf = (id: DietId) => DIETS.find(d => d.id === id)!.name;

/** What somebody does not eat, to press on and off. */
export function Without({ onChange }: { onChange?: (diets: DietId[]) => void }) {
  const now = useWithout();
  return (
    <div className="tonight-chips" role="group" aria-label="מה לא אוכלים">
      {DIETS.map(d => <button key={d.id} type="button" aria-pressed={now.includes(d.id)} onClick={() => { toggleWithout(d.id); onChange?.(now.includes(d.id) ? now.filter(x => x !== d.id) : [...now, d.id]); }}>בלי {d.name}</button>)}
    </div>
  );
}

/** Before the ideas: what has to be used up, how much time there is, and who does not eat what. Closed it takes one line. */
export function Tonight() {
  const have = useStock(), limits = useLimits(), diets = useWithout(), first = useFirst();
  const [full, setFull] = useState(false);
  const { minutes, oneVessel, noWays, cold } = limits;
  const oven = Boolean(noWays?.includes('oven'));
  const chips: Array<{ name: string; on: boolean; press: () => void }> = [
    ...[20, 30].map(m => ({ name: m === 30 ? 'עד חצי שעה' : `עד ${m} דקות`, on: minutes === m, press: () => { const { minutes: _, ...rest } = limits; setLimits(minutes === m ? rest : { ...rest, minutes: m }); } })),
    { name: 'סיר או מחבת אחת', on: Boolean(oneVessel), press: () => { const { oneVessel: _, ...rest } = limits; setLimits(oneVessel ? rest : { ...rest, oneVessel: true }); } },
    { name: 'בלי תנור', on: oven, press: () => { const { noWays: _, ...rest } = limits; setLimits(oven ? rest : { ...rest, noWays: ['oven'] }); } },
    { name: 'בלי לבשל', on: Boolean(cold), press: () => { const { cold: _, ...rest } = limits; setLimits(cold ? rest : { ...rest, cold: true }); } },
  ];
  const said = [first.length > 0 && `קודם ${first.map(id => stockItem(id)!.name).join(', ')}`, ...chips.filter(c => c.on).map(c => c.name), ...diets.map(d => `בלי ${nameOf(d)}`)].filter(Boolean);
  const spoils = [...have].filter(id => SPOILS.has(id)).map(id => stockItem(id)!);
  return (
    <details className="tonight">
      <summary><span><b>מה חשוב היום?</b><small>{said.length ? said.join(' · ') : 'מה לגמור קודם, כמה זמן יש, ומי לא אוכל מה'}</small></span><Chevron up={false} /></summary>
      <div>
        {spoils.length > 0 && (
          <section aria-label="לגמור קודם">
            <h3>יש משהו שחייבים לגמור?</h3>
            <div className="tonight-chips">{spoils.map(i => <button key={i.id} type="button" aria-pressed={first.includes(i.id)} onClick={() => setFull(!toggleFirst(i.id, have))}>{i.name}</button>)}</div>
            {full && <p role="status">עד {MOST_FIRST} דברים בכל פעם. לחיצה על מה שמסומן מורידה אותו.</p>}
          </section>
        )}
        <section aria-label="מה מגביל"><h3>מה מגביל היום?</h3><div className="tonight-chips">{chips.map(c => <button key={c.name} type="button" aria-pressed={c.on} onClick={c.press}>{c.name}</button>)}</div></section>
        <section aria-label="מה לא אוכלים"><h3>מישהו לא אוכל משהו?</h3><Without /><p>נשמר במכשיר הזה עד שמשנים. לפי שמות המצרכים, אז מי שרגיש בודק גם את האריזה.</p></section>
        {said.length > 0 && <button type="button" className="more" onClick={() => { forgetTonight(); setFull(false); }}>לנקות הכול</button>}
      </div>
    </details>
  );
}
