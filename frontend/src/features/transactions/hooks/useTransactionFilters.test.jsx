import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect } from 'vitest';
import transactionReducer, { saveFilters } from '../state/transactionSlice';
import useTransactionFilters from './useTransactionFilters';

const filtersOpenedWith = (dateRange) => {
  const store = configureStore({ reducer: { transactions: transactionReducer } });
  store.dispatch(saveFilters({ search: '', category: 'all', account: 'all', type: 'all', party: 'p1', page: 1, dateRange }));
  return renderHook(() => useTransactionFilters(), { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> }).result.current;
};

describe('the saved date range', () => {
  it.each([null, undefined])('%s means all time, which MonthSummary can name', (saved) => {
    expect(filtersOpenedWith(saved).dateRange).toBeUndefined();
  });

  it('keeps a saved range as dates', () => {
    const { dateRange } = filtersOpenedWith({ from: '2026-11-01T00:00:00.000Z', to: '2026-11-30T00:00:00.000Z' });
    expect(dateRange.from).toBeInstanceOf(Date);
  });
});
