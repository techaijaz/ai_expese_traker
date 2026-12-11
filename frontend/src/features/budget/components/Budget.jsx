import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import BudgetRow from './BudgetRow';
import BudgetPanel from './BudgetPanel';

const ROUND = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[999px] border border-border text-lg text-text disabled:opacity-35 sm:h-10 sm:w-10';
const ADD = 'h-10 shrink-0 rounded-[999px] bg-gradient-to-r from-accent to-accent2 px-4 font-bold text-white';

function Total({ label, value, tone = 'text-text', className }) {
  return (
    <div className={cn('min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3', className)}>
      <div className="text-sm text-text3">{label}</div>
      <div className={cn('break-words font-headline text-xl font-bold sm:text-2xl', tone)}>{value}</div>
    </div>
  );
}

export default function Budget() {
  const { formatAmount } = useFormat();
  const thisMonth = dayjs().startOf('month');
  const [month, setMonth] = useState(thisMonth);
  const [budgets, setBudgets] = useState();
  // null: closed, 'new': the Add form, otherwise the id of the budget open
  const [openId, setOpenId] = useState(null);

  const load = () =>
    api
      .get('/budget/performance', { month: month.format('YYYY-MM') })
      .then((res) => setBudgets(res?.data || []))
      .catch(() => toast.error('Could not load your budgets'));

  useDataChanged(load);
  useEffect(() => {
    load();
  }, [month.valueOf()]); // eslint-disable-line react-hooks/exhaustive-deps

  // Radix can leave the page unclickable if a dialog unmounts mid-animation.
  useEffect(() => {
    if (openId) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [openId]);

  const isNow = month.isSame(thisMonth);
  const daysLeft = isNow ? dayjs().daysInMonth() - dayjs().date() + 1 : null;
  const list = [...(budgets || [])].sort((a, b) => b.percent - a.percent);
  const budgeted = list.reduce((t, b) => t + b.budgetAmount, 0);
  const spent = list.reduce((t, b) => t + b.spentAmount, 0);
  const viewing = list.find((b) => b.id === openId);

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Month" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(month.subtract(1, 'month'))} className={ROUND}>‹</button>
          <h2 className="min-w-0 flex-1 text-center font-headline text-lg font-semibold text-text sm:flex-none sm:min-w-[170px] sm:text-xl">{month.format('MMMM YYYY')}</h2>
          <button type="button" aria-label="Next month" disabled={isNow} onClick={() => setMonth(month.add(1, 'month'))} className={ROUND}>›</button>
          {isNow && <p className="order-last w-full text-center text-sm text-text3 sm:order-none sm:ml-auto sm:w-auto">{`${daysLeft} days left in ${month.format('MMMM')}`}</p>}
          <Button onClick={() => setOpenId('new')} className={cn(ADD, 'ml-auto', isNow && 'sm:ml-3')}>+ Add budget</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total label="Budgeted" value={formatAmount(budgeted)} />
          <Total label="Spent" value={formatAmount(spent)} />
          {spent > budgeted ? (
            <Total className="col-span-2 sm:col-span-1" label="Over" value={formatAmount(spent - budgeted)} tone="text-red" />
          ) : (
            <Total className="col-span-2 sm:col-span-1" label="Left" value={formatAmount(budgeted - spent)} tone="text-green" />
          )}
        </div>
      </section>

      <section aria-label="Categories" className={cn(CARD, 'p-2 sm:p-3')}>
        {budgets === undefined && <div className="m-2 h-24 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
        {budgets?.length === 0 && (
          <div className="px-4 py-10 text-center text-text3">
            <h2 className="font-headline text-lg font-semibold text-text">No budgets yet</h2>
            <p className="mt-1 text-sm">Set a monthly limit for a category to see how much is left.</p>
            <Button onClick={() => setOpenId('new')} className={cn(ADD, 'mt-4')}>+ Add budget</Button>
          </div>
        )}
        {list.length > 0 && (
          <>
            <h2 className="px-1.5 pb-2 pt-2 font-headline text-lg font-semibold text-text sm:px-2 sm:text-xl">Categories</h2>
            {list.map((b) => (
              <BudgetRow key={b.id} budget={b} daysLeft={daysLeft} onOpen={() => setOpenId(b.id)} />
            ))}
          </>
        )}
      </section>

      {(viewing || openId === 'new') && (
        <BudgetPanel
          key={openId}
          budget={viewing}
          budgets={list}
          month={month}
          onClose={() => setOpenId(null)}
          // The page reloads itself after any save, so only which budget is open changes
          onSaved={(id) => setOpenId(id || null)}
        />
      )}
    </div>
  );
}
