import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { CONTROL, Field, Buttons, MoneyInput, Choice, DateChoice } from '@/features/accounts/components/AccountActionForm';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { setCategories } from '@/features/categories/state/categorySlice';
import { activeAccounts, resolveEntityId, spendableAccounts } from '@/utils/transactionFormUtils';
import useFormat from '@/hooks/useFormat';
import { toMoneyText } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/utils/utils';
import { SignedAmount } from './RecurringRow';
import { DONE, EVERY, accountsText, isActive, needsYou, whenText, daysUntil, recordNow } from '../recurringHelpers';

const PILL = 'border-border text-text';
const DANGER = 'flex-1 border-red font-bold text-red hover:border-red hover:text-red';
const MAIN = 'h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 font-bold text-white';
const NOTE = 'rounded-2xl bg-bg3 p-3 text-sm text-text2';
const TYPES = { EXPENSE: 'Expense', INCOME: 'Income', TRANSFER: 'Transfer' };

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
  const ownAccountId = resolveEntityId(rule?.account);
  // An expense is paid from a spendable account; income and transfers keep every account
  const options = f.type === 'EXPENSE'
    ? spendableAccounts(accounts, ownAccountId)
    : activeAccounts(accounts, f.accountId, f.toAccountId);

  // Switching to an expense while an investment is chosen: move to the default spendable account
  useEffect(() => {
    if (f.type !== 'EXPENSE' || !f.accountId || f.accountId === ownAccountId) return;
    if (accounts.find((a) => resolveEntityId(a) === f.accountId)?.type !== 'INVESTMENT') return;
    const spendable = spendableAccounts(accounts);
    const next = spendable.find((a) => a.isDefault) || spendable[0];
    setF((old) => ({ ...old, accountId: next ? resolveEntityId(next) : '' }));
  }, [f.type, f.accountId, accounts, ownAccountId]);

  // A new one starts on the default account, once the accounts are in
  useEffect(() => {
    const preferred = activeAccounts(accounts).find((a) => a.isDefault && a.type !== 'INVESTMENT');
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
      await (rule ? api.patch(`/recurring/${rule.publicId}`, body) : api.post('/recurring', body));
      toast.success(`${body.title} saved`);
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save it');
    } finally {
      setBusy(false);
    }
  };

  // the server's own limits: a name of 3 letters and an amount of at least 1
  const titleShort = f.title.trim().length > 0 && f.title.trim().length < 3;
  const amountSmall = f.amount !== '' && Number(f.amount) < 1;
  const ready = f.title.trim().length >= 3 && Number(f.amount) >= 1 && f.accountId && f.date && (isTransfer ? f.toAccountId : f.categoryId);

  // Adding has the wide popup in the middle, so fields sit side by side there
  const pair = cn('grid gap-3', !rule && 'md:grid-cols-2');
  const accountItems = (list) => list.map((a) => [resolveEntityId(a), a.name]);
  const typeCategories = categories[f.type] || [];
  // The dropdown shows nothing for a value it has no item for, so keep the rule's own category in it
  const ownMissing = rule?.category && rule.type === f.type && !typeCategories.some((c) => resolveEntityId(c) === resolveEntityId(rule.category));
  const categoryItems = (ownMissing ? [...typeCategories, rule.category] : typeCategories).map((c) => [
    resolveEntityId(c),
    c.name,
  ]);

  const category = (
    <Field label={isTransfer ? 'Category (optional)' : 'Category'}>
      {(id) => (
        <Choice
          id={id}
          value={isTransfer && !f.categoryId ? 'none' : f.categoryId}
          onChange={(v) => set('categoryId')(v === 'none' ? '' : v)}
          placeholder="Choose a category"
          items={isTransfer ? [['none', 'None'], ...categoryItems] : categoryItems}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Tabs value={f.type} onValueChange={(type) => setF((old) => ({ ...old, type, categoryId: '' }))}>
        <TabsList aria-label="Kind" className="flex h-auto w-full gap-1 rounded-[999px] bg-bg3 p-1">
          {Object.entries(TYPES).map(([type, label]) => (
            <TabsTrigger key={type} value={type} className="h-9 flex-1 rounded-[999px] font-semibold text-text3 data-[state=active]:bg-bg2 data-[state=active]:text-text">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className={pair}>
        <Field label="Name">
          {(id) => <Input id={id} value={f.title} maxLength={100} placeholder="Rent, salary, SIP…" onChange={set('title')} className={CONTROL} />}
        </Field>
        <Field label="Amount">{(id) => <MoneyInput id={id} value={f.amount} onChange={set('amount')} />}</Field>
      </div>
      <div className={pair}>
        <Field label={f.type === 'INCOME' ? 'Into account' : 'From account'}>
          {(id) => (
            <Choice
              id={id}
              value={f.accountId}
              onChange={(v) => setF((old) => ({ ...old, accountId: v, toAccountId: old.toAccountId === v ? '' : old.toAccountId }))}
              placeholder="Choose an account"
              items={accountItems(options)}
            />
          )}
        </Field>
        {isTransfer ? (
          <Field label="To account">
            {(id) => (
              <Choice
                id={id}
                value={f.toAccountId}
                onChange={set('toAccountId')}
                placeholder="Choose an account"
                items={accountItems(options.filter((a) => resolveEntityId(a) !== f.accountId))}
              />
            )}
          </Field>
        ) : (
          category
        )}
      </div>
      <div className={cn('grid grid-cols-2 gap-3', isTransfer && !rule && 'md:grid-cols-3')}>
        {isTransfer && <div className={cn('col-span-2', !rule && 'md:col-span-1')}>{category}</div>}
        <Field label="Repeats">
          {(id) => <Choice id={id} value={f.frequency} onChange={set('frequency')} items={Object.entries(EVERY)} />}
        </Field>
        <Field label={rule ? 'Next date' : 'Starts on'}>
          {(id) => <DateChoice id={id} value={f.date} min={rule ? undefined : today} onChange={set('date')} />}
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-bold text-text">How it is added</p>
        <RadioGroup value={f.entryType} onValueChange={set('entryType')} aria-label="How it is added" className={pair}>
          {[
            ['auto', 'On its own', 'Added on the day, from the account above.'],
            ['manual', 'I mark it myself', 'Shows as due until you mark it.'],
          ].map(([value, label, hint]) => (
            <Label key={value} htmlFor={`entry-${value}`} className={cn('flex cursor-pointer gap-3 rounded-2xl border p-3 leading-normal', f.entryType === value ? 'border-accent bg-accent/5' : 'border-border')}>
              <RadioGroupItem id={`entry-${value}`} value={value} className="mt-0.5" />
              <span>
                <span className="block text-sm font-bold text-text">{label}</span>
                <span className="block text-[13px] font-normal text-text3">{hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
      </div>
      <Field label="Notes (optional)">
        {(id) => <Textarea id={id} value={f.notes} maxLength={250} onChange={set('notes')} className="h-14 min-h-0 rounded-[14px] py-2" />}
      </Field>
      {titleShort && <p role="alert" className="text-sm text-red">The name needs at least 3 letters.</p>}
      {amountSmall && <p role="alert" className="text-sm text-red">The amount must be at least 1.</p>}
      <Buttons label={rule ? 'Save' : 'Add'} onBack={onBack} busy={busy} disabled={busy || !ready} />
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
      <Button loading={busy} onClick={press} className={cn(MAIN, 'mt-3 w-full')}>
        {rule.entryType === 'manual' ? DONE[rule.type] : 'Add now'}
      </Button>
    </div>
  );
}

/**
 * One repeating payment, from the right on a computer and the bottom on a phone: what it does,
 * what it added, then Edit, Pause and Delete. With no rule it is the Add form, in the middle of the screen.
 */
export default function RecurringPanel({ rule, onClose }) {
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

  const toggle = () => send(() => api.patch(`/recurring/${rule.publicId}/toggle`, { status: isActive(rule) ? 0 : 1 }), `${rule.title} ${isActive(rule) ? 'paused' : 'resumed'}`);
  const remove = () => send(() => api.delete(`/recurring/${rule.publicId}`), `${rule.title} deleted`, onClose);

  const titles = { form: rule ? 'Edit repeating payment' : 'Add repeating payment', remove: `Delete ${rule?.title}?`, detail: rule?.title };

  return (
    <SidePanel open onClose={onClose} title={titles[view]} center={!rule} wide>
      {view === 'form' && (
        <RecurringForm
          rule={rule}
          onBack={back}
          onSaved={() => (rule ? setView('detail') : onClose())}
        />
      )}

      {view === 'remove' && (
        <>
          <p className={NOTE}>{`${rule.title} stops repeating. What it already added stays in Transactions.`}</p>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={back} className={cn(PILL, 'flex-1')}>Back</Button>
            <Button type="button" variant="outline" loading={busy} onClick={remove} className={DANGER}>Delete</Button>
          </div>
        </>
      )}

      {view === 'detail' && (
        <>
          <div>
            <SignedAmount rule={rule} className="text-3xl" />
            <p className="mt-1 text-sm text-text3">
              {[EVERY[rule.frequency], TYPES[rule.type], accountsText(rule), rule.category?.name]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {rule.notes && <p className="mt-2 text-sm text-text3">{rule.notes}</p>}
          </div>

          <Status rule={rule} />
          <History rule={rule} />

          <div className="flex gap-2.5">
            <Button onClick={() => setView('form')} className={MAIN}>Edit</Button>
            <Button type="button" variant="outline" loading={busy} onClick={toggle} className={cn(PILL, 'flex-1')}>
              {isActive(rule) ? 'Pause' : 'Resume'}
            </Button>
            <Button type="button" variant="outline" onClick={() => setView('remove')} className={DANGER}>Delete</Button>
          </div>
        </>
      )}
    </SidePanel>
  );
}
