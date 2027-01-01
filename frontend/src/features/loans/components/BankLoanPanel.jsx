import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { updateAccount } from '@/features/accounts/state/accountSlice';
import { CONTROL, Field, Buttons, MoneyInput, Choice, DateChoice } from '@/features/accounts/components/AccountActionForm';
import useFormat from '@/hooks/useFormat';
import useDataChanged from '@/hooks/useDataChanged';
import { toMoneyText } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/utils/utils';
import { AccountField } from './PersonPanel';
import { momentOf, useAccounts, withOwnAccount } from '../personHelpers';
import { LOAN_TYPES, emiOf } from '../loanHelpers';

const PILL = 'border-border text-text';
const MAIN = 'h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 font-bold text-white';
const NOTE = 'rounded-2xl bg-bg3 p-3 text-sm text-text2';

/** EMIs paid through this app, as opposed to ones paid before the loan was added. */
const recordedHere = (schedule) => schedule.some((s) => s.status === 'PAID' && !s.paidBefore);

function useSave(onDone) {
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);
  const save = async (request, done) => {
    setBusy(true);
    try {
      const res = await request();
      (res?.data?.updatedAccounts || []).forEach((a) => dispatch(updateAccount(a)));
      toast.success(done);
      onDone(res?.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save');
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}

/** Pays the first EMI still due. */
export function PayEmiForm({ loan, schedule, onBack, onDone }) {
  const { formatAmount, formatDate } = useFormat();
  const { options: spendOptions, preferred } = useAccounts(true);
  // Paying out of an investment is refused, so an old investment on the loan is not offered
  const options = spendOptions;
  const next = schedule.find((s) => s.status === 'PENDING');
  const [accountId, setAccountId] = useState(options.some((o) => o.id === loan.associatedAccountId?.id) ? loan.associatedAccountId.id : preferred);
  const { busy, save } = useSave(onDone);

  if (!next) return <p className={NOTE}>Every EMI of this loan is paid.</p>;
  const submit = (e) => {
    e.preventDefault();
    save(() => api.post('/formal-loans/pay-emi', { scheduleId: next.publicId, accountId }), `EMI ${next.installmentNo} paid`);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className={NOTE}>
        <div className="font-headline text-2xl font-bold text-text">{formatAmount(next.emiAmount)}</div>
        <div>{`EMI ${next.installmentNo} of ${schedule.length} · due ${formatDate(next.dueDate)}`}</div>
        <div>{`${formatAmount(next.principalComponent)} pays off the loan, ${formatAmount(next.interestComponent)} is interest`}</div>
      </div>
      <AccountField label="From account" value={accountId} onChange={setAccountId} options={options} />
      <Buttons label="Pay EMI" onBack={onBack} busy={busy} disabled={busy || !accountId} />
    </form>
  );
}

/** Extra money against the loan: the EMI stays, the loan ends sooner. */
function PrepayForm({ loan, onBack, onDone }) {
  const { formatAmount } = useFormat();
  const { options: spendOptions, preferred } = useAccounts(true);
  // Paying out of an investment is refused, so an old investment on the loan is not offered
  const options = spendOptions;
  const left = loan.outstandingBalance;
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(options.some((o) => o.id === loan.associatedAccountId?.id) ? loan.associatedAccountId.id : preferred);
  const [day, setDay] = useState(dayjs().format('YYYY-MM-DD'));
  const [saves, setSaves] = useState(null);
  const { busy, save } = useSave(onDone);
  const value = Number(amount);

  useEffect(() => {
    setSaves(null);
    if (!(value >= 1) || value > left) return undefined;
    const timer = setTimeout(() => {
      api.post('/formal-loans/simulate-prepayment', { loanId: loan.publicId, extraAmount: value }).then((res) => setSaves(res?.data)).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [value, left, loan.publicId]);

  const submit = (e) => {
    e.preventDefault();
    save(() => api.post('/formal-loans/prepay', { loanId: loan.publicId, amount: value, accountId, date: momentOf(day) }), value === left ? 'Loan paid off' : 'Prepayment saved');
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className={NOTE}>{`${formatAmount(left)} is left on this loan. The EMI stays the same and the loan ends sooner.`}</p>
      <Field label="Amount">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
      {value > left && <p className="text-sm text-red">{`That is more than the ${formatAmount(left)} left.`}</p>}
      {saves && value < left && <p className="text-sm text-green">{`Saves ${formatAmount(saves.interestSaved)} of interest and ${saves.emisSaved} EMIs.`}</p>}
      <AccountField label="From account" value={accountId} onChange={setAccountId} options={options} />
      <Field label="Date">{(id) => <DateChoice id={id} value={day} max={dayjs().format('YYYY-MM-DD')} onChange={setDay} />}</Field>
      <Buttons label="Prepay" onBack={onBack} busy={busy} disabled={busy || !(value >= 1) || value > left || !accountId || !day} />
    </form>
  );
}

/** Adds a bank loan, or changes one. Once EMIs are paid here only its name, kind and account can change. */
function LoanForm({ loan, schedule = [], onBack, onDone }) {
  const { formatAmount, decimalPlaces } = useFormat();
  const { options: active } = useAccounts(true);
  // The account the loan has may be inactive now; the dropdown needs it to show it
  const own = loan?.associatedAccountId;
  const options = withOwnAccount(active, own);
  const today = dayjs().format('YYYY-MM-DD');
  // the server also counts a prepayment, which the list of EMIs does not show
  const locked = Boolean(loan?.termsLocked) || recordedHere(schedule);
  const [f, setF] = useState({
    bankName: loan?.bankName || '',
    loanType: loan?.loanType || 'PERSONAL',
    principal: loan ? toMoneyText(loan.principal, decimalPlaces) : '',
    interestRate: loan ? String(loan.interestRate) : '',
    tenureMonths: loan ? String(loan.tenureMonths) : '',
    startDate: loan?.startDate || dayjs().add(1, 'month').format('YYYY-MM-DD'),
    associatedAccountId: loan?.associatedAccountId?.id || '',
    pastPaid: loan ? schedule.some((s) => s.paidBefore) : true,
  });
  const set = (key) => (value) => setF((old) => ({ ...old, [key]: value?.target ? value.target.value : value }));
  const { busy, save } = useSave(onDone);
  const emi = emiOf(Number(f.principal), Number(f.interestRate), Number(f.tenureMonths));
  const backdated = f.startDate < today;

  const submit = (e) => {
    e.preventDefault();
    const body = {
      bankName: f.bankName.trim(),
      loanType: f.loanType,
      principal: Number(f.principal),
      interestRate: Number(f.interestRate),
      tenureMonths: Number(f.tenureMonths),
      startDate: f.startDate,
      associatedAccountId: f.associatedAccountId || null,
      pastPaid: backdated && f.pastPaid,
    };
    save(() => (loan ? api.patch(`/formal-loans/${loan.publicId}`, body) : api.post('/formal-loans', body)), loan ? 'Loan saved' : 'Loan added');
  };

  const number = (key, label, props) => (
    <Field label={label}>
      {(id) => <Input id={id} inputMode="decimal" value={f[key]} disabled={locked} onChange={(e) => set(key)(e.target.value.replace(/[^0-9.]/g, ''))} className={CONTROL} {...props} />}
    </Field>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {locked && <p className={NOTE}>EMIs of this loan are already paid here, so only its name, kind and account can change.</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className={cn('col-span-2', !loan && 'md:col-span-1')}>
          <Field label="Bank or lender">{(id) => <Input id={id} value={f.bankName} onChange={set('bankName')} maxLength={100} className={CONTROL} />}</Field>
        </div>
        <Field label="Kind">
          {(id) => <Choice id={id} value={f.loanType} onChange={set('loanType')} items={Object.entries(LOAN_TYPES)} />}
        </Field>
        {locked ? (
          number('principal', 'Amount')
        ) : (
          <Field label="Amount">{(id) => <MoneyInput id={id} value={f.principal} onChange={set('principal')} />}</Field>
        )}
        {number('interestRate', 'Interest a year (%)')}
        {number('tenureMonths', 'Months', { inputMode: 'numeric' })}
        <div className={cn('col-span-2', !loan && 'md:col-span-1')}>
          <Field label="First EMI date">{(id) => <DateChoice id={id} value={f.startDate} disabled={locked} onChange={set('startDate')} />}</Field>
        </div>
      </div>
      {backdated && !locked && (
        <Label htmlFor="past-paid" className="flex items-start gap-2.5 font-normal leading-normal text-text">
          <Checkbox id="past-paid" checked={f.pastPaid} onCheckedChange={(v) => set('pastPaid')(v === true)} className="mt-0.5" />
          <span>EMIs due before today are already paid. They are marked paid without taking money from an account.</span>
        </Label>
      )}
      <AccountField label="EMIs paid from (optional)" value={f.associatedAccountId} onChange={set('associatedAccountId')} options={options} optional />
      {emi > 0 && !locked && <p className="text-sm text-text3">{`EMI about ${formatAmount(Math.round(emi * 100) / 100)} a month`}</p>}
      <Buttons
        label={loan ? 'Save' : 'Add loan'}
        onBack={onBack}
        disabled={busy || f.bankName.trim().length < 2 || !(Number(f.principal) >= 1) || f.interestRate === '' || Number(f.interestRate) > 100 || !(Number(f.tenureMonths) >= 1) || Number(f.tenureMonths) > 600 || !Number.isInteger(Number(f.tenureMonths)) || !f.startDate}
      />
    </form>
  );
}

function Schedule({ schedule }) {
  const { formatAmount, formatDate } = useFormat();
  const [all, setAll] = useState(false);
  const paid = schedule.filter((s) => s.status === 'PAID').length;
  const today = dayjs().format('YYYY-MM-DD');
  const shown = all ? schedule : schedule.filter((s) => s.status === 'PENDING').slice(0, 6);
  return (
    <div>
      <h3 className="font-headline text-base font-semibold text-text">{`EMIs · ${paid} of ${schedule.length} paid`}</h3>
      {shown.map((s) => {
        const late = s.status === 'PENDING' && s.dueDate < today;
        return (
          <div key={s.publicId} className="flex items-center justify-between gap-3 border-t border-border py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-bold text-text">{`EMI ${s.installmentNo} · ${formatDate(s.dueDate)}`}</div>
              <div className={cn('text-[13px]', late ? 'text-red' : 'text-text3')}>
                {s.status === 'PAID' ? (s.paidBefore ? 'Paid before it was added here' : 'Paid') : late ? 'Late' : `${formatAmount(s.interestComponent)} interest`}
              </div>
            </div>
            <div className={cn('shrink-0 font-headline font-bold', s.status === 'PAID' ? 'text-text3' : 'text-text')}>{formatAmount(s.emiAmount)}</div>
          </div>
        );
      })}
      {schedule.length > shown.length && (
        <Button type="button" variant="outline" onClick={() => setAll(true)} className={cn(PILL, 'mt-2 w-full')}>{`Show all ${schedule.length} EMIs`}</Button>
      )}
    </div>
  );
}

/** One bank loan: what is left, its EMIs, and paying, prepaying, changing or removing it. With no loan it is the Add form. */
export default function BankLoanPanel({ loanId, onClose }) {
  const { formatAmount } = useFormat();
  const [view, setView] = useState(loanId ? 'detail' : 'form');
  const [data, setData] = useState();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get(`/formal-loans/${loanId}`)
      .then((res) => {
        setData(res?.data);
        setFailed(false);
      })
      .catch(() => setFailed(true));

  // A payment made elsewhere (the Dashboard) moves what is left
  useDataChanged(() => loanId && load());
  useEffect(() => {
    if (loanId) load();
  }, [loanId]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = () => {
    if (!loanId) return onClose();
    setView('detail');
    load();
  };
  const back = () => (loanId ? setView('detail') : onClose());

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/formal-loans/${loanId}`);
      toast.success('Loan removed');
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove the loan');
      setBusy(false);
    }
  };

  const loan = data?.loan;
  const schedule = data?.schedule || [];
  const titles = { detail: loan?.bankName, pay: 'Pay EMI', prepay: 'Prepay', form: loanId ? 'Change loan' : 'Add a bank loan', remove: 'Remove loan' };

  return (
    <SidePanel open onClose={onClose} title={titles[view] || 'Bank loan'} center={!loanId} wide>
      {loanId && !data && !failed && <div className="h-24 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
      {loanId && !data && failed && (
        <div className="text-sm text-text3">
          <p>Could not load this loan.</p>
          <Button variant="outline" onClick={() => { setFailed(false); load(); }} className="mt-2 border-border text-text">Try again</Button>
        </div>
      )}
      {loanId && data && failed && (
        <p role="alert" className="flex items-center justify-between gap-3 text-sm text-red">
          Could not refresh this loan.
          <Button variant="outline" size="sm" onClick={() => { setFailed(false); load(); }} className="border-border text-text">Try again</Button>
        </p>
      )}
      {view === 'form' && (!loanId || data) && <LoanForm loan={loan} schedule={schedule} onBack={back} onDone={done} />}
      {view === 'pay' && data && <PayEmiForm loan={loan} schedule={schedule} onBack={back} onDone={done} />}
      {view === 'prepay' && data && <PrepayForm loan={loan} onBack={back} onDone={done} />}
      {view === 'remove' && data && (
        <div className="flex flex-col gap-4">
          <p className={NOTE}>{`This removes ${loan.bankName} and its EMI list. EMIs and prepayments already paid stay in Transactions.`}</p>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={back} className={cn(PILL, 'flex-1')}>Back</Button>
            <Button loading={busy} onClick={remove} className="h-11 flex-1 rounded-[999px] bg-red font-bold text-white">Remove</Button>
          </div>
        </div>
      )}
      {view === 'detail' && data && (
        <>
          <div>
            <div className="font-headline text-3xl font-bold text-text">{loan.status === 'CLOSED' ? 'Paid off' : formatAmount(loan.outstandingBalance)}</div>
            <p className="mt-1 text-sm text-text3">
              {[loan.status === 'CLOSED' ? null : 'left to pay', `${formatAmount(loan.principal)} at ${loan.interestRate}%`, LOAN_TYPES[loan.loanType], loan.associatedAccountId && `${loan.associatedAccountId.name}${loan.associatedAccountId.deleted ? ' (deleted)' : ''}`].filter(Boolean).join(' · ')}
            </p>
          </div>
          {loan.status === 'ACTIVE' && (
            <div className="flex gap-2.5">
              <Button onClick={() => setView('pay')} className={MAIN}>{`Pay EMI · ${formatAmount((schedule.find((s) => s.status === 'PENDING') || loan).emiAmount)}`}</Button>
              <Button type="button" variant="outline" onClick={() => setView('prepay')} className={cn(PILL, 'flex-1')}>Prepay</Button>
            </div>
          )}
          <Schedule schedule={schedule} />
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={() => setView('form')} className={cn(PILL, 'flex-1')}>Change</Button>
            <Button type="button" variant="outline" onClick={() => setView('remove')} className={cn(PILL, 'flex-1 text-red hover:text-red')}>Remove</Button>
          </div>
        </>
      )}
    </SidePanel>
  );
}
