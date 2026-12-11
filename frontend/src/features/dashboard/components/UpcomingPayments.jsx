import dayjs from 'dayjs';
import useFormat from '@/hooks/useFormat';
import { Empty, Row } from './Panel';

const SHOWN = 4;

const whenText = (days) => {
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `in ${days} days`;
};

const toneOf = (days) => {
  if (days < 0) return ['bg-[var(--red-bg)] text-[var(--red)]', 'text-[var(--red)]'];
  if (days <= 7) return ['bg-accent-glow text-accent', 'text-accent'];
  return ['bg-bg3 text-text2', 'text-text3'];
};

export default function UpcomingPayments({ payments, onPay }) {
  const { formatAmount } = useFormat();
  if (payments.length === 0) return <Empty>Nothing due in the next 30 days.</Empty>;

  const today = dayjs().startOf('day');

  return (
    <div className="mt-3">
      {payments.slice(0, SHOWN).map((p) => {
        const days = dayjs(p.dueDate).diff(today, 'day');
        const [tile, words] = toneOf(days);
        return (
          <Row
            key={`${p.kind}-${p.id}-${p.dueDate}`}
            title={p.title}
            tone={tile}
            mark={
              <>
                <span className="text-xl leading-none">{dayjs(p.dueDate).format('DD')}</span>
                <span className="text-[10px] uppercase">{dayjs(p.dueDate).format('MMM')}</span>
              </>
            }
            right={
              <button type="button" onClick={() => onPay(p)} aria-label={`Mark ${p.title} paid`} className="min-h-11 shrink-0 rounded-[999px] bg-text px-3.5 text-[13px] font-bold text-bg2">
                Mark paid
              </button>
            }
          >
            <div className="font-headline text-[17px] font-bold text-text">{formatAmount(p.amount)}</div>
            <div className={`text-xs font-bold ${words}`}>{whenText(days)}</div>
          </Row>
        );
      })}
      {payments.length > SHOWN && <p className="pt-2 text-xs text-text3">{`${payments.length - SHOWN} more due later`}</p>}
    </div>
  );
}
