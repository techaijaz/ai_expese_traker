import { useState } from 'react';
import { useSelector } from 'react-redux';
import { spendableAccounts } from '@/utils/transactionFormUtils';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { momentOf } from '@/features/loans/personHelpers';
import useFormat from '@/hooks/useFormat';
import { Input } from '@/components/ui/input';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Buttons, Choice, CONTROL, DateChoice, Field, MoneyInput } from '@/features/accounts/components/AccountActionForm';

const today = () => dayjs().format('YYYY-MM-DD');

export default function AddSpendDialog({ open, onClose, onAdded, eventId }) {
  const { formatAmount } = useFormat();
  const accounts = spendableAccounts(useSelector((s) => s.accounts?.accounts || []));
  const categories = useSelector((s) => s.category?.categories?.EXPENSE || []);

  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(today());

  const close = () => {
    setAmount('');
    setDescription('');
    setAccountId('');
    setCategoryId('');
    setDate(today());
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return toast.error('Enter the amount');
    if (!description.trim()) return toast.error('Say what it was for');
    if (!accountId) return toast.error('Pick the account it was paid from');
    setBusy(true);
    try {
      const res = await api.post(`/split-events/${eventId}/transactions`, {
        amount: Number(amount),
        description: description.trim(),
        categoryId: categoryId || undefined,
        accountId,
        date: momentOf(date), // the day picked, at the time of day now, so it lands on the right day in any timezone
      });
      toast.success('Spend added');
      onAdded?.(res.data);
      close();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add the spend');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel open={open} onClose={close} title="Add spend">
      <form autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Amount">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
        <Field label="What was it for">
          {(id) => <Input id={id} maxLength={255} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Hotel, dinner" className={CONTROL} disabled={busy} />}
        </Field>
        <Field label="Paid from">
          {(id) => (
            <Choice
              id={id}
              value={accountId}
              onChange={setAccountId}
              placeholder="Pick an account"
              items={accounts.map((a) => [String(a.publicId || a.id), `${a.name} (${formatAmount(a.balance)})`])}
            />
          )}
        </Field>
        <Field label="Category (optional)">
          {(id) => (
            <Choice
              id={id}
              value={categoryId}
              onChange={setCategoryId}
              placeholder="No category"
              items={categories.map((c) => [String(c.publicId || c.id), c.name])}
            />
          )}
        </Field>
        <Field label="Date">{(id) => <DateChoice id={id} value={date} onChange={(d) => d && setDate(d)} max={today()} />}</Field>
        <Buttons label={busy ? 'Adding…' : 'Add spend'} busy={busy} disabled={busy} onBack={close} />
      </form>
    </SidePanel>
  );
}
