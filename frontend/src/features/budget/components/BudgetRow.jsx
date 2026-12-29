import CategoryIcon from '@/features/categories/components/CategoryIcon';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';

/** "₹500 left" or "₹12,000 over". */
export const leftText = (b, formatAmount) => {
  const left = b.budgetAmount - b.spentAmount;
  return left < 0 ? `${formatAmount(-left)} over` : `${formatAmount(left)} left`;
};

export function Meter({ percent, className }) {
  const tone = percent > 100 ? 'bg-red' : percent >= 80 ? 'bg-amber' : 'bg-accent';
  return (
    <span className={cn('block h-1.5 overflow-hidden rounded-[999px] bg-bg3', className)}>
      <span className={cn('block h-full rounded-[999px]', tone)} style={{ width: `${Math.min(100, percent)}%` }} />
    </span>
  );
}

/** daysLeft is set only for the month still running, to spread what is left over it. */
export default function BudgetRow({ budget, daysLeft, onOpen }) {
  const { formatAmount } = useFormat();
  const left = budget.budgetAmount - budget.spentAmount;
  const perDay = daysLeft && left > 0 ? ` · ${formatAmount(Math.round(left / daysLeft))} a day left` : '';

  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl border-t border-border px-1.5 py-2.5 text-left hover:bg-bg3 sm:px-2">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-bg3 sm:h-12 sm:w-12"><CategoryIcon name={budget.categoryIcon} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold text-text">{budget.categoryName}</span>
        <span className="block text-[13px] text-text3 sm:text-sm">{`${formatAmount(budget.spentAmount)} of ${formatAmount(budget.budgetAmount)}${perDay}`}</span>
        <Meter percent={budget.percent} className="mt-1.5 max-w-[560px]" />
      </span>
      <span className="shrink-0 text-right">
        <span className={cn('block font-headline text-base font-bold sm:text-lg', left < 0 ? 'text-red' : 'text-text')}>{leftText(budget, formatAmount)}</span>
        <span className="block text-xs font-semibold text-text3 sm:text-[13px]">{`${budget.percent}%`}</span>
      </span>
    </button>
  );
}
