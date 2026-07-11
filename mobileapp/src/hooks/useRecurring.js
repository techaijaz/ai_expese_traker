import { useState, useEffect, useCallback } from 'react';
import RecurringService from '../services/RecurringService';

/**
 * useRecurring Custom Hook (SRP).
 * Manages recurring transactions list, active toggle status, and logs history.
 */
export default function useRecurring() {
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await RecurringService.getAllTasks();
    if (res.success) {
      setTasks(res.data);
    } else {
      setError(res.message);
    }
    setIsLoading(false);
  }, []);

  const addTask = async (taskData) => {
    setIsLoading(true);
    const res = await RecurringService.createTask(taskData);
    if (res.success) await fetchTasks();
    setIsLoading(false);
    return res;
  };

  const updateTask = async (id, taskData) => {
    setIsLoading(true);
    const res = await RecurringService.updateTask(id, taskData);
    if (res.success) await fetchTasks();
    setIsLoading(false);
    return res;
  };

  const deleteTask = async (id) => {
    setIsLoading(true);
    const res = await RecurringService.deleteTask(id);
    if (res.success) await fetchTasks();
    setIsLoading(false);
    return res;
  };

  const toggleTask = async (id) => {
    setIsLoading(true);
    const res = await RecurringService.toggleTask(id);
    if (res.success) await fetchTasks();
    setIsLoading(false);
    return res;
  };

  const fetchHistory = async (id) => {
    return await RecurringService.getHistory(id);
  };

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  return {
    tasks,
    isLoading,
    error,
    refresh: fetchTasks,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    fetchHistory,
  };
}
