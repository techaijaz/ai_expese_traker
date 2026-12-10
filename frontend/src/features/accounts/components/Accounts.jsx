import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import {
  getAccounts,
  updateAccount,
  removeAccount,
} from '@/features/accounts/state/accountSlice';
import AddAccounts from './AddAccounts';
import useFormat from '@/hooks/useFormat';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Play, Pause, Star, Edit, Trash2, MoreVertical } from 'lucide-react';

const SECTIONS = [
  ['BANK', 'Bank accounts', 'Banks'],
  ['CREDIT_CARD', 'Credit cards', 'Card dues'],
  ['CASH', 'Cash', 'Cash'],
  ['WALLET', 'Wallets', 'Wallets'],
  ['INVESTMENT', 'Investments', 'Investments'],
];
const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD'];
const MENU_ITEM = 'gap-2.5 px-3 py-2 text-[13px] cursor-pointer focus:bg-bg3 data-[disabled]:opacity-50';

const nextDueDate = (day) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let due = new Date(today.getFullYear(), today.getMonth(), day);
  if (due < today) due = new Date(today.getFullYear(), today.getMonth() + 1, day);
  return due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

function AccountMenu({ account, onSetDefault, onToggleActive, onEdit, onDelete }) {
  const isCash = account.type === 'CASH';
  const isActive = Number(account.isActive) === 1;
  const isDefault = Number(account.isDefault) === 1;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Options for ${account.name}`} className="p-1 -mr-1 rounded-md hover:bg-bg3">
        <MoreVertical className="w-4 h-4 text-text2" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[200px] bg-bg2 border-border text-text">
        <DropdownMenuItem onClick={onEdit} className={MENU_ITEM}>
          <Edit className="w-3.5 h-3.5" /> Edit
        </DropdownMenuItem>
        {account.type !== 'INVESTMENT' && (
          <DropdownMenuItem
            disabled={isDefault || !isActive || (account.type === 'CREDIT_CARD' && account.creditCardType !== 'RUPAY')}
            onClick={onSetDefault}
            className={MENU_ITEM}
          >
            <Star className="w-3.5 h-3.5" /> {isDefault ? 'Default account' : 'Set as default'}
          </DropdownMenuItem>
        )}
        {!isCash && (
          <>
            <DropdownMenuItem onClick={onToggleActive} className={MENU_ITEM}>
              {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isActive ? 'Set inactive' : 'Set active'}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem onClick={onDelete} className={`${MENU_ITEM} text-[var(--red)] focus:text-[var(--red)]`}>
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountCard({ account, formatAmount, onEdit, ...menu }) {
  const balance = Number(account.balance || 0);
  const isCard = account.type === 'CREDIT_CARD';
  const isActive = Number(account.isActive) === 1;
  const owed = isCard ? Math.max(0, -balance) : 0;
  const limit = Number(account.creditLimit || 0);
  const about = [
    account.accountNumber && `••${account.accountNumber}`,
    Number(account.isDefault) === 1 && 'default',
  ].filter(Boolean).join(', ');
  const noDigits = NEEDS_DIGITS.includes(account.type) && !/^\d{4}$/.test(account.accountNumber || '');

  return (
    <div className={`flex flex-col gap-1.5 bg-bg2 border border-border rounded-2xl p-4 ${isActive ? '' : 'opacity-60'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-text truncate">
          {account.type === 'CASH' ? 'Cash' : account.name}
        </span>
        <AccountMenu account={account} onEdit={onEdit} {...menu} />
      </div>
      {about && <div className="text-xs text-text3">{about}</div>}
      {!isActive && <div className="text-xs text-text2">Inactive. Not offered for new entries.</div>}

      <div className={`text-[22px] font-bold font-mono mt-1 ${owed ? 'text-[var(--red)]' : 'text-text'}`}>
        {owed ? `${formatAmount(owed)} due` : formatAmount(balance)}
      </div>

      {isCard && limit > 0 && (
        <>
          <div className="h-1.5 rounded-full bg-bg3 overflow-hidden">
            <div className="h-full bg-accent" style={{ width: `${Math.min(100, (owed / limit) * 100)}%` }} />
          </div>
          <div className="text-xs text-text3">
            <span>{`${formatAmount(Math.max(0, limit - owed))} of ${formatAmount(limit)} left.`}</span>
            {owed > 0 && account.dueDay ? <span> Pay by {nextDueDate(account.dueDay)}.</span> : null}
          </div>
        </>
      )}

      {account.type === 'INVESTMENT' && (
        <div className="text-xs text-text3">Invested {formatAmount(account.investedAmount || 0)}</div>
      )}

      {noDigits && (
        <button
          type="button"
          onClick={onEdit}
          className="mt-1.5 text-left text-xs text-[var(--amber)] border border-dashed border-current rounded-lg px-2.5 py-1.5"
        >
          Add last 4 digits so SMS can find this account
        </button>
      )}
    </div>
  );
}

function DeleteDialog({ account, formatAmount, onClose, onConfirm }) {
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
      <DialogContent className="max-w-[420px] bg-bg2 border-border rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-text">Delete {account.name}?</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1.5 text-[13px] text-text2">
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
        <label htmlFor="delete-confirm" className="block text-xs text-text2">Type DELETE to confirm</label>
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

export default function Accounts() {
  const dispatch = useDispatch();
  const { accounts = [] } = useSelector((state) => state.accounts);
  const { formatAmount } = useFormat();
  const [loading, setLoading] = useState(false);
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
    if (editing || deleting) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [editing, deleting]);

  const patch = async (account, changes, done) => {
    try {
      const res = await api.patch(`/accounts/${account.id}`, changes);
      dispatch(updateAccount(res?.data));
      toast.success(done);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not update the account');
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/accounts/${deleting.id}`);
      dispatch(removeAccount(deleting.id));
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not delete the account');
    }
  };

  const open = accounts.filter((a) => !a.isDeleted);
  const sum = (list) => list.reduce((total, a) => total + Number(a.balance || 0), 0);
  const sections = SECTIONS.map(([type, heading, stat]) => {
    const list = open.filter((a) => a.type === type);
    // Card balances are negative when money is owed.
    return { type, heading, stat, list, total: type === 'CREDIT_CARD' ? -sum(list) : sum(list) };
  }).filter((s) => s.list.length > 0);
  const net = sum(open);

  if (loading && open.length === 0) {
    return (
      <div className="page-body pt-0 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-bg2 border border-border animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="page-body pt-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-bg2 border border-border rounded-2xl p-5">
        <div>
          <div className="text-xs text-text3">Net balance</div>
          <div className={`text-3xl font-bold font-mono ${net < 0 ? 'text-[var(--red)]' : 'text-text'}`}>
            {formatAmount(net)}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 mt-1.5 text-[13px] text-text2">
            {sections.map((s) => (
              <span key={s.type}>
                {s.stat} <b className="text-text">{formatAmount(s.total)}</b>
              </span>
            ))}
          </div>
        </div>
        <AddAccounts />
      </div>

      {sections.map((s) => (
        <section key={s.type}>
          <h2 className="text-sm font-semibold text-text2 mb-2.5">{s.heading}</h2>
          <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(250px,1fr))] items-start">
            {s.list.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                formatAmount={formatAmount}
                onEdit={() => setEditing(account)}
                onDelete={() => setDeleting(account)}
                onSetDefault={() => patch(account, { isDefault: 1 }, `${account.name} is now your default account`)}
                onToggleActive={() => {
                  const isActive = Number(account.isActive) === 1 ? 0 : 1;
                  patch(account, { isActive }, `${account.name} is now ${isActive ? 'active' : 'inactive'}`);
                }}
              />
            ))}
          </div>
        </section>
      ))}

      {editing && <AddAccounts editAccount={editing} onEditClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog
          account={deleting}
          formatAmount={formatAmount}
          onClose={() => setDeleting(null)}
          onConfirm={remove}
        />
      )}
    </div>
  );
}
