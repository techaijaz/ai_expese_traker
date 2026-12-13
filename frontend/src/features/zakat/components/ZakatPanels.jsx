import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Input } from '@/components/ui/input';
import useFormat from '@/hooks/useFormat';
import { activeAccounts } from '@/utils/transactionFormUtils';
import { nameOf } from '@/features/accounts/components/AccountRow';
import { HIJRI_MONTHS } from '../utils/hijriMonths';
import { Field, Choice, MoneyInput, DateChoice, Buttons, CONTROL } from '@/features/accounts/components/AccountActionForm';

const text = (v) => (v == null ? '' : String(v));
const failure = (err, fallback) => toast.error(err?.response?.data?.message || fallback);

/** One call that saves and hands the new sum back to the page. */
function useSend(onSaved, onClose) {
  const [busy, setBusy] = useState(false);
  const send = async (call, done, fallback) => {
    setBusy(true);
    try {
      const res = await call();
      onSaved(res?.data || res);
      toast.success(done);
      onClose();
    } catch (err) {
      failure(err, fallback);
    } finally {
      setBusy(false);
    }
  };
  return { busy, send };
}

/** The rules a person chooses: prices, which nisab, which debts, and the zakat date. */
export function RulesPanel({ rules, onClose, onSaved }) {
  const [silver, setSilver] = useState(text(rules.silverPrice));
  const [gold, setGold] = useState(text(rules.goldPrice));
  const [basis, setBasis] = useState(rules.nisabBasis);
  const [debts, setDebts] = useState(rules.debtMode);
  const [month, setMonth] = useState(String(rules.hijriMonth));
  const [day, setDay] = useState(String(rules.hijriDay));
  const { busy, send } = useSend(onSaved, onClose);

  const price = basis === 'gold' ? gold : silver;
  const missing = price === '' || Number(price) <= 0;

  const submit = (e) => {
    e.preventDefault();
    send(
      () =>
        api.put('/zakat/rules', {
          silverPrice: silver === '' ? null : Number(silver),
          goldPrice: gold === '' ? null : Number(gold),
          nisabBasis: basis,
          debtMode: debts,
          hijriMonth: Number(month),
          hijriDay: Number(day),
        }),
      'Rules saved',
      'Could not save your rules',
    );
  };

  return (
    <SidePanel open center onClose={onClose} title="Your rules">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Silver, per gram">{(id) => <MoneyInput id={id} value={silver} onChange={setSilver} />}</Field>
        <Field label="Gold, per gram">{(id) => <MoneyInput id={id} value={gold} onChange={setGold} />}</Field>
        <p className="-mt-2 text-sm text-text3">Type today&apos;s price. The app does not look prices up.</p>
        <Field label="Nisab is worked out from">
          {(id) => (
            <Choice id={id} label="Nisab" value={basis} onChange={setBasis} items={[['silver', 'Silver, 612.36 g'], ['gold', 'Gold, 87.48 g']]} />
          )}
        </Field>
        <Field label="Debts you take away">
          {(id) => (
            <Choice
              id={id}
              label="Debts"
              value={debts}
              onChange={setDebts}
              items={[
                ['dues_year', "What you owe now and this year's loan instalments"],
                ['dues', 'Only what is due now'],
                ['full', 'Everything still owed, loans in full'],
              ]}
            />
          )}
        </Field>
        <Field label="Zakat date, in the Hijri calendar">
          {(id) => (
            <div className="flex gap-2">
              <Choice id={id} label="Hijri day" value={day} onChange={setDay} items={Array.from({ length: 29 }, (_, i) => [String(i + 1), String(i + 1)])} className="w-24" />
              <Choice label="Hijri month" value={month} onChange={setMonth} items={HIJRI_MONTHS.map((m, i) => [String(i + 1), m])} />
            </div>
          )}
        </Field>
        {missing && <p className="text-sm text-red">Without a {basis} price the nisab cannot be worked out.</p>}
        <Buttons label={busy ? 'Saving…' : 'Save'} disabled={busy} onBack={onClose} />
      </form>
    </SidePanel>
  );
}

const PAYABLE = ['CASH', 'BANK', 'WALLET', 'CREDIT_CARD'];

/** Zakat given: saved as an expense, so the money leaves the account it is paid from. */
export function PaidPanel({ remaining, zakatDate, rules, onClose, onSaved }) {
  const { formatAmount } = useFormat();
  const [accounts, setAccounts] = useState(null);
  const [from, setFrom] = useState('');
  const [amount, setAmount] = useState(remaining > 0 ? String(remaining) : '');
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [recipient, setRecipient] = useState('');
  const [note, setNote] = useState('');
  const [chosen, setChosen] = useState(null); // set once the person picks; until then the date decides
  const { busy, send } = useSend(onSaved, onClose);

  // Zakat given in the weeks after a zakat date is usually for the one that just passed
  const justAfter = date > zakatDate.previous && date <= dayjs(zakatDate.previous).add(30, 'day').format('YYYY-MM-DD');
  const forYear = chosen || (justAfter ? 'last' : 'this');
  const label = (year) => `Zakat due ${rules.hijriDay} ${HIJRI_MONTHS[rules.hijriMonth - 1]} ${year}`;

  useEffect(() => {
    api
      .get('/accounts')
      .then((res) => {
        const all = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const list = activeAccounts(all).filter((a) => PAYABLE.includes(a.type));
        setAccounts(list);
        setFrom(String((list.find((a) => Number(a.isDefault) === 1) || list[0])?.id || ''));
      })
      .catch(() => setAccounts([]));
  }, []);

  const submit = (e) => {
    e.preventDefault();
    send(() => api.post('/zakat/payments', { accountId: from, paidOn: date, forYear, amount: Number(amount), recipient, note }), 'Zakat paid', 'Could not save this');
  };

  return (
    <SidePanel open center onClose={onClose} title="Zakat paid">
      {accounts && accounts.length === 0 ? (
        <p className="text-sm text-text3">There is no account to pay from. Add a bank, cash or card account first.</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Paid from">
            {(id) => (
              <Choice
                id={id}
                label="Paid from"
                value={from}
                onChange={setFrom}
                placeholder="Loading…"
                items={(accounts || []).map((a) => [String(a.id), `${nameOf(a)} (${formatAmount(a.balance)})`])}
              />
            )}
          </Field>
          <Field label="Amount">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
          <Field label="Given on">{(id) => <DateChoice id={id} value={date} onChange={setDate} max={dayjs().format('YYYY-MM-DD')} />}</Field>
          <Field label="This zakat is for">
            {(id) => (
              <Choice
                id={id}
                label="This zakat is for"
                value={forYear}
                onChange={setChosen}
                items={[
                  ['last', `${label(zakatDate.hijri.year - 1)} (last year)`],
                  ['this', `${label(zakatDate.hijri.year)} (this year)`],
                ]}
              />
            )}
          </Field>
          <Field label="Given to">{(id) => <Input id={id} maxLength={120} value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Optional" className={CONTROL} />}</Field>
          <Field label="Note">{(id) => <Input id={id} maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" className={CONTROL} />}</Field>
          <p className="-mt-2 text-sm text-text3">Saved as an expense in the account above, under the category Zakat.</p>
          <Buttons label={busy ? 'Saving…' : 'Save'} disabled={busy || !from || !(Number(amount) > 0) || !date} onBack={onClose} />
        </form>
      )}
    </SidePanel>
  );
}
