/** How much each kind of entry moves what a person owes you: lending adds to it, being paid back takes from it. */
const MOVE = { LENT: 1, BORROWED: -1, REPAY_IN: -1, REPAYMENT_IN: -1, REPAY_OUT: 1, REPAYMENT_OUT: 1 };

/** Open people first, closed ones last; the order inside each group is kept. */
export const openFirst = (people) => [...people].sort((a, b) => Number(Boolean(a.isNpa)) - Number(Boolean(b.isNpa)));

/** A closed person's name already says so once closed here; older ones get it added. */
export const personLabel = (p) => (p.isNpa && !/\((NPA|Closed)( \d+)?\)$/.test(p.name) ? `${p.name} (closed)` : p.name);

/** The signed change an entry makes to what the person owes you. */
export const moveOf = (kind, amount) => (MOVE[String(kind || '').toUpperCase()] || 0) * (Number(amount) || 0);

/**
 * The line to show when an entry would add money to a closed person, whose balance is not in net worth.
 * `already` is what the entry being edited had already done to this person, so an edit is judged by what it changes.
 * Nothing is said when the entry moves the balance towards zero.
 */
export function closedNote(party, kind, amount, formatAmount, already = 0) {
  const move = moveOf(kind, amount) - already;
  const owes = Number(party?.netDebt) || 0;
  const away = (owes >= 0 && move > 0) || (owes <= 0 && move < 0);
  if (!party?.isNpa || !away) return '';
  const sum = formatAmount(Math.abs(move));
  return move > 0
    ? `${party.name} is closed. Putting ${sum} here lowers your net worth by ${sum}. If you expect it back, use + New person instead.`
    : `${party.name} is closed. Taking ${sum} here raises your net worth by ${sum}. If you will pay it back, use + New person instead.`;
}
