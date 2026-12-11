import useFormat from '@/hooks/useFormat';
import { Empty, Row } from './Panel';

const MONEY_IN = ['BORROWED', 'REPAY_IN', 'REPAYMENT_IN'];

export default function RecentTransactionsMini({ transactions }) {
  const { formatAmount, formatDate } = useFormat();
  if (transactions.length === 0) return <Empty>No transactions yet.</Empty>;

  return (
    <div className="mt-3">
      {transactions.slice(0, 5).map((txn) => {
        const type = String(txn.type).toLowerCase();
        const isTransfer = type === 'transfer';
        const isIn = type === 'income' || type === 'repayment' || (type === 'debt' && MONEY_IN.includes(txn.debtType));
        const about = [isTransfer ? 'Transfer' : txn.categoryId?.name, txn.accountId?.name, formatDate(txn.date)];
        const color = isTransfer ? 'text-text2' : isIn ? 'text-[var(--green)]' : 'text-text';

        return (
          <Row
            key={txn.publicId}
            title={txn.title}
            mark={<span aria-hidden="true" className="text-[17px] uppercase">{String(txn.title || '?').trim().charAt(0)}</span>}
            tone={isIn && !isTransfer ? 'bg-[var(--green-bg)] text-[var(--green)]' : 'bg-accent-glow text-accent'}
            right={
              <div className={`shrink-0 font-headline text-base font-semibold ${color}`}>
                {isTransfer ? '' : isIn ? '+' : '-'}
                {formatAmount(txn.amount)}
              </div>
            }
          >
            <div className="truncate text-xs text-text3">{about.filter(Boolean).join(', ')}</div>
          </Row>
        );
      })}
    </div>
  );
}
