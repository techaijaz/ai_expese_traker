import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Budget from './Budget';
import authReducer from '@/features/auth/state/authSlice';
import transactionReducer from '@/features/transactions/state/transactionSlice';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
// The shared setup swaps in a plain <select>; this screen is tested with the real dropdown
vi.unmock('@/components/ui/select');

const budgets = [
  { id: 'bf', categoryId: 'fuel', categoryName: 'Fuel', categoryIcon: '⛽', budgetAmount: 3000, spentAmount: 2500, percent: 83, notes: null },
  { id: 'bd', categoryId: 'food', categoryName: 'Food', categoryIcon: '🍔', budgetAmount: 8000, spentAmount: 20000, percent: 250, notes: 'Eating out too' },
];
const categories = [
  { id: 'food', name: 'Food', icon: '🍔' },
  { id: 'fuel', name: 'Fuel', icon: '⛽' },
  { id: 'health', name: 'Health', icon: '💊' },
];
const entries = [
  { id: 't1', title: 'Swiggy dinner', amount: 450, date: '2026-12-11T14:00:00', categoryId: { publicId: 'swiggy', name: 'Swiggy' } },
  { id: 't2', title: 'Family dinner', amount: 9800, date: '2026-12-08T20:00:00', categoryId: { publicId: 'food', name: 'Food' } },
];

let store;
const renderPage = () => {
  api.get.mockImplementation(async (url) => (url === '/transactions' ? { data: { transactions: entries } } : { data: budgets }));
  api.post.mockResolvedValue({ data: { publicId: 'bh' } });
  api.patch.mockResolvedValue({ data: {} });
  api.delete.mockResolvedValue({});
  store = configureStore({
    reducer: { auth: authReducer, transactions: transactionReducer, category: (s = { categories: { EXPENSE: categories } }) => s },
    preloadedState: { auth: { user: { user: { preferences: { currency: 'INR', decimalPlaces: 2 } } } } },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Budget />
      </MemoryRouter>
    </Provider>,
  );
};

const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const openBudget = async (name) => fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));

describe('Budget screen', () => {
  // jsdom has no scrollIntoView, and the dropdown calls it when it opens
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('totals the month and shows the budget that went over first', async () => {
    renderPage();
    const rows = await screen.findAllByRole('button', { name: /^(Food|Fuel)/ });

    expect(rows.map((r) => r.textContent)).toEqual([expect.stringMatching(/Food/), expect.stringMatching(/Fuel/)]);
    expect(screen.getByText('$12000 over')).toBeInTheDocument();
    expect(screen.getByText('250%')).toBeInTheDocument();
    expect(screen.getByText('Over').nextSibling).toHaveTextContent('$11500');
    expect(screen.getByText('21 days left in December')).toBeInTheDocument();
    // What is left, spread over the days still to come
    expect(screen.getByText(/\$2500 of \$3000 · \$23 a day left/)).toBeInTheDocument();
  });

  it('goes back a month, but not past this one', async () => {
    renderPage();
    await screen.findByText('December 2026');
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    expect(api.get).toHaveBeenLastCalledWith('/budget/performance', { month: '2026-12' });

    press('Previous month');

    await screen.findByText('November 2026');
    expect(api.get).toHaveBeenLastCalledWith('/budget/performance', { month: '2026-11' });
    expect(screen.queryByText(/days left/)).not.toBeInTheDocument();
    expect(screen.queryByText(/a day left/)).not.toBeInTheDocument();
  });

  it('opens a budget with its entries for that month, subcategories named', async () => {
    renderPage();
    await openBudget('Food');

    expect(await screen.findByText('Swiggy dinner')).toBeInTheDocument();
    expect(screen.getByText('Swiggy · 11 Dec')).toBeInTheDocument();
    expect(screen.getByText('8 Dec')).toBeInTheDocument();
    expect(screen.getByText('Eating out too')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/transactions', {
      categoryId: 'food',
      type: 'expense',
      dateFrom: '2026-12-01T00:00:00',
      dateTo: '2026-12-31T23:59:59',
      limit: 5,
    });

    press('See all in Transactions');
    expect(store.getState().transactions.filters).toMatchObject({ category: 'food', type: 'expense', account: 'all' });
  });

  it('adds a monthly limit to a category that has none', async () => {
    renderPage();
    await screen.findByText('December 2026');
    press('+ Add budget');

    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Category' }), { key: 'Enter' });
    expect(screen.getByRole('option', { name: /Food/ })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(screen.getByRole('option', { name: /Health/ }), { key: 'Enter' });
    fireEvent.change(screen.getByLabelText('Monthly limit'), { target: { value: '1500' } });
    press('Add budget');

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/budget', { categoryId: 'health', amount: 1500, notes: '' }));
    expect(toast.success).toHaveBeenCalledWith('Health budget saved');
    await waitFor(() => expect(screen.queryByLabelText('Monthly limit')).not.toBeInTheDocument());
  });

  it('edits the limit and notes, keeping the category', async () => {
    renderPage();
    await openBudget('Fuel');
    press('Edit');

    expect(screen.getByLabelText('Category')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Monthly limit'), { target: { value: '3500' } });
    fireEvent.change(screen.getByLabelText('Notes (optional)'), { target: { value: 'Car and bike' } });
    press('Save');

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/budget/bf', { amount: 3500, notes: 'Car and bike' }));
  });

  it('says why the server refused a save', async () => {
    renderPage();
    await openBudget('Fuel');
    press('Edit');
    fireEvent.change(screen.getByLabelText('Monthly limit'), { target: { value: '3100' } });
    api.patch.mockRejectedValue({ response: { data: { message: 'This category already has a budget. Edit that one instead.' } } });
    press('Save');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This category already has a budget. Edit that one instead.'));
  });

  it('deletes a budget after asking', async () => {
    renderPage();
    await openBudget('Fuel');
    press('Delete');

    expect(screen.getByText(/Your Fuel spending stays in Transactions/)).toBeInTheDocument();
    press('Delete budget');

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/budget/bf'));
    expect(toast.success).toHaveBeenCalledWith('Fuel budget deleted');
  });

  it('invites the first budget when there are none', async () => {
    renderPage();
    api.get.mockResolvedValue({ data: [] });
    press('Previous month');
    expect(await screen.findByText('No budgets yet')).toBeInTheDocument();
  });
});
