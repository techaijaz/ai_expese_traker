import { useState, useEffect, useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setTransactions, deleteTransaction } from '@/features/transactions/state/transactionSlice';
import { updateAccount } from '@/features/accounts/state/accountSlice';
import useApi from '@/hooks/useApi';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

export default function useTransactionData(filters) {
  const {
    debouncedSearch,
    category,
    account,
    type,
    party,
    dateRange,
    page,
    limit,
  } = filters;

  const dispatch = useDispatch();
  
  // Redux State
  const { transactions } = useSelector((state) => state.transactions);
  const { categories: groupedCategories } = useSelector((state) => state.category);
  const { accounts = [] } = useSelector((state) => state.accounts);
  const { user } = useSelector((state) => state.auth);
  
  const userObj = user?.user || user;
  const isPro = userObj?.role === 'admin' || userObj?.plan === 'pro';
  
  // API State
  const { data, makeRequest, loading } = useApi();
  const [parties, setParties] = useState([]);
  const [overview, setOverview] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // 1. Fetch Parties
  useEffect(() => {
    const fetchParties = async () => {
      try {
        const res = await api.get('/parties');
        setParties(res.data || []);
      } catch (e) {
        console.error('Failed to fetch parties');
      }
    };
    fetchParties();
  }, []);
  
  // 2. Fetch Transactions
  const fetchTransactions = useCallback(() => {
    const params = {
      page,
      limit,
      search: debouncedSearch || undefined,
      categoryId: category !== 'all' ? category : undefined,
      accountId: account !== 'all' ? account : undefined,
      type: type !== 'all' ? type : undefined,
      partyId: party !== 'all' ? party : undefined,
      dateFrom: dateRange?.from?.toISOString(),
      dateTo: dateRange?.to?.toISOString(),
    };
    makeRequest({ url: '/transactions', method: 'get', params });
  }, [page, limit, debouncedSearch, category, account, type, party, dateRange, makeRequest]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // 3. Fetch Overview
  const fetchOverview = useCallback(async () => {
    try {
      const params = {
        startDate: dateRange?.from?.toISOString(),
        endDate: dateRange?.to?.toISOString(),
        categoryId: category !== 'all' ? category : undefined,
        accountId: account !== 'all' ? account : undefined,
        type: type !== 'all' ? type : undefined,
        partyId: party !== 'all' ? party : undefined,
        search: debouncedSearch || undefined,
      };
      const res = await api.get('/reports/overview', params);
      setOverview(res.data);
    } catch (e) {
      console.error('Failed to fetch overview');
    }
  }, [dateRange, category, account, type, party, debouncedSearch]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Listen for system-wide refresh events
  useEffect(() => {
    const handleRefetch = () => {
      fetchTransactions();
      fetchOverview();
    };
    window.addEventListener('refetch-system-metrics', handleRefetch);
    return () => window.removeEventListener('refetch-system-metrics', handleRefetch);
  }, [fetchTransactions, fetchOverview]);

  // 4. Sync fetched data with Redux
  useEffect(() => {
    if (data) {
      dispatch(setTransactions(data?.data || data?.transactions || data));
    }
  }, [data, dispatch]);

  // 5. Derived Data
  const transactionsList = useMemo(() => (Array.isArray(transactions) ? transactions : []), [transactions]);

  const categoriesList = useMemo(() => {
    const { INCOME = [], EXPENSE = [], TRANSFER = [] } = groupedCategories || {};
    return [...INCOME, ...EXPENSE, ...TRANSFER];
  }, [groupedCategories]);

  const inflow = overview?.currentMonth?.income ?? transactionsList
    .filter((t) => t && ['INCOME', 'income'].includes(t.type || t.categoryType))
    .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  const outflow = overview?.currentMonth?.expense ?? transactionsList
    .filter((t) => t && ['EXPENSE', 'expense'].includes(t.type || t.categoryType))
    .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  const netPrecision = inflow - outflow;

  const totalRecords = data?.pagination?.total ?? (data?.transactions ? data.transactions.length : transactionsList.length);
  const totalPages = data?.pagination?.pages ?? Math.max(1, Math.ceil(totalRecords / limit));
  const startRecord = totalRecords > 0 ? (page - 1) * limit + 1 : 0;
  const endRecord = Math.min(page * limit, totalRecords);

  // 6. Data Actions
  const confirmDelete = async (deletingId, onSuccess) => {
    setIsDeleting(true);
    try {
      const res = await api.delete(`/transactions/${deletingId}`);
      dispatch(deleteTransaction(deletingId));
      if (res?.data?.updatedAccounts) {
        res.data.updatedAccounts.forEach((acc) => dispatch(updateAccount(acc)));
      }
      toast.success('Transaction deleted');
      window.dispatchEvent(new CustomEvent('refetch-system-metrics'));
      onSuccess?.();
    } catch (err) {
      toast.error('Failed to delete transaction');
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    // State & Data
    transactionsList,
    categoriesList,
    accounts,
    parties,
    overview,
    loading,
    isPro,
    inflow,
    outflow,
    netPrecision,
    totalRecords,
    totalPages,
    startRecord,
    endRecord,
    isDeleting,
    // Actions
    fetchTransactions,
    confirmDelete,
    data,
  };
}
