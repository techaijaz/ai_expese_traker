import { useState, useEffect, useCallback, useMemo } from 'react';
import AccountService from '../services/AccountService';

/**
 * useAccounts Custom Hook (SRP).
 * Manages bank/cash accounts state and operations.
 */
export default function useAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchAccounts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await AccountService.getAll();
    if (res.success) {
      setAccounts(res.data || []);
    } else {
      setError(res.message);
    }
    setIsLoading(false);
  }, []);

  const addAccount = async (accountData) => {
    setIsLoading(true);
    const res = await AccountService.create(accountData);
    if (res.success) await fetchAccounts();
    setIsLoading(false);
    return res;
  };

  const updateAccount = async (id, accountData) => {
    setIsLoading(true);
    const res = await AccountService.update(id, accountData);
    if (res.success) await fetchAccounts();
    setIsLoading(false);
    return res;
  };

  const deleteAccount = async (id) => {
    setIsLoading(true);
    const res = await AccountService.delete(id);
    if (res.success) await fetchAccounts();
    setIsLoading(false);
    return res;
  };

  const transferFunds = async ({ fromAccountId, toAccountId, amount, title }) => {
    setIsLoading(true);
    const res = await AccountService.transferFunds({
      accountId: fromAccountId,
      targetAccountId: toAccountId,
      amount,
      title,
    });
    if (res.success) await fetchAccounts();
    setIsLoading(false);
    return res;
  };

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.isDeleted),
    [accounts],
  );

  const netLiquidity = useMemo(
    () =>
      activeAccounts.reduce((sum, acc) => {
        const bal = Number(acc.balance || 0);
        return acc.type === 'CREDIT_CARD' ? sum - Math.abs(bal) : sum + bal;
      }, 0),
    [activeAccounts],
  );

  const allocation = useMemo(() => {
    if (!activeAccounts.length) {
      return { banking: 0, investments: 0, cash: 0, other: 0, total: 1 };
    }
    let banking = 0;
    let investments = 0;
    let cash = 0;
    let other = 0;
    let totalPositive = 0;

    activeAccounts.forEach((acc) => {
      if (acc.type === 'CREDIT_CARD') return;
      const bal = Math.max(0, Number(acc.balance || 0));
      totalPositive += bal;
      if (acc.type === 'BANK') banking += bal;
      else if (acc.type === 'INVESTMENT') investments += bal;
      else if (acc.type === 'CASH') cash += bal;
      else other += bal;
    });

    return { banking, investments, cash, other, total: totalPositive || 1 };
  }, [activeAccounts]);

  return {
    accounts: activeAccounts,
    netLiquidity,
    allocation,
    isLoading,
    error,
    refresh: fetchAccounts,
    addAccount,
    updateAccount,
    deleteAccount,
    transferFunds,
  };
}
