import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AddAccounts from './AddAccounts';
import accountReducer from '../state/accountSlice';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

// Mock API and Toast
vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const renderWithProviders = (ui, { preloadedState = {} } = {}) => {
  const store = configureStore({
    reducer: {
      accounts: accountReducer,
      auth: authReducer,
    },
    preloadedState: {
      accounts: { accounts: [] },
      auth: { user: { user: { role: 'user', plan: 'free', preferences: { currency: 'INR', decimalPlaces: 2 } } } },
      ...preloadedState
    },
  });
  return render(<Provider store={store}>{ui}</Provider>);
};

describe('AddAccounts Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const open = () => {
    renderWithProviders(<AddAccounts btnLabel="Add New" />);
    fireEvent.click(screen.getByText('Add New'));
  };
  const type = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const submit = (name) => fireEvent.click(screen.getByRole('button', { name }));

  it('offers bank, card, wallet and investment, never cash', async () => {
    open();
    expect((await screen.findAllByRole('tab')).map((t) => t.textContent)).toEqual([
      'Bank', 'Card', 'Wallet', 'Invest',
    ]);
  });

  it.each([['12'], ['abcd']])('refuses "%s" as the last 4 digits', async (digits) => {
    open();
    type('Name', 'HDFC');
    type('Last 4 digits', digits);
    submit('Add account');

    expect(await screen.findByText('Enter exactly 4 digits.')).toBeDefined();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('adds a bank account', async () => {
    api.post.mockResolvedValue({ data: { id: 'new', name: 'New Savings' } });
    open();
    type('Name', 'New Savings');
    type('Last 4 digits', '1234');
    type('Balance today', '500');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Use as default account' }));
    submit('Add account');

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/accounts', expect.objectContaining({
        name: 'New Savings', type: 'BANK', accountNumber: '1234', balance: 500, isDefault: 1,
      }));
      expect(toast.success).toHaveBeenCalledWith('Account added');
    });
  });

  it('saves a card that has no network, as bell-made cards do', async () => {
    api.get.mockResolvedValue({ data: { amount: 0 } });
    api.patch.mockResolvedValue({ data: { id: 'card', name: 'SBI Card' } });
    renderWithProviders(
      <AddAccounts editAccount={{ id: 'card', name: 'SBI Card', type: 'CREDIT_CARD', accountNumber: '1234', balance: -10 }} />
    );

    await waitFor(() => expect(screen.getByLabelText('Owed when you added it')).not.toBeDisabled());
    type('Credit limit', '100000');
    submit('Save changes');

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/accounts/card', expect.objectContaining({
        creditLimit: 100000, creditCardType: null, accountNumber: '1234',
      }))
    );
  });

  it('sends the latest bill of a card only when it was changed', async () => {
    api.get.mockResolvedValue({ data: { amount: 0 } });
    api.patch.mockResolvedValue({ data: { id: 'card', name: 'KOTAK CC' } });
    const card = { id: 'card', name: 'KOTAK CC', type: 'CREDIT_CARD', accountNumber: '1234', balance: -10, statementDay: 6, dueDay: 23, lastBillAmount: '72418.58' };
    renderWithProviders(<AddAccounts editAccount={card} />);

    await waitFor(() => expect(screen.getByLabelText('Owed when you added it')).not.toBeDisabled());
    expect(screen.getByLabelText('Latest bill (optional)').value).toBe('72418.58');
    type('Credit limit', '100000');
    submit('Save changes');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch.mock.calls[0][1]).not.toHaveProperty('lastBillAmount');

    type('Latest bill (optional)', '65000');
    submit('Save changes');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.patch.mock.calls[1][1]).toEqual(expect.objectContaining({ lastBillAmount: 65000 }));
  });

  it('shows every amount with decimals: placeholder, saved zero and typed value', async () => {
    api.get.mockResolvedValue({ data: { amount: 0 } });
    renderWithProviders(
      <AddAccounts editAccount={{ id: 'card', name: 'SBI Card', type: 'CREDIT_CARD', accountNumber: '1234', balance: 0, creditLimit: 100000 }} />
    );

    const owed = await screen.findByLabelText('Owed when you added it');
    await waitFor(() => expect(owed.value).toBe('0.00'));
    expect(owed.placeholder).toBe('0.00');

    const limit = screen.getByLabelText('Credit limit');
    expect(limit.value).toBe('100000.00');

    fireEvent.change(limit, { target: { value: '5' } });
    fireEvent.blur(limit);
    expect(limit.value).toBe('5.00');
  });
  it('sends the invested figure as the current value when none is typed', async () => {
    api.post.mockResolvedValue({ data: { id: 'sip', name: 'SIP' } });
    open();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Invest' }), { button: 0 });
    type('Name', 'SIP');
    type('Invested', '5000');
    submit('Add account');

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/accounts', expect.objectContaining({
        investedAmount: 5000, currentAmount: 5000,
      }))
    );
  });

  describe('opening balance when editing', () => {
    const bank = { id: 'b', name: 'HDFC', type: 'BANK', accountNumber: '5678', balance: 42000 };
    const edit = () => {
      api.patch.mockResolvedValue({ data: bank });
      renderWithProviders(<AddAccounts editAccount={bank} />);
      return screen.findByLabelText('Balance when you added it');
    };
    const sent = async () => {
      submit('Save changes');
      await waitFor(() => expect(api.patch).toHaveBeenCalled());
      return api.patch.mock.calls[0][1];
    };

    it('is not sent back when it was not changed', async () => {
      api.get.mockResolvedValue({ data: { amount: 10000 } });
      const field = await edit();
      await waitFor(() => expect(field.value).toBe('10000.00'));
      type('Name', 'HDFC 2');

      expect(await sent()).not.toHaveProperty('balance');
    });

    it('is sent when it was changed', async () => {
      api.get.mockResolvedValue({ data: { amount: 10000 } });
      const field = await edit();
      await waitFor(() => expect(field).not.toBeDisabled());
      type('Balance when you added it', '12000');

      expect((await sent()).balance).toBe(12000);
    });

    it("never takes today's balance in its place when it cannot be loaded", async () => {
      api.get.mockRejectedValue(new Error('down'));
      const field = await edit();

      expect(await screen.findByText(/Could not load it/)).toBeDefined();
      expect(field.value).toBe('');
      expect(field).toBeDisabled();
      type('Name', 'HDFC 2');
      expect(await sent()).not.toHaveProperty('balance');
    });
  });
});
