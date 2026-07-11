import { useState, useEffect, useCallback } from 'react';
import BudgetService from '../services/BudgetService';

/**
 * useBudgets Custom Hook (SRP).
 * Manages budgets loading state, listing data, and budget CRUD operations.
 */
export default function useBudgets() {
  const [budgets, setBudgets] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchBudgets = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await BudgetService.getPerformance();
    if (res.success) {
      setBudgets(res.data);
    } else {
      setError(res.message);
    }
    setIsLoading(false);
  }, []);

  const addBudget = async (budgetData) => {
    setIsLoading(true);
    const res = await BudgetService.create(budgetData);
    if (res.success) {
      await fetchBudgets();
    }
    setIsLoading(false);
    return res;
  };

  const updateBudget = async (id, budgetData) => {
    setIsLoading(true);
    const res = await BudgetService.update(id, budgetData);
    if (res.success) {
      await fetchBudgets();
    }
    setIsLoading(false);
    return res;
  };

  const deleteBudget = async (id) => {
    setIsLoading(true);
    const res = await BudgetService.delete(id);
    if (res.success) {
      await fetchBudgets();
    }
    setIsLoading(false);
    return res;
  };

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  return {
    budgets,
    isLoading,
    error,
    refresh: fetchBudgets,
    addBudget,
    updateBudget,
    deleteBudget,
  };
}
