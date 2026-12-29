import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import axiosInstance from '@/utils/axiosInstance';
import SidePanel from '@/features/transactions/components/SidePanel';
import { saveFilters } from '@/features/transactions/state/transactionSlice';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { CONTROL, Field, Buttons, MoneyInput, Choice, DateChoice } from '@/features/accounts/components/AccountActionForm';
import AddPartyPopup from '@/features/settings/components/AddPartyPopup';
import { activeAccounts, resolveEntityId, spendableAccounts } from '@/utils/transactionFormUtils';
import useFormat from '@/hooks/useFormat';
import { toMoneyText } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/utils/utils';
import { closedNote, openFirst, personLabel } from '@/features/loans/closedParty';

const PILL = 'border-border text-text';
const MAIN = 'h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 font-bold text-white';
const NOTE = 'rounded-2xl bg-bg3 p-3 text-sm text-text2';

/** Above zero they owe you; below zero you owe them. */
export const owed = (party) => Number(party?.netDebt) || 0;
export const owedText = (party, formatAmount) => {
  const n = owed(party);
  if (!n) return 'Settled';
  return n > 0 ? `owes you ${formatAmount(n)}` : `you owe ${formatAmount(-n)}`;
};

/** A day picked in a form, at the time it is now, as the moment the entry happened. */
export const momentOf = (day) => dayjs(`${day}T${dayjs().format('HH:mm:ss')}`).toISOString();

// Which way each entry moved your money
const ENTRY = {
  LENT: ['You lent', '−'],
  BORROWED: ['You borrowed', '+'],
  REPAY_IN: ['Paid you back', '+'],
  REPAYMENT_IN: ['Paid you back', '+'],
  REPAY_OUT: ['You paid back', '−'],
  REPAYMENT_OUT: ['You paid back', '−'],
};

function History({ party }) {
  const { formatAmount } = useFormat();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [rows, setRows] = useState();
  const [offs, setOffs] = useState([]);
  const [undoing, setUndoing] = useState(null);

  useEffect(() => {
    api
      .get('/transactions', { partyId: party.publicId, limit: 8 })
      .then((res) => setRows(res?.data?.transactions || []))
      .catch(() => setRows(null));
    api.get(`/parties/${party.publicId}/write-offs`).then((res) => setOffs(Array.isArray(res?.data) ? res.data : [])).catch(() => setOffs([]));
    // What they owe moves with every entry, so it says when to fetch again
  }, [party.publicId, party.netDebt]);

  const seeAll = () => {
    dispatch(saveFilters({ search: '', category: 'all', account: 'all', type: 'all', party: party.publicId, page: 1, dateRange: null }));
    navigate('/transactions');
  };

  const [undoBusy, setUndoBusy] = useState(false);
  const undo = async (off) => {
    if (undoBusy) return;
    setUndoBusy(true);
    try {
      await api.delete(`/parties/${party.publicId}/write-offs/${off.publicId}`);
      toast.success('Settlement undone');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not undo it');
    }
    setUndoBusy(false);
    setUndoing(null);
  };

  return (
    <div>
      <h3 className="font-headline text-base font-semibold text-text">History</h3>
      {offs.map((o) => (
        <div key={o.publicId} className="border-t border-border py-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-text">Settled without payment</div>
              <div className="text-[13px] text-text3">{[dayjs(o.date).format('D MMM YYYY'), o.reason].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="shrink-0 font-headline font-bold text-text2">{formatAmount(Math.abs(Number(o.amount)))}</div>
          </div>
          {undoing === o.publicId ? (
            <div className="mt-1.5 flex items-center gap-3 text-sm">
              <span className="text-text2">The balance comes back.</span>
              <Button type="button" variant="link" loading={undoBusy} onClick={() => undo(o)} className="h-auto p-0">Yes, undo</Button>
              <Button type="button" variant="link" onClick={() => setUndoing(null)} className="h-auto p-0 text-text3">Keep</Button>
            </div>
          ) : (
            <Button type="button" variant="link" onClick={() => setUndoing(o.publicId)} className="mt-0.5 h-auto p-0 text-sm">Undo this settlement</Button>
          )}
        </div>
      ))}
      {rows === undefined && <div className="mt-2 h-16 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
      {rows === null && <p className="py-3 text-sm text-text3">Could not load the entries.</p>}
      {rows?.length === 0 && <p className="py-3 text-sm text-text3">No entries yet.</p>}
      {rows?.map((t) => {
        const [what, sign] = ENTRY[t.debtType] || [t.title, ''];
        return (
          <div key={t.publicId || t.id} className="flex items-center justify-between gap-3 border-t border-border py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-text">{what}</div>
              <div className="text-[13px] text-text3">{[dayjs(t.date).format('D MMM YYYY'), t.accountId?.name].filter(Boolean).join(' · ')}</div>
            </div>
            <div className={cn('shrink-0 font-headline font-bold', sign === '+' ? 'text-green' : 'text-text')}>{`${sign}${formatAmount(Number(t.amount))}`}</div>
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={seeAll} className={cn(PILL, 'mt-2 w-full')}>See all, edit or delete in Transactions</Button>
    </div>
  );
}

/** `spend` lists only accounts money can be paid from; without it every active account. */
export function useAccounts(spend = false) {
  const dispatch = useDispatch();
  const { accounts = [] } = useSelector((state) => state.accounts);
  useEffect(() => {
    if (!accounts.length) api.get('/accounts').then((res) => dispatch(setAccounts(res?.data || []))).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const options = spend ? spendableAccounts(accounts) : activeAccounts(accounts);
  const preferred = resolveEntityId(options.find((a) => a.isDefault));
  const spendable = spendableAccounts(accounts);
  const spendablePreferred = resolveEntityId(spendable.find((a) => a.isDefault) || spendable[0]);
  return { options, spendable, preferred, spendablePreferred };
}

/** The account a record already uses stays listed even when it is no longer offered for new ones. */
export function withOwnAccount(options, own) {
  return own && !options.some((a) => resolveEntityId(a) === own.id) ? [...options, { publicId: own.id, name: own.deleted ? `${own.name} (deleted)` : own.name }] : options;
}

export function AccountField({ label, value, onChange, options, optional }) {
  const items = options.map((a) => [resolveEntityId(a), a.name]);
  return (
    <Field label={label}>
      {(id) => (
        <Choice
          id={id}
          value={value}
          onChange={(v) => onChange(v === 'none' ? '' : v)}
          placeholder="Choose an account"
          items={optional ? [['none', 'No account'], ...items] : items}
        />
      )}
    </Field>
  );
}

/** Money coming back, or going back: never more than is owed, so one tap cannot turn the debt around. */
function RepayForm({ party, onBack, onDone }) {
  const { formatAmount, decimalPlaces } = useFormat();
  const { options, spendable, preferred, spendablePreferred } = useAccounts();
  const due = Math.abs(owed(party));
  const theyPay = owed(party) > 0;
  const [amount, setAmount] = useState(toMoneyText(due, decimalPlaces));
  const [accountId, setAccountId] = useState(theyPay ? preferred : spendablePreferred);
  const [day, setDay] = useState(dayjs().format('YYYY-MM-DD'));
  const [busy, setBusy] = useState(false);
  const value = Number(amount);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/transactions', {
        type: 'repayment',
        debtType: theyPay ? 'REPAY_IN' : 'REPAY_OUT',
        partyId: party.publicId,
        accountId,
        amount: value,
        title: theyPay ? `Repayment from ${party.name}` : `Repayment to ${party.name}`,
        date: momentOf(day),
      });
      toast.success(value === due ? `Settled with ${party.name}` : 'Repayment saved');
      onDone();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save the repayment');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className={NOTE}>{theyPay ? `${party.name} owes you ${formatAmount(due)}.` : `You owe ${party.name} ${formatAmount(due)}.`}</p>
      <Field label={theyPay ? 'Amount received' : 'Amount paid'}>{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
      {value > due && <p className="text-sm text-red">{`That is more than the ${formatAmount(due)} owed.`}</p>}
      <AccountField label={theyPay ? 'Into account' : 'From account'} value={accountId} onChange={setAccountId} options={theyPay ? options : spendable} />
      <Field label="Date">{(id) => <DateChoice id={id} value={day} max={dayjs().format('YYYY-MM-DD')} onChange={setDay} />}</Field>
      <Buttons label="Save" onBack={onBack} busy={busy} disabled={busy || !(value > 0) || value > due || !accountId || !day} />
    </form>
  );
}

/** Closes a person whose balance will not be settled with money: no account is touched, and they leave net worth. */
function CloseForm({ party, onBack, onDone }) {
  const { formatAmount } = useFormat();
  const n = owed(party);
  const [day, setDay] = useState(dayjs().format('YYYY-MM-DD'));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/parties/${party.publicId}/close`, { expected: n, date: day, ...(reason.trim() && { reason: reason.trim() }) });
      toast.success(`${party.name} is closed`);
      onDone();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not close it');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className={NOTE}>
        {n > 0 ? `${party.name} owes you ${formatAmount(n)}. You will not get it back.` : `You owe ${party.name} ${formatAmount(-n)}. It was settled another way and you will not pay it.`} No account balance changes.
      </p>
      <Field label="Date">{(id) => <DateChoice id={id} value={day} max={dayjs().format('YYYY-MM-DD')} onChange={setDay} />}</Field>
      <Field label="Why (optional)">{(id) => <input id={id} className={CONTROL} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
      <p className="rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3 text-sm text-text">
        {n > 0 ? `Your net worth goes down by ${formatAmount(n)}.` : `Your net worth goes up by ${formatAmount(-n)}.`} The person becomes “{party.name} ({n > 0 ? 'NPA' : 'Closed'})” and stays on record, so a later repayment can still be saved. To lend or borrow again, make a new person called {party.name}.
      </p>
      <Buttons label="Close this person" onBack={onBack} busy={busy} disabled={busy || !day} />
    </form>
  );
}

/** The person's statement as a PDF for the days chosen, or for every entry when both are left empty. */
function StatementForm({ party, onBack }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);

  const download = async (format) => {
    setBusy(true);
    try {
      const res = await axiosInstance.get(`/parties/${party.publicId}/statement`, { params: { ...(from && { from }), ...(to && { to }), ...(format === 'csv' && { format }) }, responseType: 'blob', withCredentials: true });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(res.data);
      link.download = (/filename="([^"]+)"/.exec(res.headers?.['content-disposition'] || '') || [])[1] || `statement.${format}`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      toast.error('Could not make the statement');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); download('pdf'); }} className="flex flex-col gap-4">
      <p className={NOTE}>A PDF with where {party.name} started, what you gave, what you got back and where it stands. Leave the days empty for every entry. The CSV opens in Excel or Google Sheets.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From (optional)">{(id) => <DateChoice id={id} value={from} max={to || dayjs().format('YYYY-MM-DD')} onChange={setFrom} clearable />}</Field>
        <Field label="To (optional)">{(id) => <DateChoice id={id} value={to} min={from || undefined} max={dayjs().format('YYYY-MM-DD')} onChange={setTo} clearable />}</Field>
      </div>
      <Button type="button" variant="outline" loading={busy} onClick={() => download('csv')} className={cn(PILL, 'w-full')}>Download CSV</Button>
      <Buttons label={busy ? 'Making it…' : 'Download statement (PDF)'} onBack={onBack} busy={busy} disabled={busy} />
    </form>
  );
}

/** Money lent to or borrowed from someone; `party` picks them in advance. */
export function LendForm({ party, onBack, onDone }) {
  const { formatAmount } = useFormat();
  const { options, spendable, preferred, spendablePreferred } = useAccounts();
  const [people, setPeople] = useState([]);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({
    type: owed(party) < 0 ? 'BORROWED' : 'LENT',
    partyId: party?.publicId || '',
    amount: '',
    accountId: owed(party) < 0 ? preferred : spendablePreferred,
    day: dayjs().format('YYYY-MM-DD'),
    dueDate: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setF((old) => ({ ...old, [key]: value?.target ? value.target.value : value }));

  useEffect(() => {
    api.get('/parties').then((res) => setPeople(res?.data || [])).catch(() => {});
  }, []);

  // Lending pays out of a spendable account: step off an investment picked while borrowing
  useEffect(() => {
    if (f.type === 'LENT' && f.accountId && !spendable.some((a) => resolveEntityId(a) === f.accountId)) {
      setF((old) => ({ ...old, accountId: spendablePreferred }));
    }
  }, [f.type, f.accountId, spendable, spendablePreferred]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/loans', {
        type: f.type,
        partyId: f.partyId,
        accountId: f.accountId,
        amount: Number(f.amount),
        date: momentOf(f.day),
        ...(f.dueDate && { dueDate: f.dueDate }),
      });
      toast.success(f.type === 'LENT' ? 'Money lent saved' : 'Money borrowed saved');
      onDone(f.partyId);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save it');
    } finally {
      setBusy(false);
    }
  };

  const lent = f.type === 'LENT';
  const note = closedNote(party || people.find((p) => p.publicId === f.partyId), f.type, f.amount, formatAmount);
  // With nobody picked in advance this is the wide popup in the middle, so fields sit side by side there
  const pair = cn('grid gap-3', !party && 'md:grid-cols-2');
  // A due-back day cannot be before the day the money moved
  const setDay = (day) => setF((old) => ({ ...old, day, dueDate: old.dueDate && old.dueDate < day ? '' : old.dueDate }));
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Tabs value={f.type} onValueChange={set('type')}>
        <TabsList aria-label="Kind" className="flex h-auto w-full gap-1 rounded-[999px] bg-bg3 p-1">
          {[
            ['LENT', 'I lent'],
            ['BORROWED', 'I borrowed'],
          ].map(([type, label]) => (
            <TabsTrigger key={type} value={type} className="h-9 flex-1 rounded-[999px] font-semibold text-text3 data-[state=active]:bg-bg2 data-[state=active]:text-text">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {!party && (
        <div>
          <Field label="Person">
            {(id) => <Choice id={id} value={f.partyId} onChange={set('partyId')} placeholder="Choose a person" items={openFirst(people).map((p) => [p.publicId, personLabel(p)])} />}
          </Field>
          <Button type="button" variant="link" onClick={() => setAdding(true)} className="mt-1.5 h-auto p-0">+ New person</Button>
        </div>
      )}
      <div className={pair}>
        <Field label="Amount">{(id) => <MoneyInput id={id} value={f.amount} onChange={set('amount')} />}</Field>
        <AccountField label={lent ? 'From account' : 'Into account'} value={f.accountId} onChange={set('accountId')} options={lent ? spendable : options} />
      </div>
      {note && <p className="rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3 text-sm text-text">{note}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">{(id) => <DateChoice id={id} value={f.day} max={dayjs().format('YYYY-MM-DD')} onChange={setDay} />}</Field>
        <Field label="Due back (optional)">{(id) => <DateChoice id={id} value={f.dueDate} min={f.day} onChange={set('dueDate')} clearable />}</Field>
      </div>
      <Buttons label="Save" onBack={onBack} busy={busy} disabled={busy || !f.partyId || !(Number(f.amount) > 0) || !f.accountId || !f.day} />
      {adding && (
        <AddPartyPopup
          open
          onClose={() => setAdding(false)}
          onSave={(p) => {
            setPeople((old) => [p, ...old]);
            set('partyId')(p.publicId);
            setAdding(false);
          }}
        />
      )}
    </form>
  );
}

/** One person: what is owed either way, its history, and the forms to change it. With no person it is the Lend form. */
export default function PersonPanel({ party, onClose }) {
  const { formatAmount } = useFormat();
  const [view, setView] = useState(party ? 'detail' : 'lend');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/parties/${party.publicId}`);
      toast.success(`${party.name} deleted`);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete it');
      setDeleting(false);
    } finally {
      setBusy(false);
    }
  };
  const back = () => (party ? setView('detail') : onClose());
  const n = owed(party);
  const titles = { detail: party?.name, close: `Close ${party?.name}`, statement: `Statement · ${party?.name}`, repay: n > 0 ? `${party?.name} paid back` : `Pay back ${party?.name}`, lend: party ? `Lend or borrow · ${party.name}` : 'Lend or borrow' };

  return (
    <SidePanel open onClose={onClose} title={titles[view]} center={!party} wide>
      {view === 'lend' && (
        <LendForm
          party={party}
          onBack={back}
          onDone={() => (party ? setView('detail') : onClose())}
        />
      )}
      {view === 'repay' && <RepayForm party={party} onBack={back} onDone={() => setView('detail')} />}
      {view === 'statement' && <StatementForm party={party} onBack={back} />}
      {view === 'close' && <CloseForm party={party} onBack={back} onDone={() => setView('detail')} />}
      {view === 'detail' && (
        <>
          <div>
            <div className={cn('font-headline text-3xl font-bold', n > 0 ? 'text-green' : n < 0 ? 'text-red' : 'text-text')}>{n ? formatAmount(Math.abs(n)) : 'Settled'}</div>
            <p className="mt-1 text-sm text-text3">{[n > 0 ? 'Owes you' : n < 0 ? 'You owe' : 'Nobody owes anything', party.relation].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex gap-2.5">
            {n !== 0 && (
              <Button onClick={() => setView('repay')} className={MAIN}>
                {n > 0 ? 'Record repayment' : 'Pay back'}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => setView('lend')} className={cn(PILL, 'flex-1')}>Lend or borrow</Button>
          </div>
          {n !== 0 && !party.isNpa && (
            <Button type="button" variant="outline" onClick={() => setView('close')} className={cn(PILL, 'w-full')}>
              {n > 0 ? 'Close this person (bad debt)' : 'Close this person (no longer owed)'}
            </Button>
          )}
          {party.isNpa && <p className={NOTE}>This person is closed: what is owed either way is not counted in your net worth. A repayment can still be saved.</p>}
          <History party={party} />
          <Button type="button" variant="outline" onClick={() => setView('statement')} className={cn(PILL, 'w-full')}>Download statement</Button>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={() => setEditing(true)} className={cn(PILL, 'flex-1')}>Edit</Button>
            <Button type="button" variant="outline" onClick={() => setDeleting(true)} className={cn(PILL, 'flex-1')}>Delete</Button>
          </div>
          {deleting && (
            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3 text-sm text-text">
              <p>{n === 0 ? `Delete ${party.name}? Their entries stay in your transactions.` : 'Something is still owed either way. Close this person first, then it can be deleted.'}</p>
              <div className="flex gap-2.5">
                <Button type="button" variant="outline" onClick={() => setDeleting(false)} className={cn(PILL, 'flex-1')}>Cancel</Button>
                {n === 0 && <Button type="button" onClick={remove} disabled={busy} className={MAIN}>{busy ? 'Deleting…' : 'Delete'}</Button>}
              </div>
            </div>
          )}
        </>
      )}
      {editing && <AddPartyPopup open party={party} onClose={() => setEditing(false)} onSave={() => {}} />}
    </SidePanel>
  );
}
