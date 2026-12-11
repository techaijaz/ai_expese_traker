import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Check, ChevronDown } from 'lucide-react';
import { DateRangePicker } from '@/components/common/DateRangePicker';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { setDateRange } from '@/features/dashboard/state/dashboardSlice';
import { toLocalDateStartParam, toLocalDateEndParam } from '@/utils/dateRangeParams';
import { periodPresets, presetOf } from '@/utils/periodPresets';

/** The period the dashboard totals are about. */
export default function PeriodPicker() {
  const dispatch = useDispatch();
  const { dateRange } = useSelector((state) => state.dashboard);
  const [custom, setCustom] = useState(false);
  const presets = periodPresets();
  const active = custom ? null : presetOf(presets, dateRange);

  const choose = (from, to) =>
    dispatch(setDateRange({
      from: from ? toLocalDateStartParam(from) : null,
      to: from ? toLocalDateEndParam(to || from) : null,
    }));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-10 items-center gap-2 rounded-[999px] border border-border bg-bg2 px-4 text-[13px] font-semibold text-text">
          {active?.label || 'Custom range'}
          <ChevronDown className="h-4 w-4 text-text3" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44 bg-bg2 border-border text-text">
          {presets.map((p) => (
            <DropdownMenuItem key={p.label} onClick={() => { setCustom(false); choose(p.from, p.to); }} className="cursor-pointer text-[13px] focus:bg-bg3">
              {p.label}
              {active?.label === p.label && <Check className="ml-auto h-4 w-4" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onClick={() => setCustom(true)} className="cursor-pointer text-[13px] focus:bg-bg3">
            Custom range
            {!active && <Check className="ml-auto h-4 w-4" />}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {!active && (
        <DateRangePicker
          value={{ from: dateRange.from ? new Date(dateRange.from) : null, to: dateRange.to ? new Date(dateRange.to) : null }}
          onChange={(range) => choose(range?.from, range?.to)}
        />
      )}
    </div>
  );
}
