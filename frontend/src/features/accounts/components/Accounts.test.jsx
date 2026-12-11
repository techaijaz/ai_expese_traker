import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Accounts from './Accounts';
import accountReducer from '../state/accountSlice';
import authReducer from '@/features/auth/state/authSlice';
import transactionReducer from '@/features/transactions/state/transactionSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const accounts = [
  { id: 'b1', name: 'HDFC', type: 'BANK', accountNumber: '5678', balance: 42000, isActive: 1, isDefault: 1 },
  { id: 'b2', name: 'Old Salary', type: 'BANK', accountNumber: '', balance: 3200, isActive: 1 },
  { id: 'c1', name: 'SBI Card', type: 'CREDIT_CARD', accountNumber: '1234', balance: -4956, creditLimit: 100000, dueDay: 25, isActive: 1 },
  { id: 'i1', name: 'Fund', type: 'INVESTMENT', balance: 1800, investedAmount: 1500, isActive: 1 },
  { id: 'w1', name: 'Old Wallet', type: 'WALLET', balance: 100, isActive: 0 },
  { id: 'cash', name: 'CASH', type: 'CASH', balance: 900, isActive: 1 },
];

const entries = [
  { id: 't1', type: 'transfer', amount: 500, title: 'To wallet', date: '2026-12-09', accountId: { publicId: 'b1', name: 'HDFC' }, targetAccountId: { publicId: 'w9', name: 'Paytm' } },
];

let store;
const renderPage = () => {
  api.get.mockImplementation(async (url) => {
    if (url === '/accounts') return { data: accounts };
    if (url === '/transactions') return { data: { transactions: entries } };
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
  api.patch.mockResolvedValue({ data: accounts[0] });
  api.post.mockResolvedValue({ data: accounts[0] });
  store = configureStore({
    reducer: { accounts: accountReducer, auth: authReducer, transactions: transactionReducer },
    preloadedState: {
      accounts: { accounts },
      auth: { user: { user: { preferences: { currency: 'INR', decimalPlaces: 2 } } } },
    },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Accounts />
      </MemoryRouter>
    </Provider>,
  );
};

const row = (name) => screen.findByRole('button', { name: new RegExp(`^${name}`) });
const openAccount = async (name) => fireEvent.click(await row(name));
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Accounts screen', () => {
  beforeEach(() => vi.clearAllMocks());

  it('totals what you have, what the cards are owed and the net', async () => {
    renderPage();

    const summary = within(await screen.findByRole('region', { name: 'Your money' }));
    expect(summary.getByText('$48000')).toBeDefined();
    expect(summary.getByText('$4956')).toBeDefined();
    expect(summary.getByText('$43044')).toBeDefined();
  });

  it('puts cash first and inactive accounts last', async () => {
    renderPage();

    await screen.findByRole('region', { name: 'Your money' });
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Your money', 'Cash$900', 'Banks$45200', 'Credit cards$4956', 'Investments$1800']);
    expect(screen.getByText('Inactive (1) · $100')).toBeDefined();
  });

  it('says what each account holds on its row', async () => {
    renderPage();

    expect((await row('HDFC')).textContent).toContain('••5678 · Default');
    expect((await row('SBI Card')).textContent).toContain('$95044 left');
    expect((await row('SBI Card')).textContent).toContain('Pay by');
    expect((await row('Fund')).textContent).toContain('Invested $1500');
    expect((await row('Fund')).textContent).toContain('+$300');
    expect((await row('Old Salary')).textContent).toContain('Add last 4 digits');
  });

  it('shows the recent entries of the account that was opened', async () => {
    renderPage();
    await openAccount('HDFC');

    expect(await screen.findByText('To wallet')).toBeDefined();
    expect(screen.getByText('-$500')).toBeDefined();
    expect(api.get).toHaveBeenCalledWith('/transactions', { accountId: 'b1', limit: 5 });
  });

  it('opens Transactions on this account, over all time', async () => {
    renderPage();
    await openAccount('HDFC');
    fireEvent.click(await screen.findByRole('button', { name: 'See all in Transactions' }));

    expect(store.getState().transactions.filters).toMatchObject({ account: 'b1', type: 'all' });
    expect('dateRange' in store.getState().transactions.filters).toBe(true);
    expect(store.getState().transactions.filters.dateRange).toBeUndefined();
  });

  it('pays a card bill as a transfer from the default account', async () => {
    renderPage();
    await openAccount('SBI Card');
    press('Pay bill');
    expect(screen.getByLabelText('Pay from').value).toBe('b1');
    expect(screen.getByLabelText('Amount').value).toBe('4956.00');
    press('Pay bill');

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/accounts/transfer-funds', {
        accountId: 'b1', targetAccountId: 'c1', amount: 4956, title: 'Card bill payment',
      }),
    );
  });

  it('transfers to another account', async () => {
    renderPage();
    await openAccount('HDFC');
    press('Transfer');
    type('To', 'cash');
    type('Amount', '250');
    press('Transfer');

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/accounts/transfer-funds', {
        accountId: 'b1', targetAccountId: 'cash', amount: 250, title: 'Funds Transfer',
      }),
    );
  });

  it('shows the difference before correcting a balance', async () => {
    renderPage();
    await openAccount('HDFC');
    press('Correct balance');
    type('What does it show today?', '41750');

    expect(screen.getByText(/entry of \$-250 will be added/)).toBeDefined();
    press('Save');
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/accounts/b1/correct-balance', { balance: 41750 }));
  });

  it('saves nothing when the balance was not changed', async () => {
    renderPage();
    await openAccount('HDFC');
    press('Correct balance');

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('updates what an investment is worth', async () => {
    renderPage();
    await openAccount('Fund');
    press('Update value');
    type('What is it worth today?', '2000');
    press('Save');

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/accounts/i1', { currentAmount: 2000 }));
  });

  it('makes an account the default or inactive', async () => {
    renderPage();
    await openAccount('Old Salary');
    press('Set as default');
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/accounts/b2', { isDefault: 1 }));

    press('Set inactive');
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/accounts/b2', { isActive: 0 }));
  });

  it('offers only editing, activating and deleting on an inactive account', async () => {
    renderPage();
    await openAccount('Old Wallet');

    expect(screen.queryByRole('button', { name: 'Transfer' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Correct balance' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Set active' })).toBeDefined();
  });

  it('cannot delete or deactivate cash', async () => {
    renderPage();
    await openAccount('Cash');

    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set inactive' })).toBeNull();
  });

  it('asks for missing digits and opens the account to add them', async () => {
    renderPage();
    await openAccount('Old Salary');
    press('Add last 4 digits so SMS can find this account');

    expect(await screen.findByText('Edit Old Salary')).toBeDefined();
  });

  it('says what deleting does before it happens', async () => {
    renderPage();
    await openAccount('HDFC');
    press('Delete');

    expect(await screen.findByText('Delete HDFC?')).toBeDefined();
    expect(screen.getByText('Balance $42000 will leave your net balance.')).toBeDefined();
    expect(await screen.findByText('2 recurring payments use this account. They will be paused.')).toBeDefined();
    expect(screen.getByText('Past transactions stay in your history.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeDisabled();

    type('Type DELETE to confirm', 'DELETE');
    api.delete.mockResolvedValue({ data: {} });
    press('Delete account');

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/accounts/b1'));
  });
});
