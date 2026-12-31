import { useState } from 'react';
import { useSynced } from '../data/sync';
import { isFood } from '../domain/ask';
import { CHOSEN_DIETS, DIETS, type DietId } from '../domain/diet';
import { eatingOf } from '../domain/fit';
import { SPOILS, stockItem } from '../domain/stock';
import { forgetTonight, MOST_FIRST, setLimits, toggleFirst, toggleWithout, answerForgotten, useFirst, useForgotten, useLimits, useEating, useRefused, useSaid, useStandingFoods, useWithout } from '../kitchen/tonight';
import { useStock } from '../kitchen/stock';
import { Chevron } from './icons';

const nameOf = (id: DietId) => DIETS.find(d => d.id === id)!.name;

/** What somebody does not eat, to press on and off. */
export function Without({ onChange }: { onChange?: (diets: DietId[]) => void }) {
  const synced = useSynced();
  const now = useWithout(), eating = eatingOf(useEating()), foods = useStandingFoods(), implied: readonly string[] = eating.without;
  return (
    <>
    <div className="tonight-chips" role="group" aria-label="מה לא אוכלים">
      {CHOSEN_DIETS.filter(d => !implied.includes(d.id)).map(d => <button key={d.id} type="button" aria-pressed={now.includes(d.id)} onClick={() => { toggleWithout(d.id); onChange?.(now.includes(d.id) ? now.filter(x => x !== d.id) : [...now, d.id]); }}>בלי {d.name}</button>)}
    </div>
    {(eating.id !== 'all' || foods.length > 0) && <p>לפי ההגדרות: {[eating.id !== 'all' && eating.name, ...foods.map(w => `בלי ${w}`)].filter(Boolean).join(', ')}. <a href="#/settings">לשנות</a></p>}
    <p>נשמר {synced ? 'בכל המכשירים שלך' : 'במכשיר הזה'} עד שמשנים. לפי שמות המצרכים, אז מי שרגיש בודק גם את האריזה.</p>
    </>
  );
}

/** Coming back from an idea finds the panel as it was. */
let isOpen = false;

/** Before the ideas: what has to be used up, how much time there is, and who does not eat what. Closed it takes one line. */
export function Tonight() {
  const have = useStock(), limits = useLimits(), diets = useWithout(), first = useFirst();
  const [full, setFull] = useState(false), spoken = useSaid(), foods = useRefused().filter(isFood), standing = useStandingFoods().filter(isFood), eating = eatingOf(useEating()), implied: readonly string[] = eating.without;
  const old = useForgotten();
  const { minutes, oneVessel, noWays, cold } = limits;
  const oven = Boolean(noWays?.includes('oven'));
  const chips: Array<{ name: string; on: boolean; press: () => void }> = [
    ...[20, 30].map(m => ({ name: m === 30 ? 'עד חצי שעה' : `עד ${m} דקות`, on: minutes === m, press: () => { const { minutes: _, ...rest } = limits; setLimits(minutes === m ? rest : { ...rest, minutes: m }); } })),
    { name: 'סיר או מחבת אחת', on: Boolean(oneVessel), press: () => { const { oneVessel: _, ...rest } = limits; setLimits(oneVessel ? rest : { ...rest, oneVessel: true }); } },
    { name: 'בלי תנור', on: oven, press: () => { const { noWays: _, ...rest } = limits; setLimits(oven ? rest : { ...rest, noWays: ['oven'] }); } },
    { name: 'בלי לבשל', on: Boolean(cold), press: () => { const { cold: _, ...rest } = limits; setLimits(cold ? rest : { ...rest, cold: true }); } },
  ];
  const said = [first.length > 0 && `קודם ${first.map(id => stockItem(id)!.name).join(', ')}`, ...chips.filter(c => c.on).map(c => c.name), ...(eating.id === 'all' ? [] : [eating.name]), ...diets.filter(d => !implied.includes(d)).map(d => `בלי ${nameOf(d)}`), ...foods.map(w => `בלי ${w}`)].filter(Boolean);
  const spoils = [...have].filter(id => SPOILS.has(id)).map(id => stockItem(id)!);
  return (
    <>
    {old.length > 0 && (
      <div className="tonight-old" role="group" aria-label="מה שסומן לפני כמה ימים">
        <p>לפני כמה ימים סימנת לגמור: {old.map(id => stockItem(id)!.name).join(', ')}. עוד יש בבית?</p>
        <div className="tonight-chips"><button type="button" onClick={() => answerForgotten(old, true)}>יש</button><button type="button" onClick={() => answerForgotten(old, false)}>נגמר</button></div>
      </div>
    )}
    <details className="tonight" open={isOpen} onToggle={e => { isOpen = e.currentTarget.open; }}>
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
        <section aria-label="מה לא אוכלים"><h3>מישהו לא אוכל משהו?</h3><Without /></section>
        {said.length > diets.filter(d => !implied.includes(d)).length - spoken.length + standing.length + (eating.id === 'all' ? 0 : 1) && <button type="button" className="more" onClick={e => { e.currentTarget.closest('details')?.querySelector('summary')?.focus(); forgetTonight(); setFull(false); }}>לנקות את של היום</button>}
      </div>
    </details>
    </>
  );
}
