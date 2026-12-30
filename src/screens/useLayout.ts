import { useSyncExternalStore } from 'react';
import { useTimers } from '../kitchen/timers';

/**
 * phone    tall phone: standing jug
 * compact  short phone, or a phone on its side: level bar in place of the jug
 * portrait iPad held upright: hero on top, ingredients beside steps
 * wide     large iPad on its side, tall computer window: hero in a side panel
 * low      the same with less height, as in most laptop browser windows: smaller jug, title beside it
 */
export type Layout = 'phone' | 'compact' | 'portrait' | 'wide' | 'low';

export function layoutFor(width: number, height: number): Layout {
  if (width >= 1000 && height >= 560) return height >= 816 ? 'wide' : 'low';
  if (width >= 700 && height >= 640) return 'portrait';
  return height < 740 ? 'compact' : 'phone';
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
};

/** The strip of running timers takes its height from the screen below it. */
const STRIP = 56;

export function useLayout(): Layout {
  const taken = useTimers().length ? STRIP : 0;
  return useSyncExternalStore(subscribe, () => layoutFor(window.innerWidth, window.innerHeight - taken));
}
