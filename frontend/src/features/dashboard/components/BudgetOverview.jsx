import dayjs from 'dayjs';
import useFormat from '@/hooks/useFormat';
import { Empty } from './Panel';

const SHOWN = 6;
const ringColor = (percent) => {
  if (percent >= 100) return 'var(--red)';
  return percent >= 70 ? 'var(--accent)' : 'var(--green)';
};

export default function BudgetOverview({ budgets }) {
  const { formatAmount } = useFormat();
  if (budgets.length === 0) return <Empty>No budgets yet.</Empty>;

  const daysLeft = Math.max(1, dayjs().daysInMonth() - dayjs().date());

  return (
    <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5">
      {budgets.slice(0, SHOWN).map((b) => {
        const name = b.categoryName || 'Unknown';
        const spent = Number(b.spentAmount) || 0;
        const limit = Number(b.budgetAmount) || 0;
        const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const over = spent > limit;
        return (
          <div key={name} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <svg role="img" aria-label={`${name}: ${percent} percent used`} viewBox="0 0 100 100" className="w-full max-w-[92px] text-text">
              <circle cx="50" cy="50" r="40" fill="none" stroke="var(--bg4)" strokeWidth="11" />
              <circle cx="50" cy="50" r="40" fill="none" stroke={ringColor(percent)} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(Math.min(percent, 100) * 251.3) / 100} 251.3`} transform="rotate(-90 50 50)" />
              <text x="50" y="57" textAnchor="middle" fontSize="21" fontWeight="700" fill="currentColor">{`${percent}%`}</text>
            </svg>
            <div className="w-full truncate text-base font-bold text-text">{name}</div>
            <div className={`text-sm ${over ? 'text-[var(--red)]' : 'text-text3'}`}>
              {over ? `${formatAmount(spent - limit)} over` : `${formatAmount(Math.floor((limit - spent) / daysLeft))} a day left`}
            </div>
          </div>
        );
      })}
    </div>
  );
}
