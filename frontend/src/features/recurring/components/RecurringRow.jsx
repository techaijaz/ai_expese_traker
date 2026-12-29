import { ArrowLeftRight, Repeat } from 'lucide-react';
import CategoryIcon from '@/features/categories/components/CategoryIcon';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';
import { isActive, daysUntil, whenText, accountsText, EVERY } from '../recurringHelpers';


export function SignedAmount({ rule, className }) {
  const { formatAmount } = useFormat();
  const sign = { INCOME: '+', EXPENSE: '−' }[rule.type] || '';
  return (
    <span className={cn('font-headline font-bold', rule.type === 'INCOME' ? 'text-green' : 'text-text', className)}>
      {`${sign}${formatAmount(Number(rule.amount))}`}
    </span>
  );
}

/** One repeating payment; `action` is a button shown beside it, for those waiting on the person. */
export default function RecurringRow({ rule, onOpen, action }) {
  const late = isActive(rule) && daysUntil(rule.nextDueDate) < 0;
  const icon = (rule.category?.icon && <CategoryIcon name={rule.category.icon} />) || (rule.type === 'TRANSFER' ? <ArrowLeftRight size={20} /> : <Repeat size={20} />);
  const how = rule.entryType === 'manual' ? 'By hand' : 'Automatic';

  return (
    <div className="flex flex-wrap items-center gap-x-2 border-t border-border">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-1.5 py-2.5 text-left hover:bg-bg3 sm:px-2">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-bg3 text-xl sm:h-12 sm:w-12">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold text-text">{rule.title}</span>
          <span className="block truncate text-[13px] text-text3 sm:text-sm">{[EVERY[rule.frequency], accountsText(rule), how].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="shrink-0 text-right">
          <SignedAmount rule={rule} className="block text-base sm:text-lg" />
          <span className={cn('block text-xs font-semibold sm:text-[13px]', late ? 'text-red' : 'text-text3')}>
            {isActive(rule) ? whenText(rule.nextDueDate) : 'Paused'}
          </span>
        </span>
      </button>
      {/* Under the row on a phone, beside it on a wider screen */}
      {action && <div className="w-full pb-2.5 pl-[60px] sm:w-auto sm:pb-0 sm:pl-0">{action}</div>}
    </div>
  );
}
