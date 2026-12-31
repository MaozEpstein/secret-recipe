import { useEffect } from 'react';

/** The name of the window, and the strip behind the phone's clock, which continues the colour at the top of the screen. */
export function useHead(title: string | null, strip: string) {
  useEffect(() => {
    document.title = title ? `${title} · המתכון הסודי` : 'המתכון הסודי';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', strip);
  }, [title, strip]);
}
