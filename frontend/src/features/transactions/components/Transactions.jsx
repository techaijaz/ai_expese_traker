import React from 'react';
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
      {/* ── SUMMARY KPI CARDS ── */}
      <TransactionSummary
        inflow={data.inflow}
        outflow={data.outflow}
        netPrecision={data.netPrecision}
        totalRecords={data.totalRecords}
        overview={data.overview}
        periodLabel={data.periodLabel}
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
