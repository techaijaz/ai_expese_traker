import { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Total } from '@/components/common/PageParts';
import BudgetRow from './BudgetRow';
import { daysLeftIn } from '../budgetHelpers';
import BudgetPanel from './BudgetPanel';

const ROUND = 'h-9 w-9 shrink-0 border-border text-lg text-text disabled:opacity-35 sm:h-10 sm:w-10';

export default function Budget() {
  const { formatAmount } = useFormat();
  const thisMonth = dayjs().startOf('month');
  const [month, setMonth] = useState(thisMonth);
  const [budgets, setBudgets] = useState();
  // null: closed, 'new': the Add form, otherwise the id of the budget open
  const [openId, setOpenId] = useState(null);

  const [failed, setFailed] = useState(false);
  // Only the newest request may answer, so a slow old month cannot land under the new heading
  const latest = useRef(0);

  const load = () => {
    const mine = ++latest.current;
    return api
      .get('/budget/performance', { month: month.format('YYYY-MM') })
      .then((res) => {
        if (mine !== latest.current) return;
        setBudgets(res?.data || []);
        setFailed(false);
      })
      .catch(() => {
        if (mine === latest.current) setFailed(true);
      });
  };

  useDataChanged(load);
  useEffect(() => {
    // the last month's rows must not sit under the new heading while the new ones load
    setBudgets(undefined);
    setFailed(false);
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
  const daysLeft = isNow ? daysLeftIn(dayjs()) : null;
  const known = budgets !== undefined;
  const list = [...(budgets || [])].sort((a, b) => b.percent - a.percent);
  const budgeted = list.reduce((t, b) => t + b.budgetAmount, 0);
  const spent = list.reduce((t, b) => t + b.spentAmount, 0);
  const viewing = list.find((b) => b.id === openId);

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Month" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
          <h2 className="min-w-0 flex-1 font-headline text-lg font-semibold text-text sm:flex-none sm:min-w-[170px] sm:text-xl">{month.format('MMMM YYYY')}</h2>
          <div className="flex gap-1.5">
            <Button type="button" variant="outline" size="icon" aria-label="Previous month" onClick={() => setMonth(month.subtract(1, 'month'))} className={ROUND}>‹</Button>
            <Button type="button" variant="outline" size="icon" aria-label="Next month" disabled={isNow} onClick={() => setMonth(month.add(1, 'month'))} className={ROUND}>›</Button>
          </div>
          {isNow && <p className="w-full text-sm text-text3 sm:ml-2 sm:w-auto">{`${daysLeft} days left in ${month.format('MMMM')}`}</p>}
          <Button onClick={() => setOpenId('new')} className={cn(ADD, 'ml-auto', isNow && 'sm:ml-3')}>+ Add budget</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total label="Budgeted" value={known ? formatAmount(budgeted) : '—'} />
          <Total label="Spent" value={known ? formatAmount(spent) : '—'} />
          {!known ? (
            <Total className="col-span-2 sm:col-span-1" label="Left" value="—" />
          ) : spent > budgeted ? (
            <Total className="col-span-2 sm:col-span-1" label="Over" value={formatAmount(spent - budgeted)} tone="text-red" />
          ) : (
            <Total className="col-span-2 sm:col-span-1" label="Left" value={formatAmount(budgeted - spent)} tone="text-green" />
          )}
        </div>
      </section>

      <section aria-label="Categories" className={cn(CARD, 'p-2 sm:p-3')}>
        {failed && known && (
          <p role="alert" className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-red">
            Could not refresh your budgets.
            <Button variant="outline" size="sm" onClick={() => { setFailed(false); load(); }} className="border-border text-text">Try again</Button>
          </p>
        )}
        {failed && !known && (
          <div className="px-4 py-10 text-center text-text3">
            <p className="text-sm">Could not load your budgets.</p>
            <Button variant="outline" onClick={() => { setFailed(false); load(); }} className="mt-3 border-border text-text">Try again</Button>
          </div>
        )}
        {!failed && !known && <div className="m-2 h-24 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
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
        />
      )}
    </div>
  );
}
