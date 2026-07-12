import { useState, useEffect, useCallback } from 'react';
import CategoryService from '../services/CategoryService';

/**
 * useCategories Custom Hook (SRP).
 * Manages category state and listing.
 */
const EMPTY_GROUPED = { INCOME: [], EXPENSE: [], TRANSFER: [] };

export default function useCategories() {
  const [grouped, setGrouped] = useState(EMPTY_GROUPED);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await CategoryService.getGrouped();
    if (res.success) {
      const g = res.data || EMPTY_GROUPED;
      setGrouped({
        INCOME: g.INCOME || [],
        EXPENSE: g.EXPENSE || [],
        TRANSFER: g.TRANSFER || [],
      });
      setCategories([
        ...(g.INCOME || []),
        ...(g.EXPENSE || []),
        ...(g.TRANSFER || []),
      ]);
    } else {
      setError(res.message);
    }
    setIsLoading(false);
  }, []);

  const addCategory = async (categoryData) => {
    setIsLoading(true);
    const res = await CategoryService.create(categoryData);
    if (res.success) await fetchCategories();
    setIsLoading(false);
    return res;
  };

  const updateCategory = async (id, categoryData) => {
    setIsLoading(true);
    const res = await CategoryService.update(id, categoryData);
    if (res.success) await fetchCategories();
    setIsLoading(false);
    return res;
  };

  const deleteCategory = async (id) => {
    setIsLoading(true);
    const res = await CategoryService.delete(id);
    if (res.success) await fetchCategories();
    setIsLoading(false);
    return res;
  };

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  return {
    categories,
    grouped,
    isLoading,
    error,
    refresh: fetchCategories,
    addCategory,
    updateCategory,
    deleteCategory,
  };
}
