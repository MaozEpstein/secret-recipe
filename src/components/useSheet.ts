import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react';

/** The second press of a double one that opened the window is not a press on whatever came under the finger. */
const DOUBLE = 600;

/**
 * When the window closes it is already gone from the page, so the browser does not do it: whoever moves by the keyboard goes on
 * from the same place. Called before it opens; what it returns is called after it closed.
 */
export function keepFocus(): () => void {
  const from = document.activeElement;
  return () => { if (from instanceof HTMLElement && from.isConnected && (!document.activeElement || document.activeElement === document.body)) from.focus({ preventScroll: true }); };
}

/** A window over the screen, closed by Escape, by a press outside it and by the phone's back button. */
export function useSheet(close: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const last = useRef(close);
  last.current = close;
  const since = useRef(0);
  useEffect(() => {
    const d = ref.current!;
    const giveBack = keepFocus();
    since.current = Date.now();
    d.showModal();
    const leave = () => last.current();
    window.addEventListener('hashchange', leave);
    return () => {
      window.removeEventListener('hashchange', leave);
      d.close();
      giveBack();
    };
  }, []);
  return {
    ref,
    onCancel: (e: SyntheticEvent) => { e.preventDefault(); last.current(); },
    onClickCapture: (e: MouseEvent) => { if (e.detail > 1 && Date.now() - since.current < DOUBLE) { e.preventDefault(); e.stopPropagation(); } },
    onClick: (e: MouseEvent) => { if (e.target === ref.current) last.current(); },
  };
}
