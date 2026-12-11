import dayjs from 'dayjs';

export const periodPresets = (today = dayjs()) =>
  [
    ['This month', today, 'month'],
    ['Last month', today.subtract(1, 'month'), 'month'],
    ['This year', today, 'year'],
  ].map(([label, day, unit]) => ({ label, from: day.startOf(unit).toDate(), to: day.endOf(unit).toDate() }));

/** The preset a stored date range stands for, if any. */
export const presetOf = (presets, range) =>
  presets.find((p) => dayjs(range.from).isSame(p.from, 'day') && dayjs(range.to).isSame(p.to, 'day'));
