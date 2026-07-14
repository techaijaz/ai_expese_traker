import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Users, UserPlus, Pencil, Trash2 } from 'lucide-react';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import { ConfirmModal } from '@/components/common/SharedComponents';
import AddPartyPopup from '@/features/settings/components/AddPartyPopup';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { cn } from '@/utils/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function Counterparties() {
  const { formatAmount } = useFormat();
  const [parties, setParties] = useState([]);
  const [partyModal, setPartyModal] = useState(null); // null | 'new' | party object
  const [deletePartyModal, setDeletePartyModal] = useState(null);
  const [deletingParty, setDeletingParty] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const fetchParties = async () => {
      try {
        const partyRes = await api.get('/parties');
        setParties(partyRes?.data?.data || partyRes?.data || []);
      } catch (e) {
        console.error('Failed to fetch parties');
      }
    };
    fetchParties();
  }, []);

  const handleDeleteParty = async () => {
    if (!deletePartyModal) return;
    setDeletingParty(true);
    try {
      await api.delete(`/parties/${deletePartyModal.publicId || deletePartyModal.id}`);
      setParties((p) => p.filter((x) => (x.publicId || x.id) !== (deletePartyModal.publicId || deletePartyModal.id)));
      toast.success('Counterparty deleted');
      window.dispatchEvent(new CustomEvent('refetch-system-metrics'));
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

  return (
    <Card className="border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm overflow-hidden">
      <CardHeader className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 py-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="text-lg font-bold">Counterparties</CardTitle>
            <CardDescription className="text-xs">Manage people you lend to or borrow from</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        <div className="p-1 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          {parties.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-slate-300" />
              </div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">No counterparties found</div>
              <div className="text-[10px] text-slate-400/60 mt-1">Add contacts for tracking debts and loans</div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {(() => {
                const displayableParties = parties.filter(Boolean);
                const totalPages = Math.ceil(displayableParties.length / itemsPerPage);
                const paginatedParties = displayableParties.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
                
                return (
                  <>
                    {paginatedParties.map((party, index) => {
                      const netDebt = Number(party.netDebt) || 0;
                      const debtLabel =
                        netDebt === 0
                          ? 'Settled'
                          : netDebt > 0
                            ? `They owe ${formatAmount(netDebt)}`
                            : `You owe ${formatAmount(Math.abs(netDebt))}`;

                      return (
                      <div 
                        key={party.publicId || party.id || index} 
                        className="group flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-all duration-200"
                      >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center text-white font-black text-xs shadow-sm">
                      {party.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">
                        {party.name}
                      </div>
                      <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest opacity-70">
                        {party.relation}
                      </div>
                    </div>
                  </div>
                  <div className="text-right mr-2 shrink-0">
                    <div
                      className={cn(
                        'text-xs font-black',
                        netDebt > 0
                          ? 'text-emerald-500'
                          : netDebt < 0
                            ? 'text-rose-500'
                            : 'text-slate-400',
                      )}
                    >
                      {debtLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg hover:bg-indigo-500/10 hover:text-indigo-500"
                      onClick={() => setPartyModal(party)}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg hover:bg-rose-500/10 hover:text-rose-500"
                      onClick={() => setDeletePartyModal(party)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                      );
                    })}
                
                {totalPages > 1 && (
                  <div className="flex items-center justify-between p-3 bg-slate-50/50 dark:bg-slate-900/30">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] font-bold uppercase tracking-widest"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </Button>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] font-bold uppercase tracking-widest"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            );
          })()}
            </div>
          )}
        </div>

        <Button
          onClick={handleAddParty}
          variant="outline"
          className="w-full mt-6 h-11 rounded-xl border-dashed border-2 hover:border-solid transition-all font-bold text-[11px] uppercase tracking-widest gap-2 border-indigo-500/30 text-indigo-500 hover:bg-indigo-500/5 hover:border-indigo-500"
        >
          <UserPlus className="w-4 h-4" />
          Add Counterparty
        </Button>
      </CardContent>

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
    </Card>
  );
}
