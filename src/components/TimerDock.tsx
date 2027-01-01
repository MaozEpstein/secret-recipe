import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { clock } from '../domain/duration';
import { appleTimerLink, isApple, usesAppleTimer } from '../kitchen/appleTimer';
import { useAwake } from '../kitchen/awake';
import { addMinutes, askToNotify, canNotify, pauseTimer, remaining, resumeTimer, stopTimer, useTimers, type Timer } from '../kitchen/timers';
import { forgetSwap } from '../kitchen/swapped';
import { Clock } from './icons';
import { useNow } from './useNow';
import { keepFocus } from './useSheet';

let opened: string | null = null;
const listeners = new Set<() => void>();
export const openTimer = (id: string | null) => { opened = id; listeners.forEach(f => f()); };
const useOpened = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => opened);

/** "לפני 3 דק׳", once it is more than a moment. */
function late(t: Timer, now: number): string {
  const minutes = Math.floor((now - (t.endsAt ?? now)) / 60_000);
  return minutes < 1 ? '' : minutes === 1 ? 'לפני דקה' : minutes < 90 ? `לפני ${minutes} דקות` : `לפני ${Math.round(minutes / 60)} שעות`;
}

/** All timers, above every screen, so that one that was started in a recipe is never out of sight. */
export function TimerDock() {
  const timers = useTimers();
  const now = useNow(timers.some(t => t.state !== 'paused'));
  const open = useOpened();
  useAwake(timers.some(t => t.state !== 'paused'));
  const ringing = timers.find(t => t.state === 'ringing');
  const shown = ringing ?? timers.find(t => t.id === open);
  if (!timers.length) return null;
  return (
    <>
      <nav className="timers" aria-label="טיימרים">
        {timers.map(t => (
          <button key={t.id} type="button" className={t.state === 'ringing' ? 'timer-ringing' : ''} onClick={() => openTimer(t.id)} aria-label={`${t.name}, ${t.recipeTitle}: ${t.state === 'ringing' ? 'הזמן נגמר' : `נשארו ${clock(remaining(t, now) / 1000)}`}${t.state === 'paused' ? ', מושהה' : ''}`}>
            <Clock /><b dir="ltr">{clock(remaining(t, now) / 1000)}</b><span>{t.name}{t.state === 'paused' && ' (מושהה)'}</span>
          </button>
        ))}
      </nav>
      {shown && <TimerSheet key={shown.id + (shown.state === 'ringing')} timer={shown} now={now} />}
    </>
  );
}

function TimerSheet({ timer: t, now }: { timer: Timer; now: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notifiable, setNotifiable] = useState(canNotify);
  const rings = t.state === 'ringing';
  useEffect(() => { const d = dialog.current!, giveBack = keepFocus(); if (!d.open) d.showModal(); d.querySelector<HTMLElement>('.main-btn')?.focus(); return () => { d.close(); giveBack(); }; }, []);
  const left = remaining(t, now);
  const close = () => openTimer(null);
  return (
    <dialog
      ref={dialog} className={`sheet timer-sheet ${rings ? 'timer-sheet-rings' : ''}`} aria-labelledby="timer-name"
      // Escape or a press outside must not leave a ringing timer without a way to stop it.
      onCancel={e => { e.preventDefault(); if (!rings) close(); }} onClick={e => { if (e.target === dialog.current && !rings) close(); }}
    >
      <div>
        <h2 id="timer-name">{rings ? `${t.name}: הזמן נגמר` : t.name}</h2>
        <p><a href={`#/${t.recipeId}`} onClick={() => { forgetSwap(t.recipeId); close(); }}>{t.recipeTitle}</a>{rings && late(t, now) && ` · ${late(t, now)}`}</p>
        {rings ? (
          <div className="timer-actions" role="alert">
            <button type="button" className="main-btn" onClick={() => { stopTimer(t.id); close(); }}>לעצור</button>
            <button type="button" className="main-btn main-btn-soft" onClick={() => { addMinutes(t.id, 5); close(); }}>עוד 5 דקות</button>
          </div>
        ) : (
          <>
            <p className="timer-left" role="timer"><bdi dir="ltr">{clock(left / 1000)}</bdi></p>
            <div className="timer-track"><i style={{ width: `${Math.min(100, Math.max(0, (left / t.length) * 100))}%` }} /></div>
            <div className="timer-steps">
              <button type="button" disabled={left <= 61_000} onClick={() => addMinutes(t.id, -1)}>פחות דקה</button>
              <button type="button" onClick={() => addMinutes(t.id, 1)}>עוד דקה</button>
              <button type="button" onClick={() => addMinutes(t.id, 5)}>עוד 5</button>
            </div>
            <div className="timer-actions">
              {t.state === 'paused' ? <button type="button" className="main-btn" onClick={() => resumeTimer(t.id)}>להמשיך</button> : <button type="button" className="main-btn" onClick={() => pauseTimer(t.id)}>להשהות</button>}
              <button type="button" className="main-btn main-btn-soft" onClick={() => { stopTimer(t.id); close(); }}>לבטל את הטיימר</button>
            </div>
            <p className="timer-hint">
              {isApple()
                ? usesAppleTimer()
                  ? <a href={appleTimerLink(left / 60_000)}>להפעיל את הזמן הזה בשעון של הטלפון</a>
                  : <>מצלצל כשהאפליקציה פתוחה. <a href="#/settings" onClick={close}>לצלצול גם כשהטלפון נעול</a></>
                : notifiable
                  ? <button type="button" onClick={() => void askToNotify().then(() => setNotifiable(canNotify()))}>להתריע גם כשהחלון מוסתר</button>
                  : 'מצלצל כל עוד האפליקציה פתוחה.'}
            </p>
            <p className="timer-hint"><a href="#/settings" onClick={close}>להחליף את הצליל</a></p>
            <button type="button" className="sheet-close" onClick={close}>סגירה</button>
          </>
        )}
      </div>
    </dialog>
  );
}
