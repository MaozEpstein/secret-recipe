import { useEffect, useState } from 'react';

/** The time, renewed several times a second while something is counting. */
export function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [on]);
  // Without a tick the last value may be old, from before a timer was changed.
  return on ? now : Date.now();
}
