import { useEffect } from 'react';

let wanted = 0;
let lock: WakeLockSentinel | null = null;

async function hold() {
  if (!wanted || lock || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (!wanted || lock) { void got.release(); return; }
    lock = got;
    got.addEventListener('release', () => { if (lock === got) lock = null; });
  } catch { /* battery saver may refuse */ }
}
document.addEventListener('visibilitychange', () => void hold());

/** Keeps the screen on while `on`: hands covered in dough cannot wake a phone. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return;
    wanted++;
    void hold();
    return () => { if (!--wanted) { void lock?.release(); lock = null; } };
  }, [on]);
}
