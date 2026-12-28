import useDataChanged from '@/hooks/useDataChanged';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import AddPartyPopup from '@/features/settings/components/AddPartyPopup';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/utils';
import { SettingsCard, PagedList } from './SettingsParts';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const TABS = [['all', 'All'], ['due', 'Pending']];

export default function Counterparties({ className }) {
  const { formatAmount } = useFormat();
  const [parties, setParties] = useState([]);
  const [tab, setTab] = useState('all');
  const [partyModal, setPartyModal] = useState(null); // null | 'new' | party object
  const [deletePartyModal, setDeletePartyModal] = useState(null);
  const [deletingParty, setDeletingParty] = useState(false);

  const fetchParties = async () => {
    try {
      const partyRes = await api.get('/parties');
      setParties(partyRes?.data?.data || partyRes?.data || []);
    } catch (e) {
      console.error('Failed to fetch parties');
    }
  };

  useEffect(() => {
    fetchParties();
  }, []);

  useDataChanged(fetchParties);

  const handleDeleteParty = async () => {
    if (!deletePartyModal) return;
    setDeletingParty(true);
    try {
      await api.delete(`/parties/${deletePartyModal.publicId || deletePartyModal.id}`);
      setParties((p) => p.filter((x) => (x.publicId || x.id) !== (deletePartyModal.publicId || deletePartyModal.id)));
      toast.success('Counterparty deleted');
      setDeletePartyModal(null);
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Failed to delete counterparty',
      );
    } finally {
      setDeletingParty(false);
    }
  };

  const handlePartySaved = (savedParty, isEdit) => {
    if (isEdit)
      setParties((prev) =>
        prev.map((p) => ((p.publicId || p.id) === (savedParty.publicId || savedParty.id) ? savedParty : p)),
      );
    else setParties((prev) => [savedParty, ...prev]);
  };

  const handleAddParty = () => {
    setPartyModal('new');
  };

  // money still to be settled comes first, the largest amount on top
  const listed = parties
    .filter(Boolean)
    .map((party) => ({ ...party, id: party.publicId || party.id, netDebt: Number(party.netDebt) || 0 }))
    .filter((party) => tab === 'all' || party.netDebt !== 0)
    .sort((a, b) => Math.abs(b.netDebt) - Math.abs(a.netDebt));

  const owed = ({ netDebt, isNpa }) => (
    <span className={cn('shrink-0 text-[13px] font-semibold tabular-nums', netDebt > 0 ? 'text-green' : netDebt < 0 ? 'text-red' : 'text-text3')}>
      {netDebt === 0 ? 'Settled' : `${netDebt > 0 ? 'Owes you' : 'You owe'} ${formatAmount(Math.abs(netDebt))}`}
      {isNpa && netDebt !== 0 ? ' · not counted' : ''}
    </span>
  );

  return (
    <SettingsCard
      title="People"
      className={className}
      action={
        <Button size="sm" onClick={handleAddParty}>
          <Plus className="h-4 w-4" />
          Add person
        </Button>
      }
    >
      <PagedList
        items={listed}
        tabs={TABS}
        tab={tab}
        onTab={setTab}
        searchLabel="Search people"
        emptyText={tab === 'due' ? 'Everyone is settled.' : 'Add the people you lend to or borrow from.'}
        mark={(party) => party.name.charAt(0).toUpperCase()}
        extra={owed}
        onEdit={setPartyModal}
        onDelete={setDeletePartyModal}
      />

      <AddPartyPopup
        open={!!partyModal}
        party={partyModal === 'new' ? null : partyModal}
        onClose={() => setPartyModal(null)}
        onSave={handlePartySaved}
        partyCount={parties.length}
      />

      <Dialog
        open={!!deletePartyModal}
        onOpenChange={(open) => {
          if (!open) {
            setDeletePartyModal(null);
          }
        }}
      >
        <DialogContent className="max-w-[400px] p-6 bg-[var(--bg2)] border-[var(--border)] rounded-3xl shadow-2xl z-[1002]">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl font-bold text-[var(--text)]">Confirm Delete</DialogTitle>
            <DialogDescription className="text-sm text-[var(--text3)] mt-2">
              Permanently remove{' '}
              <span className="text-text font-bold">
                "{deletePartyModal?.name}"
              </span>
              ? This will affect related debt records.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-end mt-4">
            <Button
              variant="outline"
              onClick={() => setDeletePartyModal(null)}
              className="rounded-xl bg-[var(--bg3)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--bg4)] hover:text-[var(--text)]"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteParty}
              disabled={deletingParty}
              className="rounded-xl"
            >
              {deletingParty ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </SettingsCard>
  );
}
