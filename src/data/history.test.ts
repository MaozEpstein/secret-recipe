import { describe, expect, it } from 'vitest';
import { whenText, withOpened, type Opened } from './history';

describe('the history', () => {
  it('has the last opened first, each recipe once', () => {
    let list: Opened[] = [];
    ['a', 'b', 'c', 'a'].forEach((id, i) => { list = withOpened(list, id, i); });
    expect(list).toEqual([{ id: 'a', at: 3 }, { id: 'c', at: 2 }, { id: 'b', at: 1 }]);
  });
  it('does not grow for ever', () => {
    let list: Opened[] = [];
    for (let i = 0; i < 100; i++) list = withOpened(list, `r${i}`, i);
    expect(list).toHaveLength(40);
    expect(list[0]!.id).toBe('r99');
  });
  it.each([
    [[2026, 11, 30, 18, 5], 'היום, 18:05'], [[2026, 11, 30, 0, 0], 'היום, 0:00'], [[2026, 11, 29, 23, 59], 'אתמול, 23:59'],
    [[2026, 11, 28, 9, 0], 'לפני יומיים'], [[2026, 11, 24, 9, 0], 'לפני 6 ימים'], [[2026, 11, 23, 9, 0], '23.12.2026'],
  ] as const)('%j is "%s"', (at, text) => expect(whenText(new Date(...(at as [number, number, number, number, number])).getTime(), new Date(2026, 11, 30, 20, 0).getTime())).toBe(text));
});
