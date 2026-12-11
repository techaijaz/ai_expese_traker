export const SECTIONS = [
  ['CASH', 'Cash'],
  ['BANK', 'Banks'],
  ['CREDIT_CARD', 'Credit cards'],
  ['WALLET', 'Wallets'],
  ['INVESTMENT', 'Investments'],
];

const sum = (list) => list.reduce((total, a) => total + Number(a.balance || 0), 0);

/** The account totals, shared by the dashboard and the accounts page. */
export function summariseAccounts(accounts) {
  const open = accounts.filter((a) => !a.isDeleted);
  // Card balances are negative when money is owed.
  const dues = -sum(open.filter((a) => a.type === 'CREDIT_CARD' && Number(a.balance) < 0)) || 0;
  // Inactive accounts are listed apart, so a section totals only what it shows
  const sections = SECTIONS.map(([type, heading]) => {
    const list = open.filter((a) => a.type === type && Number(a.isActive) !== 0);
    return { type, heading, list, total: type === 'CREDIT_CARD' ? -sum(list) || 0 : sum(list) };
  }).filter((s) => s.list.length > 0);
  return { open, sections, net: sum(open), dues };
}
