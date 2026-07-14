import { useEffect, useState, useMemo } from 'react';
import dayjs from 'dayjs';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import {
  setLoans,
  updateLoan,
  removeLoan,
} from '@/features/loans/state/loanSlice';
import {
  setAccounts,
  updateAccount,
} from '@/features/accounts/state/accountSlice';
import useFormat from '@/hooks/useFormat';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Plus, Landmark, Users } from 'lucide-react';
import { cn } from '@/utils/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
// Sub-components
import PersonalDebtTab from './PersonalDebtTab';
import FormalLoansTab from './FormalLoansTab';

// Popups
import AddLoanPopup from '@/features/loans/components/AddLoanPopup';
import AddFormalLoanPopup from '@/features/loans/components/AddFormalLoanPopup';
import PayEMIPopup from '@/features/loans/components/PayEMIPopup';
import PrepaymentPopup from '@/features/loans/components/PrepaymentPopup';
import LoanSchedulePopup from '@/features/loans/components/LoanSchedulePopup';

export default function Loans() {
  const dispatch = useDispatch();
  const { loans } = useSelector((state) => state.loans);
  const { accounts = [] } = useSelector((state) => state.accounts);
  const { formatAmount } = useFormat();

  // Tab & Popup States
  const [activeTab, setActiveTab] = useState('PERSONAL');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editLoan, setEditLoan] = useState(null);
  const [formalLoans, setFormalLoans] = useState([]);
  const [isFormalLoanOpen, setIsFormalLoanOpen] = useState(false);
  const [isPayEMIOpen, setIsPayEMIOpen] = useState(false);
  const [isPrepayOpen, setIsPrepayOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [selectedFormalLoan, setSelectedFormalLoan] = useState(null);
  const [editFormalLoan, setEditFormalLoan] = useState(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [loanToDelete, setLoanToDelete] = useState(null);
  const [deleteType, setDeleteType] = useState('PERSONAL'); // 'PERSONAL' or 'FORMAL'
  const [isDeleting, setIsDeleting] = useState(false);

  // Filter States
  const [partyFilter, setPartyFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [parties, setParties] = useState([]);
  const [expandedParties, setExpandedParties] = useState(new Set());

  // Data Fetching
  const fetchFormalLoans = async () => {
    try {
      const res = await api.get('/formal-loans');
      setFormalLoans(res.data.data || res.data || []);
    } catch (e) {
      console.error('Failed to fetch formal loans');
    }
  };

  const fetchAllLoansData = () => {
    api
      .get('/loans')
      .then((res) => dispatch(setLoans(res.data.data || res.data)))
      .catch(() => {});
    api
      .get('/parties')
      .then((res) => setParties(res.data.data || res.data || []))
      .catch(() => {});
    api
      .get('/accounts')
      .then((res) => dispatch(setAccounts(res.data.data || res.data)))
      .catch(() => {});
    fetchFormalLoans();
  };

  useEffect(() => {
    fetchAllLoansData();
    window.addEventListener('refetch-system-metrics', fetchAllLoansData);
    return () =>
      window.removeEventListener('refetch-system-metrics', fetchAllLoansData);
  }, []);

  // Handlers
  const confirmDelete = (loanId, type) => {
    setLoanToDelete(loanId);
    setDeleteType(type);
    setIsDeleteOpen(true);
  };

  const executeDelete = async () => {
    if (!loanToDelete) return;
    setIsDeleting(true);
    
    if (deleteType === 'PERSONAL') {
      try {
        await api.delete(`/loans/${loanToDelete}`);
        dispatch(removeLoan(loanToDelete));
        toast.success('Record deleted successfully');
        fetchAllLoansData();
        setIsDeleteOpen(false);
      } catch (e) {
        toast.error(e?.response?.data?.message || 'Failed to delete record');
      }
    } else {
      try {
        await api.delete(`/formal-loans/${loanToDelete}`);
        toast.success('Formal loan deleted successfully');
        fetchFormalLoans();
        setIsDeleteOpen(false);
      } catch (e) {
        toast.error(e?.response?.data?.message || 'Failed to delete formal loan');
      }
    }
    
    setIsDeleting(false);
  };

  const toggleExpand = (partyId) => {
    const newExpanded = new Set(expandedParties);
    if (newExpanded.has(partyId)) newExpanded.delete(partyId);
    else newExpanded.add(partyId);
    setExpandedParties(newExpanded);
  };

  // Metrics from party netDebt (source of truth for imported + live debt)
  const metrics = useMemo(() => {
    let totalLent = 0;
    let totalBorrowed = 0;
    let activeCount = 0;
    parties.forEach((party) => {
      const netDebt = Number(party.netDebt) || 0;
      if (netDebt > 0) {
        totalLent += netDebt;
        activeCount += 1;
      } else if (netDebt < 0) {
        totalBorrowed += Math.abs(netDebt);
        activeCount += 1;
      }
    });
    return {
      totalLent,
      totalBorrowed,
      netPosition: totalLent - totalBorrowed,
      activeCount,
    };
  }, [parties]);

  const formalMetrics = useMemo(() => {
    const active = formalLoans.filter((l) => l && l.status === 'ACTIVE');
    const totalOutstanding = active.reduce(
      (s, l) => s + l.outstandingBalance,
      0,
    );
    const monthlyEMI = active.reduce((s, l) => s + l.emiAmount, 0);
    return {
      totalOutstanding,
      monthlyEMI,
      activeCount: active.length,
    };
  }, [formalLoans]);

  const consolidatedLedger = useMemo(() => {
    const loanGroups = loans.filter(Boolean).reduce((acc, loan) => {
      const partyId = loan.party?.publicId || loan.party?.id || 'unknown';
      if (!acc[partyId]) {
        acc[partyId] = {
          party: loan.party,
          loans: [],
          lastActivity: loan.date || loan.createdAt,
        };
      }
      acc[partyId].loans.push(loan);
      const loanDate = loan.date || loan.createdAt;
      if (new Date(loanDate) > new Date(acc[partyId].lastActivity)) {
        acc[partyId].lastActivity = loanDate;
      }
      return acc;
    }, {});

    return parties
      .filter((party) => {
        const partyId = party.publicId || party.id;
        if (partyFilter !== 'ALL' && partyId !== partyFilter) return false;

        const netBalance = Number(party.netDebt) || 0;
        const group = loanGroups[partyId];
        const filteredLoans = dateFilter
          ? (group?.loans || []).filter(
              (loan) =>
                dayjs(loan.date || loan.createdAt).format('YYYY-MM-DD') ===
                dayjs(dateFilter).format('YYYY-MM-DD'),
            )
          : group?.loans || [];

        if (dateFilter && filteredLoans.length === 0) return false;
        return netBalance !== 0 || filteredLoans.length > 0;
      })
      .map((party) => {
        const partyId = party.publicId || party.id;
        const group = loanGroups[partyId];
        const filteredLoans = dateFilter
          ? (group?.loans || []).filter(
              (loan) =>
                dayjs(loan.date || loan.createdAt).format('YYYY-MM-DD') ===
                dayjs(dateFilter).format('YYYY-MM-DD'),
            )
          : group?.loans || [];
        const netBalance = Number(party.netDebt) || 0;

        return {
          id: partyId,
          party,
          netBalance,
          totalLent:
            netBalance > 0
              ? netBalance
              : filteredLoans
                  .filter((l) => l.type === 'LENT')
                  .reduce((s, l) => s + (Number(l.amount) || 0), 0),
          totalBorrowed:
            netBalance < 0
              ? Math.abs(netBalance)
              : filteredLoans
                  .filter((l) => l.type === 'BORROWED')
                  .reduce((s, l) => s + (Number(l.amount) || 0), 0),
          lastActivity: group?.lastActivity || party.updatedAt,
          loans: filteredLoans,
        };
      })
      .sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity));
  }, [parties, loans, partyFilter, dateFilter]);

  return (
    <div className="page-body bg-[var(--bg)] min-h-screen pb-24 md:pb-12">
      <div className="max-w-[1400px] mx-auto w-full">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 mb-10 px-1">
          <div className="space-y-2">
            <h1 className="text-2xl md:text-4xl font-black text-foreground tracking-tight flex items-center gap-3 text-balance">
              Debt{' '}
              <span className="text-accent drop-shadow-[0_0_20px_rgba(var(--accent-glow),0.5)]">
                Center
              </span>
            </h1>
            <p className="text-[13px] md:text-sm text-muted-foreground font-medium max-w-sm leading-relaxed opacity-80">
              Orchestrate personal commitments and formal protocols in one
              command center.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-5">
            {/* Premium Sliding Tabs */}
            <div className="relative flex p-1 bg-muted/20 backdrop-blur-xl border border-border/40 rounded-[22px] w-full sm:w-auto overflow-hidden shadow-inner group">
              <div
                className="absolute inset-y-1 rounded-[18px] bg-accent shadow-[0_0_20px_rgba(var(--accent-glow),0.3)] transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] border border-white/10"
                style={{
                  left: '4px',
                  width: 'calc(50% - 6px)',
                  transform:
                    activeTab === 'PERSONAL'
                      ? 'translateX(0)'
                      : 'translateX(calc(100% + 4px))',
                }}
              />
              <button
                onClick={() => setActiveTab('PERSONAL')}
                className={cn(
                  'relative z-10 flex-1 sm:w-44 py-3.5 rounded-[18px] flex items-center justify-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] transition-colors duration-500',
                  activeTab === 'PERSONAL'
                    ? 'text-white'
                    : 'text-muted-foreground/60 hover:text-foreground',
                )}
              >
                <Users
                  className={cn(
                    'h-4 w-4 transition-transform duration-500',
                    activeTab === 'PERSONAL' && 'scale-110',
                  )}
                />
                Personal
              </button>
              <button
                onClick={() => setActiveTab('FORMAL')}
                className={cn(
                  'relative z-10 flex-1 sm:w-44 py-3.5 rounded-[18px] flex items-center justify-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] transition-colors duration-500',
                  activeTab === 'FORMAL'
                    ? 'text-white'
                    : 'text-muted-foreground/60 hover:text-foreground',
                )}
              >
                <Landmark
                  className={cn(
                    'h-4 w-4 transition-transform duration-500',
                    activeTab === 'FORMAL' && 'scale-110',
                  )}
                />
                Formal
              </button>
            </div>

            <div className="hidden sm:block">
              {activeTab === 'FORMAL' ? (
                <Button
                  onClick={() => setIsFormalLoanOpen(true)}
                  className="h-14 px-10 gap-3 bg-gradient-to-r from-accent to-accent/80 hover:opacity-90 rounded-[22px] shadow-2xl shadow-accent/20 text-white font-black text-[11px] uppercase tracking-widest transition-all hover:scale-[1.03] active:scale-[0.97] border-none group"
                >
                  <Plus className="h-4 w-4 group-hover:rotate-90 transition-transform duration-300" />
                  New Protocol
                </Button>
              ) : (
                <Button
                  onClick={() => setIsDialogOpen(true)}
                  className="h-14 px-10 gap-3 bg-gradient-to-r from-accent to-accent/80 hover:opacity-90 rounded-[22px] shadow-2xl shadow-accent/20 text-white font-black text-[11px] uppercase tracking-widest transition-all hover:scale-[1.03] active:scale-[0.97] border-none group"
                >
                  <Plus className="h-4 w-4 group-hover:rotate-90 transition-transform duration-300" />
                  New Commitment
                </Button>
              )}
            </div>
          </div>
        </div>

        {activeTab === 'PERSONAL' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <PersonalDebtTab
              metrics={metrics}
              consolidatedLedger={consolidatedLedger}
              parties={parties}
              partyFilter={partyFilter}
              setPartyFilter={setPartyFilter}
              dateFilter={dateFilter}
              setDateFilter={setDateFilter}
              isCalendarOpen={isCalendarOpen}
              setIsCalendarOpen={setIsCalendarOpen}
              expandedParties={expandedParties}
              toggleExpand={toggleExpand}
              onEdit={(l) => {
                setEditLoan(l);
                setIsDialogOpen(true);
              }}
              onDelete={(id) => confirmDelete(id, 'PERSONAL')}
              onAction={() => setIsDialogOpen(true)}
              formatAmount={formatAmount}
              accounts={accounts}
            />
          </div>
        )}

        {activeTab === 'FORMAL' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <FormalLoansTab
              formalMetrics={formalMetrics}
              formalLoans={formalLoans}
              formatAmount={formatAmount}
              onPrepay={(l) => {
                setSelectedFormalLoan(l);
                setIsPrepayOpen(true);
              }}
              onSchedule={(l) => {
                setSelectedFormalLoan(l);
                setIsScheduleOpen(true);
              }}
              onPayEMI={(l) => {
                setSelectedFormalLoan(l);
                setIsPayEMIOpen(true);
              }}
              onEdit={(l) => {
                setEditFormalLoan(l);
                setIsFormalLoanOpen(true);
              }}
              onDelete={(id) => confirmDelete(id, 'FORMAL')}
            />
          </div>
        )}
      </div>

      {/* Mobile FAB */}
      <div className="fixed bottom-8 right-8 z-50 sm:hidden">
        <Button
          size="icon"
          className="h-16 w-16 rounded-full shadow-2xl animate-in zoom-in duration-500 bg-accent hover:opacity-90 text-white shadow-accent/40 border-none"
          onClick={() =>
            activeTab === 'FORMAL'
              ? setIsFormalLoanOpen(true)
              : setIsDialogOpen(true)
          }
        >
          <Plus className="h-6 w-6" />
        </Button>
      </div>

      {/* Popups */}
      <AddLoanPopup
        open={isDialogOpen}
        setOpen={(v) => {
          setIsDialogOpen(v);
          if (!v) setEditLoan(null);
        }}
        editLoan={editLoan}
        onSaved={fetchAllLoansData}
      />
      <AddFormalLoanPopup
        open={isFormalLoanOpen}
        setOpen={(v) => {
          setIsFormalLoanOpen(v);
          if (!v) setEditFormalLoan(null);
        }}
        onSaved={fetchFormalLoans}
        editLoan={editFormalLoan}
      />
      {selectedFormalLoan && (
        <>
          <PayEMIPopup
            open={isPayEMIOpen}
            setOpen={setIsPayEMIOpen}
            loanId={selectedFormalLoan.publicId || selectedFormalLoan.id}
            onPaid={fetchFormalLoans}
          />
          <PrepaymentPopup
            open={isPrepayOpen}
            setOpen={setIsPrepayOpen}
            loanId={selectedFormalLoan.publicId || selectedFormalLoan.id}
            loanName={selectedFormalLoan.bankName}
            outstanding={selectedFormalLoan.outstandingBalance}
            onPaid={fetchFormalLoans}
          />
          <LoanSchedulePopup
            open={isScheduleOpen}
            setOpen={setIsScheduleOpen}
            loanId={selectedFormalLoan.publicId || selectedFormalLoan.id}
            loanName={selectedFormalLoan.bankName}
          />
        </>
      )}

      {isDeleteOpen && (
        <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <DialogContent className="max-w-[400px] p-6 bg-[var(--bg2)] border-[var(--border)] rounded-3xl shadow-2xl z-[1002]">
            <DialogHeader className="mb-4">
              <DialogTitle className="text-xl font-bold text-[var(--text)]">Confirm Delete</DialogTitle>
              <DialogDescription className="text-sm text-[var(--text3)] mt-2">
                {deleteType === 'PERSONAL' 
                  ? 'Are you sure you want to delete this record? This will also reverse the balance effect on your account.'
                  : 'Are you sure you want to delete this formal loan? This action is irreversible.'}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 justify-end mt-4">
              <Button
                variant="outline"
                onClick={() => setIsDeleteOpen(false)}
                className="rounded-xl bg-[var(--bg3)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--bg4)] hover:text-[var(--text)]"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={executeDelete}
                disabled={isDeleting}
                className="rounded-xl"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
