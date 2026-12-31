import { useMemo, useState } from 'react';
import { useLibrary } from '../data/library';
import { useSynced } from '../data/sync';
import { CHOSEN_DIETS, DIETS } from '../domain/diet';
import { EATING, eatingOf, readRefused } from '../domain/fit';
import { addRefused, dropFood, setEating, setOnlyFit, toggleWithout, useEating, useMarked, useOnlyFit, useStandingFoods } from '../kitchen/tonight';
import { recipeCount } from './Dishes';
import { Clear } from './icons';
import { Leaf, useUnfit } from './Unfit';

/** How this home eats, and what somebody here must not have. Everything that does not suit it gets an X. */
export function EatingPicker() {
  const synced = useSynced();
  const eating = useEating(), marked = useMarked(), foods = useStandingFoods(), unfit = useUnfit(), only = useOnlyFit(), { recipes } = useLibrary();
  const [text, setText] = useState(''), [answer, setAnswer] = useState('');
  const implied: readonly string[] = eatingOf(eating).without;
  const crossed = useMemo(() => recipes.filter(unfit).length, [recipes, unfit]);
  const add = () => {
    if (!text.trim()) return;
    const { diets, foods: named, strange, lost } = readRefused(text);
    addRefused(diets, named);
    setAnswer([
      (diets.length > 0 || named.length > 0) && `נוסף: ${[...diets.map(d => DIETS.find(x => x.id === d)!.name), ...named].join(', ')}.`,
      strange.length > 0 && `לא הכרתי: ${strange.join(', ')}. יסומן רק מה שכתוב באותן מילים.`,
      lost.length > 0 && `לא הבנתי: ${lost.join(', ')}. כותבים שם של מאכל, למשל עגבניות.`,
    ].filter(Boolean).join(' '));
    setText('');
  };
  // What has no button of its own is shown only when it was added.
  const extra = [...DIETS.filter(d => 'spoken' in d && marked.includes(d.id) && !implied.includes(d.id)).map(d => ({ name: d.name as string, drop: () => toggleWithout(d.id) })), ...foods.map(w => ({ name: w, drop: () => dropFood(w) }))];
  return (
    <section className="eating">
      <h2>מה אוכלים אצלכם?</h2>
      <p>כל מה שלא מתאים מקבל איקס: מתכונים, מצרכים ומדפים. באלתור ובתחליפים הוא לא יוצע. הבחירה נשמרת {synced ? 'בכל המכשירים שלך' : 'במכשיר הזה'}. עלה קטן ליד מתכון אומר שהוא טבעוני.</p>
      <div className="sounds-list" role="radiogroup" aria-label="מה אוכלים">
        {EATING.map(e => <button key={e.id} type="button" role="radio" aria-checked={eating === e.id} onClick={() => setEating(e.id)}><b>{e.name}{e.id === 'vegan' && <Leaf />}</b><small>{e.about}</small></button>)}
      </div>
      <h3>אלרגיות, ומה שלא אוכלים</h3>
      <div className="tonight-chips" role="group" aria-label="אלרגיות">
        {CHOSEN_DIETS.filter(d => !implied.includes(d.id)).map(d => <button key={d.id} type="button" aria-pressed={marked.includes(d.id)} onClick={() => { toggleWithout(d.id); setAnswer(''); }}>בלי {d.name}</button>)}
        {extra.map(x => <button key={x.name} type="button" className="eating-own" aria-label={`להסיר: בלי ${x.name}`} onClick={() => { x.drop(); setAnswer(''); }}>בלי {x.name}<Clear /></button>)}
      </div>
      <form onSubmit={e => { e.preventDefault(); add(); }}>
        <input type="text" enterKeyHint="done" autoComplete="off" aria-label="משהו אחר שלא אוכלים" placeholder="משהו אחר? עגבניות, חרדל" value={text} onChange={e => { setText(e.target.value); setAnswer(''); }} />
        <button type="submit" className="main-btn" disabled={!text.trim()}>להוסיף</button>
      </form>
      <p role="status" className="eating-said">{[answer, (eating !== 'all' || marked.length > 0 || foods.length > 0) && (crossed ? `${only ? 'מוסתרים' : 'איקס על'} ${recipeCount(crossed)} מתוך ${recipes.length}.` : 'כל המתכונים מתאימים.')].filter(Boolean).join(' ')}</p>
      {crossed > 0 && <div className="tonight-chips"><button type="button" aria-pressed={only} onClick={() => setOnlyFit(!only)}>להציג רק מה שמתאים</button></div>}
      <p className="settings-small">לפי שמות המצרכים בלבד. מי שאלרגי בודק תמיד גם את האריזה.</p>
    </section>
  );
}
