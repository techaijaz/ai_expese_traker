import { useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { Input } from '@/components/ui/input';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Buttons, CONTROL, Field } from '@/features/accounts/components/AccountActionForm';

export default function CreateEventPopup({ open, onClose, onCreated }) {
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Give the event a name');
    setBusy(true);
    try {
      const res = await api.post('/split-events', { name: name.trim() });
      toast.success('Event created');
      setName('');
      onCreated(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create the event');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel open={open} center onClose={onClose} title="New event">
      <form autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Event name">
          {(id) => <Input id={id} autoFocus maxLength={255} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Goa trip" className={CONTROL} disabled={busy} />}
        </Field>
        <Buttons label={busy ? 'Creating…' : 'Create event'} busy={busy} disabled={busy} onBack={onClose} />
      </form>
    </SidePanel>
  );
}
