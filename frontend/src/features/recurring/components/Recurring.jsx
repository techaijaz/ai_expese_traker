import { useEffect, useRef, useState } from 'react';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import RecurringRow from './RecurringRow';
import { DONE, PER_MONTH, isActive, needsYou, whenText, recordNow } from '../recurringHelpers';
import RecurringPanel from './RecurringPanel';

const byDate = (a, b) => a.nextDueDate.localeCompare(b.nextDueDate);

/** The button beside a row that waits on the person. */
function RecordButton({ rule }) {
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    await recordNow(rule);
    setBusy(false);
  };
  return (
    <Button loading={busy} onClick={press} aria-label={`${rule.entryType === 'manual' ? DONE[rule.type] : 'Add now'}: ${rule.title}`} className={cn(ADD, 'mr-1 h-9 px-3 text-sm')}>
      {rule.entryType === 'manual' ? DONE[rule.type] : 'Add now'}
    </Button>
  );
}

export default function Recurring() {
  const { formatAmount } = useFormat();
  const [rules, setRules] = useState();
  // null: closed, 'new': the Add form, otherwise the publicId of the one open
  const [openId, setOpenId] = useState(null);

  const [failed, setFailed] = useState(false);
  // Only the newest request may answer
  const latest = useRef(0);

  const load = () => {
    const mine = ++latest.current;
    return api
      .get('/recurring')
      .then((res) => {
        if (mine !== latest.current) return;
        setRules(res?.data || []);
        setFailed(false);
      })
      .catch(() => {
        if (mine === latest.current) setFailed(true);
      });
  };

  useDataChanged(load);
  useEffect(() => {
    load();
  }, []);

  // Radix can leave the page unclickable if a dialog unmounts mid-animation.
  useEffect(() => {
    if (openId) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [openId]);

  const list = rules || [];
  const active = list.filter(isActive);
  const perMonth = (type) => Math.round(active.filter((r) => r.type === type).reduce((t, r) => t + Number(r.amount) * PER_MONTH[r.frequency], 0));
  const waiting = active.filter(needsYou).sort(byDate);
  const upcoming = active.filter((r) => !needsYou(r)).sort(byDate);
  const paused = list.filter((r) => !isActive(r));
  const next = upcoming[0];
  const viewing = list.find((r) => r.publicId === openId);
  const row = (rule, action) => <RecurringRow key={rule.publicId} rule={rule} action={action} onOpen={() => setOpenId(rule.publicId)} />;

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Each month" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex items-center gap-2">
          <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Each month</h2>
          <Button onClick={() => setOpenId('new')} className={cn(ADD, 'ml-auto')}>+ Add</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total label="Goes out" value={rules ? formatAmount(perMonth('EXPENSE')) : '—'} />
          <Total label="Comes in" value={rules ? formatAmount(perMonth('INCOME')) : '—'} tone="text-green" />
          <Total
            className="col-span-2 sm:col-span-1"
            label={next ? `Next · ${whenText(next.nextDueDate)}` : 'Next'}
            value={rules ? (next ? next.title : 'Nothing coming up') : '—'}
          />
        </div>
      </section>

      {rules === undefined && !failed && <div className={cn(CARD, 'h-32 animate-pulse')} aria-label="Loading" />}

      {failed && rules === undefined && (
        <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
          <p className="text-sm">Could not load your repeating payments.</p>
          <Button variant="outline" onClick={() => { setFailed(false); load(); }} className="mt-3 border-border text-text">Try again</Button>
        </section>
      )}
      {failed && rules !== undefined && (
        <p role="alert" className="flex items-center justify-between gap-3 px-3 text-sm text-red">
          Could not refresh your repeating payments.
          <Button variant="outline" size="sm" onClick={() => { setFailed(false); load(); }} className="border-border text-text">Try again</Button>
        </p>
      )}

      {rules?.length === 0 && (
        <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
          <h2 className="font-headline text-lg font-semibold text-text">Nothing repeats yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm">Add rent, salary, a SIP or a subscription once, and it is added on its day or reminded to you.</p>
          <Button onClick={() => setOpenId('new')} className={cn(ADD, 'mt-4')}>+ Add</Button>
        </section>
      )}

      {waiting.length > 0 && <Section title="Waiting on you">{waiting.map((r) => row(r, <RecordButton rule={r} />))}</Section>}
      {upcoming.length > 0 && <Section title="Coming up">{upcoming.map((r) => row(r))}</Section>}
      {paused.length > 0 && <Section title="Paused">{paused.map((r) => row(r))}</Section>}

      {(viewing || openId === 'new') && (
        <RecurringPanel
          key={openId}
          rule={viewing}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}
