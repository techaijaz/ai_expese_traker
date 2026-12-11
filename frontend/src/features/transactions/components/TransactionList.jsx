import dayjs from 'dayjs';
import { CARD } from '@/features/dashboard/components/Panel';
import { readEntry } from '@/features/transactions/entry';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';
import { isOpeningBalanceTransaction } from '@/utils/transactionFormUtils';

const PILL = 'rounded-[999px] border border-border px-4 py-2 text-sm font-semibold text-text hover:bg-bg3 disabled:opacity-35';

const dayName = (date) => {
  const day = dayjs(date);
  const today = dayjs();
  if (day.isSame(today, 'day')) return `Today · ${day.format('D MMM')}`;
  if (day.isSame(today.subtract(1, 'day'), 'day')) return `Yesterday · ${day.format('D MMM')}`;
  return day.format(day.isSame(today, 'year') ? 'ddd · D MMM' : 'ddd · D MMM YYYY');
};

/** Newest day first. Sorted here too, as a just-edited entry is put on top until the list is fetched again. */
const byDay = (rows) =>
  [...rows]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .reduce((days, row) => {
      const key = dayjs(row.date).format('YYYY-MM-DD');
      if (days.at(-1)?.key !== key) days.push({ key, rows: [] });
      days.at(-1).rows.push(row);
      return days;
    }, []);

const sum = (rows, type) =>
  rows.filter((t) => t.type === type && !isOpeningBalanceTransaction(t)).reduce((total, t) => total + Number(t.amount || 0), 0);

function Message({ title, text, action, onAction }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="font-headline text-xl font-semibold text-text">{title}</p>
      <p className="text-sm text-text3">{text}</p>
      <button type="button" className={cn(PILL, 'mt-3')} onClick={onAction}>
        {action}
      </button>
    </div>
  );
}

export default function TransactionList({
  transactions,
  loading,
  error,
  page,
  totalPages,
  startRecord,
  endRecord,
  totalRecords,
  setPage,
  onOpen,
  onClearFilters,
  onRetry,
}) {
  const { formatAmount } = useFormat();
  const shell = cn(CARD, 'p-2 sm:p-3');

  if (error) {
    return (
      <section className={shell}>
        <Message title="Could not load transactions" text="Check your connection and try again." action="Try again" onAction={onRetry} />
      </section>
    );
  }
  if (loading && transactions.length === 0) {
    return (
      <section className={shell}>
        <div className="h-64 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />
      </section>
    );
  }
  if (transactions.length === 0) {
    return (
      <section className={shell}>
        <Message title="Nothing matches" text="Try another month or remove a filter." action="Clear filters" onAction={onClearFilters} />
      </section>
    );
  }

  const days = byDay(transactions.filter(Boolean));

  return (
    <section className={shell}>
      {days.map((day, i) => {
        // A day cut by a page break has no honest total
        const whole = !(i === 0 && page > 1) && !(i === days.length - 1 && page < totalPages);
        const earned = whole ? sum(day.rows, 'income') : 0;
        const spent = whole ? sum(day.rows, 'expense') : 0;
        return (
          <div key={day.key}>
            <div className="flex flex-wrap justify-between gap-x-3 px-2 pb-1.5 pt-3.5 text-sm font-bold text-text2">
              <h3>{dayName(day.rows[0].date)}</h3>
              <span className="font-semibold">
                {earned > 0 && <span className="text-green">+{formatAmount(earned)} </span>}
                {spent > 0 && <span className="text-text3">Spent {formatAmount(spent)}</span>}
              </span>
            </div>
            {day.rows.map((t) => {
              const entry = readEntry(t);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpen(t)}
                  className="flex w-full items-center gap-2.5 rounded-2xl border-t border-border px-1.5 py-2.5 text-left hover:bg-bg3 sm:gap-3 sm:px-2"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-bg3 text-xl sm:h-12 sm:w-12">{entry.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold text-text">{entry.title}</span>
                    <span className="flex items-center gap-1.5 text-sm text-text3">
                      <span className="truncate">{entry.about}</span>
                      {Number(t.pendingStatus) === 1 && (
                        <span className="shrink-0 rounded-[999px] border border-current px-2 text-xs font-bold text-amber">Pending</span>
                      )}
                    </span>
                  </span>
                  <span className={cn('shrink-0 whitespace-nowrap font-headline text-base font-bold sm:text-lg', entry.tone)}>
                    {entry.sign}
                    {formatAmount(t.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}

      <div className="mt-1 flex items-center justify-between gap-2 border-t border-border px-2 pt-3 text-sm text-text3">
        <button type="button" className={PILL} disabled={page <= 1} onClick={() => setPage(page - 1)}>
          ‹ Newer
        </button>
        <span className="text-center">
          {startRecord}–{endRecord} of {totalRecords}
        </span>
        <button type="button" className={PILL} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
          Older ›
        </button>
      </div>
    </section>
  );
}
