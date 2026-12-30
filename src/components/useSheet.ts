import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react';

/** A window over the screen, closed by Escape, by a press outside it and by the phone's back button. */
export function useSheet(close: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const last = useRef(close);
  last.current = close;
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const leave = () => last.current();
    window.addEventListener('hashchange', leave);
    return () => { window.removeEventListener('hashchange', leave); d.close(); };
  }, []);
  return {
    ref,
    onCancel: (e: SyntheticEvent) => { e.preventDefault(); last.current(); },
    onClick: (e: MouseEvent) => { if (e.target === ref.current) last.current(); },
  };
}
