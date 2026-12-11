import dayjs from 'dayjs';
import { Banknote, CreditCard, Landmark, TrendingUp, Wallet } from 'lucide-react';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';

const ICONS = { CASH: Banknote, BANK: Landmark, CREDIT_CARD: CreditCard, WALLET: Wallet, INVESTMENT: TrendingUp };
export const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD'];

export const nameOf = (account) => (account.type === 'CASH' ? 'Cash' : account.name);
export const owedOn = (account) => (account.type === 'CREDIT_CARD' ? Math.max(0, -Number(account.balance || 0)) : 0);
export const missingDigits = (account) => NEEDS_DIGITS.includes(account.type) && !/^\d{4}$/.test(account.accountNumber || '');

/** The next time that day of the month comes round; the last day where a month is shorter. */
export const nextDueDate = (day) => {
  const today = dayjs().startOf('day');
  const dueIn = (month) => month.date(Math.min(day, month.daysInMonth()));
  const due = dueIn(today.startOf('month'));
  return (due.isBefore(today) ? dueIn(today.startOf('month').add(1, 'month')) : due).format('D MMM');
};

export default function AccountRow({ account, onOpen }) {
  const { formatAmount } = useFormat();
  const Icon = ICONS[account.type] || Wallet;
  const balance = Number(account.balance || 0);
  const owed = owedOn(account);
  const limit = Number(account.creditLimit || 0);
  const isCard = account.type === 'CREDIT_CARD';
  const invested = Number(account.investedAmount || 0);
  const gain = balance - invested;

  const about = [
    account.accountNumber && `••${account.accountNumber}`,
    Number(account.isDefault) === 1 && 'Default',
    isCard && limit > 0 && `${formatAmount(Math.max(0, limit - owed))} left`,
    account.type === 'INVESTMENT' && `Invested ${formatAmount(invested)}`,
  ].filter(Boolean).join(' · ');

  let note = null;
  if (isCard) note = <div className="text-xs text-text3 sm:text-[13px]">{owed && account.dueDay ? `Pay by ${nextDueDate(account.dueDay)}` : owed ? 'Due' : 'Nothing due'}</div>;
  if (account.type === 'INVESTMENT') {
    note = <div className={cn('text-xs font-semibold sm:text-[13px]', gain < 0 ? 'text-red' : 'text-green')}>{`${gain < 0 ? '' : '+'}${formatAmount(gain)}`}</div>;
  }

  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-2xl border-t border-border px-1.5 py-2.5 text-left hover:bg-bg3 sm:px-2">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-bg3 text-text2 sm:h-12 sm:w-12">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold text-text">{nameOf(account)}</span>
        {about && <span className="block text-[13px] text-text3 sm:text-sm">{about}</span>}
        {missingDigits(account) && (
          <span className="mt-0.5 inline-block rounded-[999px] border border-current px-2 text-xs font-bold text-amber">Add last 4 digits</span>
        )}
        {isCard && limit > 0 && (
          <span className="mt-1.5 block h-1.5 max-w-[260px] overflow-hidden rounded-[999px] bg-bg3">
            <span className="block h-full bg-gradient-to-r from-accent to-accent2" style={{ width: `${Math.min(100, (owed / limit) * 100)}%` }} />
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <div className={cn('whitespace-nowrap font-headline text-base font-bold sm:text-lg', owed ? 'text-red' : 'text-text')}>
          {formatAmount(owed || balance)}
        </div>
        {note}
      </span>
    </button>
  );
}
