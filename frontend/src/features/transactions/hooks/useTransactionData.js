import useDataChanged from '@/hooks/useDataChanged';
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
    setPage,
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
  const overviewGenerationRef = useRef(0);
  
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

        // The last row of the last page may be gone
        const lastPage = Math.max(1, payload?.pagination?.pages ?? 1);
        if (params.page > lastPage) setPage(lastPage);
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
    [buildTransactionParams, dispatch, setPage],
  );

  useEffect(() => {
    fetchTransactions().catch(() => {});
  }, [fetchTransactions]);

  // 3. Fetch Overview
  const fetchOverview = useCallback(async () => {
    const generation = ++overviewGenerationRef.current;
    try {
      const params = {
        // Cleared dates show every entry, so the totals cover every entry too
        period: dateRange?.from ? 'custom' : 'all',
        startDate: toLocalDateOnlyParam(dateRange?.from),
        endDate: toLocalDateOnlyParam(dateRange?.to || dateRange?.from),
        categoryId: category !== 'all' ? category : undefined,
        accountId: account !== 'all' ? account : undefined,
        type: type !== 'all' ? type : undefined,
        partyId: party !== 'all' ? party : undefined,
        search: debouncedSearch || undefined,
      };
      const res = await api.get('/reports/overview', params);
      if (generation === overviewGenerationRef.current) setOverview(res.data);
    } catch (e) {
      if (generation !== overviewGenerationRef.current) return;
      // Totals of an earlier filter would be wrong for this one
      setOverview(null);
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

  useDataChanged(() => refreshList().catch(() => {}));

  // 4. Derived Data
  const transactionsList = useMemo(() => (Array.isArray(transactions) ? transactions : []), [transactions]);

  const categoriesList = useMemo(() => {
    const { INCOME = [], EXPENSE = [], TRANSFER = [] } = groupedCategories || {};
    return [...INCOME, ...EXPENSE, ...TRANSFER];
  }, [groupedCategories]);

  // Only the server has every row; the page on screen can't be added up for totals
  const inflow = overview?.currentMonth?.income ?? null;
  const outflow = overview?.currentMonth?.expense ?? null;
  const netPrecision = inflow === null ? null : inflow - outflow;

  const from = dateRange?.from;
  const to = dateRange?.to || from;
  const fromTheFirst = from?.getDate() === 1 && to.getMonth() === from.getMonth() && to.getFullYear() === from.getFullYear();
  const periodLabel = fromTheFirst ? 'vs last month' : 'vs previous period';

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
      const emi = res?.data?.reopenedEmi;
      toast.success(emi ? `Deleted. EMI #${emi} is due again.` : 'Transaction deleted');
      onSuccess?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete transaction');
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
    periodLabel,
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
