import SidePanel from './SidePanel';
import { Button } from '@/components/ui/button';
import { readEntry } from '@/features/transactions/entry';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';

/** Everything recorded about one entry, and what can be done with it. */
export default function TransactionDetail({ transaction: t, onClose, onEdit, onDelete }) {
  const { formatAmount, formatDate } = useFormat();
  if (!t) return null;

  const entry = readEntry(t);
  const isEmi = entry.type === 'repayment' && entry.title.startsWith('EMI Payment - ');
  // The server refuses to edit these too; the button is only hidden so nobody presses it for nothing
  const locked = isEmi || (entry.type === 'repayment' && entry.title.startsWith('Prepayment - '));
  const lines = [
    ['Date', formatDate(t.date)],
    [t.targetAccountId?.name ? 'From → To' : 'Account', entry.route],
    ['Category', t.categoryId?.name],
    ['Person', t.partyId?.name],
    ['Status', Number(t.pendingStatus) === 1 && 'Pending'],
    ['Notes', t.notes],
    ['Tags', t.tags?.join(', ')],
  ].filter(([, value]) => value);

  return (
    <SidePanel open onClose={onClose} title={entry.label}>
      <div>
        <div className={cn('font-headline text-3xl font-bold', entry.tone)}>
          {entry.sign}
          {formatAmount(t.amount)}
        </div>
        <p className="font-bold text-text">{entry.title}</p>
      </div>

      <dl>
        {lines.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-4 border-t border-border py-2.5 text-sm">
            <dt className="text-text3">{name}</dt>
            <dd className="min-w-0 break-words text-right font-semibold text-text">{value}</dd>
          </div>
        ))}
      </dl>

      {t.accountDeleted ? (
        <p className="text-sm text-text3">This account was deleted, so this entry stays as it is and cannot be changed.</p>
      ) : (
        <div className="flex gap-3">
          {!locked && (
            <Button onClick={() => onEdit(t)} className="h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 font-bold text-white">
              Edit
            </Button>
          )}
          <Button variant="outline" onClick={() => onDelete(t)} className="h-11 flex-1 rounded-[999px] border-red bg-transparent font-bold text-red">
            Delete
          </Button>
        </div>
      )}
      {isEmi && !t.accountDeleted && <p className="text-sm text-text3">A loan EMI cannot be edited. Delete it to make the instalment due again, then pay it again.</p>}
      {locked && !isEmi && !t.accountDeleted && <p className="text-sm text-text3">A loan prepayment cannot be edited.</p>}
    </SidePanel>
  );
}
