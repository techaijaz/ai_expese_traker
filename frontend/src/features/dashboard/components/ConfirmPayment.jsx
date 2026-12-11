import { useState } from 'react';
import { toast } from 'sonner';
import axiosInstance from '@/utils/axiosInstance';
import useFormat from '@/hooks/useFormat';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** Money leaves an account only after the user has read what will be recorded. */
export default function ConfirmPayment({ payment, onClose }) {
  const { formatAmount } = useFormat();
  const [saving, setSaving] = useState(false);

  const pay = async () => {
    setSaving(true);
    try {
      await axiosInstance.post(`/recurring-transactions/${payment.id}/pay`, { dueDate: payment.dueDate });
      toast.success(`${payment.title} marked paid`);
      onClose();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not record the payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!payment} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100%-32px)] max-w-sm">
        <DialogHeader>
          <DialogTitle>Mark as paid?</DialogTitle>
          <DialogDescription>
            {payment && `${formatAmount(payment.amount)} for ${payment.title} will be recorded as paid today from ${payment.accountName || 'its account'}.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={pay} disabled={saving}>
            {saving ? 'Saving...' : 'Yes, mark paid'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
