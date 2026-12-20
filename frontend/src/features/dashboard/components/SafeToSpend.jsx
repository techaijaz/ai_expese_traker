import useFormat from '@/hooks/useFormat';
import { safeToSpend } from '@/utils/dashboardMath';

/** What the banks hold after card dues and bills; what people owe you is not part of it. */
export default function SafeToSpend({ accounts, upcoming }) {
  const { formatAmount } = useFormat();
  const { safe, perDay, daysLeft } = safeToSpend(accounts, upcoming);

  return (
    <div className="mt-2">
      <div className={`font-headline text-3xl font-extrabold ${safe < 0 ? 'text-[var(--amber)]' : 'text-text'}`}>{`${safe < 0 ? '− ' : ''}${formatAmount(Math.abs(safe))}`}</div>
      {safe > 0 && <p className="text-sm font-semibold text-text">{`${formatAmount(perDay)} a day for the next ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}</p>}
      <p className="mt-2 text-[13px] text-text2">Money in banks, less all card dues and bills still to pay. Money people owe you is not counted here.</p>
    </div>
  );
}
