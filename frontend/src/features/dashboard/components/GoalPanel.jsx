import { useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Input } from '@/components/ui/input';
import { Field, MoneyInput, DateChoice, Buttons, CONTROL } from '@/features/accounts/components/AccountActionForm';
import dayjs from 'dayjs';

const text = (v) => (v == null ? '' : String(v));

/** The person's own growth goal and the amount they want by a date. Each may be left empty. */
export default function GoalPanel({ goal, target, onClose, onSaved }) {
  const [pct, setPct] = useState(text(goal));
  const [amount, setAmount] = useState(text(target?.amount));
  const [date, setDate] = useState(target?.date || '');
  const [busy, setBusy] = useState(false);

  const pctNumber = pct === '' ? null : Number(pct);
  const badPct = pctNumber != null && (Number.isNaN(pctNumber) || pctNumber < 0 || pctNumber > 100);
  const half = (amount !== '') !== (date !== ''); // an amount needs a date, and a date needs an amount

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/user-settings', {
        growthGoalPct: pctNumber,
        targetAmount: amount === '' ? null : Number(amount),
        targetDate: date || null,
      });
      toast.success('Goal saved');
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save your goal');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel open center onClose={onClose} title="Your goal">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Grow my net worth by (% a year)">
          {(id) => <Input id={id} inputMode="decimal" autoComplete="off" placeholder="10" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^0-9.]/g, ''))} className={CONTROL} />}
        </Field>
        <p className="-mt-2 text-sm text-text3">Your real pace is shown against this. Leave it empty if you do not want a goal.</p>
        <Field label="I want this much">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
        <Field label="By">{(id) => <DateChoice id={id} value={date} onChange={setDate} min={dayjs().add(1, 'month').format('YYYY-MM-DD')} max={dayjs().add(40, 'year').format('YYYY-MM-DD')} clearable />}</Field>
        {badPct && <p className="text-sm text-red">A yearly goal is between 0 and 100.</p>}
        {half && <p className="text-sm text-red">Give both an amount and a date, or neither.</p>}
        <Buttons label={busy ? 'Saving…' : 'Save'} disabled={busy || badPct || half} onBack={onClose} />
      </form>
    </SidePanel>
  );
}
