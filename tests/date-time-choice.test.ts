import { expect, it } from 'vitest';
import { choiceLimits, dayOpen, fit, fromLocalValue, hourOpen, quickChoices, toLocalValue, withDay } from '../src/lib/ui/date-time-choice';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m), now = at(27, 14, 7).getTime(), limits = choiceLimits(now, 28);
it('speaks the text of a datetime-local field and survives an empty one', () => {
  expect(toLocalValue(at(5, 9, 5))).toBe('2026-12-05T09:05'); expect(fromLocalValue('2026-12-05T09:05')).toEqual(at(5, 9, 5)); expect(fromLocalValue('')).toBeNull();
});
it('never lands in the past nor after the limit', () => {
  expect(fit(at(27, 9), limits)).toEqual(at(27, 14, 15)); expect(fit(at(28, 9), limits)).toEqual(at(28, 9));
  expect(fit(at(90, 9), limits).getTime()).toBeLessThanOrEqual(limits.max);
  expect(withDay(at(27, 0), at(30, 8), limits)).toEqual(at(27, 14, 15)); expect(withDay(at(29, 0), null, limits)).toEqual(at(29, 9)); expect(withDay(at(29, 0), at(28, 18, 30), limits)).toEqual(at(29, 18, 30));
});
it('closes days and hours that can no longer be used', () => {
  expect([26, 27, 28].map(d => dayOpen(at(d, 0), limits))).toEqual([false, true, true]); expect(dayOpen(at(56, 0), limits)).toBe(false);
  expect([13, 14, 15].map(h => hourOpen(at(27, 0), h, limits))).toEqual([false, true, true]);
  expect(dayOpen(at(27, 0), choiceLimits(at(27, 23, 50).getTime(), 28))).toBe(false);
});
it('offers only shortcuts that are still ahead', () => {
  expect(quickChoices(now, 28).map(q => q.label)).toEqual(['Daqui a 1 hora', 'Hoje às 18h', 'Amanhã às 9h', 'Amanhã às 18h']); expect(quickChoices(now, 28)[0].at).toEqual(at(27, 15, 15));
  expect(quickChoices(at(27, 20).getTime(), 28).map(q => q.label)).not.toContain('Hoje às 18h');
});
