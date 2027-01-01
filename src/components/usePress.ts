import { useRef, type MouseEvent, type PointerEvent } from 'react';

const LONG = 480;
/** Fingers are never quite still. */
const STILL = 10;

/**
 * Tells a plain press from a long one (touch), a double click (mouse) and a right click or the menu key.
 * The plain action runs at once, and a double click runs it twice, which leaves a tick as it was.
 */
export function usePress() {
  const held = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const done = useRef(false);
  const drop = () => { if (held.current) clearTimeout(held.current.timer); held.current = null; };

  return (onPress: () => void, onMore: () => void) => ({
    onPointerDown: (e: PointerEvent) => {
      done.current = false;
      if (e.pointerType === 'mouse') return;
      drop();
      const now = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
        // A phone that was busy has not told yet that the finger moved on: that is heard before the next frame, and then this was a swipe.
        requestAnimationFrame(() => { now.timer = setTimeout(() => { if (held.current !== now) return; held.current = null; done.current = true; navigator.vibrate?.(12); onMore(); }); });
      }, LONG) };
      held.current = now;
    },
    onPointerMove: (e: PointerEvent) => { const h = held.current; if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > STILL) drop(); },
    onPointerUp: drop,
    onPointerCancel: drop,
    onClick: (e: MouseEvent) => {
      // The press that has just opened the window must not also tick the ingredient.
      if (done.current) { done.current = false; e.preventDefault(); return; }
      onPress();
    },
    onDoubleClick: onMore,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      // Some phones send this for a long press too, and the timer has then already answered.
      if (done.current || held.current) return;
      onMore();
    },
  });
}
