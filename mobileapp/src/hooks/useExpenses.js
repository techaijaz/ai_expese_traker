import { useState, useEffect, useCallback, useMemo } from 'react';
import ExpenseService from '../services/ExpenseService';
import DashboardService from '../services/DashboardService';
import PartyService from '../services/PartyService';
import {
  toLocalDateStartParam,
  toLocalDateEndParam,
  toLocalDateOnlyParam,
} from '../utils/dateRangeParams';

const defaultDateRange = () => ({
  from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  to: new Date(),
});

export default function useExpenses() {
  const [transactions, setTransactions] = useState([]);
  const [overview, setOverview] = useState(null);
  const [parties, setParties] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState('all');
  const [category, setCategory] = useState('all');
  const [account, setAccount] = useState('all');
  const [party, setParty] = useState('all');
  const [dateRange, setDateRange] = useState(defaultDateRange);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, type, category, account, party, dateRange]);

  const buildParams = useCallback(() => {
    const params = { page, limit };
    if (debouncedSearch?.trim()) params.search = debouncedSearch.trim();
    if (type && type !== 'all') params.type = type;
    if (category && category !== 'all') params.categoryId = category;
    if (account && account !== 'all') params.accountId = account;
    if (party && party !== 'all') params.partyId = party;
    if (dateRange?.from) params.dateFrom = toLocalDateStartParam(dateRange.from);
    if (dateRange?.from || dateRange?.to) {
      params.dateTo = toLocalDateEndParam(dateRange.to || dateRange.from);
    }
    return params;
  }, [page, limit, debouncedSearch, type, category, account, party, dateRange]);

  const buildOverviewParams = useCallback(() => {
    const params = { period: 'custom' };
    if (debouncedSearch?.trim()) params.search = debouncedSearch.trim();
    if (type && type !== 'all') params.type = type;
    if (category && category !== 'all') params.categoryId = category;
    if (account && account !== 'all') params.accountId = account;
    if (party && party !== 'all') params.partyId = party;
    if (dateRange?.from) params.startDate = toLocalDateOnlyParam(dateRange.from);
    if (dateRange?.from || dateRange?.to) {
      params.endDate = toLocalDateOnlyParam(dateRange.to || dateRange.from);
    }
    return params;
  }, [debouncedSearch, type, category, account, party, dateRange]);

  useEffect(() => {
    PartyService.getAll()
      .then((res) => {
        if (res.success) setParties(res.data || []);
      })
      .catch(() => {});
  }, []);

  const fetchTransactions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const params = buildParams();
    try {
      const txRes = await ExpenseService.getAll(params);
      if (txRes.success) {
        setTransactions(txRes.data?.transactions || []);
        const pagination = txRes.data?.pagination;
        setTotalRecords(pagination?.total ?? 0);
        setTotalPages(pagination?.pages ?? 1);
      } else {
        setError(txRes.message || 'Failed to load transactions.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transactions.');
    } finally {
      setIsLoading(false);
    }
  }, [buildParams]);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await DashboardService.getOverview(buildOverviewParams());
      if (res.success) setOverview(res.data);
    } catch {
      // non-blocking
    }
  }, [buildOverviewParams]);

  useEffect(() => {
    fetchTransactions();
    fetchOverview();
  }, [fetchTransactions, fetchOverview]);

  const transactionsList = useMemo(
    () => (Array.isArray(transactions) ? transactions.filter(Boolean) : []),
    [transactions],
  );

  const inflow =
    overview?.currentMonth?.income ??
    transactionsList
      .filter((t) => ['INCOME', 'income'].includes(t.type))
      .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  const outflow =
    overview?.currentMonth?.expense ??
    transactionsList
      .filter((t) => ['EXPENSE', 'expense'].includes(t.type))
      .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  const netPrecision = inflow - outflow;
  const startRecord = totalRecords > 0 ? (page - 1) * limit + 1 : 0;
  const endRecord = Math.min(page * limit, totalRecords);

  const resetFilters = useCallback(() => {
    setSearch('');
    setDebouncedSearch('');
    setType('all');
    setCategory('all');
    setAccount('all');
    setParty('all');
    setDateRange(defaultDateRange());
    setPage(1);
  }, []);

  const refresh = useCallback(async () => {
    await Promise.all([fetchTransactions(), fetchOverview()]);
  }, [fetchTransactions, fetchOverview]);

  const addTransaction = async (data) => {
    const response = await ExpenseService.add(data);
    if (response.success) await refresh();
    return response;
  };

  const updateTransaction = async (id, data) => {
    const response = await ExpenseService.update(id, data);
    if (response.success) await refresh();
    return response;
  };

  const deleteTransaction = async (id) => {
    const response = await ExpenseService.delete(id);
    if (response.success) await refresh();
    return response;
  };

  const confirmDelete = async (id, onSuccess) => {
    setIsDeleting(true);
    try {
      const res = await ExpenseService.delete(id);
      if (res.success) {
        await refresh();
        onSuccess?.();
      }
      return res;
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    transactions: transactionsList,
    overview,
    parties,
    inflow,
    outflow,
    netPrecision,
    isLoading,
    isDeleting,
    error,
    page,
    setPage,
    totalPages,
    totalRecords,
    startRecord,
    endRecord,
    search,
    setSearch,
    type,
    setType,
    category,
    setCategory,
    account,
    setAccount,
    party,
    setParty,
    dateRange,
    setDateRange,
    resetFilters,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    confirmDelete,
    refresh,
  };
}
