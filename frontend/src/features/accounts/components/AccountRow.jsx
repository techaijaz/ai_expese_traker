import dayjs from 'dayjs';
import { useRef } from 'react';
import { MoreHorizontal, Star } from 'lucide-react';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';
import { cardBackground } from '../accountColour';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

// What each type is called
const FACES = {
  CASH: 'Cash in hand',
  BANK: 'Bank',
  CREDIT_CARD: 'Credit card',
  WALLET: 'Wallet',
  INVESTMENT: 'Investment',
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

const ACT = 'h-9 shrink-0 rounded-xl px-2.5 text-sm font-bold text-text hover:bg-bg3';
const ITEM = 'cursor-pointer rounded-lg px-3 py-2 font-semibold focus:bg-bg3 focus:text-text';

/** One account drawn as a card, with its own buttons joined under it inside the one border. */
export default function AccountRow({ account, onOpen, onAction, onEdit, onDelete, onSetDefault, onToggleActive }) {
  const { formatAmount } = useFormat();
  const more = useRef(null);
  // The menu always opens under the card; near the bottom of the screen the page moves up to make room
  const showMenu = (open) => {
    if (open && window.innerHeight - more.current.getBoundingClientRect().bottom < 200) more.current.scrollIntoView({ block: 'center' });
  };
  const typeName = FACES[account.type] || FACES.WALLET;
  const balance = Number(account.balance || 0);
  const owed = owedOn(account);
  const limit = Number(account.creditLimit || 0);
  const isCard = account.type === 'CREDIT_CARD';
  const isInvestment = account.type === 'INVESTMENT';
  const invested = Number(account.investedAmount || 0);
  const gain = balance - invested;
  const { isActive, kind, label, fixLabel, canBeDefault, canRemove } = actionsFor(account);

  return (
    <div role="group" aria-label={nameOf(account)} className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-border bg-bg2">
      <button
        type="button"
        onClick={onOpen}
        style={{ background: cardBackground(account.name) }}
        className={cn('flex min-h-[160px] flex-1 flex-col p-4 text-left text-white', !isActive && 'grayscale')}
      >
        <span className="flex w-full items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="block truncate text-base font-bold">{nameOf(account)}</span>
            <span className="block text-xs text-white/80">{typeName}</span>
          </span>
          {Number(account.isDefault) === 1 && <span className="shrink-0 rounded-[999px] bg-white/20 px-2.5 py-0.5 text-xs font-bold"><Star size={12} aria-hidden="true" className="mr-1 inline -translate-y-px fill-current" />Default</span>}
        </span>
        <span className="mb-2 mt-auto flex min-h-[28px] items-center gap-3 pt-3">
          {NEEDS_DIGITS.includes(account.type) && <span aria-hidden="true" className="relative h-6 w-8 rounded-[5px] bg-[#E3B54A] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.18)] after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-black/20 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-black/20" />}
          {account.accountNumber && <span className="font-mono text-sm font-semibold tracking-[0.14em]">{`•••• ${account.accountNumber}`}</span>}
          {missingDigits(account) && <span className="rounded-[999px] bg-white px-2 py-0.5 text-xs font-bold text-amber-700">Add last 4 digits</span>}
        </span>
        <span className="flex w-full flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <span className="min-w-0">
            <span className="block text-xs text-white/80">{owed ? 'Due' : isInvestment ? 'Value now' : 'Balance'}</span>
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

      <div className="flex items-center gap-1 p-1.5">
        {isActive ? (
          <>
            <Button type="button" variant="ghost" onClick={() => onAction(kind)} className={cn(ACT, 'text-accent hover:text-accent')}>{label}</Button>
            <Button type="button" variant="ghost" onClick={() => onAction('fix')} className={ACT}>{fixLabel}</Button>
            {canRemove && <Button type="button" variant="ghost" onClick={onEdit} className={cn(ACT, 'ml-auto')}>Edit</Button>}
            {/* Not modal, so a dialog opened from here does not leave the page unclickable */}
            <DropdownMenu modal={false} onOpenChange={showMenu}>
              <DropdownMenuTrigger asChild>
                <Button ref={more} type="button" variant="ghost" aria-label="More" className={cn(ACT, 'w-9 px-0', !canRemove && 'ml-auto')}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="end" sideOffset={6} avoidCollisions={false} className="min-w-[180px] rounded-xl border-border bg-bg2 p-1.5 text-text">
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
            {canRemove && <Button type="button" variant="ghost" onClick={onToggleActive} className={ACT}>Set active</Button>}
            <Button type="button" variant="ghost" onClick={onEdit} className={ACT}>Edit</Button>
            {canRemove && <Button type="button" variant="ghost" onClick={onDelete} className={cn(ACT, 'ml-auto text-red hover:text-red')}>Delete</Button>}
          </>
        )}
      </div>
    </div>
  );
}
