import { useEffect, useState } from 'react';

/** How long one piece may take before the screen gets its turn. */
const PIECE = 12;

/** Works something out without stopping the screen. Until it is ready, what was worked out before, or null. `start` is the same as long as what is asked is. */
export function usePieces<T>(start: () => Generator<void, T>): T | null {
  const [done, setDone] = useState<T | null>(null);
  useEffect(() => {
    const work = start();
    let wait = setTimeout(function piece() {
      for (const until = performance.now() + PIECE; performance.now() < until;) {
        const step = work.next();
        if (step.done) { setDone(() => step.value); return; }
      }
      wait = setTimeout(piece);
    });
    return () => clearTimeout(wait);
  }, [start]);
  return done;
}
