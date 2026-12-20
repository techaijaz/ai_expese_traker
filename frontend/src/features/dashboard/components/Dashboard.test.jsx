import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import dayjs from 'dayjs';
import Dashboard from './Dashboard';
import dashboardReducer from '../state/dashboardSlice';
import accountReducer from '@/features/accounts/state/accountSlice';
import axiosInstance from '@/utils/axiosInstance';

vi.mock('@/utils/axiosInstance');
vi.mock('sonner');

const day = (offset) => dayjs().add(offset, 'day').format('YYYY-MM-DD');

const server = () => ({
  '/accounts': [
    { id: 'b1', name: 'HDFC', type: 'BANK', balance: 45200 },
    { id: 'c1', name: 'SBI', type: 'CREDIT_CARD', balance: -4836 },
  ],
  '/reports/overview': {
    currentMonth: { income: 60000, expense: 19500, savings: 40500 },
    previousMonth: { income: 60000, expense: 22000, savings: 38000 },
  },
  '/reports/categories': { categories: [{ categoryName: 'Rent', totalAmount: '4300.00' }] },
  '/net-worth': { netWorth: 112375.21, liquidAssets: 45200, investments: 0, physicalAssets: 0, receivables: 0, overdrawn: 0, breakdown: { creditCardDebt: 4836, formalLoans: 0, informalDebt: 0 } },
  '/reports/recent': [
    { publicId: 't1', title: 'Swiggy dinner', amount: '450.00', type: 'expense', date: day(0), categoryId: { name: 'Food' }, accountId: { name: 'HDFC' } },
  ],
  '/reports/upcoming': [{ title: 'Electricity', amount: 1450, dueDate: day(-3), kind: 'recurring', id: 'r1', accountName: 'HDFC' }],
  '/budget/performance': [
    { categoryName: 'Food', spentAmount: 5000, budgetAmount: 12000 },
    { categoryName: 'Transport', spentAmount: 3600, budgetAmount: 3200 },
  ],
});

const renderPage = (data = server()) => {
  axiosInstance.get.mockImplementation(async (url) => {
    if (data[url] instanceof Error) throw data[url];
    return { data: { data: data[url] } };
  });
  const store = configureStore({
    reducer: {
      dashboard: dashboardReducer,
      accounts: accountReducer,
      auth: (state = { user: { isAccountConfirmed: 1 } }) => state,
    },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </Provider>,
  );
};

describe('Dashboard', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it('shows each recent transaction with its title, category and account', async () => {
    renderPage();
    expect(await screen.findByText('Swiggy dinner')).toBeInTheDocument();
    expect(screen.getByText(/Food, HDFC/)).toBeInTheDocument();
  });

  it('shows what is due, marking overdue ones', async () => {
    renderPage();
    expect(await screen.findByText('Electricity')).toBeInTheDocument();
    expect(screen.getByText('3 days late')).toBeInTheDocument();
  });

  it('shows how much of each budget is used', async () => {
    renderPage();
    expect(await screen.findByRole('img', { name: 'Food: 42 percent used' })).toBeInTheDocument();
    expect(screen.getByText('$400 over')).toBeInTheDocument();
  });

  it('records a bill only after the user confirms it', async () => {
    axiosInstance.post.mockResolvedValue({ data: {} });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Mark Electricity paid' }));
    expect(axiosInstance.post).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Yes, mark paid' }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/recurring-transactions/r1/pay', { dueDate: day(-3) }));
  });

  it('shows the net worth as the sum the Net Worth page uses', async () => {
    renderPage();
    expect(await screen.findAllByText(/112375/)).toHaveLength(2); // the big figure and the total line
    expect(screen.getByText('+ $45200')).toBeInTheDocument();
    expect(screen.getByText('− $4836')).toBeInTheDocument();
  });

  it('keeps what can be spent small, after card dues and bills', async () => {
    renderPage();
    expect(await screen.findByText('$38914')).toBeInTheDocument(); // 45200 − 4836 − 1450
  });

  it('says how spending changed in money, not in percent', async () => {
    renderPage();
    expect(await screen.findByText('$2500 less than before')).toBeInTheDocument();
  });

  it('keeps the rest of the page when one part fails, and retries it', async () => {
    const data = server();
    const upcoming = data['/reports/upcoming'];
    data['/reports/upcoming'] = new Error('down');
    renderPage(data);
    expect(await screen.findByText('Swiggy dinner')).toBeInTheDocument();
    expect(screen.getByText('Could not load upcoming payments.')).toBeInTheDocument();

    data['/reports/upcoming'] = upcoming;
    fireEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    await waitFor(() => expect(screen.getByText('Electricity')).toBeInTheDocument());
  });

  it('does not show zero money while loading', () => {
    axiosInstance.get.mockImplementation(() => new Promise(() => {}));
    renderPage();
    expect(screen.queryByText('$0')).not.toBeInTheDocument();
  });
});
