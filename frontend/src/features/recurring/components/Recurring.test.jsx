import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Recurring from './Recurring';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const hdfc = { publicId: 'hdfc', name: 'HDFC', isActive: 1, isDefault: 1 };
const sbi = { publicId: 'sbi', name: 'SBI', isActive: 1 };
const rule = (over) => ({
  publicId: 'r', type: 'EXPENSE', frequency: 'MONTHLY', status: 1, entryType: 'auto', startDate: '2026-12-20', nextDueDate: '2026-12-20',
  account: { publicId: 'hdfc', name: 'HDFC' }, toAccount: null, category: { publicId: 'home', name: 'Home', icon: '🏠' }, notes: '', ...over,
});
const rules = [
  rule({ publicId: 'rent', title: 'Rent', amount: '9000.00', nextDueDate: '2026-12-20' }),
  rule({ publicId: 'milk', title: 'Milk', amount: '100.00', frequency: 'WEEKLY', entryType: 'manual', nextDueDate: '2026-12-11' }),
  rule({ publicId: 'sip', title: 'SIP', amount: '5000.00', type: 'TRANSFER', nextDueDate: '2026-12-05', toAccount: { publicId: 'sbi', name: 'SBI' }, category: null }),
  rule({ publicId: 'pay', title: 'Salary', amount: '50000.00', type: 'INCOME', nextDueDate: '2027-01-01', category: { publicId: 'job', name: 'Job', icon: '💼' } }),
  rule({ publicId: 'gym', title: 'Gym', amount: '1500.00', status: 0 }),
];

const renderPage = (list = rules) => {
  api.get.mockImplementation(async (url) => (url === '/recurring' ? { data: list } : { data: [] }));
  api.post.mockResolvedValue({ data: { publicId: 'new' } });
  api.patch.mockResolvedValue({ data: {} });
  api.delete.mockResolvedValue({});
  const store = configureStore({
    reducer: {
      auth: authReducer,
      accounts: (s = { accounts: [hdfc, sbi] }) => s,
      category: (s = { categories: { EXPENSE: [{ publicId: 'home', name: 'Home', icon: '🏠' }], INCOME: [], TRANSFER: [] } }) => s,
    },
    preloadedState: { auth: { user: { user: { preferences: { currency: 'INR' } } } } },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Recurring />
      </MemoryRouter>
    </Provider>,
  );
};

const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const open = async (name) => fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^\\S*${name}`) }));
const section = (name) => within(screen.getByRole('region', { name }));

describe('Repeating payments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('puts what waits on the person first, then what is coming, then what is paused', async () => {
    renderPage();
    await screen.findByText('Coming up');

    // Milk is marked by hand and due today; SIP could not be added six days ago
    expect(section('Waiting on you').getByText('Milk')).toBeInTheDocument();
    expect(section('Waiting on you').getByText('6 days late')).toBeInTheDocument();
    expect(section('Waiting on you').getByRole('button', { name: 'Add now: SIP' })).toBeInTheDocument();
    expect(section('Coming up').getAllByRole('button').map((b) => b.textContent)).toEqual([expect.stringMatching(/^🏠Rent/), expect.stringMatching(/Salary/)]);
    expect(section('Paused').getByText('Gym')).toBeInTheDocument();
  });

  it('adds up a month, weekly ones counted 52 times a year', async () => {
    renderPage();
    await screen.findByText('Coming up');
    // 9000 + 100 × 52 / 12
    expect(screen.getByText('Goes out').nextSibling.textContent).toMatch(/9,?433/);
    expect(screen.getByText('Comes in').nextSibling.textContent).toMatch(/50,?000/);
    expect(screen.getByText('Next · 20 Dec').nextSibling).toHaveTextContent('Rent');
  });

  it('marks one paid for the date it was due', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Mark paid: Milk' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/recurring/milk/pay', { dueDate: '2026-12-11' }));
    expect(toast.success).toHaveBeenCalledWith('Milk added');
  });

  it('says why an automatic one could not be added', async () => {
    renderPage();
    await open('SIP');
    expect(screen.getByText(/could not be added on 5 Dec/)).toBeInTheDocument();
    api.post.mockRejectedValue({ response: { data: { message: 'Insufficient balance in HDFC' } } });
    press('Add now');
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Insufficient balance in HDFC'));
  });

  it('changing only the amount sends no date, so nothing is booked again', async () => {
    renderPage();
    await open('Rent');
    press('Edit');
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '9500' } });
    press('Save');

    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    const [url, body] = api.patch.mock.calls[0];
    expect(url).toBe('/recurring/rent');
    expect(body).toMatchObject({ amount: 9500, accountId: 'hdfc', categoryId: 'home' });
    expect(body).not.toHaveProperty('nextDueDate');
    expect(body).not.toHaveProperty('startDate');
  });

  it('sends a new next date when it is moved', async () => {
    renderPage();
    await open('Rent');
    press('Edit');
    fireEvent.change(screen.getByLabelText('Next date'), { target: { value: '2026-12-25' } });
    press('Save');
    await waitFor(() => expect(api.patch.mock.calls[0][1]).toMatchObject({ nextDueDate: '2026-12-25' }));
  });

  it('adds a transfer between two accounts', async () => {
    renderPage();
    await screen.findByText('Coming up');
    press('+ Add');

    fireEvent.click(screen.getByRole('radio', { name: 'Transfer' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'SIP top-up' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '2000' } });
    fireEvent.change(screen.getByLabelText('To account'), { target: { value: 'sbi' } });
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled();
    press('Add');

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/recurring', expect.objectContaining({ type: 'TRANSFER', accountId: 'hdfc', toAccountId: 'sbi', startDate: '2026-12-11', entryType: 'auto' })),
    );
  });

  it('pauses, and deletes after asking', async () => {
    renderPage();
    await open('Rent');
    press('Pause');
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/recurring/rent/toggle'));

    press('Delete');
    expect(screen.getByText(/What it already added stays in Transactions/)).toBeInTheDocument();
    press('Delete');
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/recurring/rent'));
  });

  it('invites the first one when there are none', async () => {
    renderPage([]);
    expect(await screen.findByText('Nothing repeats yet')).toBeInTheDocument();
  });
});
