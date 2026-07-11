import { useState, useEffect, useCallback } from 'react';
import ExpenseService from '../services/ExpenseService';

/**
 * useExpenses — custom hook for expense list state & logic (SRP).
 * Manages fetching, adding, updating, deleting transactions.
 */
export default function useExpenses() {
  const [transactions, setTransactions] = useState([]);
  const [totals, setTotals] = useState({ income: 0, expense: 0, net: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchTransactions = useCallback(async (params = {}) => {
    setIsLoading(true);
    setError(null);
    try {
      const [txRes, totalsRes] = await Promise.all([
        ExpenseService.getAll({ page, limit: 20, ...params }),
        ExpenseService.getTotals(params),
      ]);

      if (txRes.success) {
        setTransactions(txRes.data?.transactions || []);
        setTotalPages(txRes.data?.totalPages || 1);
      }
      if (totalsRes.success) {
        setTotals({
          income: totalsRes.data?.totalIncome || 0,
          expense: totalsRes.data?.totalExpense || 0,
          net: totalsRes.data?.netFlow || 0,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transactions.');
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions, refreshKey]);

  const addTransaction = async (data) => {
    const response = await ExpenseService.add(data);
    if (response.success) {
      setRefreshKey((k) => k + 1);
    }
    return response;
  };

  const updateTransaction = async (id, data) => {
    const response = await ExpenseService.update(id, data);
    if (response.success) {
      setRefreshKey((k) => k + 1);
    }
    return response;
  };

  const deleteTransaction = async (id) => {
    const response = await ExpenseService.delete(id);
    if (response.success) {
      setRefreshKey((k) => k + 1);
    }
    return response;
  };

  const refresh = () => setRefreshKey((k) => k + 1);

  return {
    transactions,
    totals,
    isLoading,
    error,
    page,
    setPage,
    totalPages,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    refresh,
  };
}
