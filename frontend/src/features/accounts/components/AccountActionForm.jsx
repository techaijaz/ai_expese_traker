import { useId, useState } from 'react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { updateAccount } from '@/features/accounts/state/accountSlice';
import useFormat from '@/hooks/useFormat';
import { restrictDecimals, toMoneyText } from '@/utils/format';
import { activeAccounts } from '@/utils/transactionFormUtils';
import { Button } from '@/components/ui/button';
import { nameOf, owedOn } from './AccountRow';

export const CONTROL = 'h-11 w-full rounded-[14px] border border-border bg-bg3 px-3 text-sm text-text';
// Accounts money can be paid out of
const SPENDABLE = ['CASH', 'BANK', 'WALLET'];

export function Field({ label, children }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-text">{label}</label>
      {children(id)}
    </div>
  );
}

export function Buttons({ label, disabled, onBack }) {
  return (
    <div className="flex gap-2.5">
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
    <input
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
