import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/utils/utils';

export const PAGE_SIZE = 4;

export function SettingsCard({ title, action, className, children, ...props }) {
  return (
    <section className={cn(CARD, 'flex flex-col', className)} {...props}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
          <h2 className="font-headline text-lg font-semibold text-text">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A name on the left and its control on the right. Rows share a card's spare height. */
export function SettingRow({ label, hint, className, children }) {
  return (
    <div className={cn('flex flex-auto flex-wrap items-center gap-3 border-t border-border py-3 first-of-type:border-t-0', className)}>
      <div className="min-w-[104px] flex-1">
        <div className="text-sm font-bold text-text">{label}</div>
        {hint && <div className="text-xs text-text3">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-[999px] bg-bg3 p-1">
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'rounded-[999px] px-3.5 py-1.5 text-[13px] font-semibold transition-colors',
            value === key ? 'bg-accent text-white' : 'text-text2 hover:text-text',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * A list that never grows: search box, optional tabs, and a fixed number of rows per page.
 * `items` need `id` and `name`; `extra` draws what sits between the name and the buttons.
 */
export function PagedList({ items, tabs, tab, onTab, searchLabel, emptyText, mark, extra, onEdit, onDelete }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const wanted = query.trim().toLowerCase();
  const found = items.filter((item) => item.name.toLowerCase().includes(wanted));
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1); // a delete can empty the last page
  const shown = found.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 py-2">
        <Segmented
          value={tab}
          options={tabs}
          onChange={(key) => {
            setPage(0);
            onTab(key);
          }}
        />
        <Input
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={query}
          onChange={(e) => {
            setPage(0);
            setQuery(e.target.value);
          }}
          className="h-10 min-w-[130px] flex-1 rounded-[999px] bg-bg3"
        />
      </div>

      <div className="flex-1">
        {shown.length === 0 && (
          <p className="py-6 text-center text-xs text-text3">{wanted ? 'Nothing matches that search.' : emptyText}</p>
        )}
        {shown.map((item) => (
          <div key={item.id} className="flex items-center gap-3 border-t border-border py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg3 font-headline font-bold text-accent">
              {mark(item)}
            </div>
            <div className="min-w-0 flex-1 truncate text-sm font-bold text-text">{item.name}</div>
            {extra?.(item)}
            <div className="flex shrink-0 gap-1">
              <Button variant="secondary" size="icon" className="h-9 w-9 rounded-[10px]" aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon" className="h-9 w-9 rounded-[10px]" aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2">
        <span className="mr-auto text-xs text-text3">
          {found.length ? `${current * PAGE_SIZE + 1}–${current * PAGE_SIZE + shown.length} of ${found.length}` : '0 found'}
        </span>
        <Button variant="secondary" size="icon" className="h-9 w-9 rounded-[10px]" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="icon" className="h-9 w-9 rounded-[10px]" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </>
  );
}
