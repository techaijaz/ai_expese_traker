import dayjs from 'dayjs';
import { MoreHorizontal } from 'lucide-react';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

// What each type is called and the colour of its card
const FACES = {
  CASH: ['Cash in hand', 'from-emerald-800 to-emerald-600'],
  BANK: ['Bank', 'from-blue-800 to-blue-500'],
  CREDIT_CARD: ['Credit card', 'from-gray-900 to-gray-600'],
  WALLET: ['Wallet', 'from-violet-800 to-violet-500'],
  INVESTMENT: ['Investment', 'from-orange-800 to-amber-600'],
};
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

/** What can be done with an account: the same rules for its card and its panel. */
export const actionsFor = (account) => {
  const isActive = Number(account.isActive) === 1;
  const isCard = account.type === 'CREDIT_CARD';
  const isInvestment = account.type === 'INVESTMENT';
  const [kind, label] = isCard ? ['pay', 'Pay bill'] : isInvestment ? ['add', 'Add money'] : ['transfer', 'Transfer'];
  return {
    isActive,
    kind,
    label,
    fixLabel: isInvestment ? 'Update value' : 'Correct balance',
    canBeDefault: isActive && Number(account.isDefault) !== 1 && !isInvestment && (!isCard || account.creditCardType === 'RUPAY'),
    canRemove: account.type !== 'CASH',
  };
};

// Four buttons have to share one line of a 270px box
const ACT = 'h-9 rounded-[999px] px-2 text-xs font-bold';
const QUIET = cn(ACT, 'flex-auto border-border bg-bg2 text-text');
const ITEM = 'cursor-pointer rounded-lg px-3 py-2 font-semibold focus:bg-bg3 focus:text-text';

/** One account drawn as a card, boxed together with its own buttons. */
export default function AccountRow({ account, onOpen, onAction, onEdit, onDelete, onSetDefault, onToggleActive }) {
  const { formatAmount } = useFormat();
  const [typeName, colours] = FACES[account.type] || FACES.WALLET;
  const balance = Number(account.balance || 0);
  const owed = owedOn(account);
  const limit = Number(account.creditLimit || 0);
  const isCard = account.type === 'CREDIT_CARD';
  const isInvestment = account.type === 'INVESTMENT';
  const invested = Number(account.investedAmount || 0);
  const gain = balance - invested;
  const { isActive, kind, label, fixLabel, canBeDefault, canRemove } = actionsFor(account);

  return (
    <div role="group" aria-label={nameOf(account)} className="flex min-w-0 flex-col gap-2 rounded-[22px] border-2 border-border bg-bg3 p-2">
      <button
        type="button"
        onClick={onOpen}
        className={cn('flex min-h-[170px] flex-1 flex-col rounded-2xl bg-gradient-to-br p-4 text-left text-white', colours, !isActive && 'grayscale')}
      >
        <span className="flex w-full items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="block truncate text-base font-bold">{nameOf(account)}</span>
            <span className="block text-[11px] uppercase tracking-wider text-white/80">{typeName}</span>
          </span>
          {Number(account.isDefault) === 1 && <span className="shrink-0 rounded-[999px] bg-white/20 px-2.5 py-0.5 text-xs font-bold">★ Default</span>}
        </span>
        <span className="mb-2 mt-auto flex min-h-[28px] items-center gap-3 pt-3">
          {NEEDS_DIGITS.includes(account.type) && <span aria-hidden="true" className="h-6 w-8 rounded-[5px] bg-gradient-to-br from-amber-200 to-amber-500" />}
          {account.accountNumber && <span className="font-mono text-sm font-semibold tracking-[0.14em]">{`•••• ${account.accountNumber}`}</span>}
          {missingDigits(account) && <span className="rounded-[999px] bg-white px-2 py-0.5 text-xs font-bold text-amber-700">Add last 4 digits</span>}
        </span>
        <span className="flex w-full flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <span className="min-w-0">
            <span className="block text-[11px] text-white/80">{owed ? 'Due' : isInvestment ? 'Value now' : 'Balance'}</span>
            <span className="block break-all font-headline text-2xl font-bold">{formatAmount(owed || balance)}</span>
          </span>
          {isCard && (
            <span className="ml-auto text-right text-xs text-white/90">
              <span className="block">{owed && account.dueDay ? `Pay by ${nextDueDate(account.dueDay)}` : owed ? '' : 'Nothing due'}</span>
              {limit > 0 && <span className="block">{`${formatAmount(Math.max(0, limit - owed))} left`}</span>}
            </span>
          )}
          {isInvestment && (
            <span className="ml-auto text-right text-xs text-white/90">
              <span className="block">{`Invested ${formatAmount(invested)}`}</span>
              <span className="block font-bold">{`${gain < 0 ? '' : '+'}${formatAmount(gain)}`}</span>
            </span>
          )}
        </span>
        {isCard && limit > 0 && (
          <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-[999px] bg-white/25">
            <span className="block h-full bg-white" style={{ width: `${Math.min(100, (owed / limit) * 100)}%` }} />
          </span>
        )}
      </button>

      <div className="flex gap-1">
        {isActive ? (
          <>
            <Button type="button" onClick={() => onAction(kind)} className={cn(ACT, 'flex-auto bg-gradient-to-r from-accent to-accent2 text-white')}>{label}</Button>
            <Button type="button" variant="outline" onClick={() => onAction('fix')} className={QUIET}>{fixLabel}</Button>
            {canRemove && <Button type="button" variant="outline" onClick={onEdit} className={QUIET}>Edit</Button>}
            {/* Not modal, so a dialog opened from here does not leave the page unclickable */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" aria-label="More" className={cn(ACT, 'w-8 shrink-0 border-border bg-bg2 px-0 text-text')}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[180px] rounded-xl border-border bg-bg2 p-1.5 text-text">
                <DropdownMenuItem className={ITEM} onSelect={onOpen}>Details and entries</DropdownMenuItem>
                {!canRemove && <DropdownMenuItem className={ITEM} onSelect={onEdit}>Edit</DropdownMenuItem>}
                {canBeDefault && <DropdownMenuItem className={ITEM} onSelect={onSetDefault}>Set as default</DropdownMenuItem>}
                {canRemove && <DropdownMenuItem className={ITEM} onSelect={onToggleActive}>Set inactive</DropdownMenuItem>}
                {canRemove && <DropdownMenuItem className={cn(ITEM, 'text-red focus:text-red')} onSelect={onDelete}>Delete</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : (
          <>
            {canRemove && <Button type="button" variant="outline" onClick={onToggleActive} className={QUIET}>Set active</Button>}
            <Button type="button" variant="outline" onClick={onEdit} className={QUIET}>Edit</Button>
            {canRemove && <Button type="button" variant="outline" onClick={onDelete} className={cn(QUIET, 'text-red')}>Delete</Button>}
          </>
        )}
      </div>
    </div>
  );
}
