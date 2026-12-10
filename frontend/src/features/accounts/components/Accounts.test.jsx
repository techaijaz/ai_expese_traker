import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import Accounts from './Accounts';
import accountReducer from '../state/accountSlice';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const accounts = [
  { id: 'b1', name: 'HDFC', type: 'BANK', accountNumber: '5678', balance: 42000, isActive: 1, isDefault: 1 },
  { id: 'b2', name: 'Old Salary', type: 'BANK', accountNumber: '', balance: 3200, isActive: 1 },
  { id: 'c1', name: 'SBI Card', type: 'CREDIT_CARD', accountNumber: '1234', balance: -4956, creditLimit: 100000, isActive: 1 },
  { id: 'w1', name: 'Old Wallet', type: 'WALLET', balance: 100, isActive: 0 },
  { id: 'cash', name: 'CASH', type: 'CASH', balance: 900, isActive: 1 },
];

const renderPage = () => {
  api.get.mockImplementation(async (url) => {
    if (url === '/accounts') return { data: accounts };
    if (url === '/recurring')
      return {
        data: [
          { status: 1, account: { publicId: 'b1' } },
          { status: 1, account: { publicId: 'b2' }, toAccount: { publicId: 'b1' } },
          { status: 0, account: { publicId: 'b1' } },
        ],
      };
    return { data: { amount: 0 } };
  });
  const store = configureStore({
    reducer: { accounts: accountReducer, auth: authReducer },
    preloadedState: {
      accounts: { accounts },
      auth: { user: { user: { preferences: { currency: 'INR', decimalPlaces: 2 } } } },
    },
  });
  return render(<Provider store={store}><Accounts /></Provider>);
};

describe('Accounts screen', () => {
  beforeEach(() => vi.clearAllMocks());

  it('totals the money and lists accounts under plain headings', async () => {
    renderPage();

    expect(await screen.findByText('$41244')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Bank accounts' })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Credit cards' })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Cash' })).toBeDefined();
    expect(screen.getByText('••5678, default')).toBeDefined();
    expect(screen.getByText('$4956 due')).toBeDefined();
    expect(screen.getByText('$95044 of $100000 left.')).toBeDefined();
    expect(screen.getByText('Inactive. Not offered for new entries.')).toBeDefined();
    expect(screen.queryByText(/Active Portfolio/)).toBeNull();
  });

  it('asks for missing digits and opens the account to add them', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Add last 4 digits so SMS can find this account' }));

    expect(await screen.findByText('Edit Old Salary')).toBeDefined();
  });

  it('says what deleting does before it happens', async () => {
    renderPage();
    const [menu] = await screen.findAllByRole('button', { name: 'Options for HDFC' });
    fireEvent.pointerDown(menu, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete/ }));

    expect(await screen.findByText('Delete HDFC?')).toBeDefined();
    expect(screen.getByText('Balance $42000 will leave your net balance.')).toBeDefined();
    expect(await screen.findByText('2 recurring payments use this account. They will be paused.')).toBeDefined();
    expect(screen.getByText('Past transactions stay in your history.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });
    api.delete.mockResolvedValue({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/accounts/b1'));
  });
});
