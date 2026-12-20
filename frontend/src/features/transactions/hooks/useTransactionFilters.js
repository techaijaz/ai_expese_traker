import { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { saveFilters } from '@/features/transactions/state/transactionSlice';

const thisMonth = () => ({ from: dayjs().startOf('month').toDate(), to: dayjs().endOf('month').toDate() });

// The store keeps dates as text
const toRange = (saved) => saved ? { from: saved.from ? new Date(saved.from) : undefined, to: saved.to ? new Date(saved.to) : undefined } : undefined;

export default function useTransactionFilters() {
  const dispatch = useDispatch();
  // What was set when the page was last left
  const saved = useSelector((state) => state.transactions.filters);

  const [search, setSearch] = useState(saved?.search ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(saved?.search ?? '');
  const [category, setCategory] = useState(saved?.category ?? 'all');
  const [account, setAccount] = useState(saved?.account ?? 'all');
  const [type, setType] = useState(saved?.type ?? 'all');
  const [party, setParty] = useState(saved?.party ?? 'all');
  const [dateRange, setRange] = useState(() => (saved && 'dateRange' in saved ? toRange(saved.dateRange) : thisMonth()));
  const [page, setPage] = useState(saved?.page ?? 1);
  const [limit] = useState(20);
  const searched = useRef(debouncedSearch);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search === searched.current) return;
      searched.current = search;
      setDebouncedSearch(search);
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    dispatch(
      saveFilters({
        search,
        category,
        account,
        type,
        party,
        page,
        dateRange: dateRange && { from: dateRange.from?.toISOString(), to: dateRange.to?.toISOString() },
      }),
    );
  }, [dispatch, search, category, account, type, party, page, dateRange]);

  // Page 3 of one period means nothing in another
  const setDateRange = (range) => {
    setRange(range);
    setPage(1);
  };

  // Everything that narrows the list; the dates stay where they are
  const resetFilters = () => {
    searched.current = '';
    setSearch('');
    setDebouncedSearch('');
    setCategory('all');
    setAccount('all');
    setType('all');
    setParty('all');
    setPage(1);
  };

  return {
    search,
    debouncedSearch,
    category,
    account,
    type,
    party,
    dateRange,
    page,
    limit,
    setSearch,
    setCategory,
    setAccount,
    setType,
    setParty,
    setDateRange,
    setPage,
    resetFilters,
  };
}
