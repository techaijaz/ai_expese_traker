// The four ways money moves between you and a person. "New loan" entries are saved as type `debt`,
// "Repayment" entries as type `repayment`; the direction word is what the backend reads.
export const LOAN_OPTIONS = [
  { value: 'LENT', label: 'Lent' },
  { value: 'BORROWED', label: 'Borrowed' },
];
export const REPAY_OPTIONS = [
  { value: 'REPAY_IN', label: 'Received' },
  { value: 'REPAY_OUT', label: 'Paid back' },
];
// What a new entry starts on when the kind (debt or repayment) is switched
export const FIRST_DIRECTION = { debt: 'LENT', repayment: 'REPAY_IN' };

/** One plain sentence on what the chosen direction does, using the person's name and which way their balance stands. */
export const directionSentence = (debtType, name, netDebt) => {
  const balance = Number(netDebt) || 0;
  const they = name || 'They';
  const them = name || 'them';
  // Lending to someone, or paying someone back, takes money out of the account and moves their balance up
  const outgoing = (head) => `${head} Your account goes down.${name ? (balance < 0 ? ` What you owe ${name} goes down.` : ` ${name} will owe you more.`) : ''}`;
  // Borrowing from someone, or being paid back, brings money in and moves their balance down
  const incoming = (head) => `${head} Your account goes up.${name ? (balance > 0 ? ` What ${name} owes you goes down.` : ` You will owe ${name} more.`) : ''}`;
  switch (debtType) {
    case 'LENT':
      return outgoing(`You give ${them} money.`);
    case 'REPAY_OUT':
      return outgoing(`You pay ${them} back.`);
    case 'BORROWED':
      return incoming(`${they} gives you money.`.replace('They gives', 'They give'));
    case 'REPAY_IN':
      return incoming(`${they} pays you back.`.replace('They pays', 'They pay'));
    default:
      return '';
  }
};
