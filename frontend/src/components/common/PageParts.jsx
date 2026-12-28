import { CARD } from '@/features/dashboard/components/Panel';
import { cn } from '@/utils/utils';

/** The gradient pill for a page's main action. */
export const ADD = 'h-10 shrink-0 rounded-[999px] bg-accent active:brightness-90 active:scale-[0.98] px-4 font-bold text-white';

/** One figure in a page's totals card. */
export function Total({ label, value, tone = 'text-text', className }) {
  return (
    <div className={cn('min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3', className)}>
      <div className="text-sm text-text3">{label}</div>
      <div className={cn('break-words font-headline text-xl font-bold sm:text-2xl', tone)}>{value}</div>
    </div>
  );
}

/** A card holding a list of rows under a heading. */
export function Section({ title, action, className, children }) {
  return (
    <section aria-label={title} className={cn(CARD, 'p-2 sm:p-3', className)}>
      <div className="flex items-center gap-2 px-1.5 pb-2 pt-2 sm:px-2">
        <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  );
}
