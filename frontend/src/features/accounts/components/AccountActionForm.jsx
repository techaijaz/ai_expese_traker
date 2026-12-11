import { useId, useState } from 'react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/utils/httpMethods';
import { updateAccount } from '@/features/accounts/state/accountSlice';
import useFormat from '@/hooks/useFormat';
import { restrictDecimals, toMoneyText } from '@/utils/format';
import { activeAccounts } from '@/utils/transactionFormUtils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/utils/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { nameOf, owedOn } from './AccountRow';

export const CONTROL = 'h-11 w-full rounded-[14px] border border-border bg-bg3 px-3 text-sm text-text';
// Accounts money can be paid out of
const SPENDABLE = ['CASH', 'BANK', 'WALLET'];

export function Field({ label, children }) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id} className="mb-1.5 block font-bold text-text">{label}</Label>
      {children(id)}
    </div>
  );
}

/** A dropdown of [value, label] pairs. `label` names one that has no Field around it. */
export function Choice({ id, label, value, onChange, placeholder, items, className, listClassName }) {
  return (
    // Radix reports '' when the items change under it; no item here has that value
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger id={id} aria-label={label} className={cn(CONTROL, className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className={listClassName}>
        {items.map(([key, text]) => (
          <SelectItem key={key} value={key}>{text}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const MONTHS = Array.from({ length: 12 }, (_, i) => [String(i), dayjs().month(i).format('MMMM')]);
// Inside the calendar's popover, so its list has to sit above that
const IN_POPOVER = { className: 'h-8 rounded-[10px] bg-bg2 px-2.5 font-semibold', listClassName: 'z-[6000] max-h-64' };

/**
 * A day as 'YYYY-MM-DD' (`min` and `max` too), read and written in this clock's time: toISOString
 * would move it a day. `clearable` lets it be left empty.
 */
export function DateChoice({ id, value, onChange, min, max, disabled, clearable }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState();
  const selected = value ? dayjs(value).toDate() : undefined;
  const shown = month || dayjs(value || min || undefined);
  const first = Math.min(min ? dayjs(min).year() : dayjs().year() - 30, shown.year());
  const last = Math.max(max ? dayjs(max).year() : dayjs().year() + 10, shown.year());
  const years = Array.from({ length: last - first + 1 }, (_, i) => String(first + i));
  const pick = (day) => {
    onChange(day);
    setOpen(false);
  };
  const toggle = (next) => {
    setMonth(undefined);
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={toggle} modal={false}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" disabled={disabled} className={cn(CONTROL, 'justify-start font-medium [&_svg]:size-4')}>
          <CalendarIcon className="opacity-50" />
          {value ? dayjs(value).format('D MMM YYYY') : <span className="text-text3">No date</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="pointer-events-auto z-[5000] w-auto overflow-hidden rounded-2xl bg-bg3 p-0">
        <div className="flex items-center justify-between gap-1 px-3 pt-3">
          <Button type="button" variant="ghost" size="icon" aria-label="Previous month" className="h-8 w-8" onClick={() => setMonth(shown.subtract(1, 'month'))}>
            <ChevronLeft />
          </Button>
          <Choice label="Month" value={String(shown.month())} onChange={(m) => setMonth(shown.month(Number(m)))} items={MONTHS} {...IN_POPOVER} />
          <Choice label="Year" value={String(shown.year())} onChange={(y) => setMonth(shown.year(Number(y)))} items={years.map((y) => [y, y])} {...IN_POPOVER} />
          <Button type="button" variant="ghost" size="icon" aria-label="Next month" className="h-8 w-8" onClick={() => setMonth(shown.add(1, 'month'))}>
            <ChevronRight />
          </Button>
        </div>
        <Calendar
          mode="single"
          selected={selected}
          month={shown.toDate()}
          onMonthChange={(m) => setMonth(dayjs(m))}
          disabled={[min && { before: dayjs(min).toDate() }, max && { after: dayjs(max).toDate() }].filter(Boolean)}
          onSelect={(day) => day && pick(dayjs(day).format('YYYY-MM-DD'))}
          initialFocus
          classNames={{
            caption: 'hidden',
            // When today is also the picked day the picked colours must win, or it is white on pale
            day_today: 'bg-[var(--bg4)] text-[var(--accent)] font-bold aria-selected:bg-[var(--accent)] aria-selected:text-white',
          }}
        />
        {clearable && value && (
          <Button type="button" variant="ghost" className="mx-3 mb-3 flex h-8" onClick={() => pick('')}>
            Clear date
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function Buttons({ label, disabled, onBack }) {
  return (
    // Stays at the bottom of the panel when the form is taller than the screen
    <div className="sticky -bottom-6 z-10 -mb-6 flex gap-2.5 bg-bg2 pb-6 pt-2">
      <Button type="button" variant="outline" onClick={onBack} className="h-11 flex-1 rounded-[999px] border-border bg-transparent text-text">
        Back
      </Button>
      <Button type="submit" disabled={disabled} className="h-11 flex-1 rounded-[999px] bg-gradient-to-r from-accent to-accent2 font-bold text-white">
        {label}
      </Button>
    </div>
  );
}

function useSave(onDone) {
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);
  const save = async (request, done) => {
    setBusy(true);
    try {
      const res = await request();
      [res?.data].flat().filter(Boolean).forEach((account) => dispatch(updateAccount(account)));
      toast.success(done);
      onDone();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not save');
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}

export function MoneyInput({ id, value, onChange }) {
  const { decimalPlaces } = useFormat();
  return (
    <Input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      value={value}
      onChange={(e) => onChange(restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), decimalPlaces))}
      className={CONTROL}
    />
  );
}

/** Money from one account to another: a card bill, a transfer or adding to an investment. */
export function MoveForm({ kind, account, accounts, onDone }) {
  const { formatAmount, decimalPlaces } = useFormat();
  const { busy, save } = useSave(onDone);
  const outward = kind === 'transfer';
  const choices = activeAccounts(accounts).filter(
    (a) => a.id !== account.id && (outward ? a.type !== 'CREDIT_CARD' : SPENDABLE.includes(a.type)),
  );
  const preferred = choices.find((a) => Number(a.isDefault) === 1) || choices[0];
  const [other, setOther] = useState(preferred?.id || '');
  const [amount, setAmount] = useState(kind === 'pay' && owedOn(account) ? toMoneyText(owedOn(account), decimalPlaces) : '');
  const [label, title, done] = {
    pay: ['Pay bill', 'Card bill payment', 'Bill paid'],
    transfer: ['Transfer', 'Funds Transfer', 'Money moved'],
    add: ['Add money', 'Funds Transfer', 'Money added'],
  }[kind];

  const submit = (e) => {
    e.preventDefault();
    const [accountId, targetAccountId] = outward ? [account.id, other] : [other, account.id];
    save(() => api.post('/accounts/transfer-funds', { accountId, targetAccountId, amount: Number(amount), title }), done);
  };

  if (!choices.length) {
    return (
      <>
        <p className="text-sm text-text3">There is no other account to use. Add one first.</p>
        <button type="button" onClick={onDone} className="rounded-[999px] border border-border py-2 text-sm font-semibold text-text">Back</button>
      </>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={outward ? 'To' : kind === 'pay' ? 'Pay from' : 'From'}>
        {(id) => (
          <select id={id} value={other} onChange={(e) => setOther(e.target.value)} className={CONTROL}>
            {choices.map((a) => (
              <option key={a.id} value={a.id}>{`${nameOf(a)} (${formatAmount(a.balance)})`}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Amount">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
      {kind === 'pay' && <p className="rounded-2xl bg-bg3 p-3 text-sm text-text2">Saved as a transfer to the card. It is not counted as spending again.</p>}
      <Buttons label={label} onBack={onDone} disabled={busy || !(Number(amount) > 0)} />
    </form>
  );
}

/** What the bank, card or investment really shows today. */
export function BalanceForm({ account, onDone }) {
  const { formatAmount, decimalPlaces } = useFormat();
  const { busy, save } = useSave(onDone);
  const isCard = account.type === 'CREDIT_CARD';
  const isInvestment = account.type === 'INVESTMENT';
  const now = isCard ? owedOn(account) : Number(account.balance || 0);
  const [value, setValue] = useState(toMoneyText(now, decimalPlaces));
  const changed = value !== '' && Number(value) !== now;
  const difference = (isCard ? -1 : 1) * (Number(value) - now);

  const submit = (e) => {
    e.preventDefault();
    if (isInvestment) save(() => api.patch(`/accounts/${account.id}`, { currentAmount: Number(value) }), 'Value updated');
    else save(() => api.post(`/accounts/${account.id}/correct-balance`, { balance: Number(value) }), 'Balance corrected');
  };

  let hint = 'No change yet.';
  if (changed && isInvestment) hint = `Gain becomes ${formatAmount(Number(value) - Number(account.investedAmount || 0))}. No entry is added.`;
  else if (changed) {
    hint = `A "Balance Correction" entry of ${difference > 0 ? '+' : ''}${formatAmount(difference)} will be added. Old entries stay as they are, and reports do not count it as income or spending.`;
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={isInvestment ? 'What is it worth today?' : isCard ? 'How much do you owe today?' : 'What does it show today?'}>
        {(id) => <MoneyInput id={id} value={value} onChange={setValue} />}
      </Field>
      <p className="rounded-2xl bg-bg3 p-3 text-sm text-text2">{hint}</p>
      <Buttons label="Save" onBack={onDone} disabled={busy || !changed} />
    </form>
  );
}
