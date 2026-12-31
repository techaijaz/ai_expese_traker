import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { saveFilters } from '@/features/transactions/state/transactionSlice';
import { CONTROL, Field, Buttons, MoneyInput } from '@/features/accounts/components/AccountActionForm';
import { toLocalDateStartParam, toLocalDateEndParam } from '@/utils/dateRangeParams';
import useFormat from '@/hooks/useFormat';
import { toMoneyText } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/utils/utils';
import { Meter } from './BudgetRow';
import { blockReason, leftText } from '../budgetHelpers';

const PILL = 'border-border text-text';
const DANGER = 'flex-1 border-red font-bold text-red hover:border-red hover:text-red';

function Entries({ budget, month }) {
  const { formatAmount } = useFormat();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [rows, setRows] = useState();
  const range = { from: month.startOf('month').toDate(), to: month.endOf('month').toDate() };

  useEffect(() => {
    api
      .get('/transactions', {
        categoryId: budget.categoryId,
        type: 'expense',
        dateFrom: toLocalDateStartParam(range.from),
        dateTo: toLocalDateEndParam(range.to),
        limit: 5,
      })
      .then((res) => setRows(res?.data?.transactions || []))
      .catch(() => setRows(null));
    // spentAmount moves whenever an entry does, so it says when to fetch again
  }, [budget.categoryId, budget.spentAmount, month.valueOf()]); // eslint-disable-line react-hooks/exhaustive-deps

  const seeAll = () => {
    const dateRange = { from: range.from.toISOString(), to: range.to.toISOString() };
    dispatch(saveFilters({ search: '', category: budget.categoryId, account: 'all', type: 'expense', party: 'all', page: 1, dateRange }));
    navigate('/transactions');
  };

  return (
    <div>
      <h3 className="font-headline text-base font-semibold text-text">Recent entries</h3>
      {rows === undefined && <div className="mt-2 h-16 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
      {rows === null && <p className="py-3 text-sm text-text3">Could not load the entries.</p>}
      {rows?.length === 0 && <p className="py-3 text-sm text-text3">{`No spending in ${month.format('MMMM')} yet.`}</p>}
      {rows?.map((t) => {
        // An entry from a subcategory says which one
        const sub = t.categoryId?.publicId !== budget.categoryId && t.categoryId?.name;
        return (
          <div key={t.id || t.publicId} className="flex items-start justify-between gap-3 border-t border-border py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-text">{t.title}</div>
              <div className="text-[13px] text-text3">{[sub, dayjs(t.date).format('D MMM')].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="shrink-0 font-headline font-bold text-text">{formatAmount(t.amount)}</div>
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={seeAll} className={cn(PILL, 'mt-2 w-full')}>See all in Transactions</Button>
    </div>
  );
}

function BudgetForm({ budget, budgets, onBack, onSaved }) {
  const { decimalPlaces } = useFormat();
  const { categories } = useSelector((state) => state.category);
  const [categoryId, setCategoryId] = useState(budget?.categoryId || '');
  const [start] = useState(() => (budget ? toMoneyText(budget.budgetAmount, decimalPlaces) : ''));
  const [amount, setAmount] = useState(start);
  const [notes, setNotes] = useState(budget?.notes || '');
  const [busy, setBusy] = useState(false);
  const expense = categories?.EXPENSE || [];
  // The dropdown shows nothing for a value it has no item for, so keep the budget's own category in it
  const options =
    budget && !expense.some((c) => c.id === budget.categoryId)
      ? [...expense, { id: budget.categoryId, name: budget.categoryName, icon: budget.categoryIcon }]
      : expense;

  const submit = async (e) => {
    e.preventDefault();
    const name = expense.find((c) => c.id === categoryId)?.name || budget?.categoryName;
    // an edit sends only what changed: resending the old amount could write a rounded number back
    const body = budget
      ? { ...(amount !== start && { amount: Number(amount) }), ...(notes.trim() !== (budget.notes || '') && { notes: notes.trim() }) }
      : { amount: Number(amount), notes: notes.trim() };
    if (budget && Object.keys(body).length === 0) return onSaved();
    setBusy(true);
    try {
      await (budget ? api.patch(`/budget/${budget.id}`, body) : api.post('/budget', { categoryId, ...body }));
      toast.success(`${name} budget saved`);
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save the budget');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Category">
        {(id) => (
          <Select value={categoryId} disabled={!!budget} onValueChange={setCategoryId}>
            <SelectTrigger id={id} className={CONTROL}>
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {options.map((c) => {
                const why = budget ? null : blockReason(c, budgets, expense);
                return (
                  <SelectItem key={c.id} value={c.id} disabled={!!why}>
                    {`${c.name}${why ? ` (${why})` : ''}`}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
      </Field>
      <p className="rounded-2xl bg-bg3 p-3 text-sm text-text2">Spending in its subcategories counts too, so a category and its subcategory cannot both have a budget.</p>
      <Field label="Monthly limit">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
      <Field label="Notes (optional)">
        {(id) => (
          <Textarea id={id} value={notes} maxLength={250} onChange={(e) => setNotes(e.target.value)} className="h-20 rounded-[14px]" />
        )}
      </Field>
      <Buttons label={budget ? 'Save' : 'Add budget'} onBack={onBack} busy={busy} disabled={busy || !categoryId || !(Number(amount) > 0)} />
    </form>
  );
}

/**
 * One budget, from the right on a computer and the bottom on a phone: what it spent, then Edit
 * and Delete in the same panel. With no budget it is the Add form, in the middle of the screen.
 */
export default function BudgetPanel({ budget, budgets, month, onClose }) {
  const { formatAmount } = useFormat();
  const [view, setView] = useState(budget ? 'detail' : 'form');
  const [busy, setBusy] = useState(false);
  const back = () => (budget ? setView('detail') : onClose());

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/budget/${budget.id}`);
      toast.success(`${budget.categoryName} budget deleted`);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete the budget');
      setBusy(false);
    }
  };

  const name = budget?.categoryName;
  const titles = { form: budget ? 'Edit budget' : 'Add budget', remove: `Delete ${budget?.categoryName} budget?`, detail: name };

  return (
    <SidePanel open onClose={onClose} title={titles[view]} center={!budget}>
      {view === 'form' && (
        <BudgetForm
          budget={budget}
          budgets={budgets}
          onBack={back}
          onSaved={() => (budget ? setView('detail') : onClose())}
        />
      )}

      {view === 'remove' && (
        <>
          <p className="rounded-2xl bg-bg3 p-3 text-sm text-text2">
            {`The ${formatAmount(budget.budgetAmount)} monthly limit goes away. Your ${budget.categoryName} spending stays in Transactions.`}
          </p>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={back} className={cn(PILL, 'flex-1')}>Back</Button>
            <Button type="button" variant="outline" loading={busy} onClick={remove} className={DANGER}>Delete budget</Button>
          </div>
        </>
      )}

      {view === 'detail' && (
        <>
          <div>
            <div className="font-headline text-3xl font-bold text-text">
              {formatAmount(budget.spentAmount)}{' '}
              <span className="font-body text-base font-semibold text-text3">{`spent of ${formatAmount(budget.budgetAmount)}`}</span>
            </div>
            <Meter percent={budget.percent} over={budget.over} className="mt-3 h-2" />
            <div className="mt-1.5 flex justify-between gap-3 text-sm text-text3">
              <span className={cn(budget.over && 'text-red')}>{leftText(budget, formatAmount)}</span>
              <span className="font-bold text-text">{`${budget.percent}%`}</span>
            </div>
            {budget.notes && <p className="mt-3 text-sm text-text3">{budget.notes}</p>}
          </div>

          <Entries budget={budget} month={month} />

          <div className="flex gap-2.5">
            <Button onClick={() => setView('form')} className="h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 font-bold text-white">
              Edit
            </Button>
            <Button type="button" variant="outline" onClick={() => setView('remove')} className={DANGER}>Delete</Button>
          </div>
        </>
      )}
    </SidePanel>
  );
}
