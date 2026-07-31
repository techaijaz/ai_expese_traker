import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { setTransactions, deleteTransaction } from '@/features/transactions/state/transactionSlice';
import { updateAccount } from '@/features/accounts/state/accountSlice';
import api from '@/utils/httpMethods';
import {
  toLocalDateStartParam,
  toLocalDateEndParam,
  toLocalDateOnlyParam,
} from '@/utils/dateRangeParams';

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
  const [listData, setListData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [parties, setParties] = useState([]);
  const [overview, setOverview] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const fetchGenerationRef = useRef(0);
  
  // 1. Fetch Parties
  useEffect(() => {
    const fetchParties = async () => {
      try {
        const res = await api.get('/parties');
        setParties(res.data || []);
      } catch (e) {
        if (!e?.isNetworkError) {
          console.error('Failed to fetch parties', e);
        }
      }
    };
    fetchParties();
  }, []);
  
  const buildTransactionParams = useCallback(
    (overrides = {}) => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      categoryId: category !== 'all' ? category : undefined,
      accountId: account !== 'all' ? account : undefined,
      type: type !== 'all' ? type : undefined,
      partyId: party !== 'all' ? party : undefined,
      dateFrom: toLocalDateStartParam(dateRange?.from),
      // Inclusive end day — critical for single-date filters
      dateTo: toLocalDateEndParam(dateRange?.to || dateRange?.from),
      ...overrides,
    }),
    [page, limit, debouncedSearch, category, account, type, party, dateRange],
  );

  // 2. Fetch Transactions
  const fetchTransactions = useCallback(
    async (overrides = {}) => {
      const generation = ++fetchGenerationRef.current;
      const params = buildTransactionParams(overrides);
      setLoading(true);

      try {
        const res = await api.get('/transactions', params);
        if (generation !== fetchGenerationRef.current) return;

        const payload = res?.data ?? res;
        setListData(payload);
        dispatch(setTransactions(payload?.transactions || []));
      } catch (e) {
        if (generation !== fetchGenerationRef.current) return;
        if (!e?.isNetworkError) {
          console.error('Failed to fetch transactions', e);
        }
      } finally {
        if (generation === fetchGenerationRef.current) {
          setLoading(false);
        }
      }
    },
    [buildTransactionParams, dispatch],
  );

  useEffect(() => {
    fetchTransactions().catch(() => {});
  }, [fetchTransactions]);

  // 3. Fetch Overview
  const fetchOverview = useCallback(async () => {
    try {
      const params = {
        period: 'custom',
        startDate: toLocalDateOnlyParam(dateRange?.from),
        endDate: toLocalDateOnlyParam(dateRange?.to || dateRange?.from),
        categoryId: category !== 'all' ? category : undefined,
        accountId: account !== 'all' ? account : undefined,
        type: type !== 'all' ? type : undefined,
        partyId: party !== 'all' ? party : undefined,
        search: debouncedSearch || undefined,
      };
      const res = await api.get('/reports/overview', params);
      setOverview(res.data);
    } catch (e) {
      if (!e?.isNetworkError) {
        console.error('Failed to fetch overview', e);
      }
    }
  }, [dateRange, category, account, type, party, debouncedSearch]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const refreshList = useCallback(async () => {
    await Promise.all([fetchTransactions(), fetchOverview()]);
  }, [fetchTransactions, fetchOverview]);

  const refreshAfterMutation = useCallback(async () => {
    await Promise.all([fetchTransactions({ page: 1 }), fetchOverview()]);
  }, [fetchTransactions, fetchOverview]);

  // Listen for system-wide refresh events
  useEffect(() => {
    const handleRefetch = () => {
      refreshList().catch(() => {});
    };
    window.addEventListener('refetch-system-metrics', handleRefetch);
    return () => window.removeEventListener('refetch-system-metrics', handleRefetch);
  }, [refreshList]);

  // 4. Derived Data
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

  const totalRecords =
    listData?.pagination?.total ?? transactionsList.length;
  const totalPages =
    listData?.pagination?.pages ?? Math.max(1, Math.ceil(totalRecords / limit));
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
      } else if (res?.data?.data?.updatedAccounts) {
        res.data.data.updatedAccounts.forEach((acc) =>
          dispatch(updateAccount(acc)),
        );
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
    refreshList,
    refreshAfterMutation,
    confirmDelete,
  };
}
