import { useEffect, useMemo, useRef, useState } from 'react';
import { changesOf, directionOf, fitId, fitOf, offersFor, refusedIn, restOf, told, wantedText } from '../domain/adapt/adapt';
import { GROUPS, press, type DirectionId, type GroupId, type Level, type Picks } from '../domain/adapt/directions';
import type { Recipe } from '../domain/recipe';
import { servingsLabel } from '../domain/scaling';
import { goToFit } from '../kitchen/fitting';
import { themeStyle } from '../theme/themeStyle';
import { Chevron, Clear, Tick } from './icons';
import { useUnfitName } from './Unfit';
import { useSheet } from './useSheet';

const ICONS: Record<GroupId, string> = {
  taste: 'M15 6c4 3 5 8 1 12-3 3-8 3.5-12 1 5 0 8-2.5 8.500-6 .3-2.500-.5-5 2.500-7zM15 6c0-2 1-3.500 3-4',
  food: 'M12 8c-2-2-7-1.500-7 4 0 5 3.500 9 5.500 9 .7 0 1-.4 1.500-.4s.8.4 1.500.4c2 0 5.500-4 5.500-9 0-5.500-5-6-7-4zM12 8c0-3 1-5 4-6',
  feel: 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6c-1-1.500 1-2 0-3.500M14 6c-1-1.500 1-2 0-3.500',
  not: 'M20 4C10 3.500 4 8 4.500 15c.1 2 1 4 2 5C14 21 20.500 15.500 20 4zM3 22C6.500 16 10.500 12 15 9',
};

interface Props { recipe: Recipe; scale: number; /** Straight to what this one would change. */ start?: DirectionId; onClose: () => void }

/** Where to take the dish, and then what would change in it. Nothing is changed before both were seen. */
export function FitSheet({ recipe, scale, start, onClose }: Props) {
  const fit = fitOf(recipe), base = fit?.base ?? recipe, unfit = useUnfitName();
  const offers = useMemo(() => offersFor(base, unfit), [base, unfit]), rest = useMemo(() => restOf(base, offers), [base, offers]);
  const [picks, setPicks] = useState<Picks>(() => { const had = (fit?.wanted.picks ?? []).filter(([id]) => offers.has(id)); return start && offers.has(start) && !had.some(([id]) => id === start) ? press(had, start, 1).picks : had; });
  const [off, setOff] = useState<readonly string[]>(fit?.wanted.off ?? []);
  const [seeing, setSeeing] = useState(Boolean(start && offers.has(start)));
  const [group, setGroup] = useState<GroupId | null>(null);
  const [said, setSaid] = useState('');
  const body = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const seen = useRef(seeing);
  // Another page of the window begins at its top, also for whoever listens to it.
  useEffect(() => { if (seen.current === seeing) return; seen.current = seeing; if (body.current) body.current.scrollTop = 0; title.current?.focus(); }, [seeing]);

  const name = (id: DirectionId) => offers.get(id)?.name ?? directionOf(id).name;
  const choose = (id: DirectionId, level: Level) => {
    const next = press(picks, id, level);
    setPicks(next.picks);
    // Another direction is another set of changes.
    setOff([]);
    const left = next.left.map(l => `״${name(l)}״`).join(' ו');
    setSaid(next.why === 'opposite' ? `״${name(id)}״ ו${left} מושכים לכיוונים הפוכים, אז נשאר רק מה שבחרת עכשיו.` : next.why === 'within' ? `״${name(id)}״ ו${left} חופפים, אז נשאר רק מה שבחרת עכשיו.` : '');
  };
  const text = (list: Picks) => wantedText(base, list);

  const whole = seeing ? changesOf(base, { picks, off: [] }) : null, hidden = whole ? refusedIn(whole.all, unfit) : [];
  const out = [...off, ...hidden], now = seeing ? changesOf(base, { picks, off: out }) : null;
  const rows = whole?.rows.filter(e => !hidden.includes(e.key)) ?? [];
  const flip = (key: string) => setOff(off.includes(key) ? off.filter(k => k !== key) : [...off, key]);
  const apply = () => { onClose(); goToFit(recipe, rows.some(e => !off.includes(e.key)) ? fitId(base, { picks, off: out }) : base.id, scale); };

  return (
    <dialog className="sheet fit-sheet" style={themeStyle(recipe.category)} aria-labelledby="fit-title" {...useSheet(onClose)}>
      <div className="fit-in">
        {!seeing ? (
          <>
            <header><h2 id="fit-title" ref={title} tabIndex={-1}>להתאים אלי</h2><p>לאן לקחת את המנה?</p><button type="button" aria-label="סגירה" onClick={onClose}><Clear /></button></header>
            <div className="fit-body" ref={body}>
              {GROUPS.map(g => {
                const mine = [...offers.values()].filter(o => directionOf(o.id).group === g.id), chosen = picks.filter(([id]) => directionOf(id).group === g.id), open = group === g.id;
                const already = g.id === 'not' && rest.already.length ? `המתכון כבר ${rest.already.map((a, k) => (k && a.startsWith('בלי ') && rest.already[k - 1]!.startsWith('בלי ') ? a.slice(4) : a)).join(', ')}.` : '';
                if (!mine.length) return already ? <p key={g.id} className={`fit-group fit-${g.id} fit-already`}>{already}</p> : null;
                return (
                  <section key={g.id} className={`fit-group fit-${g.id}`}>
                    <h3><button type="button" aria-expanded={open} onClick={() => setGroup(open ? null : g.id)}>
                      <span className="fit-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[g.id]} /></svg></span>
                      <span className="fit-names"><b>{g.name}</b><small className={chosen.length ? 'fit-chosen' : ''}>{chosen.length ? text(chosen) : mine.map(o => o.name ?? directionOf(o.id).name).join(', ')}</small></span>
                      <Chevron up={open} />
                    </button></h3>
                    {open && (
                      <ul>
                        {mine.map(o => {
                          const on = picks.find(([id]) => id === o.id)?.[1], one = g.id === 'not';
                          return (
                            <li key={o.id} role="group" aria-label={name(o.id)}>
                              <span><b>{name(o.id)}</b>{!one && o.levels.length === 1 && <small>כאן רק קצת</small>}</span>
                              <button type="button" aria-pressed={on === 1} aria-label={one ? name(o.id) : `${name(o.id)}, קצת`} onClick={() => choose(o.id, 1)}>{one ? 'כן' : 'קצת'}</button>
                              {o.levels.length > 1 && <button type="button" aria-pressed={on === 2} aria-label={`${name(o.id)}, הרבה`} onClick={() => choose(o.id, 2)}>הרבה</button>}
                            </li>
                          );
                        })}
                        {already && <li className="fit-note">{already}</li>}
                      </ul>
                    )}
                  </section>
                );
              })}
              <p role="status" className="fit-said">{said}</p>
              {rest.not.length > 0 && <p className="fit-small"><b>לא מתאים למנה הזו:</b> {rest.not.join(', ')}.</p>}
            </div>
            <footer className="filter-foot">
              <button type="button" className="main-btn" disabled={!picks.length} onClick={() => { setSaid(''); setSeeing(true); }}>{picks.length ? 'לראות מה ישתנה' : 'בוחרים כיוון אחד או יותר'}</button>
              {picks.length > 0 && <button type="button" className="filter-clear" onClick={() => { setPicks([]); setOff([]); setSaid(''); }}>לנקות</button>}
            </footer>
          </>
        ) : (
          <>
            <header><p>מה ישתנה ב{base.title}{scale !== 1 && ` (${servingsLabel(base, scale)})`}</p><h2 id="fit-title" ref={title} tabIndex={-1} className="fit-what">{text(picks)}</h2></header>
            <div className="fit-body" ref={body}>
              {rows.map((e, k) => {
                const on = !off.includes(e.key), { head, tag } = told(e, base, whole!.recipe, scale);
                return (
                  <button key={e.key} type="button" className="fit-change" aria-pressed={on} onClick={() => flip(e.key)}>
                    <Tick on={on} />
                    <span><span className="fit-head"><b>{head}</b> <small>{tag}</small></span> {/* Four rows with one reason: it is read once. */}{rows[k - 1]?.why !== e.why && <span className="fit-why">{e.why}</span>}</span>
                  </button>
                );
              })}
              {now?.out ? <p className="fit-out"><b>איך זה ייצא:</b> {now.out}</p> : <p className="fit-out">בלי השינויים האלה המתכון נשאר כמו שהוא.</p>}
              <p className="fit-small">לחיצה על שורה מורידה אותה. הכמויות לפי יחסים מקובלים, ועוד לא נוסו.</p>
            </div>
            <footer className="filter-foot">
              <button type="button" className="main-btn" onClick={apply}>לעדכן את המתכון</button>
              <button type="button" className="filter-clear" onClick={() => setSeeing(false)}>חזרה</button>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
