import useFormat from '@/hooks/useFormat';
import { safeToSpend, netHistory } from '@/utils/dashboardMath';
import { summariseAccounts } from '@/features/accounts/state/summariseAccounts';

function Graph({ points }) {
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const line = points.map((p, i) => `${(i / (points.length - 1)) * 600},${120 - ((p.value - low) / span) * 100}`).join(' ');

  return (
    <div className="mt-auto hidden pt-3 md:block">
      <svg role="img" aria-label="Net balance over the last 6 months" viewBox="0 0 600 140" preserveAspectRatio="none" className="block h-28 w-full">
        <polygon points={`0,140 ${line} 600,140`} fill="rgba(255,255,255,0.18)" />
        <polyline points={line} fill="none" stroke="#fff" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <div className="flex justify-between px-4 pb-3 pt-1 text-xs opacity-80">
        {points.map((p) => (
          <span key={p.label}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}

/** What can be spent now, how that was worked out, and where the net balance is going. */
export default function Hero({ accounts, upcoming, trend, onRetry }) {
  const { formatAmount } = useFormat();
  const shell = 'rounded-[32px] p-5 text-white md:p-7';
  const background = { background: 'var(--hero)' };

  if (upcoming instanceof Error) {
    return (
      <section className={shell} style={background}>
        <p className="text-[13px]">Could not work out what you can spend.</p>
        <button type="button" onClick={onRetry} className="mt-2 rounded-[999px] bg-white px-4 py-2 text-xs font-bold text-black">
          Reload
        </button>
      </section>
    );
  }
  if (!upcoming) return <section className={`${shell} h-64 animate-pulse`} style={background} aria-label="Loading" />;

  const { money, cards, bills, safe, daysLeft, perDay } = safeToSpend(accounts, upcoming);
  const { net } = summariseAccounts(accounts);
  const points = Array.isArray(trend) ? netHistory(net, trend) : null;
  const moved = points ? net - points[0].value : 0;
  const rows = [
    ['In banks and cash', formatAmount(money)],
    ['Card bill to pay', `− ${formatAmount(cards)}`],
    ['Bills and EMI still due', `− ${formatAmount(bills)}`],
  ];

  return (
    <section className={`${shell} flex flex-col gap-5 lg:flex-row lg:gap-7`} style={background}>
      <div className="min-w-0 flex-1">
        <h2 className="text-[15px]">You can safely spend</h2>
        <div className="font-headline text-[44px] font-extrabold leading-tight tracking-tight md:text-6xl">{formatAmount(safe)}</div>
        <div className="mb-4 mt-1 inline-block rounded-[999px] bg-white px-4 py-2 text-sm font-bold text-[var(--hero-ink)]">
          {safe > 0 ? `${formatAmount(perDay)} a day for the next ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}` : 'Nothing spare until more money comes in'}
        </div>
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-t border-white/20 py-2.5 text-base">
            <span>{label}</span>
            <b className="whitespace-nowrap font-headline text-lg">{value}</b>
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-black/20">
        <div className="px-4 pt-4 max-md:pb-4">
          <div className="text-[13px]">Net balance</div>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-headline text-3xl font-bold">{formatAmount(net)}</span>
            {moved !== 0 && (
              <span className="text-xs font-bold">
                {moved > 0 ? '↑' : '↓'} {formatAmount(Math.abs(moved))} in 6 months
              </span>
            )}
          </div>
        </div>
        {points && <Graph points={points} />}
      </div>
    </section>
  );
}
