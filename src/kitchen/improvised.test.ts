import { expect, it, vi } from 'vitest';
import { improvised, improvisedBefore, rememberImprovised } from './improvised';
const DAY = 86_400_000, now = new Date(2026, 11, 31, 19).getTime();
it('remembers, once each, and knows yesterday from tonight', () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  store.set('secret-recipe:improvised', '{"broken":1}'); expect(improvised()).toEqual([]);
  store.set('secret-recipe:improvised', 'junk'); expect(improvised()).toEqual([]);
  rememberImprovised('mix-a', now - DAY); rememberImprovised('mix-b', now);
  expect(improvised()).toEqual(['mix-b', 'mix-a']); expect(improvisedBefore(now)).toEqual(['mix-a']);
  expect(improvisedBefore(new Date(2027, 0, 1, 1).getTime())).toEqual(['mix-a']);
  rememberImprovised('mix-a', now); expect(improvised()).toEqual(['mix-a', 'mix-b', 'mix-a']); expect(improvisedBefore(now)).toEqual(['mix-a']);
  for (let i = 0; i < 80; i++) rememberImprovised(`mix-stirfry--main-chickenbreast--veg-pepper-carrot-cabbage--taste-soygarlic--grain-couscous${i}`, now);
  expect(improvised()).toHaveLength(60);
});
it('lives in memory when storage is blocked', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } });
  rememberImprovised('mix-x', now); expect(improvised()[0]).toBe('mix-x');
});
