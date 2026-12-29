import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import AddPartyPopup from '@/features/settings/components/AddPartyPopup';
import PersonPanel from '@/features/loans/components/PersonPanel';
import { owed } from '@/features/loans/personHelpers';
import { PersonRow } from '@/features/loans/components/Loans';

const TABS = [['active', 'Active'], ['pending', 'Pending'], ['closed', 'Closed']];
const sum = (list, pick) => list.reduce((t, x) => t + pick(x), 0);

export default function People() {
  const { formatAmount } = useFormat();
  const [parties, setParties] = useState();
  const [tab, setTab] = useState('active');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = () => {
    api
      .get('/parties')
      .then((res) => setParties(res?.data || []))
      .catch(() => toast.error('Could not load the people'));
  };
  useDataChanged(load);
  useEffect(() => {
    load();
  }, []);

  const all = (parties || []).filter(Boolean);
  const open = all.filter((p) => !p.isNpa);
  const closed = all.filter((p) => p.isNpa);
  const shown = (tab === 'closed' ? closed : tab === 'pending' ? open.filter((p) => owed(p)) : open)
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    // money still to be settled first, the largest amount on top
    .sort((a, b) => Math.abs(owed(b)) - Math.abs(owed(a)));
  const person = openId && all.find((p) => p.publicId === openId);

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="People summary" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">People</h2>
          <Button onClick={() => setAdding(true)} className={cn(ADD, 'ml-auto')}>+ Add person</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Total label="Owe you" value={formatAmount(sum(open, (p) => Math.max(0, owed(p))))} tone="text-green" />
          <Total label="You owe" value={formatAmount(sum(open, (p) => Math.max(0, -owed(p))))} tone="text-red" />
          <Total label="People" value={String(open.length)} />
          <Total label="Closed (not counted)" value={formatAmount(sum(closed, (p) => Math.abs(owed(p))))} />
        </div>
      </section>

      <Section title="All people">
        <Tabs value={tab} onValueChange={setTab} className="px-1.5 sm:px-2">
          <TabsList aria-label="Show" className="flex h-auto w-fit gap-1 rounded-[999px] bg-bg3 p-1">
            {TABS.map(([value, label]) => (
              <TabsTrigger key={value} value={value} className="h-9 rounded-[999px] px-4 font-semibold text-text3 data-[state=active]:bg-bg2 data-[state=active]:text-text">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="px-1.5 py-2.5 sm:px-2">
          <input
            aria-label="Search people"
            placeholder="Search people"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-xl border border-border bg-bg3 px-3 text-sm text-text placeholder:text-text3"
          />
        </div>
        {parties === undefined && <div className="m-2 h-16 animate-pulse rounded-2xl bg-bg3" aria-label="Loading" />}
        {parties && !shown.length && (
          <p className="px-2 pb-4 text-sm text-text3">
            {query ? 'Nobody matches.' : tab === 'closed' ? 'No closed people.' : tab === 'pending' ? 'Everyone is settled.' : 'Add the people you lend to or borrow from.'}
          </p>
        )}
        {shown.map((p) => (
          <PersonRow key={p.publicId} party={p} onOpen={() => setOpenId(p.publicId)} />
        ))}
      </Section>

      {person && <PersonPanel key={person.publicId} party={person} onClose={() => setOpenId(null)} />}
      {adding && <AddPartyPopup open onClose={() => setAdding(false)} onSave={() => load()} />}
    </div>
  );
}
