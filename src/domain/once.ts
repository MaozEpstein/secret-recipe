/** The same names are compared over and over, so each answer is worked out once. */
export const once = <T,>(work: (text: string) => T, most = 5000) => {
  const done = new Map<string, T>();
  return (text: string): T => {
    if (done.has(text)) return done.get(text)!;
    if (done.size > most) done.clear();
    const found = work(text);
    done.set(text, found);
    return found;
  };
};
