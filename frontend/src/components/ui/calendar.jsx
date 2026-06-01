import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker } from 'react-day-picker';

import { cn } from '@/utils/utils';
import { buttonVariants } from '@/components/ui/button';

function Calendar({ className, classNames, showOutsideDays = true, footer, ...props }) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('p-3 bg-[var(--bg3)]', className)}
      classNames={{
        months: 'flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0',
        month: 'space-y-4',
        caption: 'flex justify-center pt-1 relative items-center',
        caption_label: 'text-sm font-semibold text-[var(--text)]',
        nav: 'space-x-1 flex items-center',
        nav_button: cn(
          buttonVariants({ variant: 'outline' }),
          'h-7 w-7 bg-transparent p-0 opacity-70 hover:opacity-100 border-[var(--border2)] text-[var(--text2)]',
        ),
        nav_button_previous: 'absolute left-1',
        nav_button_next: 'absolute right-1',
        table: 'w-full border-collapse space-y-1',
        head_row: 'flex',
        head_cell:
          'text-[var(--text3)] rounded-md w-8 font-semibold text-[0.75rem] uppercase',
        row: 'flex w-full mt-2',
        cell: cn(
          'relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-[var(--accent-glow)] [&:has([aria-selected].day-outside)]:bg-[var(--bg4)] [&:has([aria-selected].day-range-end)]:rounded-r-md',
          props.mode === 'range'
            ? '[&:has(>.day-range-end)]:rounded-r-md [&:has(>.day-range-start)]:rounded-l-md first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md'
            : '[&:has([aria-selected])]:rounded-md',
        ),
        day: cn(
          buttonVariants({ variant: 'ghost' }),
          'h-8 w-8 p-0 font-normal aria-selected:opacity-100 text-[var(--text2)] hover:bg-[var(--bg4)] hover:text-[var(--text)]',
        ),
        day_range_start: 'day-range-start',
        day_range_end: 'day-range-end',
        day_selected:
          'bg-[var(--accent)] text-white hover:bg-[var(--accent)] hover:text-white focus:bg-[var(--accent)] focus:text-white',
        day_today: 'bg-[var(--bg4)] text-[var(--accent)] font-bold',
        day_outside:
          'day-outside text-[var(--text3)] opacity-50 aria-selected:bg-[var(--bg4)] aria-selected:text-[var(--text3)]',
        day_disabled: 'text-[var(--text3)] opacity-50',
        day_range_middle:
          'aria-selected:bg-[var(--bg4)] aria-selected:text-[var(--text)]',
        day_hidden: 'invisible',
        ...classNames,
      }}
      components={{
        IconLeft: ({ className, ...props }) => (
          <ChevronLeft className={cn('h-4 w-4', className)} {...props} />
        ),
        IconRight: ({ className, ...props }) => (
          <ChevronRight className={cn('h-4 w-4', className)} {...props} />
        ),
      }}
      {...props}
      footer={
        <div className="flex flex-col gap-2">
          <div className="pt-2 mt-2 border-t border-[var(--border2)]">
            <button
              type="button"
              className={cn(
                buttonVariants({ variant: 'ghost' }),
                "w-full h-8 text-[11px] uppercase tracking-widest font-black text-[var(--accent)] hover:bg-[var(--accent-glow)]"
              )}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const today = new Date();
                if (props.mode === 'range') {
                  props.onSelect?.({ from: today, to: today });
                } else if (props.mode === 'multiple') {
                  props.onSelect?.([today]);
                } else {
                  props.onSelect?.(today);
                }
              }}
            >
              Today
            </button>
          </div>
          {footer}
        </div>
      }
    />
  );
}
Calendar.displayName = 'Calendar';

export { Calendar };
