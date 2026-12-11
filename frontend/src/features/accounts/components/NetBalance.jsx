import useFormat from '@/hooks/useFormat';

export const SECTIONS = [
  ['BANK', 'Bank accounts', 'Banks'],
  ['CREDIT_CARD', 'Credit cards', 'Card dues'],
  ['CASH', 'Cash', 'Cash'],
  ['WALLET', 'Wallets', 'Wallets'],
  ['INVESTMENT', 'Investments', 'Investments'],
];

export function summariseAccounts(accounts) {
  const open = accounts.filter((a) => !a.isDeleted);
  const sum = (list) => list.reduce((total, a) => total + Number(a.balance || 0), 0);
  const sections = SECTIONS.map(([type, heading, stat]) => {
    const list = open.filter((a) => a.type === type);
    // Card balances are negative when money is owed.
    return { type, heading, stat, list, total: type === 'CREDIT_CARD' ? -sum(list) : sum(list) };
  }).filter((s) => s.list.length > 0);
  return { open, sections, net: sum(open) };
}

/** Net balance panel, shared by the dashboard and the accounts page. */
export default function NetBalance({ accounts, children }) {
  const { formatAmount } = useFormat();
  const { sections, net } = summariseAccounts(accounts);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 bg-bg2 border border-border rounded-2xl p-5">
      <div>
        <div className="text-xs text-text3">Net balance</div>
        <div className={`text-3xl font-bold font-mono ${net < 0 ? 'text-[var(--red)]' : 'text-text'}`}>
          {formatAmount(net)}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 mt-1.5 text-[13px] text-text2">
          {sections.map((s) => (
            <span key={s.type}>
              {s.stat} <b className="text-text">{formatAmount(s.total)}</b>
            </span>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
