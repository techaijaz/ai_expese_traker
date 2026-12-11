import useFormat from '@/hooks/useFormat';
import { Row } from './Panel';

/** Money in, out and saved in the chosen period, compared in money. */
export default function PeriodTotals({ overview }) {
  const { formatAmount } = useFormat();
  const { currentMonth: now = {}, previousMonth: before } = overview || {};
  const change = (key) => {
    if (!before || (!before.income && !before.expense)) return 'Nothing to compare with';
    const diff = (now[key] || 0) - (before[key] || 0);
    if (!diff) return 'Same as before';
    return `${formatAmount(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than before`;
  };
  const savedShare = now.income > 0 ? `${Math.round(((now.savings || 0) / now.income) * 100)}% of money in` : 'Money in minus money out';

  const rows = [
    ['Money in', now.income, '↓', 'bg-[var(--green-bg)] text-[var(--green)]', change('income')],
    ['Money out', now.expense, '↑', 'bg-[var(--red-bg)] text-[var(--red)]', change('expense')],
    ['Saved', now.savings, '=', 'bg-accent-glow text-accent', savedShare],
  ];

  return (
    <div className="mt-3">
      {rows.map(([label, value, mark, tone, note]) => (
        <Row
          key={label}
          title={label}
          mark={<span aria-hidden="true" className="text-xl">{mark}</span>}
          tone={tone}
          right={<div className={`shrink-0 font-headline text-lg font-bold ${value < 0 ? 'text-[var(--red)]' : 'text-text'}`}>{formatAmount(value || 0)}</div>}
        >
          <div className="text-sm text-text3">{note}</div>
        </Row>
      ))}
    </div>
  );
}
