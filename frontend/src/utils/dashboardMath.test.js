import { describe, it, expect } from 'vitest';
import { safeToSpend, netHistory } from './dashboardMath';

const accounts = [
  { type: 'BANK', balance: '45000.00' },
  { type: 'CASH', balance: 1100 },
  { type: 'CREDIT_CARD', balance: -4836 },
  { type: 'INVESTMENT', balance: 90000 },
  { type: 'BANK', balance: 999, isDeleted: true },
];

const upcoming = [
  { kind: 'recurring', amount: 1450, dueDate: '2026-12-08' },
  { kind: 'emi', amount: 12500, dueDate: '2026-12-15' },
  { kind: 'card', amount: 4836, dueDate: '2026-12-20' },
  { kind: 'recurring', amount: 649, dueDate: '2027-01-05' },
];

describe('safeToSpend', () => {
  it('takes card dues and this month’s bills off the money in hand', () => {
    expect(safeToSpend(accounts, upcoming, '2026-12-11')).toEqual({ money: 46100, cards: 4836, bills: 13950, safe: 27314, daysLeft: 20, perDay: 1365 });
  });

  it('gives nothing per day when more is due than there is', () => {
    expect(safeToSpend([{ type: 'BANK', balance: 100 }], upcoming, '2026-12-31')).toMatchObject({ safe: -13850, daysLeft: 1, perDay: 0 });
  });
});

describe('netHistory', () => {
  it('walks back from today’s balance through each month’s movement', () => {
    const trend = [
      { month: '2026-10', netChange: '5000.00' },
      { month: '2026-12', netChange: '-1000.00' },
    ];

    expect(netHistory(40000, trend, '2026-12-11').map((p) => [p.label, p.value])).toEqual([
      ['Jul', 36000], ['Aug', 36000], ['Sep', 36000], ['Oct', 41000], ['Nov', 41000], ['Dec', 40000],
    ]);
  });
});
