import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import AddAssetPopup from '@/features/accounts/components/AddAssetPopup';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import ListRow from '@/components/common/ListRow';
import NetWorthAssetPanel from './NetWorthAssetPanel';
import { WhatChanged, WorthWatching } from './NetWorthOutlook';
import useOutlook from '../hooks/useOutlook';
import { netWorthAdvice } from '../utils/netWorthAdvice';

const OUTLINE = 'h-10 rounded-[999px] border-border bg-transparent px-4 font-bold text-text';
const list = (res) => (Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
const balanceOf = (a) => Number(a.balance) || 0;
const countText = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// First letter of the name; a name that starts with a digit or symbol falls back to the type's letter
const initialOf = (a) => (/^\p{L}/u.test(a.name || '') ? a.name[0] : (a.type || '•')[0]).toUpperCase();

export default function NetWorth() {
  const { formatAmount, formatDate } = useFormat();
  const navigate = useNavigate();
  const [data, setData] = useState();
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const { outlook } = useOutlook();
  const [viewing, setViewing] = useState(null); // the asset whose panel is open
  const [editing, setEditing] = useState(null); // the asset in the edit form

  const load = () =>
    Promise.all([api.get('/net-worth'), api.get('/net-worth/history'), api.get('/assets'), api.get('/accounts')])
      .then(([overview, history, assets, accounts]) => {
        setData({ overview: overview?.data || overview, history: list(history), assets: list(assets), accounts: list(accounts) });
        setFailed(false);
      })
      .catch(() => {
        setFailed(true);
        toast.error('Could not load your net worth');
      });

  useDataChanged(load);
  useEffect(() => {
    load();
  }, []);

  // Radix can leave the page unclickable if a dialog unmounts mid-animation.
  const anyOpen = adding || viewing || editing;
  useEffect(() => {
    if (anyOpen) return undefined;
    const timer = setTimeout(() => {
      document.body.style.pointerEvents = '';
      document.body.style.overflow = '';
    }, 200);
    return () => clearTimeout(timer);
  }, [anyOpen]);

  // The panel closes first, then the form opens, so the two never stack
  const edit = (asset) => {
    setViewing(null);
    setTimeout(() => setEditing(asset), 220);
  };

  const money = (value) => formatAmount(value, null, 0);

  if (!data) {
    return (
      <div className="page-body flex flex-col gap-3.5 pt-0">
        {failed ? (
          <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
            <h2 className="font-headline text-lg font-semibold text-text">Could not load your net worth</h2>
            <Button onClick={load} className={cn(ADD, 'mt-4')}>Try again</Button>
          </section>
        ) : (
          <div className={cn(CARD, 'h-40 animate-pulse')} aria-label="Loading" />
        )}
      </div>
    );
  }

  const { overview: o, history, assets, accounts } = data;
  const own = o.totalAssets + o.receivables; // receivables are owned too, though totalAssets leaves them out
  const owe = o.totalLiabilities;
  const net = o.netWorth;

  // The same sorting of accounts as the server uses, so a count always matches the amount beside it
  const withMoney = accounts.filter((a) => a.type !== 'INVESTMENT' && balanceOf(a) > 0);
  const investing = accounts.filter((a) => a.type === 'INVESTMENT' && balanceOf(a) > 0);
  const onCards = accounts.filter((a) => a.type === 'CREDIT_CARD' && balanceOf(a) < 0);
  const below = accounts.filter((a) => a.type !== 'CREDIT_CARD' && balanceOf(a) < 0);

  const owns = [
    { key: 'cash', letter: 'C', name: 'Money in accounts', sub: countText(withMoney.length, 'account', 'accounts'), value: o.liquidAssets, to: '/accounts' },
    { key: 'invest', letter: 'I', name: 'Investments', sub: countText(investing.length, 'account', 'accounts'), value: o.investments, to: '/accounts' },
    { key: 'things', letter: 'P', name: 'Physical assets', sub: countText(assets.length, 'item', 'items'), value: o.physicalAssets, to: '/assets' },
    { key: 'owed', letter: 'R', name: 'Money others owe you', sub: 'People you lent to', value: o.receivables, to: '/loans' },
  ].filter((r) => r.value > 0);

  const owes = [
    { key: 'loans', letter: 'L', name: 'Bank loans', sub: 'Still to pay back', value: o.breakdown.formalLoans, note: 'still to pay', to: '/loans' },
    { key: 'cards', letter: 'B', name: 'Credit cards', sub: countText(onCards.length, 'card', 'cards') + ' in use', value: o.breakdown.creditCardDebt, note: 'used', to: '/accounts' },
    { key: 'below', letter: 'O', name: 'Overdrawn accounts', sub: countText(below.length, 'account', 'accounts') + ' below zero', value: o.overdrawn, note: 'below zero', to: '/accounts' },
    { key: 'people', letter: 'M', name: 'Money you owe people', sub: 'People who lent to you', value: o.breakdown.informalDebt, note: 'to pay back', to: '/loans' },
  ].filter((r) => r.value > 0);

  // Closed people: counted in neither total above, so say where that money went
  const notCounted = [
    { key: 'npa', letter: 'N', name: 'Closed, they owed you', sub: 'NPA · taken out of your net worth', value: o.breakdown.npa, note: 'written off' },
    { key: 'waived', letter: 'C', name: 'Closed, you owed them', sub: 'Taken out of what you owe', value: o.breakdown.waived, note: 'no longer owed' },
  ].filter((r) => r.value > 0);

  const share = (value) => (own > 0 ? `${Math.round((value / own) * 100)}% of what you own` : undefined);
  const trend = history.length >= 2 ? history.slice(-12).map((h) => ({ label: dayjs(h.date).format('MMM'), netWorth: h.netWorth })) : null;
  const change = trend ? trend[trend.length - 1].netWorth - trend[0].netWorth : 0;
  const empty = own === 0 && owe === 0;
  const advice = netWorthAdvice({ totalAssets: o.totalAssets, totalLiabilities: o.totalLiabilities, liquidAssets: o.liquidAssets, breakdown: o.breakdown });

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Net worth" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex items-center gap-2">
          <div>
            <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Net worth</h2>
            <p className="text-xs text-text3">{`As of today, ${dayjs().format('D MMM')}`}</p>
          </div>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={() => navigate('/analysis')} className={OUTLINE}>Analysis</Button>
            <Button onClick={() => setAdding(true)} className={ADD}>+ Add asset</Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total className="col-span-2 sm:col-span-1" label="Net worth" value={money(net)} tone={net > 0 ? 'text-green' : net < 0 ? 'text-red' : 'text-text'} />
          <Total label="Everything you have" value={money(own)} />
          <Total label="Everything you owe" value={money(owe)} tone={owe > 0 ? 'text-red' : 'text-text'} />
        </div>
      </section>

      <section aria-label="Architect's advice" className={cn(CARD, 'flex items-start gap-3 p-3.5 sm:p-5')}>
        <div className="min-w-0 flex-1">
          <p className={cn('text-xs font-semibold uppercase tracking-wide', advice.tone)}>{advice.status}</p>
          <h2 className="font-headline text-lg font-semibold text-text">{advice.title}</h2>
          <p className="mt-0.5 text-sm text-text2">{advice.message}</p>
        </div>
        <Button variant="outline" onClick={() => navigate('/analysis')} className={cn(OUTLINE, 'shrink-0')}>Detailed analysis</Button>
      </section>


      {empty && assets.length === 0 && (
        <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
          <h2 className="font-headline text-lg font-semibold text-text">Nothing to count yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm">Add an account, a loan or something you own, and your net worth appears here.</p>
          <Button onClick={() => setAdding(true)} className={cn(ADD, 'mt-4')}>+ Add asset</Button>
        </section>
      )}

      {trend && (
        <Section title="Over time" action={<span className={cn('text-sm font-semibold', change >= 0 ? 'text-green' : 'text-red')}>{`${change >= 0 ? '+' : '−'}${money(Math.abs(change))} in ${trend.length - 1} ${trend.length === 2 ? 'month' : 'months'}`}</span>}>
          <div className="h-36 px-2 pb-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--text3)', fontSize: 13 }} />
                <Tooltip formatter={(v) => [money(v), 'Net worth']} contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, color: 'var(--text)' }} />
                <Area type="monotone" dataKey="netWorth" stroke="var(--accent)" strokeWidth={3} fill="url(#netWorthFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Section>
      )}

      <WhatChanged outlook={outlook} />

      {owns.length > 0 && (
        <Section title="What you own">
          {owns.map((r) => (
            <ListRow
              key={r.key}
              icon={r.letter}
              title={r.name}
              sub={r.sub}
              amount={money(r.value)}
              caption={share(r.value)}
              onOpen={r.to ? () => navigate(r.to) : () => document.getElementById('physical-assets')?.scrollIntoView({ behavior: 'smooth' })}
            />
          ))}
        </Section>
      )}

      {investing.length > 0 && (
        <Section title="Investments">
          {investing.map((a) => {
            const gain = balanceOf(a) - (Number(a.investedAmount) || 0);
            return (
              <ListRow
                key={a.publicId || a.id}
                icon={initialOf(a)}
                title={a.name}
                sub={`Invested ${money(a.investedAmount || 0)}`}
                amount={money(balanceOf(a))}
                caption={`${gain >= 0 ? '+' : '−'}${money(Math.abs(gain))}`}
                onOpen={() => navigate('/accounts')}
              />
            );
          })}
        </Section>
      )}

      {owes.length > 0 && (
        <Section title="What you owe">
          {owes.map((r) => (
            <ListRow key={r.key} icon={r.letter} title={r.name} sub={r.sub} amount={money(r.value)} tone="text-red" caption={r.note} onOpen={() => navigate(r.to)} />
          ))}
        </Section>
      )}

      {notCounted.length > 0 && (
        <Section title="Not counted">
          {notCounted.map((r) => (
            <ListRow key={r.key} icon={r.letter} title={r.name} sub={r.sub} amount={money(r.value)} caption={r.note} onOpen={() => navigate('/people')} />
          ))}
        </Section>
      )}

      {assets.length > 0 && (
        <div id="physical-assets">
          <Section title="Physical assets" action={<button type="button" onClick={() => navigate('/assets')} className="text-sm font-semibold text-accent">Manage</button>}>
            {assets.map((a) => (
              <ListRow
                key={a.publicId || a.id}
                icon={initialOf(a)}
                title={a.name}
                sub={[a.acquiredAt && `Bought ${formatDate(a.acquiredAt)}`, a.initialValue > 0 && money(a.initialValue)].filter(Boolean).join(' · ')}
                amount={money(a.currentValue)}
                caption="worth now"
                onOpen={() => setViewing(a)}
              />
            ))}
          </Section>
        </div>
      )}

      <WorthWatching outlook={outlook} />

      {viewing && <NetWorthAssetPanel key={viewing.publicId || viewing.id} asset={viewing} onClose={() => setViewing(null)} onEdit={edit} />}

      <AddAssetPopup
        isOpen={adding || !!editing}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        assetToEdit={editing}
      />
    </div>
  );
}
