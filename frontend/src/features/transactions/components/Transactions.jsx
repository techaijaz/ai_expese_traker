import { useState } from 'react';
import useTransactionFilters from '@/features/transactions/hooks/useTransactionFilters';
import useTransactionData from '@/features/transactions/hooks/useTransactionData';
import useTransactionUI from '@/features/transactions/hooks/useTransactionUI';
import MonthSummary from './MonthSummary';
import TransactionToolbar from './TransactionToolbar';
import TransactionList from './TransactionList';
import TransactionDetail from './TransactionDetail';
import TransactionPopup from './TransactionPopup';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import useFormat from '@/hooks/useFormat';

export default function Transactions() {
  const filters = useTransactionFilters();
  const data = useTransactionData(filters);
  const ui = useTransactionUI();
  const { formatAmount } = useFormat();
  const [viewing, setViewing] = useState(null);

  // The details close first, so one panel is never opened on top of another
  const from = (action) => (transaction) => {
    setViewing(null);
    action(transaction);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-3.5 p-4 md:p-8">
      <MonthSummary
        dateRange={filters.dateRange}
        setDateRange={filters.setDateRange}
        inflow={data.inflow}
        outflow={data.outflow}
        saved={data.netPrecision}
        overview={data.overview}
      />

      <TransactionToolbar {...filters} accounts={data.accounts} categoriesList={data.categoriesList} parties={data.parties} />

      <TransactionList
        transactions={data.transactionsList}
        loading={data.loading}
        error={data.listError}
        page={filters.page}
        totalPages={data.totalPages}
        startRecord={data.startRecord}
        endRecord={data.endRecord}
        totalRecords={data.totalRecords}
        setPage={filters.setPage}
        onOpen={setViewing}
        onClearFilters={filters.resetFilters}
        onRetry={data.refreshList}
      />

      <TransactionDetail
        transaction={viewing}
        onClose={() => setViewing(null)}
        onEdit={from(ui.handleEdit)}
        onDelete={from(ui.handleDeleteClick)}
      />

      {ui.isEditOpen && (
        <TransactionPopup open={ui.isEditOpen} setOpen={ui.setIsEditOpen} editTransaction={ui.editingTransaction} />
      )}

      <Dialog open={ui.isDeleteOpen} onOpenChange={ui.setIsDeleteOpen}>
        <DialogContent className="z-[1002] max-w-[400px] rounded-3xl border-border bg-bg2 p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-text">Confirm Delete</DialogTitle>
            <DialogDescription className="text-sm text-text3">
              Delete “{ui.deleting?.title || 'Untitled'}” of {formatAmount(ui.deleting?.amount || 0)}? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-end gap-3">
            <Button variant="outline" onClick={() => ui.setIsDeleteOpen(false)} className="rounded-xl border-border bg-bg3 text-text">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => data.confirmDelete(ui.deleting.id, () => ui.setIsDeleteOpen(false))}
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
