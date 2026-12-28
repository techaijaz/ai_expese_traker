import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import TransactionPopup from './TransactionPopup';
import categoryReducer, { setCategories } from '@/features/categories/state/categorySlice';
import accountReducer, { getAccounts } from '@/features/accounts/state/accountSlice';
import axiosInstance from '@/utils/axiosInstance';
import httpMethods from '@/utils/httpMethods';

vi.mock('@/utils/axiosInstance');
vi.mock('@/utils/httpMethods', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: { data: [] } })), patch: vi.fn(() => Promise.resolve({ data: {} })), post: vi.fn(() => Promise.resolve({ data: {} })) },
}));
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
  it('offers four tabs and marks the chosen one', async () => {
    open();

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Expense', 'Income', 'Transfer', 'Debt']);
    await act(async () => {
      fireEvent.mouseDown(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(screen.getByRole('tab', { name: 'Income' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('TransactionPopup debt tab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosInstance.get.mockResolvedValue({ data: { data: [] } });
  });

  const openDebt = async () => {
    open();
    await act(async () => {
      fireEvent.mouseDown(screen.getByRole('tab', { name: 'Debt' }));
    });
  };
  const pressed = (name) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

  it('starts on a new loan, lent, with its two directions', async () => {
    await openDebt();

    expect(pressed('Lent')).toBe('true');
    expect(pressed('Borrowed')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Received' })).toBeNull();
  });

  it('moves to the repayment directions, starting on received, and back to lent', async () => {
    await openDebt();

    fireEvent.click(screen.getByRole('button', { name: 'Repayment' }));
    expect(pressed('Received')).toBe('true');
    expect(screen.getByRole('button', { name: 'Paid back' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Lent' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Debt' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Paid back' }));
    expect(pressed('Paid back')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'New loan' }));
    expect(pressed('Lent')).toBe('true');
  });

  it('tells what the chosen direction does', async () => {
    await openDebt();

    expect(screen.getByText(/You give them money\. Your account goes down\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Borrowed' }));
    expect(screen.getByText(/They give you money\. Your account goes up\./)).toBeTruthy();
  });

  describe('what is sent when an entry is saved', () => {
    const prefill = { type: 'repayment', debttype: 'REPAY_OUT', partyId: 'p1', amount: '500', description: 'Paid Ali' };
    const confirm = async () => {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Confirm Transaction' }));
      });
      await waitFor(() => expect(httpMethods.post).toHaveBeenCalled());
      return httpMethods.post.mock.calls[0];
    };

    it('a repayment opens on Debt, Repayment, with its direction, and is saved as that repayment', async () => {
      open({ prefill });

      expect(await screen.findByRole('button', { name: 'Paid back' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByRole('tab', { name: 'Debt' })).toHaveAttribute('aria-selected', 'true');
      const [url, body] = await confirm();

      expect(url).toBe('/transactions');
      expect(body).toMatchObject({ type: 'repayment', debtType: 'REPAY_OUT', partyId: 'p1', amount: 500 });
    });

    it('switching it to a new loan saves a debt, lent, for the same person and amount', async () => {
      open({ prefill });

      fireEvent.click(await screen.findByRole('button', { name: 'New loan' }));
      expect(screen.getByRole('button', { name: 'Lent' })).toHaveAttribute('aria-pressed', 'true');
      const [, body] = await confirm();

      expect(body).toMatchObject({ type: 'debt', debtType: 'LENT', partyId: 'p1', amount: 500 });
    });

    it('a plain debt is saved as a debt, borrowed', async () => {
      open({ prefill: { ...prefill, type: 'debt', debttype: 'BORROWED' } });

      expect(await screen.findByRole('button', { name: 'Borrowed' })).toHaveAttribute('aria-pressed', 'true');
      const [, body] = await confirm();

      expect(body).toMatchObject({ type: 'debt', debtType: 'BORROWED', partyId: 'p1' });
    });
  });
});
