import { useState, useEffect, useCallback } from 'react';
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
      setAccounts(res.data);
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

  const deleteAccount = async (id) => {
    setIsLoading(true);
    const res = await AccountService.delete(id);
    if (res.success) await fetchAccounts();
    setIsLoading(false);
    return res;
  };

  const transferFunds = async (transferData) => {
    setIsLoading(true);
    const res = await AccountService.transferFunds(transferData);
    if (res.success) await fetchAccounts();
    setIsLoading(false);
    return res;
  };

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const totalBalance = accounts.reduce((acc, curr) => acc + (Number(curr.balance) || 0), 0);

  return {
    accounts,
    totalBalance,
    isLoading,
    error,
    refresh: fetchAccounts,
    addAccount,
    deleteAccount,
    transferFunds,
  };
}
