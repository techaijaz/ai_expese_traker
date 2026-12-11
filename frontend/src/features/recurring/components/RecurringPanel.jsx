import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { CONTROL, Field, Buttons, MoneyInput } from '@/features/accounts/components/AccountActionForm';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { setCategories } from '@/features/categories/state/categorySlice';
import { activeAccounts, resolveEntityId } from '@/utils/transactionFormUtils';
import useFormat from '@/hooks/useFormat';
import { toMoneyText } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { DONE, EVERY, SignedAmount, accountsText, isActive, needsYou, whenText, daysUntil } from './RecurringRow';

const PILL = 'h-11 rounded-[999px] border border-border text-sm font-semibold text-text hover:bg-bg3';
const DANGER = 'h-11 flex-1 rounded-[999px] border border-red text-sm font-bold text-red';
const MAIN = 'h-11 flex-1 rounded-[999px] bg-gradient-to-r from-accent to-accent2 font-bold text-white';
const NOTE = 'rounded-2xl bg-bg3 p-3 text-sm text-text2';
const TYPES = { EXPENSE: 'Expense', INCOME: 'Income', TRANSFER: 'Transfer' };

/** Adds the date a rule is due on as an entry now. The page reloads itself after. */
export async function recordNow(rule) {
  try {
    await api.post(`/recurring/${rule.publicId}/pay`, { dueDate: rule.nextDueDate });
    toast.success(`${rule.title} added`);
    return true;
  } catch (e) {
    toast.error(e?.response?.data?.message || `Could not add ${rule.title}`);
    return false;
  }
}

function History({ rule }) {
  const { formatAmount } = useFormat();
  const [rows, setRows] = useState();

  useEffect(() => {
    api
      .get(`/recurring/${rule.publicId}/history`)
      .then((res) => setRows(res?.data || []))
      .catch(() => setRows(null));
    // A new entry moves the next date, so it says when to fetch again
  }, [rule.publicId, rule.nextDueDate]);

  return (
    <div>
      <h3 className="font-headline text-base font-semibold text-text">Added so far</h3>
      {rows === undefined && <div className="mt-2 h-16 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
      {rows === null && <p className="py-3 text-sm text-text3">Could not load the entries.</p>}
      {rows?.length === 0 && <p className="py-3 text-sm text-text3">Nothing added yet.</p>}
      {rows?.slice(0, 6).map((t) => (
        <div key={t.publicId} className="flex items-center justify-between gap-3 border-t border-border py-2.5">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-text">{t.title}</div>
            <div className="text-[13px] text-text3">{[dayjs(t.date).format('D MMM YYYY'), t.accountId?.name].filter(Boolean).join(' · ')}</div>
          </div>
          <div className="shrink-0 font-headline font-bold text-text">{formatAmount(Number(t.amount))}</div>
        </div>
      ))}
    </div>
  );
}

/** Loads accounts and categories if no other page has yet. */
function useFormLists() {
  const dispatch = useDispatch();
  const { categories = {} } = useSelector((state) => state.category);
  const { accounts = [] } = useSelector((state) => state.accounts);
  const noCategories = !Object.values(categories).some((list) => list?.length);

  useEffect(() => {
    if (!accounts.length) api.get('/accounts').then((res) => dispatch(setAccounts(res?.data || []))).catch(() => {});
    if (noCategories) api.get('/categories').then((res) => dispatch(setCategories(res?.data?.grouped || res?.data || {}))).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { accounts, categories };
}

function RecurringForm({ rule, onBack, onSaved }) {
  const { decimalPlaces } = useFormat();
  const { accounts, categories } = useFormLists();
  const today = dayjs().format('YYYY-MM-DD');
  const [f, setF] = useState({
    type: rule?.type || 'EXPENSE',
    title: rule?.title || '',
    amount: rule ? toMoneyText(Number(rule.amount), decimalPlaces) : '',
    accountId: resolveEntityId(rule?.account),
    toAccountId: resolveEntityId(rule?.toAccount),
    categoryId: resolveEntityId(rule?.category),
    frequency: rule?.frequency || 'MONTHLY',
    date: rule?.nextDueDate || today,
    entryType: rule?.entryType || 'auto',
    notes: rule?.notes || '',
  });
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setF((old) => ({ ...old, [key]: e?.target ? e.target.value : e }));
  const isTransfer = f.type === 'TRANSFER';
  const options = activeAccounts(accounts, f.accountId, f.toAccountId);

  // A new one starts on the default account, once the accounts are in
  useEffect(() => {
    const preferred = activeAccounts(accounts).find((a) => a.isDefault);
    if (!rule && preferred) setF((old) => (old.accountId ? old : { ...old, accountId: resolveEntityId(preferred) }));
  }, [accounts, rule]);

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      title: f.title.trim(),
      amount: Number(f.amount),
      type: f.type,
      frequency: f.frequency,
      accountId: f.accountId,
      toAccountId: isTransfer ? f.toAccountId : '',
      categoryId: f.categoryId,
      entryType: f.entryType,
      notes: f.notes.trim(),
    };
    // Sent only when changed: the server counts later dates from it
    if (!rule) body.startDate = f.date;
    else if (f.date !== rule.nextDueDate) body.nextDueDate = f.date;

    setBusy(true);
    try {
      const res = rule ? await api.patch(`/recurring/${rule.publicId}`, body) : await api.post('/recurring', body);
      toast.success(`${body.title} saved`);
      onSaved(rule?.publicId || res?.data?.publicId);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save it');
    } finally {
      setBusy(false);
    }
  };

  const ready = f.title.trim() && Number(f.amount) > 0 && f.accountId && f.date && (isTransfer ? f.toAccountId : f.categoryId);

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Kind" className="flex gap-1 rounded-[999px] bg-bg3 p-1">
        {Object.entries(TYPES).map(([type, label]) => (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={f.type === type}
            onClick={() => setF((old) => ({ ...old, type, categoryId: '' }))}
            className={cn('h-9 flex-1 rounded-[999px] text-sm font-semibold', f.type === type ? 'bg-bg2 text-text shadow-sm' : 'text-text3')}
          >
            {label}
          </button>
        ))}
      </div>
      <Field label="Name">
        {(id) => <input id={id} value={f.title} maxLength={100} placeholder="Rent, salary, SIP…" onChange={set('title')} className={CONTROL} />}
      </Field>
      <Field label="Amount">{(id) => <MoneyInput id={id} value={f.amount} onChange={set('amount')} />}</Field>
      <Field label={isTransfer ? 'From account' : f.type === 'INCOME' ? 'Into account' : 'From account'}>
        {(id) => (
          <select id={id} value={f.accountId} onChange={set('accountId')} className={CONTROL}>
            <option value="">Choose an account</option>
            {options.map((a) => (
              <option key={resolveEntityId(a)} value={resolveEntityId(a)}>{a.name}</option>
            ))}
          </select>
        )}
      </Field>
      {isTransfer && (
        <Field label="To account">
          {(id) => (
            <select id={id} value={f.toAccountId} onChange={set('toAccountId')} className={CONTROL}>
              <option value="">Choose an account</option>
              {options
                .filter((a) => resolveEntityId(a) !== f.accountId)
                .map((a) => (
                  <option key={resolveEntityId(a)} value={resolveEntityId(a)}>{a.name}</option>
                ))}
            </select>
          )}
        </Field>
      )}
      <Field label={isTransfer ? 'Category (optional)' : 'Category'}>
        {(id) => (
          <select id={id} value={f.categoryId} onChange={set('categoryId')} className={CONTROL}>
            <option value="">{isTransfer ? 'None' : 'Choose a category'}</option>
            {(categories[f.type] || []).map((c) => (
              <option key={resolveEntityId(c)} value={resolveEntityId(c)}>{`${c.icon || ''} ${c.name}`.trim()}</option>
            ))}
          </select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Repeats">
          {(id) => (
            <select id={id} value={f.frequency} onChange={set('frequency')} className={CONTROL}>
              {Object.entries(EVERY).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label={rule ? 'Next date' : 'Starts on'}>
          {(id) => <input id={id} type="date" value={f.date} min={rule ? undefined : today} onChange={set('date')} className={CONTROL} />}
        </Field>
      </div>
      <fieldset>
        <legend className="mb-1.5 block text-sm font-bold text-text">How it is added</legend>
        {[
          ['auto', 'On its own', 'Added on the day, from the account above.'],
          ['manual', 'I mark it myself', 'Shows as due here and on the dashboard until you mark it.'],
        ].map(([value, label, hint]) => (
          <label key={value} className={cn('mb-2 flex cursor-pointer gap-3 rounded-2xl border p-3', f.entryType === value ? 'border-accent bg-accent/5' : 'border-border')}>
            <input type="radio" name="entryType" value={value} checked={f.entryType === value} onChange={set('entryType')} className="mt-1 accent-[var(--accent)]" />
            <span>
              <span className="block text-sm font-bold text-text">{label}</span>
              <span className="block text-[13px] text-text3">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Field label="Notes (optional)">
        {(id) => <textarea id={id} value={f.notes} maxLength={250} onChange={set('notes')} className={cn(CONTROL, 'h-20 resize-none py-2.5')} />}
      </Field>
      <Buttons label={rule ? 'Save' : 'Add'} onBack={onBack} disabled={busy || !ready} />
    </form>
  );
}

/** What a rule is doing now, and the button for it when it waits on the person. */
function Status({ rule }) {
  const [busy, setBusy] = useState(false);
  const due = dayjs(rule.nextDueDate).format('D MMM');
  const account = rule.account?.name || 'its account';

  if (!isActive(rule)) return <p className={NOTE}>Paused. Dates that pass while it is paused are skipped, not added later.</p>;

  if (!needsYou(rule)) {
    const how = rule.entryType === 'auto' ? `It is added on its own from ${account}.` : 'You mark it when it is done.';
    return <p className={NOTE}>{`Next on ${due} (${whenText(rule.nextDueDate).toLowerCase()}). ${how}`}</p>;
  }

  const text =
    rule.entryType === 'manual'
      ? `Due ${daysUntil(rule.nextDueDate) === 0 ? 'today' : `on ${due}`}. Mark it once it is done and it is added to ${account}.`
      : `It could not be added on ${due}, usually because ${account} was short of money or is inactive. Add it now to see why, or change the account.`;
  const press = async () => {
    setBusy(true);
    await recordNow(rule);
    setBusy(false);
  };

  return (
    <div className="rounded-2xl border border-[var(--amber-border)] bg-amber-bg p-3">
      <p className="text-sm text-text">{text}</p>
      <Button disabled={busy} onClick={press} className={cn(MAIN, 'mt-3 w-full')}>
        {rule.entryType === 'manual' ? DONE[rule.type] : 'Add now'}
      </Button>
    </div>
  );
}

/**
 * One repeating payment, from the right on a computer and the bottom on a phone: what it does,
 * what it added, then Edit, Pause and Delete. With no rule it is the Add form.
 */
export default function RecurringPanel({ rule, onClose, onSaved }) {
  const [view, setView] = useState(rule ? 'detail' : 'form');
  const [busy, setBusy] = useState(false);
  const back = () => (rule ? setView('detail') : onClose());

  const send = async (request, done, after) => {
    setBusy(true);
    try {
      await request();
      toast.success(done);
      after?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save it');
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => send(() => api.patch(`/recurring/${rule.publicId}/toggle`), `${rule.title} ${isActive(rule) ? 'paused' : 'resumed'}`);
  const remove = () => send(() => api.delete(`/recurring/${rule.publicId}`), `${rule.title} deleted`, onClose);

  const titles = { form: rule ? 'Edit repeating payment' : 'Add repeating payment', remove: `Delete ${rule?.title}?`, detail: rule?.title };

  return (
    <SidePanel open onClose={onClose} title={titles[view]}>
      {view === 'form' && (
        <RecurringForm
          rule={rule}
          onBack={back}
          onSaved={(id) => {
            if (rule) setView('detail');
            onSaved(id);
          }}
        />
      )}

      {view === 'remove' && (
        <>
          <p className={NOTE}>{`${rule.title} stops repeating. What it already added stays in Transactions.`}</p>
          <div className="flex gap-2.5">
            <button type="button" onClick={back} className={cn(PILL, 'flex-1')}>Back</button>
            <button type="button" disabled={busy} onClick={remove} className={DANGER}>Delete</button>
          </div>
        </>
      )}

      {view === 'detail' && (
        <>
          <div>
            <SignedAmount rule={rule} className="text-3xl" />
            <p className="mt-1 text-sm text-text3">
              {[EVERY[rule.frequency], TYPES[rule.type], accountsText(rule), rule.category && `${rule.category.icon || ''} ${rule.category.name}`.trim()]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {rule.notes && <p className="mt-2 text-sm text-text3">{rule.notes}</p>}
          </div>

          <Status rule={rule} />
          <History rule={rule} />

          <div className="flex gap-2.5">
            <Button onClick={() => setView('form')} className={MAIN}>Edit</Button>
            <button type="button" disabled={busy} onClick={toggle} className={cn(PILL, 'flex-1')}>
              {isActive(rule) ? 'Pause' : 'Resume'}
            </button>
            <button type="button" onClick={() => setView('remove')} className={DANGER}>Delete</button>
          </div>
        </>
      )}
    </SidePanel>
  );
}
