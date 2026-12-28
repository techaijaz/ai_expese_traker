import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { readEntry } from '@/features/transactions/entry';
import { saveFilters } from '@/features/transactions/state/transactionSlice';
import useFormat from '@/hooks/useFormat';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { BalanceForm, MoveForm } from './AccountActionForm';
import { actionsFor, missingDigits, nameOf, owedOn } from './AccountRow';

const PILL = 'h-11 rounded-[999px] border border-border text-sm font-semibold text-text hover:bg-bg3';

function RecentEntries({ account }) {
  const { formatAmount } = useFormat();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [rows, setRows] = useState();

  // The balance moves whenever an entry does, so it says when to fetch again
  useEffect(() => {
    api
      .get('/transactions', { accountId: account.id, limit: 5 })
      .then((res) => setRows(res?.data?.transactions || []))
      .catch(() => setRows(null));
  }, [account.id, account.balance]);

  const seeAll = () => {
    // dateRange is there but empty, which the page reads as all time
    dispatch(saveFilters({ search: '', category: 'all', account: account.id, type: 'all', party: 'all', page: 1, dateRange: undefined }));
    navigate('/transactions');
  };

  return (
    <div>
      <h3 className="font-headline text-base font-semibold text-text">Recent entries</h3>
      {rows === undefined && <div className="mt-2 h-16 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
      {rows === null && <p className="py-3 text-sm text-text3">Could not load the entries.</p>}
      {rows?.length === 0 && <p className="py-3 text-sm text-text3">No entries yet.</p>}
      {rows?.map((t) => {
        const entry = readEntry(t);
        // A transfer reads from the side of the account being looked at
        const sign = entry.type !== 'transfer' ? entry.sign : t.targetAccountId?.publicId === account.id ? '+' : '-';
        return (
          <div key={t.id || t.publicId} className="flex items-start justify-between gap-3 border-t border-border py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-text">{entry.title}</div>
              <div className="text-[13px] text-text3">{dayjs(t.date).format('D MMM YYYY')}</div>
            </div>
            <div className={cn('shrink-0 font-headline font-bold', sign === '+' ? 'text-green' : 'text-red')}>{`${sign}${formatAmount(t.amount)}`}</div>
          </div>
        );
      })}
      {rows?.length > 0 && (
        <button type="button" onClick={seeAll} className={cn(PILL, 'mt-2 w-full')}>See all in Transactions</button>
      )}
    </div>
  );
}

/** One account: what it holds, what can be done with it and what happened lately. */
export default function AccountPanel({ account, accounts, initialAction, onClose, onEdit, onDelete, onSetDefault, onToggleActive }) {
  const { formatAmount } = useFormat();
  const [action, setAction] = useState(initialAction || null);

  const isInvestment = account.type === 'INVESTMENT';
  const owed = owedOn(account);
  const { isActive, kind, label, fixLabel, canBeDefault, canRemove } = actionsFor(account);
  // Opened from a button on the card, the panel has no details behind it to go back to
  const back = initialAction ? onClose : () => setAction(null);

  const titles = { pay: `Pay ${account.name}`, transfer: `Transfer from ${nameOf(account)}`, add: 'Add money', fix: fixLabel };

  return (
    <SidePanel open center onClose={onClose} title={titles[action] || nameOf(account)}>
      {action === 'fix' && <BalanceForm account={account} onDone={back} />}
      {action && action !== 'fix' && <MoveForm kind={action} account={account} accounts={accounts} onDone={back} />}
      {!action && (
        <>
          <div>
            <div className={cn('font-headline text-3xl font-bold', owed ? 'text-red' : 'text-text')}>
              {owed ? `${formatAmount(owed)} due` : formatAmount(account.balance)}
            </div>
            {!isActive && <p className="text-sm text-text3">Inactive. Not offered for new entries.</p>}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {isActive && (
              <>
                <Button onClick={() => setAction(kind)} className="h-11 rounded-[999px] bg-accent active:brightness-90 active:scale-[0.98] font-bold text-white">
                  {label}
                </Button>
                <button type="button" onClick={() => setAction('fix')} className={PILL}>
                  {fixLabel}
                </button>
              </>
            )}
            <button type="button" onClick={onEdit} className={PILL}>Edit</button>
          </div>

          {missingDigits(account) && (
            <button type="button" onClick={onEdit} className="rounded-xl border border-dashed border-current px-3 py-2 text-left text-sm text-amber">
              Add last 4 digits so SMS can find this account
            </button>
          )}

          <RecentEntries account={account} />

          <div className="grid gap-2">
            {canBeDefault && <button type="button" onClick={onSetDefault} className={PILL}>Set as default</button>}
            {canRemove && (
              <>
                <button type="button" onClick={onToggleActive} className={PILL}>{isActive ? 'Set inactive' : 'Set active'}</button>
                <button type="button" onClick={onDelete} className="h-11 rounded-[999px] border border-red text-sm font-bold text-red">Delete</button>
              </>
            )}
          </div>
        </>
      )}
    </SidePanel>
  );
}
