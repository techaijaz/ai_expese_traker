import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import TransactionPopup from './TransactionPopup';
import categoryReducer, { setCategories } from '@/features/categories/state/categorySlice';
import accountReducer, { getAccounts } from '@/features/accounts/state/accountSlice';
import axiosInstance from '@/utils/axiosInstance';

vi.mock('@/utils/axiosInstance');
vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: { data: [] } })) } }));
vi.mock('sonner');

const bank = { id: 'b1', name: 'HDFC', type: 'BANK', balance: 500, isActive: 1, isDefault: 1 };

const open = ({ accounts = [bank], ...props } = {}) => {
  const store = configureStore({ reducer: { accounts: accountReducer, category: categoryReducer, auth: (state = { user: {} }) => state } });
  store.dispatch(getAccounts(accounts));
  render(
    <Provider store={store}>
      <TransactionPopup open setOpen={() => {}} {...props} />
    </Provider>,
  );
  return store;
};

const amount = () => screen.getByPlaceholderText('0.00');

describe('TransactionPopup keeps what the user entered', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosInstance.get.mockResolvedValue({ data: { data: [] } });
  });

  it('when a category is added', async () => {
    const store = open();
    fireEvent.change(amount(), { target: { value: '120' } });

    await act(async () => {
      store.dispatch(setCategories({ INCOME: [], EXPENSE: [{ id: 'c1', name: 'Food' }], TRANSFER: [] }));
    });

    expect(amount()).toHaveValue('120');
  });

  it('when the accounts reload', async () => {
    const store = open();
    fireEvent.change(amount(), { target: { value: '120' } });

    await act(async () => {
      store.dispatch(getAccounts([bank, { id: 'w1', name: 'Paytm', type: 'WALLET', balance: 5, isActive: 1 }]));
    });

    expect(amount()).toHaveValue('120');
  });

  it('and still picks the default account when accounts arrive late', async () => {
    const store = open({ accounts: [] });

    await act(async () => {
      store.dispatch(getAccounts([bank]));
    });

    expect(screen.getByText(/Bal:/)).toHaveTextContent('500');
  });
});

describe('TransactionPopup types', () => {
  it('offers the five as tabs and marks the chosen one', async () => {
    open();

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Expense', 'Income', 'Transfer', 'Debt', 'Repay']);
    await act(async () => {
      fireEvent.mouseDown(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(screen.getByRole('tab', { name: 'Income' })).toHaveAttribute('aria-selected', 'true');
  });
});
