import { clock, parseDuration } from '../domain/duration';
import type { Recipe, Step } from '../domain/recipe';
import { appleTimerLink, usesAppleTimer } from '../kitchen/appleTimer';
import { remaining, startTimer, useTimers } from '../kitchen/timers';
import { Clock } from './icons';
import { openTimer } from './TimerDock';
import { useNow } from './useNow';

/** A step's time. A press starts a timer; while it runs, the button counts down and opens it. */
export function TimerButton({ recipe, step, text, large }: { recipe: Recipe; step: Step; text: string; large?: boolean }) {
  const id = `${recipe.id}/${step.id}`;
  const timer = useTimers().find(t => t.id === id);
  const now = useNow(timer?.state === 'running');
  const length = parseDuration(text);
  const look = `step-time ${large ? 'step-time-large' : ''}`;
  if (!length) return text ? <span className={look}>{text}</span> : null;

  if (timer) {
    const left = clock(remaining(timer, now) / 1000);
    return <button type="button" className={`${look} timer-btn timer-btn-on`} aria-label={`טיימר פועל: ${step.verb}, נשארו ${left}`} onClick={() => openTimer(id)}><Clock /><bdi dir="ltr">{timer.state === 'ringing' ? '0:00' : left}</bdi></button>;
  }
  const start = () => {
    // A range rings at its beginning: that is when to look for the first time.
    startTimer(length.from, { id, name: step.verb, recipeId: recipe.id, recipeTitle: recipe.title });
    if (usesAppleTimer()) location.href = appleTimerLink(length.from);
  };
  return <button type="button" className={`${look} timer-btn`} aria-label={`להפעיל טיימר: ${step.verb}, ${text}`} onClick={start}><Clock /><span>{large ? `טיימר: ${text}` : text}</span></button>;
}
