import { cn } from '@/utils/utils';


/** One line in a split list: icon tile, title and subtitle on the left, an amount and a caption on the right. `action` sits beside it. */
export default function SplitRow({ icon, title, sub, amount, caption, tone = 'text-text', onOpen, action }) {
  const body = (
    <>
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[15px] bg-bg3 font-headline text-lg font-bold text-text sm:h-12 sm:w-12">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold text-text">{title}</span>
        {sub && <span className="block truncate text-[13px] text-text3 sm:text-sm">{sub}</span>}
      </span>
      {(amount || caption) && (
        <span className="shrink-0 text-right">
          {amount && <span className={cn('block font-headline text-base font-bold sm:text-lg', tone)}>{amount}</span>}
          {caption && <span className="block text-xs font-semibold text-text3 sm:text-[13px]">{caption}</span>}
        </span>
      )}
    </>
  );
  const shape = 'flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-1.5 py-2.5 text-left sm:px-2';

  return (
    <div className="flex flex-wrap items-center gap-x-2 border-t border-border">
      {onOpen ? (
        <button type="button" onClick={onOpen} className={cn(shape, 'hover:bg-bg3')}>
          {body}
        </button>
      ) : (
        <div className={shape}>{body}</div>
      )}
      {/* Under the row on a phone, beside it on a wider screen */}
      {action && <div className="flex w-full gap-2 pb-2.5 pl-[60px] sm:w-auto sm:pb-0 sm:pl-0">{action}</div>}
    </div>
  );
}
