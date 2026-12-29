import { useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { Input } from '@/components/ui/input';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Buttons, CONTROL, Field } from '@/features/accounts/components/AccountActionForm';

export default function InviteMemberDialog({ open, onClose, onInvited, eventId }) {
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');

  const close = () => {
    setEmail('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return toast.error('Enter a valid email address');
    setBusy(true);
    try {
      await api.post(`/split-events/${eventId}/invite`, { email: trimmed });
      toast.success(`Invite sent to ${trimmed}`);
      onInvited?.();
      close();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send the invite');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel open={open} center onClose={close} title="Invite a member">
      <form autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Email">
          {(id) => <Input id={id} type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={CONTROL} disabled={busy} />}
        </Field>
        <p className="-mt-2 text-sm text-text3">Only people who already have an account can be invited.</p>
        <Buttons label={busy ? 'Sending…' : 'Send invite'} busy={busy} disabled={busy} onBack={close} />
      </form>
    </SidePanel>
  );
}
