import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { PayEmiForm } from './BankLoanPanel';

/** Pays a bank loan's next EMI from outside the Loans page. */
export default function PayEMIPopup({ open, setOpen, loanId, onPaid }) {
  const [data, setData] = useState();

  useEffect(() => {
    setData(undefined);
    if (!open || !loanId) return;
    api
      .get(`/formal-loans/${loanId}`)
      .then((res) => setData(res?.data))
      .catch(() => {
        toast.error('Could not load this loan');
        setOpen(false);
      });
  }, [open, loanId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SidePanel open={open} onClose={() => setOpen(false)} title={data ? `Pay EMI · ${data.loan.bankName}` : 'Pay EMI'}>
      {!data ? (
        <div className="h-24 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />
      ) : (
        <PayEmiForm
          loan={data.loan}
          schedule={data.schedule}
          onBack={() => setOpen(false)}
          onDone={() => {
            onPaid?.();
            setOpen(false);
          }}
        />
      )}
    </SidePanel>
  );
}
