import dayjs from 'dayjs';

const round = (n) => Math.round(n * 100) / 100;
const sum = (list, key) => list.reduce((total, item) => total + (Number(item[key]) || 0), 0);

/**
 * Money that can be spent now: banks, cash and wallets, less what the cards are owed
 * and the bills and EMIs still due this month. Salary still to come is not counted.
 */
export function safeToSpend(accounts, upcoming, today = dayjs()) {
  const now = dayjs(today);
  const open = accounts.filter((a) => !a.isDeleted);
  const money = sum(open.filter((a) => ['BANK', 'CASH', 'WALLET'].includes(a.type)), 'balance');
  const cards = -sum(open.filter((a) => a.type === 'CREDIT_CARD' && Number(a.balance) < 0), 'balance') || 0;
  // Card bills are already counted from the card balances
  const monthEnd = now.endOf('month').format('YYYY-MM-DD');
  const bills = sum(upcoming.filter((d) => d.kind !== 'card' && d.dueDate <= monthEnd), 'amount');
  const safe = round(money - cards - bills);
  const daysLeft = Math.max(1, now.daysInMonth() - now.date());

  return { money: round(money), cards: round(cards), bills: round(bills), safe, daysLeft, perDay: safe > 0 ? Math.floor(safe / daysLeft) : 0 };
}

/** Net balance at the end of each of the last six months, ending with today's. */
export function netHistory(net, trend, today = dayjs()) {
  const change = Object.fromEntries(trend.map((t) => [t.month, Number(t.netChange) || 0]));
  const points = [];
  let value = net;
  for (let back = 0; back < 6; back += 1) {
    const month = dayjs(today).startOf('month').subtract(back, 'month');
    points.unshift({ label: month.format('MMM'), value: round(value) });
    value -= change[month.format('YYYY-MM')] || 0;
  }
  return points;
}
