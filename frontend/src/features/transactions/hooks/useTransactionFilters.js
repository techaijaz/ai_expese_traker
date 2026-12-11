import { useState, useEffect } from 'react';

export default function useTransactionFilters() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [account, setAccount] = useState('all');
  const [type, setType] = useState('all');
  const [party, setParty] = useState('all');
  const [dateRange, setRange] = useState({
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  });
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  // Page 3 of one period means nothing in another
  const setDateRange = (range) => {
    setRange(range);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('all');
    setAccount('all');
    setType('all');
    setParty('all');
    setDateRange({
      from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      to: new Date(),
    });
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
