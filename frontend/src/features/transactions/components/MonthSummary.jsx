import { useState } from 'react';
import dayjs from 'dayjs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DateRangePicker } from '@/components/common/DateRangePicker';
import { CARD } from '@/features/dashboard/components/Panel';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';

const nameOf = ({ from, to } = {}) => {
  if (!from) return 'All time';
  const start = dayjs(from);
  const end = dayjs(to || from);
  const wholeMonth = start.date() === 1 && end.isSame(start.endOf('month'), 'day');
  if (wholeMonth) return start.format('MMMM YYYY');
  return `${start.format('D MMM')} – ${end.format('D MMM YYYY')}`;
};

/** The days the server compared with, e.g. "1–11 Nov". */
const span = ({ start, end }) => {
  const from = dayjs(start);
  const to = dayjs(end);
  if (from.isSame(to, 'day')) return from.format('D MMM');
  return from.isSame(to, 'month') ? `${from.format('D')}–${to.format('D MMM')}` : `${from.format('D MMM')} – ${to.format('D MMM')}`;
};

function Total({ label, value, change, previous, upIsGood = true, className, valueClass }) {
  let compared = null;
  if (previous && change !== undefined) {
    const good = change === 0 ? null : change > 0 === upIsGood;
    compared = (
      <p className={cn('text-[13px] font-semibold', good === null ? 'text-text2' : good ? 'text-green' : 'text-red')}>
        {change === 0 ? `same as ${span(previous)}` : `${change > 0 ? '↑' : '↓'} ${Math.abs(change)}% vs ${span(previous)}`}
      </p>
    );
  }
  return (
    <div className={cn('min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3', className)}>
      <div className="text-sm text-text3">{label}</div>
      <div className={cn('break-words font-headline text-xl font-bold sm:text-2xl', valueClass || 'text-text')}>{value}</div>
      {compared}
    </div>
  );
}

/** Which days the page is about, and what came in, went out and stayed in them. */
export default function MonthSummary({ dateRange, setDateRange, inflow, outflow, saved, overview }) {
  const { formatAmount } = useFormat();
  const [custom, setCustom] = useState(false);
  const previous = overview?.period?.previous;
  const comparison = overview?.comparison || {};
  const money = (value) => (value === null ? '—' : formatAmount(value));
  const known = saved !== null;

  const step = (by) => {
    const month = dayjs(dateRange?.from || new Date()).startOf('month').add(by, 'month');
    setDateRange({ from: month.toDate(), to: month.endOf('month').toDate() });
  };
  const arrow = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[999px] border border-border hover:bg-bg3 sm:h-10 sm:w-10';

  return (
    <section className={cn(CARD, 'p-3.5 sm:p-5')}>
      <div className="mb-3.5 flex flex-wrap items-center gap-1 sm:gap-2">
        <button type="button" className={arrow} onClick={() => step(-1)} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h2 className="min-w-0 flex-1 whitespace-nowrap text-center font-headline text-base font-semibold sm:min-w-[200px] sm:flex-none sm:text-xl">
          {nameOf(dateRange)}
        </h2>
        <button type="button" className={arrow} onClick={() => step(1)} aria-label="Next month">
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setCustom((open) => !open)}
          aria-label="Custom dates"
          aria-expanded={custom}
          className="rounded-[999px] border border-border px-3 py-1.5 text-sm font-semibold hover:bg-bg3 sm:ml-auto sm:px-4 sm:py-2"
        >
          Custom<span className="hidden sm:inline"> dates</span>
        </button>
        {custom && <DateRangePicker value={dateRange} onChange={setDateRange} className="w-full" />}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Total
          label="Money in"
          value={money(inflow)}
          valueClass="text-green"
          change={inflow > 0 ? comparison.incomeChange : undefined}
          previous={previous}
        />
        <Total
          label="Money out"
          value={money(outflow)}
          change={outflow > 0 ? comparison.expenseChange : undefined}
          previous={previous}
          upIsGood={false}
        />
        <Total
          className="col-span-2 sm:col-span-1"
          label={
            <>
              Saved
              {known && saved !== 0 && (
                <>
                  {' · '}
                  <span className={cn('font-bold', saved > 0 ? 'text-green' : 'text-red')}>{saved > 0 ? 'Surplus' : 'Deficit'}</span>
                </>
              )}
            </>
          }
          value={known ? `${saved > 0 ? '+' : ''}${formatAmount(saved)}` : '—'}
          valueClass={saved < 0 ? 'text-red' : 'text-green'}
          change={inflow > 0 || outflow > 0 ? comparison.savingsChange : undefined}
          previous={previous}
        />
      </div>
    </section>
  );
}
