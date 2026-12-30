import { useLayoutEffect, useRef, type ComponentProps } from 'react';

/** A text field that is always as tall as its text. */
export function AutoTextarea({ value, ref, ...rest }: ComponentProps<'textarea'>) {
  const own = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const e = own.current; if (!e) return; e.style.height = '0'; e.style.height = `${e.scrollHeight + e.offsetHeight - e.clientHeight}px`; };
  useLayoutEffect(fit, [value]);
  // The same text takes more lines when the field gets narrower, or when its font arrives.
  useLayoutEffect(() => {
    let width = 0;
    const watch = new ResizeObserver(([entry]) => { const w = entry!.contentRect.width; if (w !== width) { width = w; fit(); } });
    watch.observe(own.current!);
    void document.fonts.ready.then(fit);
    return () => watch.disconnect();
  }, []);
  return <textarea rows={1} value={value} ref={e => { own.current = e; if (typeof ref === 'function') ref(e); else if (ref) ref.current = e; }} {...rest} />;
}
