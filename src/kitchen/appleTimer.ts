/**
 * A web app cannot ring on a locked iPhone. Apple's own timer can, and a shortcut that the owner makes once
 * lets this app start it. Whether to offer it is decided per device.
 */
const KEY = 'secret-recipe:apple-timer';
export const SHORTCUT_NAME = 'טיימר מתכון';

/** An iPad introduces itself as a Mac, but only an iPad has a touch screen. */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const usesAppleTimer = () => { try { return localStorage.getItem(KEY) === 'yes'; } catch { return false; } };
export const setAppleTimer = (on: boolean) => { try { if (on) localStorage.setItem(KEY, 'yes'); else localStorage.removeItem(KEY); } catch { /* private mode */ } };
export const appleTimerLink = (minutes: number) => `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${Math.max(1, Math.round(minutes))}`;
