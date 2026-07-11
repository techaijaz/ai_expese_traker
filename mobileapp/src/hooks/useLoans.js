import { useState, useEffect, useCallback } from 'react';
import LoanService from '../services/LoanService';

/**
 * useLoans Custom Hook (SRP).
 * Handles loading informal and bank-related loans, prepayments, and EMI calculations.
 */
export default function useLoans() {
  const [personalLoans, setPersonalLoans] = useState([]);
  const [formalLoans, setFormalLoans] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchAllData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [persRes, formRes] = await Promise.all([
        LoanService.getAllPersonal(),
        LoanService.getAllFormal(),
      ]);

      if (persRes.success) setPersonalLoans(persRes.data);
      if (formRes.success) setFormalLoans(formRes.data);

      if (!persRes.success && !formRes.success) {
        setError('Failed to fetch loan information');
      }
    } catch {
      setError('An error occurred while fetching loan data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addPersonalLoan = async (loanData) => {
    setIsLoading(true);
    const res = await LoanService.createPersonal(loanData);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  const settlePersonalLoan = async (id) => {
    setIsLoading(true);
    const res = await LoanService.settlePersonal(id);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  const deletePersonalLoan = async (id) => {
    setIsLoading(true);
    const res = await LoanService.deletePersonal(id);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  const addFormalLoan = async (loanData) => {
    setIsLoading(true);
    const res = await LoanService.createFormal(loanData);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  const payEMI = async (emiData) => {
    setIsLoading(true);
    const res = await LoanService.payEMI(emiData);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  const prepay = async (prepayData) => {
    setIsLoading(true);
    const res = await LoanService.prepay(prepayData);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  const simulatePrepayment = async (id, amount) => {
    return await LoanService.simulatePrepayment({ loanId: id, amount });
  };

  const deleteFormalLoan = async (id) => {
    setIsLoading(true);
    const res = await LoanService.deleteFormal(id);
    if (res.success) await fetchAllData();
    setIsLoading(false);
    return res;
  };

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  return {
    personalLoans,
    formalLoans,
    isLoading,
    error,
    refresh: fetchAllData,
    addPersonalLoan,
    settlePersonalLoan,
    deletePersonalLoan,
    addFormalLoan,
    payEMI,
    prepay,
    simulatePrepayment,
    deleteFormalLoan,
  };
}
