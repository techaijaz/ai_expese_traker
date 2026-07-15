import React from 'react';
import { Plus, History } from 'lucide-react';
import useTransactionFilters from '@/features/transactions/hooks/useTransactionFilters';
import useTransactionData from '@/features/transactions/hooks/useTransactionData';
import useTransactionUI from '@/features/transactions/hooks/useTransactionUI';
import TransactionSummary from './TransactionSummary';
import TransactionFilters from './TransactionFilters';
import TransactionTable from './TransactionTable';
import TransactionPopup from './TransactionPopup';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function Transactions() {
  const filters = useTransactionFilters();

  const data = useTransactionData(filters);

  const ui = useTransactionUI();

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 bg-background min-h-full max-w-[1600px] mx-auto w-full animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-2">
        <div className="flex items-center gap-4">
          <div className="relative group">
            <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full group-hover:bg-primary/30 transition-all duration-700" />
            <div className="relative w-14 h-14 rounded-2xl bg-slate-950 dark:bg-primary flex items-center justify-center border border-white/10 shadow-2xl transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3">
              <History className="w-7 h-7 text-white" />
            </div>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 leading-none">
                Transaction <span className="text-primary italic">Ledger</span>
              </h1>
              <div className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-[9px] font-black text-primary uppercase tracking-widest animate-pulse">
                Live
              </div>
            </div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-[0.2em]">
              Smart Financial Tracking & Flow Analysis
            </p>
          </div>
        </div>

        <Button
          onClick={ui.handleNew}
          className="hidden md:flex h-12 px-8 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary/90 text-white font-black uppercase tracking-widest text-[11px] shadow-2xl shadow-primary/20 transition-all active:scale-95 items-center gap-3 group border-none"
        >
          <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors">
            <Plus className="w-4 h-4 transition-transform group-hover:rotate-90" />
          </div>
          Add New Movement
        </Button>
      </div>

      {/* ── MOBILE FLOATING ACTION BUTTON ── */}
      <div className="md:hidden fixed bottom-6 right-6 z-[100] flex flex-col items-end gap-4 pointer-events-none">
        <div className="pointer-events-auto relative group">
          <div className="absolute inset-0 bg-primary/40 blur-2xl rounded-full animate-pulse group-hover:bg-primary/60 transition-all duration-500" />
          <Button
            onClick={ui.handleNew}
            className="relative w-16 h-16 rounded-2xl bg-slate-950 dark:bg-primary text-white shadow-2xl flex items-center justify-center border border-white/10 active:scale-90 transition-all duration-300"
          >
            <Plus className="w-8 h-8" />
          </Button>
        </div>
      </div>

      {/* ── SUMMARY KPI CARDS ── */}
      <TransactionSummary
        inflow={data.inflow}
        outflow={data.outflow}
        netPrecision={data.netPrecision}
        totalRecords={data.totalRecords}
        overview={data.overview}
      />

      {/* ── CONTROL CENTER (Filters) ── */}
      <TransactionFilters
        search={filters.search}
        setSearch={filters.setSearch}
        dateRange={filters.dateRange}
        setDateRange={filters.setDateRange}
        type={filters.type}
        setType={filters.setType}
        account={filters.account}
        setAccount={filters.setAccount}
        category={filters.category}
        setCategory={filters.setCategory}
        party={filters.party}
        setParty={filters.setParty}
        accounts={data.accounts}
        categoriesList={data.categoriesList}
        parties={data.parties}
        resetFilters={filters.resetFilters}
        setPage={filters.setPage}
      />

      {/* ── TRANSACTION LIST ── */}
      <TransactionTable
        transactions={data.transactionsList}
        loading={data.loading}
        page={filters.page}
        setPage={filters.setPage}
        totalPages={data.totalPages}
        startRecord={data.startRecord}
        endRecord={data.endRecord}
        totalRecords={data.totalRecords}
        handleEdit={ui.handleEdit}
        handleDeleteClick={ui.handleDeleteClick}
      />

      {/* ── MODALS ── */}
      {ui.isEditOpen && (
        <TransactionPopup
          open={ui.isEditOpen}
          setOpen={ui.setIsEditOpen}
          editTransaction={ui.editingTransaction}
          onSuccess={async () => {
            if (!ui.editingTransaction) {
              filters.setPage(1);
              await data.refreshAfterMutation();
            } else {
              await data.refreshList();
            }
            ui.setIsEditOpen(false);
          }}
        />
      )}

      <Dialog open={ui.isDeleteOpen} onOpenChange={ui.setIsDeleteOpen}>
        <DialogContent className="max-w-[400px] p-6 bg-[var(--bg2)] border-[var(--border)] rounded-3xl shadow-2xl z-[1002]">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl font-bold text-[var(--text)]">
              Confirm Delete
            </DialogTitle>
            <DialogDescription className="text-sm text-[var(--text3)] mt-2">
              Are you sure you want to permanently remove this transaction? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-end mt-4">
            <Button
              variant="outline"
              onClick={() => ui.setIsDeleteOpen(false)}
              className="rounded-xl bg-[var(--bg3)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--bg4)] hover:text-[var(--text)]"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                data.confirmDelete(ui.deletingId, () =>
                  ui.setIsDeleteOpen(false),
                )
              }
              disabled={data.isDeleting}
              className="rounded-xl"
            >
              {data.isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
