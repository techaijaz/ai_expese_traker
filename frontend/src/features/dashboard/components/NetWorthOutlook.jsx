import dayjs from 'dayjs';
import useFormat from '@/hooks/useFormat';
import { cn } from '@/utils/utils';
import { Section } from '@/components/common/PageParts';
import ListRow from '@/components/common/ListRow';

const WATCH = {
  'investments-below': {
    title: 'An investment is below what you put in',
    sub: (w) => `${w.count} of your investments ${w.count === 1 ? 'is' : 'are'} worth less than you put in. If that keeps up, they could end up worth less than you saved.`,
    note: 'under invested',
  },
  'net-worth-fell': {
    title: 'Your net worth is lower than a month ago',
    sub: (w) => `It was higher on ${dayjs(w.since).format('D MMM')}. Check what changed above.`,
    note: 'since then',
  },
  'spent-more-than-earned': {
    title: 'You spent more than you earned',
    sub: (w) => `In ${dayjs(w.month).format('MMMM')} spending was above income. Repeated, your savings shrink instead of growing.`,
    note: 'last month',
  },
};

/** What changed in the last whole month, part by part. */
export function WhatChanged({ outlook }) {
  const { formatAmount } = useFormat();
  const money = (v) => formatAmount(v, null, 0);
  const changes = outlook?.changes;
  if (!changes) return null;
  return (
    <>
      {changes && (
        <Section title={`What changed in ${dayjs(changes.month).format('MMMM')}`} action={<span className={cn('text-sm font-semibold', changes.total >= 0 ? 'text-green' : 'text-red')}>{`${changes.total >= 0 ? '+' : '−'}${money(Math.abs(changes.total))}`}</span>}>
          {changes.rows.map((r) => (
            <ListRow key={r.key} icon={r.change > 0 ? '+' : '−'} title={r.label} amount={`${r.change > 0 ? '+' : '−'}${money(Math.abs(r.change))}`} tone={r.change > 0 ? 'text-green' : 'text-red'} />
          ))}
        </Section>
      )}
    </>
  );
}

/** What could go wrong, when something could. */
export function WorthWatching({ outlook }) {
  const { formatAmount } = useFormat();
  const money = (v) => formatAmount(v, null, 0);
  const watch = outlook?.watch;
  if (!watch || watch.length === 0) return null;
  return (
    <>
      {watch.length > 0 && (
        <Section title="Worth watching">
          {watch.map((w) => (
            <ListRow key={w.key} icon="!" title={WATCH[w.key].title} sub={WATCH[w.key].sub(w)} amount={`−${money(w.amount)}`} tone="text-red" caption={WATCH[w.key].note} />
          ))}
        </Section>
      )}
    </>
  );
}
