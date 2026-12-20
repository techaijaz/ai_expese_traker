import { useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Field, MoneyInput, DateChoice, Buttons } from '@/features/accounts/components/AccountActionForm';
import dayjs from 'dayjs';

const text = (v) => (v == null ? '' : String(v));

/** The amount the person wants by a date. Both may be left empty. */
export default function GoalPanel({ target, onClose, onSaved }) {
  const [amount, setAmount] = useState(target?.amount > 0 ? text(target.amount) : '');
  const [date, setDate] = useState(target?.date || '');
  const [busy, setBusy] = useState(false);

  const half = (amount !== '') !== (date !== ''); // an amount needs a date, and a date needs an amount

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/user-settings', {
        targetAmount: amount === '' ? null : Number(amount),
        targetDate: date || null,
      });
      toast.success('Target saved');
      onSaved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save your target');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel open center onClose={onClose} title="Your target">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="I want this much">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
        <Field label="By">{(id) => <DateChoice id={id} value={date} onChange={setDate} min={dayjs().add(1, 'month').format('YYYY-MM-DD')} max={dayjs().add(40, 'year').format('YYYY-MM-DD')} clearable />}</Field>
        {half && <p className="text-sm text-red">Give both an amount and a date, or neither.</p>}
        <Buttons label={busy ? 'Saving…' : 'Save'} disabled={busy || half} onBack={onClose} />
      </form>
    </SidePanel>
  );
}
