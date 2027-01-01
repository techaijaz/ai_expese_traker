import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import CreateEventPopup from './CreateEventPopup';
import ListRow from '@/components/common/ListRow';
import { toneOf } from './splitTone';

const NO_SUMMARY = { owed_to_me: 0, i_owe: 0, open_events: 0 };

export default function SplitDashboard() {
  const { formatAmount } = useFormat();
  const navigate = useNavigate();
  const [events, setEvents] = useState();
  const [summary, setSummary] = useState(NO_SUMMARY);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  // Loads overlap (a write reloads too), so only the newest answer counts. A failure keeps what is shown.
  const load = () => {
    const mine = ++latest.current;
    return api
      .get('/split-events')
      .then((res) => {
        if (mine !== latest.current) return;
        setEvents(res?.data || []);
        setSummary(res?.summary || NO_SUMMARY);
        setFailed(false);
      })
      .catch(() => {
        if (mine === latest.current) setFailed(true);
      });
  };

  useDataChanged(load);
  useEffect(() => {
    load();
  }, []);

  const [answering, setAnswering] = useState(false);
  const pressed = useRef(false);
  const answer = async (event, action, done) => {
    if (pressed.current) return;
    pressed.current = true;
    setAnswering(true);
    try {
      await api.post(`/split-events/${event.publicId}/${action}`);
      toast.success(done);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not answer the invite');
    } finally {
      pressed.current = false;
      setAnswering(false);
    }
  };

  const list = events || [];
  const open = (e) => () => navigate(`/split/${e.publicId}`);
  const invites = list.filter((e) => e.status === 'active' && e.my_status === 'pending');
  const active = list.filter((e) => e.status === 'active' && e.my_status === 'accepted');
  const completed = list.filter((e) => e.status === 'completed' && e.my_status === 'accepted');

  const people = (e) => `${e.member_count} ${e.member_count === 1 ? 'person' : 'people'}`;
  const detail = (e) => `${people(e)}${e.pending_count > 0 ? ` + ${e.pending_count} invited` : ''} · ${formatAmount(e.total_spent)} spent`;
  const caption = (e) => (e.my_balance > 0 ? 'you are owed' : e.my_balance < 0 ? 'you owe' : 'all even');

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label="Bill split" className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex items-center gap-2">
          <h2 className="font-headline text-lg font-semibold text-text sm:text-xl">Bill split</h2>
          <Button onClick={() => setCreating(true)} className={cn(ADD, 'ml-auto')}>+ New event</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total label="Others owe you" value={events ? formatAmount(summary.owed_to_me) : '—'} tone="text-green" />
          <Total label="You owe" value={events ? formatAmount(summary.i_owe) : '—'} tone={events && summary.i_owe > 0 ? 'text-red' : 'text-text'} />
          <Total className="col-span-2 sm:col-span-1" label="Open events" value={events ? summary.open_events : '—'} />
        </div>
      </section>

      {events === undefined && !failed && <div className={cn(CARD, 'h-32 animate-pulse')} aria-label="Loading" />}

      {failed && (
        <section className={cn(CARD, events ? 'flex items-center justify-between gap-3 px-4 py-3' : 'px-4 py-10 text-center text-text3')}>
          <h2 className={events ? 'text-sm text-red' : 'font-headline text-lg font-semibold text-text'}>{events ? 'Could not refresh your events.' : 'Could not load your events.'}</h2>
          <Button variant="outline" onClick={load} className={cn('h-10 rounded-[999px] border-border bg-transparent px-4 font-bold text-text', !events && 'mt-4')}>Try again</Button>
        </section>
      )}

      {events?.length === 0 && (
        <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
          <h2 className="font-headline text-lg font-semibold text-text">No events yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm">Make an event for a trip or a dinner, add what each person paid, and see who owes whom.</p>
          <Button onClick={() => setCreating(true)} className={cn(ADD, 'mt-4')}>+ New event</Button>
        </section>
      )}

      {invites.length > 0 && (
        <Section title="Waiting on you">
          {invites.map((e) => (
            <ListRow
              key={e.publicId}
              icon={e.name.charAt(0).toUpperCase()}
              title={e.name}
              sub={`${e.admin_name || 'Someone'} invited you · ${people(e)}`}
              action={
                <>
                  <Button variant="outline" disabled={answering} onClick={() => answer(e, 'reject', 'Invite declined')} aria-label={`Decline: ${e.name}`} className="h-9 rounded-[999px] border-border bg-transparent px-3 text-sm text-text">
                    Decline
                  </Button>
                  <Button loading={answering} onClick={() => answer(e, 'accept', 'You joined the event')} aria-label={`Accept: ${e.name}`} className={cn(ADD, 'mr-1 h-9 px-3 text-sm')}>
                    Accept
                  </Button>
                </>
              }
            />
          ))}
        </Section>
      )}

      {active.length > 0 && (
        <Section title="Active">
          {active.map((e) => (
            <ListRow
              key={e.publicId}
              icon={e.name.charAt(0).toUpperCase()}
              title={e.name}
              sub={detail(e)}
              amount={e.my_balance === 0 ? undefined : formatAmount(Math.abs(e.my_balance))}
              tone={toneOf(e.my_balance)}
              caption={caption(e)}
              onOpen={open(e)}
            />
          ))}
        </Section>
      )}

      {completed.length > 0 && (
        <Section title="Completed">
          {completed.map((e) => (
            <ListRow
              key={e.publicId}
              icon={e.name.charAt(0).toUpperCase()}
              title={e.name}
              sub={detail(e)}
              amount="Settled"
              tone="text-text3"
              caption={e.my_balance > 0 ? `you were owed ${formatAmount(e.my_balance)}` : e.my_balance < 0 ? `you owed ${formatAmount(-e.my_balance)}` : undefined}
              onOpen={open(e)}
            />
          ))}
        </Section>
      )}

      <CreateEventPopup open={creating} onClose={() => setCreating(false)} onCreated={(event) => navigate(`/split/${event.publicId}`)} />
    </div>
  );
}
