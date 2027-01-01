import { useRef, useState } from 'react';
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

const NONE = 'none'; // the list's way to take a category off again
const today = () => dayjs().format('YYYY-MM-DD');

/** Adds a spend, or with `spend` (a row of this event that you paid) edits it. Mount it with a key per spend so the form starts from that spend. */
export default function AddSpendDialog({ open, onClose, onAdded, eventId, spend }) {
  const editing = Boolean(spend);
  const { formatAmount } = useFormat();
  const accounts = spendableAccounts(useSelector((s) => s.accounts?.accounts || []), spend?.accountPublicId); // the account it was paid from stays pickable even if it was turned off since
  const categories = useSelector((s) => s.category?.categories?.EXPENSE || []);

  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState(spend ? String(spend.amount) : '');
  const [description, setDescription] = useState(spend?.description || '');
  const [accountId, setAccountId] = useState(spend?.accountPublicId || '');
  const [categoryId, setCategoryId] = useState(spend?.categoryPublicId || '');
  const [date, setDate] = useState(spend ? dayjs(spend.date).format('YYYY-MM-DD') : today());
  const sending = useRef(false);

  const close = () => {
    if (editing) return onClose();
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
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      if (editing) {
        // only what changed is sent, so an untouched date keeps its time of day
        const changes = {};
        if (Number(amount) !== Number(spend.amount)) changes.amount = Number(amount);
        if (description.trim() !== spend.description) changes.description = description.trim();
        if (accountId !== spend.accountPublicId) changes.accountId = accountId;
        if (categoryId !== (spend.categoryPublicId || '')) changes.categoryId = categoryId;
        if (date !== dayjs(spend.date).format('YYYY-MM-DD')) changes.date = momentOf(date);
        if (Object.keys(changes).length === 0) return close();
        await api.patch(`/split-events/${eventId}/transactions/${spend.split_tx_id}`, changes);
        toast.success('Spend updated');
        onAdded?.();
        return close();
      }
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
      toast.error(err?.response?.data?.message || (editing ? 'Could not update the spend' : 'Could not add the spend'));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <SidePanel open={open} onClose={close} title={editing ? 'Edit spend' : 'Add spend'}>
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
              value={categoryId || NONE}
              onChange={(v) => setCategoryId(v === NONE ? '' : v)}
              placeholder="No category"
              items={[[NONE, 'No category'], ...categories.map((c) => [String(c.publicId || c.id), c.name])]}
            />
          )}
        </Field>
        <Field label="Date">{(id) => <DateChoice id={id} value={date} onChange={(d) => d && setDate(d)} max={today()} />}</Field>
        {editing && <p className="text-[13px] text-text3">Changing the amount or account moves your money between accounts right away.</p>}
        <Buttons label={editing ? (busy ? 'Saving…' : 'Save changes') : busy ? 'Adding…' : 'Add spend'} busy={busy} disabled={busy} onBack={close} />
      </form>
    </SidePanel>
  );
}
