import useFormat from '@/hooks/useFormat';
import { Empty } from './Panel';

const SHOWN = 4;
const SHADES = [
  'var(--accent)',
  'color-mix(in srgb, var(--accent) 65%, #fff)',
  'color-mix(in srgb, var(--accent) 55%, #000)',
  'color-mix(in srgb, var(--accent) 38%, #fff)',
  'var(--bg5)',
];

/** Where the money went: the biggest categories, the rest added together. */
export default function CategoryBars({ categories }) {
  const { formatAmount } = useFormat();
  const all = categories.map((c) => ({ name: c.categoryName, value: Number(c.totalAmount) || 0 }));
  const total = all.reduce((sum, c) => sum + c.value, 0);
  if (total <= 0) return <Empty>No spending in this period.</Empty>;

  const rest = all.slice(SHOWN).reduce((sum, c) => sum + c.value, 0);
  const rows = rest > 0 ? [...all.slice(0, SHOWN), { name: 'Other', value: rest }] : all.slice(0, SHOWN);

  return (
    <>
      <div className="mb-2 mt-3 flex h-4 gap-[3px] overflow-hidden rounded-[999px]">
        {rows.map((r, i) => (
          <div key={r.name} style={{ flex: `${r.value} 1 0`, background: SHADES[i] }} />
        ))}
      </div>
      {rows.map((r, i) => (
        <div key={r.name} className="flex items-center gap-2.5 py-2 text-base">
          <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded" style={{ background: SHADES[i] }} />
          <span className="min-w-0 flex-1 truncate text-text">{r.name}</span>
          <span className="text-sm text-text3">{`${Math.round((r.value / total) * 100)}%`}</span>
          <b className="shrink-0 font-headline text-lg text-text">{formatAmount(r.value)}</b>
        </div>
      ))}
    </>
  );
}
