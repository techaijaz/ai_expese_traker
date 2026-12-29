import { useState } from 'react';
import { Check } from 'lucide-react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import ListRow from '@/components/common/ListRow';
import useZakat from '../hooks/useZakat';
import { RulesPanel, PaidPanel } from './ZakatPanels';
import { HIJRI_MONTHS } from '../utils/hijriMonths';

const OUTLINE = 'h-9 rounded-[999px] border-border bg-transparent px-3 text-sm font-bold text-text';
const LETTER = { account: 'C', asset: 'G', party: 'R' };
const DEBT_SHORT = { dues_year: 'Dues + EMIs', dues: 'Dues only', full: 'All owed' };
const DEBTS = { dues_year: "What you owe now and this year's loan instalments", dues: 'Only what is due now', full: 'Everything still owed, loans in full' };
const CAPTION = { INVESTMENT: 'Investment', GOLD: 'Gold', SILVER: 'Silver', VEHICLE: 'Vehicle', REAL_ESTATE: 'Property', LAND: 'Land', OTHER: 'Other', RECEIVABLE: 'Owed to you' };

const hijriText = (d) => `${d.hijri.day} ${HIJRI_MONTHS[d.hijri.month - 1]} ${d.hijri.year}`;

export default function Zakat() {
  const { formatAmount } = useFormat();
  const { zakat: z, setZakat, failed, reload } = useZakat();
  const [panel, setPanel] = useState(null); // 'rules' | 'paid'
  const [confirmId, setConfirmId] = useState(null); // payment waiting for "Remove" confirmation
  const [busy, setBusy] = useState(false);
  const money = (v) => formatAmount(v, null, 0);

  if (!z) {
    return (
      <div className="page-body flex flex-col gap-3.5 pt-0">
        {failed ? (
          <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
            <h2 className="font-headline text-lg font-semibold text-text">Could not load zakat</h2>
            <Button onClick={reload} className={cn(ADD, 'mt-4')}>Try again</Button>
          </section>
        ) : (
          <div className={cn(CARD, 'h-40 animate-pulse')} aria-label="Loading" />
        )}
      </div>
    );
  }

  const { rules, nisab, due, debts } = z;
  const base = z.base;
  const date = `${hijriText(z.zakatDate)}, about ${dayjs(z.zakatDate.next).format('D MMM YYYY')}`;
  const save = (call, fail) => { if (busy) return null; setBusy(true); return call().then((res) => setZakat(res?.data || res)).catch((err) => toast.error(err?.response?.data?.message || fail)).finally(() => setBusy(false)); };
  const toggle = (item) => save(() => api.put('/zakat/rules', { counted: { [item.key]: !item.counted } }), 'Could not change this');
  const remove = (p) => { setConfirmId(null); return save(() => api.delete(`/zakat/payments/${p.id}`), 'Could not remove this'); };

  const verdict =
    due === null
      ? 'Enter the price of silver (or gold) in your rules and the nisab can be worked out.'
      : due
        ? `Your zakatable wealth of ${money(base)} is above the nisab of ${money(nisab)}, so 2.5% of it, ${money(z.zakat)}, is due on your zakat date.`
        : base <= 0
          ? 'Your debts are more than what you hold, so zakat is not due on you. If you are in need, you may be able to receive zakat: ask a scholar you trust or your local zakat committee. This app does not decide that.'
          : `Your zakatable wealth of ${money(base)} is below the nisab of ${money(nisab)}, so zakat is not due on you.`;

  const steps = [
    { name: 'What you hold that counts', sub: 'Cash and bank, investments, gold and money owed to you that you chose to count', amount: money(z.wealth) },
    {
      name: 'Less what you owe',
      sub: [`Cards ${money(debts.cards)}`, `overdraft ${money(debts.overdrawn)}`, `money owed to people ${money(debts.informal)}`, `bank loans ${money(debts.loans)}`].join(', '),
      amount: `−${money(debts.total)}`,
      tone: 'text-red',
    },
    {
      name: 'Zakatable wealth',
      sub: [base >= 0 ? 'What is left' : 'Your debts are more than what you hold', z.given > 0 ? `the ${money(z.given)} you gave this year is added back` : null].filter(Boolean).join(', '),
      amount: money(base),
      tone: base < 0 ? 'text-red' : undefined,
    },
    { name: 'Nisab', sub: nisab === null ? 'Needs a price in your rules' : `${z.nisabGrams} g of ${rules.nisabBasis}`, amount: nisab === null ? '—' : money(nisab) },
    nisab === null
      ? { name: 'Zakat', sub: 'Can be worked out once the nisab is known', amount: '—' }
      : { name: due ? 'Zakat at 2.5%' : 'Zakat', sub: due ? 'Your wealth is at or above the nisab' : 'Not due on today\'s figures', amount: due ? money(z.zakat) : money(0), tone: due ? 'text-green' : undefined },
  ];

  const rows = [
    ['Nisab is worked out from', rules.nisabBasis === 'gold' ? 'Gold' : 'Silver', rules.nisabBasis === 'gold' ? `Gold ${rules.goldPrice ? money(rules.goldPrice) : 'price not set'} a gram` : `Silver ${rules.silverPrice ? money(rules.silverPrice) : 'price not set'} a gram`],
    ['Debts you take away', DEBTS[rules.debtMode], DEBT_SHORT[rules.debtMode]],
    ['Zakat date', 'The day each year your wealth is counted', `${rules.hijriDay} ${HIJRI_MONTHS[rules.hijriMonth - 1]}`],
    ['Rate', 'Fixed', '2.5%'],
  ];

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Zakat" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex items-center gap-2">
          <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Zakat</h2>
          <Button onClick={() => setPanel('paid')} className={cn(ADD, 'ml-auto')}>+ Record zakat paid</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total
            className="col-span-2 sm:col-span-1"
            label={due ? 'Zakat due' : 'Zakat'}
            value={due ? money(z.zakat) : due === false ? 'Not due' : '—'}
            tone={due ? 'text-green' : 'text-text'}
          />
          <Total label="Zakatable wealth, after debts" value={money(base)} tone={base < 0 ? 'text-red' : 'text-text'} />
          <Total label={`Nisab (${rules.nisabBasis})`} value={nisab === null ? '—' : money(nisab)} />
        </div>
        <p className="mt-3 text-[15px] text-text2">{verdict}</p>
        <p className="mt-1.5 text-[13px] text-text3">Your zakat date is {date}. The figures above are for today.</p>
        {nisab === null && (
          <Button onClick={() => setPanel('rules')} className={cn(ADD, 'mt-3')}>Set the price</Button>
        )}
      </section>

      <Section title="How it is worked out">
        {steps.map((s) => (
          <ListRow key={s.name} icon={String(steps.indexOf(s) + 1)} title={s.name} sub={s.sub} amount={s.amount} tone={s.tone} />
        ))}
      </Section>

      <Section title="What counts as zakatable">
        <p className="px-1.5 pb-2 text-sm text-text3 sm:px-2">Tap an item to count it or leave it out. Gold, silver, cash, investments and money owed to you count unless you say otherwise.</p>
        {z.items.length === 0 && <p className="border-t border-border px-2 py-4 text-sm text-text3">Nothing to count yet. Add accounts, assets or loans you gave and they show here.</p>}
        {z.items.map((i) => (
          <ListRow
            key={i.key}
            icon={LETTER[i.kind]}
            title={i.name}
            sub={CAPTION[i.type] || 'Cash or bank'}
            amount={money(i.value)}
            caption={i.counted ? 'Counted' : 'Not counted'}
            tone={i.counted ? 'text-text' : 'text-text3'}
            onOpen={() => toggle(i)}
          />
        ))}
      </Section>

      <Section title="Your rules" action={<Button variant="outline" onClick={() => setPanel('rules')} className={OUTLINE}>Change</Button>}>
        <p className="px-1.5 pb-2 text-sm text-text3 sm:px-2">Scholars differ on these, so you choose. Ask your own scholar if you are unsure.</p>
        {rows.map(([name, sub, value]) => (
          <ListRow key={name} icon="•" title={name} sub={sub} amount={value} tone="text-accent" wrap />
        ))}
      </Section>

      <Section title="Zakat given" action={<span className="text-sm font-semibold text-text2">{due ? `Given ${money(z.given)} · still to give ${money(z.remaining)}` : z.given > 0 ? `Given ${money(z.given)}` : 'Nothing is due'}</span>}>
        {z.payments.length === 0 && <p className="border-t border-border px-2 py-4 text-sm text-text3">Nothing noted yet.</p>}
        {z.payments.map((p) => (
          <ListRow
            key={p.id}
            icon={<Check size={20} />}
            title={p.recipient || 'Zakat'}
            sub={`${dayjs(p.paidOn).format('D MMM YYYY')}${p.accountName ? ` · from ${p.accountName}` : ''}${p.thisYear ? '' : ` · for ${p.forHijriYear}`}${p.note ? ` · ${p.note}` : ''}`}
            amount={money(p.amount)}
            tone="text-green"
            action={
              p.accountDeleted ? null : confirmId === p.id ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <span className="text-sm text-text2">Put {money(p.amount)} back?</span>
                  <Button variant="outline" onClick={() => setConfirmId(null)} className={OUTLINE}>Keep it</Button>
                  <Button loading={busy} onClick={() => remove(p)} className="h-9 rounded-[999px] bg-red px-3 text-sm font-bold text-white">Remove</Button>
                </div>
              ) : (
                <Button variant="outline" onClick={() => setConfirmId(p.id)} className={OUTLINE}>Remove and refund</Button>
              )
            }
          />
        ))}
        <p className="px-1.5 pt-2.5 text-[13px] text-text3 sm:px-2">Each one is saved as an expense in the account it was paid from. Removing it here puts the money back.</p>
      </Section>

      <p className="px-2 text-[13px] text-text3">This is a calculation from the rules you chose, not a fatwa. Scholars differ on the details, so check with your own scholar. Silver and gold prices are the ones you enter.</p>

      {panel === 'rules' && <RulesPanel rules={rules} onClose={() => setPanel(null)} onSaved={setZakat} />}
      {panel === 'paid' && <PaidPanel remaining={z.remaining} zakatDate={z.zakatDate} rules={rules} onClose={() => setPanel(null)} onSaved={setZakat} />}
    </div>
  );
}
