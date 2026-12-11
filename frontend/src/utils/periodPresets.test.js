import { describe, it, expect } from 'vitest';
import dayjs from 'dayjs';
import { periodPresets, presetOf } from './periodPresets';

describe('period presets', () => {
  const presets = periodPresets(dayjs('2027-01-15'));
  const day = (d) => dayjs(d).format('YYYY-MM-DD');

  it('covers last month across a year change', () => {
    expect([day(presets[1].from), day(presets[1].to)]).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('recognises a stored range, and nothing else', () => {
    expect(presetOf(presets, { from: '2027-01-01T00:00:00', to: '2027-01-31T23:59:59' }).label).toBe('This month');
    expect(presetOf(presets, { from: '2027-01-05T00:00:00', to: '2027-01-31T23:59:59' })).toBeUndefined();
  });
});
