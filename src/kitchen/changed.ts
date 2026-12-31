/** Tells whoever sends things to the other devices that something was kept here. */
const listeners = new Set<(key: string) => void>();
export const onChange = (f: (key: string) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const noteChange = (key: string) => listeners.forEach(f => f(key));
