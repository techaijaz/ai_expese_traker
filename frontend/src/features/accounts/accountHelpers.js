import dayjs from 'dayjs';

export const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD'];

export const nameOf = (account) => (account.type === 'CASH' ? 'Cash' : account.name);
export const owedOn = (account) => (account.type === 'CREDIT_CARD' ? Math.max(0, -Number(account.balance || 0)) : 0);
export const missingDigits = (account) => NEEDS_DIGITS.includes(account.type) && !/^\d{4}$/.test(account.accountNumber || '');

/** The next time that day of the month comes round; the last day where a month is shorter. */
export const nextDueDate = (day) => {
  const today = dayjs().startOf('day');
  const dueIn = (month) => month.date(Math.min(day, month.daysInMonth()));
  const due = dueIn(today.startOf('month'));
  return (due.isBefore(today) ? dueIn(today.startOf('month').add(1, 'month')) : due).format('D MMM');
};

/** What can be done with an account: the same rules for its card and its panel. */
export const actionsFor = (account) => {
  const isActive = Number(account.isActive) === 1;
  const isCard = account.type === 'CREDIT_CARD';
  const isInvestment = account.type === 'INVESTMENT';
  const [kind, label] = isCard ? ['pay', 'Pay bill'] : isInvestment ? ['add', 'Add money'] : ['transfer', 'Transfer'];
  return {
    isActive,
    kind,
    label,
    fixLabel: isInvestment ? 'Update value' : 'Correct balance',
    canBeDefault: isActive && Number(account.isDefault) !== 1 && !isInvestment && (!isCard || account.creditCardType === 'RUPAY'),
    canRemove: account.type !== 'CASH',
  };
};
