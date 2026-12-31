import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import {
  getAccounts,
  updateAccount,
  removeAccount,
} from '@/features/accounts/state/accountSlice';
import AddAccounts from './AddAccounts';
import AccountRow from './AccountRow';
import AccountPanel from './AccountPanel';
import { summariseAccounts } from '@/features/accounts/state/summariseAccounts';
import { CARD } from '@/features/dashboard/components/Panel';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function DeleteDialog({ account, formatAmount, busy, onClose, onConfirm }) {
  const [typed, setTyped] = useState('');
  const [recurring, setRecurring] = useState(0);

  useEffect(() => {
    api
      .get('/recurring')
      .then((res) => {
        const uses = (task) => [task.account, task.toAccount].some((a) => a?.publicId === account.id);
        setRecurring((res?.data || []).filter((t) => Number(t.status) === 1 && uses(t)).length);
      })
      .catch(() => {}); // the server pauses them either way
  }, [account.id]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[440px] bg-bg2 border-border rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-text">Delete {account.name}?</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1.5 text-sm text-text2">
              <p>Balance {formatAmount(Number(account.balance || 0))} will leave your net balance.</p>
              {recurring > 0 && (
                <p>
                  {recurring === 1
                    ? '1 recurring payment uses this account. It will be paused.'
                    : `${recurring} recurring payments use this account. They will be paused.`}
                </p>
              )}
              <p>Past transactions stay in your history.</p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <label htmlFor="delete-confirm" className="block text-sm font-bold text-text">Type DELETE to confirm</label>
        <Input
          id="delete-confirm"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          className="h-11 bg-bg2 border-border rounded-xl text-text"
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} className="rounded-xl bg-bg2 border-border text-text">
            Cancel
          </Button>
          <Button
            variant="outline"
            loading={busy}
            disabled={typed.toUpperCase() !== 'DELETE'}
            onClick={onConfirm}
            className="rounded-xl bg-bg2 border-[var(--red)] text-[var(--red)] hover:bg-[var(--red-bg)] hover:text-[var(--red)]"
          >
            Delete account
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Total({ label, value, tone = 'text-text', className }) {
  return (
    <div className={cn('min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3', className)}>
      <div className="text-sm text-text3">{label}</div>
      <div className={cn('break-words font-headline text-xl font-bold sm:text-2xl', tone)}>{value}</div>
    </div>
  );
}

export default function Accounts() {
  const dispatch = useDispatch();
  const { accounts = [] } = useSelector((state) => state.accounts);
  const { formatAmount } = useFormat();
  const [loading, setLoading] = useState(false);
  // { id, action }: the panel, opened on its details or straight on one action
  const [panel, setPanel] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .get('/accounts')
      .then((res) => dispatch(getAccounts(res?.data || [])))
      .catch(() => toast.error('Failed to load accounts'))
      .finally(() => setLoading(false));
  }, [dispatch]);

  // Radix can leave the page unclickable if a dialog unmounts mid-animation.
  useEffect(() => {
    if (panel || editing || deleting) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [panel, editing, deleting]);

  const patching = useRef(false);
  const patch = async (account, changes, done) => {
    if (patching.current) return;
    patching.current = true;
    try {
      const res = await api.patch(`/accounts/${account.id}`, changes);
      dispatch(updateAccount(res?.data));
      toast.success(done);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not update the account');
    } finally {
      patching.current = false;
    }
  };

  const [removing, setRemoving] = useState(false);
  const remove = async () => {
    if (removing) return;
    setRemoving(true);
    try {
      await api.delete(`/accounts/${deleting.id}`);
      dispatch(removeAccount(deleting.id));
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not delete the account');
    } finally {
      setRemoving(false);
    }
  };

  const { open, sections, net, dues } = summariseAccounts(accounts);
  const inactive = open.filter((a) => Number(a.isActive) === 0);
  const viewing = open.find((a) => a.id === panel?.id);
  // The panel closes first, so a dialog is never opened on top of it
  const from = (action) => () => {
    setPanel(null);
    action(viewing);
  };

  if (loading && open.length === 0) {
    return (
      <div className="page-body flex flex-col gap-3.5 pt-0">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-[26px] border border-border bg-bg2" />
        ))}
      </div>
    );
  }

  const makeDefault = (account) => patch(account, { isDefault: 1 }, `${account.name} is now your default account`);
  // The server pauses an account's repeating payments when it is set inactive, and does not resume them: say so
  const repeatingUsing = (account, status) =>
    api
      .get('/recurring')
      .then((res) => (res?.data || []).filter((t) => Number(t.status) === status && [t.account, t.toAccount].some((a) => a?.publicId === account.id)).length)
      .catch(() => 0);
  const toggleActive = async (account) => {
    const isActive = Number(account.isActive) === 1 ? 0 : 1;
    const n = await repeatingUsing(account, isActive ? 0 : 1);
    const plural = n === 1 ? 'payment' : 'payments';
    const note = !n ? '' : isActive ? `. ${n} repeating ${plural} using it ${n === 1 ? 'is' : 'are'} paused. Resume ${n === 1 ? 'it' : 'them'} from Recurring.` : `. ${n} repeating ${plural} using it ${n === 1 ? 'is' : 'are'} paused.`;
    patch(account, { isActive }, `${account.name} is now ${isActive ? 'active' : 'inactive'}${note}`);
  };
  const cards = (list) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-3.5">
      {list.map((account) => (
        <AccountRow
          key={account.id}
          account={account}
          onOpen={() => setPanel({ id: account.id })}
          onAction={(action) => setPanel({ id: account.id, action })}
          onEdit={() => setEditing(account)}
          onDelete={() => setDeleting(account)}
          onSetDefault={() => makeDefault(account)}
          onToggleActive={() => toggleActive(account)}
        />
      ))}
    </div>
  );

  return (
    // The room below lets the last card scroll up far enough for its menu
    <div className="page-body flex flex-col gap-3.5 !pb-48 pt-0">
      <section aria-labelledby="your-money" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <h2 id="your-money" className="font-headline text-xl font-semibold text-text">Your money</h2>
          <AddAccounts />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total label="You have" value={formatAmount(net + dues)} tone="text-green" />
          <Total label="Card dues" value={formatAmount(dues)} tone={dues ? 'text-red' : 'text-text'} />
          <Total className="col-span-2 sm:col-span-1" label="Net balance" value={formatAmount(net)} tone={net < 0 ? 'text-red' : 'text-text'} />
        </div>
      </section>

      {sections.map((s) => (
        // No box around a section: each account's own border is the only one
        <section key={s.type}>
          <h2 className="flex justify-between gap-3 px-1 pb-2.5 pt-2 font-headline text-lg font-semibold text-text">
            <span>{s.heading}</span>
            <span className="whitespace-nowrap">{formatAmount(s.total)}</span>
          </h2>
          {cards(s.list)}
        </section>
      ))}

      {inactive.length > 0 && (
        <details>
          <summary className="cursor-pointer px-1 py-2 font-bold text-text2">
            {`Inactive (${inactive.length}) · ${formatAmount(inactive.reduce((t, a) => t + Number(a.balance || 0), 0))}`}
          </summary>
          <div className="pt-1">{cards(inactive)}</div>
        </details>
      )}

      {viewing && (
        <AccountPanel
          key={`${viewing.id}-${panel.action || ''}`}
          account={viewing}
          accounts={open}
          initialAction={panel.action}
          onClose={() => setPanel(null)}
          onEdit={from(setEditing)}
          onDelete={from(setDeleting)}
          onSetDefault={() => makeDefault(viewing)}
          onToggleActive={() => toggleActive(viewing)}
        />
      )}
      {editing && <AddAccounts editAccount={editing} onEditClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog
          account={deleting}
          formatAmount={formatAmount}
          onClose={() => setDeleting(null)}
          busy={removing}
          onConfirm={remove}
        />
      )}
    </div>
  );
}
