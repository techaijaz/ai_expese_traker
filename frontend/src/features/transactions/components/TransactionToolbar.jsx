import { useState } from 'react';
import { X } from 'lucide-react';
import SidePanel from './SidePanel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/utils/utils';

const TYPES = [
  ['all', 'All'],
  ['expense', 'Expense'],
  ['income', 'Income'],
  ['transfer', 'Transfer'],
  ['debt', 'Debt'],
  ['repayment', 'Repayment'],
];

const idOf = (item) => item.publicId || item.id;

/** Search, and the other filters behind one button with what is applied listed below. */
export default function TransactionToolbar({
  search,
  setSearch,
  type,
  setType,
  account,
  setAccount,
  category,
  setCategory,
  party,
  setParty,
  setPage,
  resetFilters,
  accounts,
  categoriesList,
  parties,
}) {
  const [open, setOpen] = useState(false);
  const pick = (set) => (value) => {
    set(value);
    setPage(1);
  };

  const lists = [
    { label: 'Account', value: account, set: setAccount, items: accounts.filter((a) => !a.isDeleted) },
    { label: 'Category', value: category, set: setCategory, items: categoriesList },
    { label: 'Person', value: party, set: setParty, items: parties },
  ];
  const applied = [
    type !== 'all' && { name: TYPES.find(([value]) => value === type)?.[1] || type, set: setType },
    ...lists.map(({ value, set, items, label }) => value !== 'all' && { name: items.find((i) => idOf(i) === value)?.name || label, set }),
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2.5">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or amount"
          aria-label="Search"
          className="h-11 min-w-0 flex-1 rounded-[999px] border-border bg-bg2 px-5 text-sm text-text"
        />
        <Button variant="outline" onClick={() => setOpen(true)} className="h-11 rounded-[999px] border-border bg-bg2 px-5 font-semibold text-text">
          {applied.length ? `Filter (${applied.length})` : 'Filter'}
        </Button>
      </div>

      {applied.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {applied.map(({ name, set }) => (
            <button
              key={name}
              type="button"
              onClick={() => pick(set)('all')}
              aria-label={`Remove ${name}`}
              className="rounded-[999px] border border-border bg-bg3 px-3 py-1.5 text-sm font-semibold text-text"
            >
              {name} <X size={14} aria-hidden="true" className="ml-1 inline -translate-y-px" />
            </button>
          ))}
        </div>
      )}

      {open && (
        <SidePanel open onClose={() => setOpen(false)} title="Filter">
          <div>
            <p className="mb-1.5 font-bold text-text">Type</p>
            <div className="flex flex-wrap gap-2">
              {TYPES.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => pick(setType)(value)}
                  className={cn(
                    'rounded-[999px] border px-3.5 py-2 text-sm font-semibold',
                    type === value ? 'border-transparent bg-accent active:brightness-90 active:scale-[0.98] text-white' : 'border-border text-text',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {lists.map(({ label, value, set, items }) => (
            <div key={label}>
              <p className="mb-1.5 font-bold text-text">{label}</p>
              <Select value={value} onValueChange={pick(set)}>
                <SelectTrigger aria-label={label} className="h-11 rounded-2xl border-border bg-bg3 text-text">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[4000]">
                  <SelectItem value="all">All</SelectItem>
                  {items.map((item) => (
                    <SelectItem key={idOf(item)} value={idOf(item)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}

          <div className="flex gap-3">
            <Button variant="outline" onClick={resetFilters} className="h-11 flex-1 rounded-[999px] border-border bg-transparent font-bold text-text">
              Clear all
            </Button>
            <Button onClick={() => setOpen(false)} className="h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 active:scale-[0.98] font-bold text-white">
              Show results
            </Button>
          </div>
        </SidePanel>
      )}
    </div>
  );
}
