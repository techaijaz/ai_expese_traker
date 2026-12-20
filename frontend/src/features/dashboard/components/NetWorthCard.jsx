import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import useFormat from '@/hooks/useFormat';
import { CARD } from './Panel';

// A line of the sum: what it is, a hint under it, and its money with a + or a −
const Line = ({ label, hint, value, minus, formatAmount }) => (
  <div className="flex justify-between gap-3 border-t border-border py-2.5 text-sm">
    <span className="min-w-0 text-text">
      {label}
      {hint && <span className="block text-xs text-text3">{hint}</span>}
    </span>
    <b className={`whitespace-nowrap ${minus ? 'text-text' : 'text-green'}`}>{`${minus ? '−' : '+'} ${formatAmount(value)}`}</b>
  </div>
);

/**
 * Today's net worth as a plain sum: what is held, less what is owed. The figures are the ones
 * the Net Worth page shows, so the two never disagree.
 */
export default function NetWorthCard({ overview, upcoming, onRetry }) {
  const { formatAmount: exact } = useFormat();
  // Whole rupees, as the Net Worth page shows them, so the two screens read alike
  const formatAmount = (value) => exact(value, null, 0);
  const shell = `${CARD} md:p-6`;

  if (overview instanceof Error) {
    return (
      <section className={shell}>
        <p className="text-[13px] text-text2">Could not work out your net worth.</p>
        <button type="button" onClick={onRetry} className="mt-2 rounded-[999px] border border-border px-3 py-1.5 text-xs font-semibold text-text hover:bg-bg3">
          Try again
        </button>
      </section>
    );
  }
  if (!overview) return <section className={`${shell} h-64 animate-pulse`} aria-label="Loading" />;

  const o = overview;
  const net = Number(o.netWorth) || 0;
  const cardBills = (Array.isArray(upcoming) ? upcoming : []).filter((p) => p.kind === 'card');
  const cardDue = cardBills.reduce((sum, p) => sum + p.amount, 0);
  const lastDue = cardBills.length ? cardBills[cardBills.length - 1].dueDate : null;
  const b = o.breakdown || {};

  const plus = [
    ['Banks and cash', null, o.liquidAssets],
    ['Investments', null, o.investments],
    ['Gold, silver and other things', null, o.physicalAssets],
    ['To receive from people', null, o.receivables],
  ].filter(([, , value]) => value > 0);
  const minus = [
    ['Credit card dues', cardDue > 0 ? `${formatAmount(cardDue)} to pay by ${dayjs(lastDue).format('D MMM')}` : null, b.creditCardDebt],
    ['Bank loans', null, b.formalLoans],
    ['Overdrawn accounts', null, o.overdrawn],
    ['To pay back to people', null, b.informalDebt],
  ].filter(([, , value]) => value > 0);

  return (
    <section aria-label="Net worth" className={`${shell} flex flex-col gap-5 md:flex-row md:gap-8`}>
      <div className="min-w-0 md:flex-1">
        <h2 className="text-[15px] text-text2">Your net worth</h2>
        <p className="text-xs text-text3">{`as of today, ${dayjs().format('D MMM')}`}</p>
        <div className="mt-1 font-headline text-4xl font-extrabold md:text-5xl leading-tight tracking-tight text-text">{formatAmount(net)}</div>
        {net !== 0 && (
          <span className={`mt-2 inline-block rounded-[999px] px-3.5 py-1.5 text-[13px] font-bold ${net > 0 ? 'bg-[var(--green-bg)] text-green' : 'bg-[var(--amber-bg)] text-[var(--amber)]'}`}>
            {net > 0 ? 'Positive' : 'Negative'}
          </span>
        )}
        <p className="mt-3 text-[13px] text-text2">Everything you have, minus everything you have to pay.</p>
        <Link to="/net-worth" className="mt-2 inline-block text-xs font-semibold text-accent">
          See the full picture
        </Link>
      </div>
      <div className="min-w-0 md:flex-1">
        {plus.map(([label, hint, value]) => (
          <Line key={label} label={label} hint={hint} value={value} formatAmount={formatAmount} />
        ))}
        {minus.map(([label, hint, value]) => (
          <Line key={label} label={label} hint={hint} value={value} minus formatAmount={formatAmount} />
        ))}
        <div className="flex justify-between gap-3 border-t-2 border-border pt-3 text-[15px]">
          <b>Net worth</b>
          <b className="font-headline text-lg">{formatAmount(net)}</b>
        </div>
      </div>
    </section>
  );
}
