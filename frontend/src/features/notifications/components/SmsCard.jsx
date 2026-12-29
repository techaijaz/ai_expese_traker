import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import { formatAmount } from '@/utils/format';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { approveSmsTransaction, rejectSmsTransaction, fetchNotifications, markAsRead } from '@/features/notifications/state/notificationSlice';

const primary = 'flex-1 rounded-lg bg-accent active:brightness-90 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-[var(--border2)] px-3 py-2 text-xs font-semibold disabled:opacity-50';
const muted = 'text-xs text-[var(--text2)]';

// What booking the entry does to the account, in words. A card keeps its dues as a negative balance.
const effect = ({ account, amount, type, target }) => {
  if (target) return `${account.name}: ${formatAmount(account.balance)} → ${formatAmount(account.balance - amount)}. ${target.name} grows by ${formatAmount(amount)}.`;
  const after = account.balance + (type === 'expense' ? -amount : amount);
  return account.type === 'CREDIT_CARD'
    ? `${account.name} dues: ${formatAmount(-account.balance)} → ${formatAmount(-after)}`
    : `${account.name} balance: ${formatAmount(account.balance)} → ${formatAmount(after)}`;
};

export default function SmsCard({ notification }) {
  const { sms } = notification;
  const dispatch = useDispatch();
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const pending = sms.status === 'PENDING';
  const { account, last4, target } = sms;
  const tail = last4 ? ` ••${last4}` : '';
  const newCardName = `${sms.bank ? `${sms.bank} ` : ''}Card${tail}`;

  useEffect(() => {
    if (!pending || !account || target) return;
    api.get('/categories')
      .then((res) => setCategories(res?.data?.grouped?.[sms.type.toUpperCase()] ?? []))
      .catch(() => {}); // the category is optional
  }, [pending, account, target, sms.type]);

  const settle = async (work) => {
    setBusy(true);
    setError('');
    try {
      await work();
      dispatch(markAsRead(notification.publicId));
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || String(e));
    }
    await dispatch(fetchNotifications());
    setBusy(false);
  };

  const add = () => settle(() => dispatch(approveSmsTransaction({ publicId: sms.pendingSmsId, categoryId: categoryId || undefined })).unwrap());
  const ignore = () => settle(() => dispatch(rejectSmsTransaction(sms.pendingSmsId)).unwrap());
  const createCardAndAdd = () => settle(async () => {
    await api.post('/accounts', { name: newCardName, type: 'CREDIT_CARD', accountNumber: last4 });
    await dispatch(approveSmsTransaction({ publicId: sms.pendingSmsId })).unwrap();
  });

  return (
    <div className="min-w-0 flex-1 text-[var(--text)]">
      <div className="flex items-baseline justify-between gap-3">
        <p className="break-words text-sm font-semibold">{sms.merchant}</p>
        <p className={`whitespace-nowrap text-base font-bold ${target ? 'text-[var(--text)]' : sms.type === 'expense' ? 'text-[var(--red)]' : 'text-[var(--green,#047857)]'}`}>
          {target ? '' : sms.type === 'expense' ? '-' : '+'}{formatAmount(sms.amount)}
        </p>
      </div>
      <p className={muted}>
        {dayjs(sms.receivedAt).format('D MMM, h:mm A')}
        {!account && last4 && `, ${sms.bank ?? ''}${tail}`}
      </p>

      {sms.status === 'APPROVED' && (
        <p className="mt-2 text-xs font-semibold text-[var(--green,#047857)]"><Check size={14} aria-hidden="true" className="mr-1 inline -translate-y-px" />Added{account && ` to ${account.name}${tail}`}</p>
      )}
      {sms.status === 'REJECTED' && <p className={`mt-2 ${muted}`}>Ignored</p>}

      {pending && (
        <>
          {account ? (
            <>
              <div className="mt-3 flex justify-between gap-2 rounded-lg bg-[var(--bg3)] px-3 py-2 text-xs">
                <b>{account.name}{tail}{target && ` → ${target.name}`}</b>
                <span className="text-[var(--text2)]">{target ? 'Transfer' : account.type === 'CREDIT_CARD' ? 'Credit card' : 'Bank'}</span>
              </div>
              {!target && <div className="mt-2">
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger aria-label="Category" className="h-9 border-[var(--border2)] bg-[var(--bg2)] text-xs text-[var(--text)] dark:border-[var(--border2)] dark:bg-[var(--bg2)]">
                    <SelectValue placeholder="Category (optional)" />
                  </SelectTrigger>
                  <SelectContent className="border-[var(--border2)] bg-[var(--bg2)] text-[var(--text)] dark:border-[var(--border2)] dark:bg-[var(--bg2)] dark:text-[var(--text)]">
                    {categories.map((c) => <SelectItem key={c.id} value={c.id} className="text-xs focus:bg-[var(--bg4)] focus:text-[var(--text)] dark:focus:bg-[var(--bg4)] dark:focus:text-[var(--text)]">{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>}
              {sms.gullakMissing && <p className={`mt-2 ${muted}`}>Add an Investment account named Gullak in Accounts, and the next one is booked as a transfer, not spending.</p>}
              <p className={`mt-2 ${muted}`}>{effect(sms)}</p>
            </>
          ) : (
            <p className={`mt-2 ${muted}`}>
              {!last4 && 'This SMS has no account digits, so add it by hand.'}
              {last4 && `No account ending ••${last4} yet.`}
              {last4 && !sms.isCreditCard && <> <Link to="/accounts" className="font-semibold underline">Add it in Accounts</Link></>}
            </p>
          )}

          {error && <p role="alert" className="mt-2 rounded-lg bg-[var(--red-bg)] px-3 py-2 text-xs text-[var(--red)]">{error}</p>}

          <div className="mt-3 flex justify-end gap-2">
            {account && <button className={primary} disabled={busy} onClick={add}>{busy && <Loader2 className="mr-1.5 inline size-4 animate-spin" aria-hidden="true" />}{target ? 'Add as transfer' : 'Add to account'}</button>}
            {!account && last4 && sms.isCreditCard && (
              <button className={primary} disabled={busy} onClick={createCardAndAdd}>{busy && <Loader2 className="mr-1.5 inline size-4 animate-spin" aria-hidden="true" />}Create &quot;{newCardName}&quot; and add</button>
            )}
            <button className={secondary} disabled={busy} onClick={ignore}>Ignore</button>
          </div>
        </>
      )}

      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-[var(--text2)]">Full SMS</summary>
        <p className="mt-1 break-words rounded-lg bg-[var(--bg3)] p-2">{sms.smsContent}</p>
      </details>
    </div>
  );
}
