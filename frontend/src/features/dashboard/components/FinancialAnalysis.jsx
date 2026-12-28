import { useCallback, useEffect, useState } from 'react';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import useOutlook from '../hooks/useOutlook';
import { CARD } from './Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section } from '@/components/common/PageParts';
import ListRow from '@/components/common/ListRow';
import { WhatChanged, WorthWatching } from './NetWorthOutlook';
import AiAnalysisPanel from './AiAnalysisPanel';

const HEALTHY_RATIO = 0.3; // the same line the advice card on Net Worth draws

/** One line per part with its share of the whole, as a bar. */
function Shares({ title, total, rows, fill, money }) {
  return (
    <>
      <div className="px-1.5 pb-1 pt-3 text-sm font-bold text-text2 sm:px-2">{`${title} ${money(total)}`}</div>
      {rows.map((r) => {
        const pct = total > 0 ? Math.round((r.value / total) * 100) : 0;
        return (
          <div key={r.name} className="px-1.5 py-1.5 sm:px-2">
            <div className="flex justify-between gap-3 text-[15px]">
              <span className="font-bold text-text">{r.name}</span>
              <span className="text-text2">{`${money(r.value)} · ${pct}%`}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg4">
              <div className={cn('h-full rounded-full', fill)} style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
          </div>
        );
      })}
    </>
  );
}

/**
 * Where the person stands today, from real figures only: what they own and owe, the debts in the order to clear them,
 * what changed and what is worth watching. Nothing here looks ahead.
 */
export default function FinancialAnalysis() {
  const { formatAmount, currencySymbol } = useFormat();
  const money = (v) => formatAmount(v, null, 0);
  const { outlook } = useOutlook();
  const [overview, setOverview] = useState(null);
  const [asking, setAsking] = useState(false);

  const loadOverview = useCallback(
    () =>
      api
        .get('/net-worth')
        .then((res) => setOverview(res?.data || res))
        .catch(() => {}),
    [],
  );
  useDataChanged(loadOverview);
  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Radix can leave the page unclickable if a panel unmounts mid-animation.
  useEffect(() => {
    if (asking) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [asking]);

  const header = (
    <section aria-label="Analysis" className={cn(CARD, 'p-3.5 sm:p-5')}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Analysis</h2>
        <Button onClick={() => setAsking(true)} className={cn(ADD, 'ml-auto')}>Analyze with AI</Button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-text3">Where you stand today, from your real numbers.</p>
    </section>
  );

  if (!outlook) {
    return (
      <div className="page-body flex flex-col gap-3.5 pt-0">
        {header}
        <div className={cn(CARD, 'h-40 animate-pulse')} aria-label="Loading" />
        {asking && <AiAnalysisPanel onClose={() => setAsking(false)} />}
      </div>
    );
  }

  const own = overview ? overview.totalAssets + overview.receivables : 0;
  const ratio = overview && overview.totalAssets > 0 ? overview.totalLiabilities / overview.totalAssets : null;
  const owns = overview
    ? [
        { name: 'Physical assets', value: overview.physicalAssets },
        { name: 'Investments', value: overview.investments },
        { name: 'Money in accounts', value: overview.liquidAssets },
        { name: 'Money others owe you', value: overview.receivables },
      ].filter((r) => r.value > 0).sort((a, b) => b.value - a.value)
    : [];
  const owes = overview
    ? [
        { name: 'Bank loans', value: overview.breakdown.formalLoans },
        { name: 'Credit cards', value: overview.breakdown.creditCardDebt },
        { name: 'Money you owe people', value: overview.breakdown.informalDebt },
        { name: 'Overdrawn accounts', value: overview.overdrawn },
      ].filter((r) => r.value > 0).sort((a, b) => b.value - a.value)
    : [];

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      {header}

      {overview && own > 0 && (
        <Section title="What you own and owe" action={ratio != null && <span className={cn('text-sm font-semibold', ratio <= HEALTHY_RATIO ? 'text-green' : 'text-red')}>{`You owe ${currencySymbol}${ratio.toFixed(2)} for every ${currencySymbol}1 you own`}</span>}>
          {ratio != null && <p className="px-1.5 text-sm text-text3 sm:px-2">{`Under ${currencySymbol}${HEALTHY_RATIO.toFixed(2)} is a healthy balance.`}</p>}
          <Shares title="You own" total={own} rows={owns} fill="bg-accent active:brightness-90 active:scale-[0.98]" money={money} />
          {owes.length > 0 && <Shares title="You owe" total={overview.totalLiabilities} rows={owes} fill="bg-red" money={money} />}
          {(overview.breakdown.npa > 0 || overview.breakdown.waived > 0) && (
            <p className="px-1.5 text-sm text-text3 sm:px-2">{`Not counted above: ${money(overview.breakdown.npa + overview.breakdown.waived)} from closed people.`}</p>
          )}
        </Section>
      )}

      {outlook.debts.length > 0 && (
        <Section title="Pay off debts, in this order">
          <p className="px-1.5 pb-2 text-sm text-text3 sm:px-2">The debt that costs you the most interest goes first. Credit cards store no rate, so {outlook.assumptions.cardApr}% a year is assumed for them.</p>
          {outlook.debts.map((d) => (
            <ListRow key={d.name + d.step} icon={String(d.step)} title={d.name} sub={`${d.kind} · ${d.assumed ? 'rate assumed ' : ''}${d.apr}% a year`} amount={money(d.balance)} />
          ))}
        </Section>
      )}

      <WhatChanged outlook={outlook} />
      <WorthWatching outlook={outlook} />

      {asking && <AiAnalysisPanel onClose={() => setAsking(false)} />}
    </div>
  );
}
