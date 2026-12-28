import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import useOutlook from '../hooks/useOutlook';
import { CARD } from './Panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import ListRow from '@/components/common/ListRow';
import { CONTROL } from '@/features/accounts/components/AccountActionForm';
import GoalPanel from './GoalPanel';
import AiAnalysisPanel from './AiAnalysisPanel';

const OUTLINE = 'h-10 shrink-0 rounded-[999px] border-border bg-transparent px-4 font-bold text-text';
const GUESS = 'border-dashed border-accent';
const HEALTHY_RATIO = 0.3; // the same line the advice card on Net Worth draws
const when = (months) => dayjs().add(months, 'month').format('MMM YYYY');

/** Marks a section as a guess about the future, so nobody reads it as their real figures. */
const GuessBadge = ({ text = 'A GUESS, NOT REAL DATA' }) => <span className="rounded-full bg-bg4 px-3 py-1 text-[13px] font-bold tracking-wide text-accent">{text}</span>;

function GuessSection({ title, badge, children }) {
  return (
    <Section title={title} action={<GuessBadge text={badge} />} className={GUESS}>
      {children}
    </Section>
  );
}

function Cell({ value, today, money, tone = 'text-text' }) {
  return (
    <span className="min-w-0 text-right">
      <span className={cn('block break-words font-headline text-sm font-bold sm:text-base', tone)}>{value == null ? '—' : money(value)}</span>
      {today != null && <span className="block text-xs text-text3">{money(today)} today</span>}
    </span>
  );
}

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
 * Where net worth is heading and how to get there faster. What the person owns and owes today is on the
 * Net Worth page; here the real pace and the target are shown, and everything about the future is marked as a guess.
 */
export default function FinancialAnalysis() {
  const { formatAmount, currencySymbol } = useFormat();
  const money = (v) => formatAmount(v, null, 0);
  const [extraText, setExtraText] = useState('');
  const [extra, setExtra] = useState(0);
  const [savingText, setSavingText] = useState('');
  const [retText, setRetText] = useState('');
  const [plan, setPlan] = useState({ saving: 0, ret: null });
  const { outlook, reload } = useOutlook(extra, plan.saving, plan.ret);
  const [overview, setOverview] = useState(null);
  const [editingGoal, setEditingGoal] = useState(false);
  const [asking, setAsking] = useState(false);

  // Each change of the extra amount asks the server again, so it waits until typing stops
  useEffect(() => {
    const timer = setTimeout(() => setExtra(Number(extraText) || 0), 500);
    return () => clearTimeout(timer);
  }, [extraText]);

  // The same wait for the target plan's two amounts
  useEffect(() => {
    const timer = setTimeout(() => setPlan({ saving: Number(savingText) || 0, ret: retText === '' ? null : Number(retText) }), 500);
    return () => clearTimeout(timer);
  }, [savingText, retText]);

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
  const anyOpen = editingGoal || asking;
  useEffect(() => {
    if (anyOpen) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [anyOpen]);

  const header = (
    <section aria-label="Analysis" className={cn(CARD, 'p-3.5 sm:p-5')}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Analysis</h2>
        <Button onClick={() => setAsking(true)} className={cn(ADD, 'ml-auto')}>Analyze with AI</Button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-text3">Where your net worth is heading, and how to get there faster. What you own and owe today is on the Net Worth page; everything dashed below is a guess about the future.</p>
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

  const { goal, pace, projections, series, notPositive, inflationPct, milestones, target, debtPlan, assumptions } = outlook;
  const paceOk = pace.status === 'ready';
  const paceText = paceOk ? `${pace.pct.toFixed(1)}%` : pace.status === 'collecting' ? 'Collecting' : 'Not available';
  const paceNote = pace.status === 'collecting' ? 'Your real pace needs 2 months of history.' : 'Your real pace is not available while net worth is zero or less.';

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

      <section aria-label="Real pace" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex items-center gap-2">
          <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Your real pace</h2>
          <Button variant="outline" onClick={() => setEditingGoal(true)} className={cn(OUTLINE, 'ml-auto')}>{goal.targetAmount > 0 ? 'Change target' : 'Set a target'}</Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Total label="Net worth grows" value={paceText} />
          <Total label="Measured over" value={paceOk ? `${pace.months} months` : '—'} />
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-text2">
          {paceOk ? `Your net worth was ${money(pace.from)} ${pace.months} months ago and is ${money(outlook.netWorth)} today.` : paceNote}
        </p>
        <p className="mt-1.5 text-[13px] text-text3">Real pace = how much your net worth grew over the last months, from the monthly records. It includes what you saved, what your investments gained and gold prices.</p>
      </section>

      {notPositive && (
        <section className={cn(CARD, GUESS, 'p-3.5 text-sm text-text2 sm:p-5')}>
          <h2 className="font-headline text-lg font-semibold text-text">Looking ahead</h2>
          <p className="mt-1">Your net worth is at or below zero, so a yearly growth rate would not mean much. Paying down what you owe is what moves it first.</p>
        </section>
      )}

      {projections && paceOk && (
        <GuessSection title="What could happen">
          <p className="px-1.5 pb-2 text-sm text-text3 sm:px-2">Starts from your real net worth of {money(outlook.netWorth)} and grows it at your real pace. Nothing here is saved to your accounts, and the future can be different.</p>
          {series && (
            <div className="h-40 px-1 sm:px-2" role="img" aria-label="Net worth over the next 15 years at your real pace">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 6, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="year" tickFormatter={(y) => (y === 0 ? 'Now' : `${y}y`)} ticks={[0, 5, 10, 15]} tickLine={false} axisLine={false} tick={{ fill: 'var(--text3)', fontSize: 12 }} />
                  <YAxis hide domain={['auto', 'auto']} />
                  <Tooltip formatter={(v) => [money(v), 'Real pace']} labelFormatter={(y) => (y === 0 ? 'Now' : `In ${y} years`)} contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12 }} />
                  <Line type="monotone" dataKey="pace" stroke="var(--accent)" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-4 px-2 pb-2 pt-1 text-[13px] text-text2">
            <span><b className="text-accent">━</b> Your real pace {pace.pct.toFixed(1)}%</span>
          </div>
          <div className="mx-1.5 border-t border-border sm:mx-2">
            <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-2 py-2 text-[13px] text-text3 sm:grid-cols-[7rem_minmax(0,1fr)]">
              <span>In</span><span className="text-right">At your pace</span>
            </div>
            {projections.map((p) => (
              <div key={p.years} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-2 border-t border-border py-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
                <span className="text-[15px] font-bold text-text">{p.years} years</span>
                <Cell value={p.pace} today={p.paceToday} money={money} tone="text-accent" />
              </div>
            ))}
          </div>
          <p className="px-2 pb-1 pt-2 text-[13px] text-text3">
            “Today” is what that money would buy in today’s rupees, with prices rising {inflationPct}% a year. Same rate every year, no new money added. Not advice and not a promise.
          </p>
        </GuessSection>
      )}

      {milestones.length > 0 && paceOk && (
        <GuessSection title="Milestones" badge="A GUESS">
          {milestones.map((m) => {
            const label = m.amount >= 1e7 ? `₹${m.amount / 1e7} crore` : `₹${m.amount / 1e5} lakh`;
            return (
              <ListRow
                key={m.amount}
                icon="★"
                title={label}
                amount={m.paceMonths == null ? '—' : when(m.paceMonths)}
                tone="text-accent"
                caption="at your pace"
              />
            );
          })}
        </GuessSection>
      )}

      {target && (
        <GuessSection title="Reach a target" badge="A GUESS">
          <p className="px-1.5 pb-2 text-sm text-text3 sm:px-2">
            {`You want ${money(target.targetAmount)} by ${dayjs(target.targetDate).format('MMM YYYY')}. Your net worth today is ${money(outlook.netWorth)}. Change the two amounts below to see what happens.`}
          </p>
          <div className="grid gap-2 px-1.5 pb-2 sm:grid-cols-2 sm:px-2">
            <div className="min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3">
              <label htmlFor="plan-saving" className="block text-sm text-text3">You put aside each month</label>
              <Input id="plan-saving" inputMode="decimal" autoComplete="off" placeholder="0" value={savingText} onChange={(e) => setSavingText(e.target.value.replace(/[^0-9]/g, ''))} className={cn(CONTROL, 'mt-1 h-9 bg-bg2 font-headline font-bold')} />
            </div>
            <div className="min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3">
              <label htmlFor="plan-return" className="block text-sm text-text3">Investments and gold grow (% a year)</label>
              <Input id="plan-return" inputMode="decimal" autoComplete="off" placeholder={String(target.returnPct)} value={retText} onChange={(e) => setRetText(e.target.value.replace(/[^0-9.]/g, ''))} className={cn(CONTROL, 'mt-1 h-9 bg-bg2 font-headline font-bold')} />
            </div>
          </div>
          <p className="px-2 pb-2 text-[13px] text-text3">{`Applies to your ${money(target.investable)} in investments and gold. Money you put aside is invested at the same rate. Everything else stays as it is.`}</p>
          <div className="grid grid-cols-2 gap-2 px-1.5 pb-2 sm:px-2">
            <Total label="At these numbers you would have" value={money(target.have)} />
            <Total label={target.short > 0 ? 'Short by' : 'Ahead by'} value={money(target.short > 0 ? target.short : target.have - target.targetAmount)} tone={target.short > 0 ? 'text-red' : 'text-green'} />
          </div>
          {target.short > 0 ? (
            <>
              <p className="px-2 pb-1 pt-1 text-sm font-bold text-text">What it would take</p>
              <div className="grid grid-cols-2 gap-2 px-1.5 pb-2 sm:px-2">
                <Total label={`Put aside each month, at ${target.returnPct}% a year`} value={target.monthlyNeeded == null ? '—' : money(target.monthlyNeeded)} />
                <Total
                  label={`Or grow, putting aside ${money(target.saving)} a month`}
                  value={target.returnNeeded == null ? 'Not possible' : `${target.returnNeeded.toFixed(1)}% a year`}
                />
              </div>
              {target.returnNeeded == null && <p className="px-2 pb-1 text-[13px] text-text3">No growth rate gets there from what you put aside now. Put aside more each month, or give it more time.</p>}
            </>
          ) : (
            <p className="px-2 pb-1 text-[15px] leading-relaxed text-text2">At these numbers you reach your target.</p>
          )}
          <p className="px-2 pb-1 text-[13px] text-text3">A guess from the same rate every year. Not advice and not a promise.</p>
        </GuessSection>
      )}

      {debtPlan && (
        <Section title="Pay off debts, in this order" action={<GuessBadge text="A GUESS" />}>
          <p className="px-1.5 pb-2 text-sm text-text3 sm:px-2">The debt that costs you the most interest goes first. When one is cleared, its payment moves to the next, so you pay less interest overall.</p>
          <div className="grid grid-cols-2 gap-2 px-1.5 pb-2 sm:grid-cols-3 sm:px-2">
            <Total label="Debt-free" value={debtPlan.withPlan.months == null ? 'Not soon' : when(debtPlan.withPlan.months)} className="col-span-2 sm:col-span-1" />
            <Total label="Interest you save" value={money(debtPlan.interestSaved)} tone="text-green" />
            <div className="min-w-0 rounded-[18px] bg-bg3 px-3 py-2.5 sm:px-4 sm:py-3">
              <label htmlFor="extra-pay" className="block text-sm text-text3">Extra each month</label>
              <Input id="extra-pay" inputMode="decimal" autoComplete="off" placeholder="0" value={extraText} onChange={(e) => setExtraText(e.target.value.replace(/[^0-9]/g, ''))} className={cn(CONTROL, 'mt-1 h-9 bg-bg2 font-headline font-bold')} />
            </div>
          </div>
          <p className="px-2 pb-2 text-[13px] text-text3">
            {debtPlan.minimumsOnly.months == null ? 'Paying only the minimums, some of these would never be cleared.' : `Paying only the minimums you would be debt-free in ${when(debtPlan.minimumsOnly.months)}.`}
          </p>
          {debtPlan.order.map((d) => (
            <ListRow
              key={d.name + d.step}
              icon={String(d.step)}
              title={d.name}
              sub={`${d.kind} · ${d.assumed ? 'assumed ' : ''}${d.apr}% a year · ${money(d.balance)}${d.clearedInMonths ? ` · cleared ${when(d.clearedInMonths)}` : ''}`}
              amount={d.costIfFirst === 0 ? 'Best first' : `+${money(d.costIfFirst)}`}
              tone={d.costIfFirst === 0 ? 'text-green' : 'text-red'}
              caption={d.costIfFirst === 0 ? 'least interest' : 'more interest if first'}
            />
          ))}
          <p className="px-2 pb-1 pt-2 text-[13px] text-text3">
            Uses each loan’s rate and monthly payment. Credit cards store no rate, so {assumptions.cardApr}% a year and a {assumptions.cardMinPct}% minimum (at least {money(assumptions.cardMinFloor)}) are assumed. Rates can change, so treat dates as a guide.
          </p>
        </Section>
      )}

      {overview && own > 0 && (
        <Section title="What you own and owe" action={ratio != null && <span className={cn('text-sm font-semibold', ratio <= HEALTHY_RATIO ? 'text-green' : 'text-red')}>{`You owe ${currencySymbol}${ratio.toFixed(2)} for every ${currencySymbol}1 you own`}</span>}>
          {ratio != null && <p className="px-1.5 text-sm text-text3 sm:px-2">{`Under ${currencySymbol}${HEALTHY_RATIO.toFixed(2)} is a healthy balance.`}</p>}
          <Shares title="You own" total={own} rows={owns} fill="bg-gradient-to-r from-accent to-accent2" money={money} />
          {owes.length > 0 && <Shares title="You owe" total={overview.totalLiabilities} rows={owes} fill="bg-red" money={money} />}
        </Section>
      )}

      {editingGoal && (
        <GoalPanel
          target={{ amount: goal.targetAmount, date: goal.targetDate }}
          onClose={() => setEditingGoal(false)}
          onSaved={() => {
            setEditingGoal(false);
            reload();
          }}
        />
      )}
      {asking && <AiAnalysisPanel onClose={() => setAsking(false)} />}
    </div>
  );
}
