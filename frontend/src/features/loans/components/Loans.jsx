import { useEffect, useRef, useState } from 'react';
import { Landmark } from 'lucide-react';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import PersonPanel from './PersonPanel';
import { owed } from '../personHelpers';
import BankLoanPanel from './BankLoanPanel';
import { LOAN_TYPES } from '../loanHelpers';

const ROW = 'flex w-full items-center gap-3 rounded-2xl border-t border-border px-1.5 py-2.5 text-left hover:bg-bg3 sm:px-2';
const ICON = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-bg3 font-headline text-lg font-bold text-text sm:h-12 sm:w-12';
const sum = (list, pick) => list.reduce((t, x) => t + pick(x), 0);

export function PersonRow({ party, onOpen }) {
  const { formatAmount, formatDate } = useFormat();
  const n = owed(party);
  const closed = Boolean(party.isNpa);
  return (
    <button type="button" onClick={onOpen} className={ROW}>
      <span aria-hidden="true" className={ICON}>{party.name.charAt(0).toUpperCase()}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-base font-bold text-text">{party.name}</span>
          {closed && <span className="shrink-0 rounded-[999px] bg-bg3 px-2 py-0.5 text-xs font-bold text-text2">{n > 0 ? 'NPA' : 'Closed'}</span>}
        </span>
        <span className="block text-[13px] text-text3 sm:text-sm">
          {[n > 0 ? (closed ? 'Owes you, not counted' : 'Owes you') : n < 0 ? (closed ? 'You owe, not counted' : 'You owe') : 'Settled', party.closedAt && `closed ${formatDate(party.closedAt)}`].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className={cn('shrink-0 font-headline text-base font-bold sm:text-lg', n > 0 ? 'text-green' : n < 0 ? 'text-red' : 'text-text3')}>{formatAmount(Math.abs(n))}</span>
    </button>
  );
}

function BankRow({ loan, onOpen }) {
  const { formatAmount, formatDate } = useFormat();
  const closed = loan.status === 'CLOSED';
  const late = !closed && loan.nextDueDate && loan.nextDueDate < dayjs().format('YYYY-MM-DD');
  const paid = loan.principal ? Math.round(((loan.principal - loan.outstandingBalance) / loan.principal) * 100) : 0;
  const when = closed ? 'Paid off' : [loan.nextDueDate && `Next EMI ${formatDate(loan.nextDueDate)}`, `${loan.emisLeft} EMIs left`].filter(Boolean).join(' · ');
  return (
    <button type="button" onClick={onOpen} className={ROW}>
      <span aria-hidden="true" className={ICON}><Landmark size={20} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-base font-bold text-text">{loan.bankName}</span>
          {late && <span className="shrink-0 rounded-[999px] bg-red px-2 py-0.5 text-xs font-bold text-white">Late</span>}
        </span>
        <span className="block text-[13px] text-text3 sm:text-sm">{`${LOAN_TYPES[loan.loanType] || 'Loan'} · ${when}`}</span>
        <span className="mt-1.5 block h-1.5 max-w-[560px] overflow-hidden rounded-[999px] bg-bg3" title={`${paid}% paid`}>
          <span className={cn('block h-full rounded-[999px]', closed ? 'bg-green' : 'bg-accent')} style={{ width: `${Math.min(100, Math.max(0, paid))}%` }} />
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-headline text-base font-bold text-text sm:text-lg">{closed ? '—' : formatAmount(loan.outstandingBalance)}</span>
        <span className="block text-xs font-semibold text-text3 sm:text-[13px]">{closed ? '' : `${formatAmount(loan.emiAmount)} a month`}</span>
      </span>
    </button>
  );
}

/** One list from the server: undefined until it answers, kept when a refresh fails, and only the newest answer counts. */
function useList(path) {
  const [items, setItems] = useState();
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const load = () => {
    const mine = ++latest.current;
    return api
      .get(path)
      .then((res) => {
        if (mine !== latest.current) return;
        setItems(res?.data || []);
        setFailed(false);
      })
      .catch(() => {
        if (mine === latest.current) setFailed(true);
      });
  };
  return { items, failed, load };
}

/** What a section shows while its list is loading or failed: a skeleton, or a message with Try again. */
function ListState({ list, what }) {
  if (list.failed && list.items === undefined) {
    return (
      <div className="px-2 pb-4 text-sm text-text3">
        <p>{`Could not load ${what}.`}</p>
        <Button variant="outline" onClick={list.load} className="mt-2 border-border text-text">Try again</Button>
      </div>
    );
  }
  if (list.items === undefined) return <div className="m-2 h-16 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />;
  if (list.failed) {
    return (
      <p role="alert" className="flex items-center justify-between gap-3 px-2 pb-2 text-sm text-red">
        {`Could not refresh ${what}.`}
        <Button variant="outline" size="sm" onClick={list.load} className="border-border text-text">Try again</Button>
      </p>
    );
  }
  return null;
}

export default function Loans() {
  const { formatAmount } = useFormat();
  const peopleList = useList('/parties');
  const loanList = useList('/formal-loans');
  const parties = peopleList.items;
  const loans = loanList.items;
  // null: closed; { kind: 'person' | 'bank', id }, where an id of 'new' is the Add form
  const [open, setOpen] = useState(null);

  const load = () => {
    peopleList.load();
    loanList.load();
  };

  useDataChanged(load);
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Radix can leave the page unclickable if a dialog unmounts mid-animation.
  useEffect(() => {
    if (open) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [open]);

  const people = (parties || []).filter((p) => owed(p)).sort((a, b) => Math.abs(owed(b)) - Math.abs(owed(a)));
  const npaTotal = sum(people.filter((p) => p.isNpa), (p) => Math.max(0, owed(p)));
  const closedOwe = sum(people.filter((p) => p.isNpa), (p) => Math.max(0, -owed(p)));
  const bank = [...(loans || [])].sort((a, b) => (a.status === b.status ? (a.nextDueDate || '').localeCompare(b.nextDueDate || '') : a.status === 'ACTIVE' ? -1 : 1));
  const active = bank.filter((l) => l.status === 'ACTIVE');
  const person = open?.kind === 'person' && (open.id === 'new' ? null : (parties || []).find((p) => p.publicId === open.id));
  const addPerson = () => setOpen({ kind: 'person', id: 'new' });
  const addBank = () => setOpen({ kind: 'bank', id: 'new' });

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Loans" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Loans</h2>
          <div className="ml-auto flex gap-2">
            <Button onClick={addPerson} className={ADD}>+ Lend or borrow</Button>
            <Button type="button" variant="outline" onClick={addBank} className="h-10 shrink-0 border-border px-4 text-base text-text">+ Bank loan</Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Total label="Others owe you" value={!parties ? '—' : formatAmount(sum(people.filter((p) => !p.isNpa), (p) => Math.max(0, owed(p))))} tone="text-green" />
          <Total label="You owe people" value={!parties ? '—' : formatAmount(sum(people.filter((p) => !p.isNpa), (p) => Math.max(0, -owed(p))))} tone="text-red" />
          <Total label="Bank loans left" value={!loans ? '—' : formatAmount(sum(active, (l) => Number(l.outstandingBalance) || 0))} />
          <Total label="EMIs a month" value={!loans ? '—' : formatAmount(sum(active, (l) => Number(l.emiAmount) || 0))} />
        </div>
        {(npaTotal > 0 || closedOwe > 0) && (
          <p className="mt-2.5 text-sm text-text3">
            Not counted: {[npaTotal > 0 && `bad debt ${formatAmount(npaTotal)}`, closedOwe > 0 && `closed, you owed ${formatAmount(closedOwe)}`].filter(Boolean).join(' · ')}
          </p>
        )}
      </section>

      <Section title="People">
        <ListState list={peopleList} what="the people" />
        {parties && !people.length && <p className="px-2 pb-4 text-sm text-text3">Nobody owes anything either way.</p>}
        {people.map((p) => (
          <PersonRow key={p.publicId} party={p} onOpen={() => setOpen({ kind: 'person', id: p.publicId })} />
        ))}
      </Section>

      <Section title="Bank loans">
        <ListState list={loanList} what="your bank loans" />
        {loans && !bank.length && <p className="px-2 pb-4 text-sm text-text3">No bank loans. Add one to track its EMIs.</p>}
        {bank.map((l) => (
          <BankRow key={l.publicId} loan={l} onOpen={() => setOpen({ kind: 'bank', id: l.publicId })} />
        ))}
      </Section>

      {open?.kind === 'person' && person !== undefined && (
        <PersonPanel key={open.id} party={person || undefined} onClose={() => setOpen(null)} />
      )}
      {open?.kind === 'bank' && (
        <BankLoanPanel
          key={open.id}
          loanId={open.id === 'new' ? null : open.id}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
