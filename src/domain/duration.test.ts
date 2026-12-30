import { describe, expect, it } from 'vitest';
import { recipes } from '../data';
import { clock, parseDuration } from './duration';

describe('times', () => {
  it('reads a range of hours with a part of an hour in it', () => expect(parseDuration('1.5–2 שעות')).toEqual({ from: 90, to: 120 }));
  it.each<[string, number, number]>([
    ['2 דק׳', 2, 2], ['45–50 דק׳', 45, 50], ['\u206645–50\u2069 דק׳', 45, 50], ['45-50 דקות', 45, 50], ['דקה', 1, 1], ['רבע שעה', 15, 15], ['חצי שעה', 30, 30],
    ['שעה', 60, 60], ['שעה–שעה וחצי', 60, 90], ['שעתיים', 120, 120], ['שעתיים וחצי', 150, 150], ['3 שעות', 180, 180], ['2–3 שעות', 120, 180],
    ['שעה ו-20 דקות', 80, 80], ['כ-10 דק׳', 10, 10], ['12', 12, 12],
  ])('%s', (text, from, to) => expect(parseDuration(text)).toEqual({ from, to }));
  it.each(['מראש', '', 'לילה', 'עד שמזהיב', '1–2–3 דק׳', '0 דק׳'])('"%s" is not a length of time', text => expect(parseDuration(text)).toBeNull());
  it('reads every time in the recipes, except "מראש"', () => {
    const times = recipes.flatMap(r => [...r.steps.map(s => s.time ?? ''), ...r.scaling.map(s => s.time)]).filter(t => t && t !== '{time}' && t !== 'מראש');
    expect(times.filter(t => !parseDuration(t))).toEqual([]);
  });
  it('counts down like a clock', () => expect([5, 60, 75, 3700, -3].map(clock)).toEqual(['0:05', '1:00', '1:15', '1:01:40', '0:00']));
});
