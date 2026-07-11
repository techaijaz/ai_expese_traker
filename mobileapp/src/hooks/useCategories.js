import { useState, useEffect, useCallback } from 'react';
import CategoryService from '../services/CategoryService';

/**
 * useCategories Custom Hook (SRP).
 * Manages category state and listing.
 */
export default function useCategories() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await CategoryService.getAll();
    if (res.success) {
      setCategories(res.data);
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
    isLoading,
    error,
    refresh: fetchCategories,
    addCategory,
    deleteCategory,
  };
}
