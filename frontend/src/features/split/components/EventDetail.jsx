import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { ChevronLeft, Pencil, Receipt, Trash2 } from 'lucide-react';
import CategoryIcon from '@/features/categories/components/CategoryIcon';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { CARD } from '@/features/dashboard/components/Panel';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Buttons } from '@/features/accounts/components/AccountActionForm';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { ADD, Section, Total } from '@/components/common/PageParts';
import AddSpendDialog from './AddSpendDialog';
import InviteMemberDialog from './InviteMemberDialog';
import ListRow from '@/components/common/ListRow';
import { toneOf } from './splitTone';

const OUTLINE = 'h-10 rounded-[999px] border-border bg-transparent px-4 font-bold text-text';
const initial = (name = '') => (name.trim().charAt(0) || '?').toUpperCase();

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useSelector((store) => store.auth?.user);
  const { formatAmount } = useFormat();

  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // null: nothing open, otherwise 'spend', 'invite', 'complete', 'edit' or 'remove'
  const [panel, setPanel] = useState(null);
  // the spend being edited or deleted
  const [target, setTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(() => {
    return api
      .get(`/split-events/${id}`)
      .then((res) => {
        setData(res.data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [id]);

  useDataChanged(load);
  useEffect(() => {
    load();
  }, [load]);

  // A completed event is final: its debts are already in the members' books
  const complete = async () => {
    setBusy(true);
    try {
      await api.put(`/split-events/${id}/status`, { status: 'completed' });
      toast.success('Event completed');
      setPanel(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not complete the event');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (removing) return;
    setRemoving(true);
    try {
      await api.delete(`/split-events/${id}/transactions/${target.split_tx_id}`);
      toast.success('Spend deleted');
      setPanel(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete the spend');
    } finally {
      setRemoving(false);
    }
  };

  const [answering, setAnswering] = useState(false);
  const answer = async (action, done) => {
    if (answering) return;
    setAnswering(true);
    try {
      await api.post(`/split-events/${id}/${action}`);
      toast.success(done);
      // someone who declined may no longer read the event, so the page is left instead of reloaded
      if (action === 'reject') navigate('/split');
      else load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not answer the invite');
    } finally {
      setAnswering(false);
    }
  };

  if (!data) {
    return (
      <div className="page-body flex flex-col gap-3.5 pt-0">
        {failed ? (
          <section className={cn(CARD, 'px-4 py-10 text-center text-text3')}>
            <h2 className="font-headline text-lg font-semibold text-text">Could not load this event</h2>
            <div className="mt-4 flex justify-center gap-2.5">
              <Button variant="outline" onClick={() => navigate('/split')} className={OUTLINE}>Back</Button>
              <Button onClick={load} className={ADD}>Try again</Button>
            </div>
          </section>
        ) : (
          <div className={cn(CARD, 'h-40 animate-pulse')} aria-label="Loading" />
        )}
      </div>
    );
  }

  const { event, members, transactions, settlementSummary } = data;
  const settlement = settlementSummary?.settlements || data.settlement || [];
  const balances = settlementSummary?.memberBalances || [];
  const totalSpent = settlementSummary?.totalSpent || 0;
  const done = event.status === 'completed';
  const pending = members.filter((m) => m.status === 'pending');

  const me = currentUser?.user || currentUser;
  const myId = me?.id || me?.publicId;
  const isAdmin = event.admin === myId;
  const myStatus = members.find((m) => m.user_id === myId)?.status;
  const invited = myStatus === 'pending';
  const joined = myStatus === 'accepted' || isAdmin;
  const myBalance = balances.find((b) => b.userId === myId)?.balance ?? 0;
  // what this person's own share is: the split in paise can give one person a paisa more than the others
  const myShare = balances.find((b) => b.userId === myId)?.share ?? 0;
  const balanceOf = (userId) => balances.find((b) => b.userId === userId);
  const nameOf = (m) => m.user_name || m.invite_email || 'Unknown';

  // Newest day first, with what was spent that day
  const days = [];
  transactions.forEach((tx) => {
    const key = dayjs(tx.date).format('YYYY-MM-DD');
    const day = days.find((d) => d.key === key) || days[days.push({ key, total: 0, items: [] }) - 1];
    day.total += Number(tx.amount);
    day.items.push(tx);
  });
  const iconOf = (tx) => (tx.categoryIcon ? <CategoryIcon name={tx.categoryIcon} /> : <Receipt size={20} />);

  const balanceLabel = myBalance > 0 ? (done ? 'You were owed' : 'You are owed') : myBalance < 0 ? (done ? 'You owed' : 'You owe') : 'Your balance';

  return (
    <div className="page-body flex flex-col gap-3.5 pt-0">
      <section aria-label={event.name} className={cn(CARD, 'p-3.5 sm:p-5')}>
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Back to events" onClick={() => navigate('/split')} className="h-10 w-10 rounded-full border-border bg-transparent text-text">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h2 className="min-w-0 truncate font-headline text-lg font-semibold text-text sm:text-xl">{event.name}</h2>
          <span className={cn('rounded-full bg-bg3 px-2.5 py-0.5 text-xs font-semibold', done ? 'text-text3' : 'text-green')}>{done ? 'Completed' : 'Active'}</span>
          <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
            {invited && !done && (
              <>
                <Button variant="outline" disabled={answering} onClick={() => answer('reject', 'Invite declined')} className={OUTLINE}>Decline</Button>
                <Button loading={answering} onClick={() => answer('accept', 'You joined the event')} className={ADD}>Accept</Button>
              </>
            )}
            {!done && isAdmin && <Button variant="outline" onClick={() => setPanel('invite')} className={OUTLINE}>Invite</Button>}
            {!done && isAdmin && <Button variant="outline" onClick={() => setPanel('complete')} className={OUTLINE}>Complete event</Button>}
            {!done && joined && <Button onClick={() => setPanel('spend')} className={ADD}>+ Add spend</Button>}
          </div>
        </div>
        {invited ? (
          <p className="text-sm text-text2">Accept to see the spends and your share.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Total label="Total spent" value={formatAmount(totalSpent)} />
          <Total label="Your share" value={formatAmount(myShare)} />
          <Total
            className="col-span-2 sm:col-span-1"
            label={balanceLabel}
            value={formatAmount(Math.abs(myBalance))}
            tone={myBalance > 0 ? 'text-green' : myBalance < 0 ? 'text-red' : 'text-text'}
          />
        </div>
        )}
      </section>

      {failed && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-bg3 px-4 py-2.5">
          <p className="text-sm text-red">Could not refresh this event.</p>
          <Button variant="outline" onClick={load} className={OUTLINE}>Try again</Button>
        </div>
      )}

      {!invited && pending.length > 0 && !done && (
        <p className="rounded-2xl bg-bg3 px-4 py-2.5 text-sm text-text2">
          {pending.map(nameOf).join(', ')} {pending.length === 1 ? 'has' : 'have'} not accepted yet, so {pending.length === 1 ? 'is' : 'are'} not in the split.
        </p>
      )}

      {!invited && (
        <>
          <Section title="Who pays whom">
            {settlement.length === 0 ? (
              <p className="border-t border-border px-2 py-4 text-sm text-text3">Everyone is settled up.</p>
            ) : (
              settlement.map((s) => (
                <ListRow
                  key={`${s.from}-${s.to}`}
                  icon={initial(s.fromName)}
                  title={s.from === myId ? `You pay ${s.toName}` : s.to === myId ? `${s.fromName} pays you` : `${s.fromName} pays ${s.toName}`}
                  amount={formatAmount(s.amount)}
                  tone={s.to === myId ? 'text-green' : s.from === myId ? 'text-red' : 'text-text'}
                />
              ))
            )}
          </Section>

          <Section title="Expenses">
            {days.length === 0 && (
              <div className="border-t border-border px-2 py-6 text-center text-sm text-text3">
                <p>No spends yet.</p>
                {!done && joined && <Button onClick={() => setPanel('spend')} className={cn(ADD, 'mt-3')}>+ Add first spend</Button>}
              </div>
            )}
            {days.map((day) => (
              <div key={day.key}>
                <div className="flex items-center justify-between px-2 pb-1 pt-3 text-sm font-semibold text-text3">
                  <span>{dayjs(day.key).format('ddd D MMM')}</span>
                  <span>{formatAmount(day.total)}</span>
                </div>
                {day.items.map((tx) => (
                  <ListRow
                    key={tx.split_tx_id}
                    icon={iconOf(tx)}
                    title={tx.description}
                    sub={`Paid by ${tx.paid_by === myId ? 'you' : tx.paid_by_name || 'Unknown'}`}
                    amount={formatAmount(tx.amount)}
                    action={!done && tx.paid_by === myId ? (
                      <>
                        <Button variant="outline" size="icon" aria-label={`Edit ${tx.description}`} onClick={() => { setTarget(tx); setPanel('edit'); }}><Pencil size={16} /></Button>
                        <Button variant="outline" size="icon" aria-label={`Delete ${tx.description}`} className="text-red" onClick={() => { setTarget(tx); setPanel('remove'); }}><Trash2 size={16} /></Button>
                      </>
                    ) : undefined}
                  />
                ))}
              </div>
            ))}
          </Section>

          <Section title="Members">
            {members.map((m) => {
              const b = balanceOf(m.user_id);
              return (
                <ListRow
                  key={m.user_id}
                  icon={initial(nameOf(m))}
                  title={m.user_id === myId ? `${nameOf(m)} (you)` : nameOf(m)}
                  sub={m.user_id === event.admin ? 'Admin' : m.invite_email || undefined}
                  amount={b ? (b.balance === 0 ? 'Even' : formatAmount(Math.abs(b.balance))) : undefined}
                  tone={b ? toneOf(b.balance) : undefined}
                  caption={b ? (b.balance > 0 ? (done ? 'was owed' : 'is owed') : b.balance < 0 ? (done ? 'owed' : 'owes') : undefined) : m.status === 'pending' ? 'Invited' : 'Declined'}
                />
              );
            })}
          </Section>

        </>
      )}

      <AddSpendDialog open={panel === 'spend'} onClose={() => setPanel(null)} onAdded={load} eventId={id} />
      {panel === 'edit' && target && (
        <AddSpendDialog key={target.split_tx_id} open onClose={() => setPanel(null)} onAdded={load} eventId={id} spend={target} />
      )}
      <InviteMemberDialog open={panel === 'invite'} onClose={() => setPanel(null)} onInvited={load} eventId={id} />

      <SidePanel open={panel === 'remove'} center onClose={() => setPanel(null)} title={`Delete ${target?.description || 'this spend'}?`}>
        <p className="text-sm text-text2">
          {target ? `${formatAmount(target.amount)} goes back to ${target.accountName || 'the account it was paid from'} and the split is worked out again for everyone.` : ''}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            remove();
          }}
        >
          <div className="mt-4 flex gap-2.5">
            <Button type="button" variant="outline" onClick={() => setPanel(null)} className="h-11 flex-1 rounded-[999px] border-border bg-transparent text-text">Back</Button>
            <Button type="submit" loading={removing} disabled={removing} className="h-11 flex-1 rounded-[999px] bg-red font-bold text-white">{removing ? 'Deleting…' : 'Delete spend'}</Button>
          </div>
        </form>
      </SidePanel>

      <SidePanel open={panel === 'complete'} center onClose={() => setPanel(null)} title="Complete this event?">
        <p className="text-sm text-text2">
          This closes the event for good and adds what each person owes to their Loans. It cannot be reopened.
          {pending.length > 0 && ` ${pending.length} invited ${pending.length === 1 ? 'person has' : 'people have'} not accepted yet and will not share the bill.`}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            complete();
          }}
        >
          <Buttons label={busy ? 'Completing…' : 'Complete event'} busy={busy} disabled={busy} onBack={() => setPanel(null)} />
        </form>
      </SidePanel>
    </div>
  );
}
