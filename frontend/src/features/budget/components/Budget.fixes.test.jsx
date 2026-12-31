import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Budget from './Budget';
import BudgetOverview from '@/features/dashboard/components/BudgetOverview';
import authReducer from '@/features/auth/state/authSlice';
import transactionReducer from '@/features/transactions/state/transactionSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.unmock('@/components/ui/select');

const one = (over = {}) => ({ id: 'bf', categoryId: 'fuel', categoryName: 'Fuel', categoryIcon: 'Fuel', budgetAmount: 3000, spentAmount: 2500, percent: 83, over: false, notes: 'for the car', ...over });
const categories = [
  { id: 'food', name: 'Food', parentId: null },
  { id: 'pizza', name: 'Pizza', parentId: { publicId: 'food', name: 'Food' } },
  { id: 'fuel', name: 'Fuel', parentId: null },
  { id: 'health', name: 'Health', parentId: null },
];

const renderPage = (get) => {
  api.get.mockImplementation(get);
  api.patch.mockResolvedValue({ data: {} });
  const store = configureStore({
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
const list = (rows) => async (url) => (url === '/transactions' ? { data: { transactions: [] } } : { data: rows });

describe('Budget page: failures and the newest answer', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('says the budgets could not load, with a way to try again, instead of a skeleton forever', async () => {
    let fail = true;
    renderPage(async () => {
      if (fail) throw new Error('down');
      return { data: [one()] };
    });
    expect(await screen.findByText(/Could not load your budgets/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /^Fuel/ })).toBeInTheDocument();
  });

  it('does not show the last month under the new heading while the new one loads', async () => {
    let release;
    renderPage((url, params) => {
      if (params?.month === '2026-11') return new Promise((r) => { release = () => r({ data: [] }); });
      return list([one()])(url);
    });
    await screen.findByRole('button', { name: /^Fuel/ });
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await screen.findByText('November 2026');
    expect(screen.queryByRole('button', { name: /^Fuel/ })).not.toBeInTheDocument();
    release();
    await screen.findByText('No budgets yet');
  });

  it('keeps the answer of the month on screen when an older request answers late', async () => {
    const waiting = {};
    renderPage((url, params) => new Promise((r) => { waiting[params.month] = () => r({ data: params.month === '2026-11' ? [one({ categoryName: 'Nov budget' })] : [one({ categoryName: 'Dec budget' })] }); }));
    await waitFor(() => expect(waiting['2026-12']).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(waiting['2026-11']).toBeDefined());
    waiting['2026-11']();
    await screen.findByRole('button', { name: /^Nov budget/ });
    waiting['2026-12']();
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole('button', { name: /^Dec budget/ })).not.toBeInTheDocument();
  });

  it('saves only what changed: notes alone do not resend the amount', async () => {
    renderPage(list([one()]));
    fireEvent.click(await screen.findByRole('button', { name: /^Fuel/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText(/Notes/), { target: { value: 'new note' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/budget/bf', { notes: 'new note' }));
  });

  it('gives the reason in the dropdown for a category an existing budget already counts', async () => {
    renderPage(list([one({ id: 'bd', categoryId: 'food', categoryName: 'Food' })]));
    await screen.findByRole('button', { name: /^Food/ });
    fireEvent.click(screen.getAllByRole('button', { name: '+ Add budget' })[0]);
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Category' }), { key: 'Enter' });
    const pizza = screen.getByRole('option', { name: /Pizza/ });
    expect(pizza).toHaveAttribute('aria-disabled', 'true');
    expect(pizza).toHaveTextContent('Food already counts it');
    expect(screen.getByRole('option', { name: /Health/ })).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('shows a budget as over only when it is, not when the percent rounds to 100', async () => {
    renderPage(list([one({ percent: 99, over: false, spentAmount: 2996 }), one({ id: 'b2', categoryId: 'food', categoryName: 'Food', percent: 101, over: true, spentAmount: 3002 })]));
    await screen.findByRole('button', { name: /^Food/ });
    expect(screen.getByText('99%')).toBeInTheDocument();
    expect(screen.getByText('$2 over')).toBeInTheDocument();
  });
});

describe('Dashboard budget rings agree with the page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  const show = (b) =>
    render(
      <Provider store={configureStore({ reducer: { auth: authReducer }, preloadedState: { auth: { user: { user: { preferences: { currency: 'INR', decimalPlaces: 2 } } } } } })}>
        <BudgetOverview budgets={[b]} />
      </Provider>,
    );

  it('counts today in the days left, as the page does (21 days on 11 December)', () => {
    show(one({ budgetAmount: 2100, spentAmount: 0, percent: 0 }));
    expect(screen.getByText('$100 a day left')).toBeInTheDocument();
  });

  it('uses the percent and over of the server, so 99.6% is not shown as used up', () => {
    show(one({ budgetAmount: 1000, spentAmount: 996, percent: 99, over: false }));
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Fuel: 99 percent used');
  });
});

describe('Budget page: numbers that are not known yet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('shows dashes, not zeros, for the totals until the budgets are known', async () => {
    renderPage(() => new Promise(() => {}));
    await screen.findByText('Budgeted');
    expect(screen.getByText('Budgeted').nextSibling).toHaveTextContent('—');
    expect(screen.getByText('Spent').nextSibling).toHaveTextContent('—');
  });

  it('keeps the rows it has when a refresh fails, and says so', async () => {
    let fail = false;
    renderPage(async () => {
      if (fail) throw new Error('down');
      return { data: [one()] };
    });
    await screen.findByRole('button', { name: /^Fuel/ });
    fail = true;
    window.dispatchEvent(new Event('data-changed'));
    expect(await screen.findByText(/Could not refresh/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Fuel/ })).toBeInTheDocument();
  });

  it('does not resend a rounded amount when only the notes change', async () => {
    api.get.mockImplementation(list([one({ budgetAmount: 2999.5 })]));
    api.patch.mockResolvedValue({ data: {} });
    const store = configureStore({
      reducer: { auth: authReducer, transactions: transactionReducer, category: (s = { categories: { EXPENSE: categories } }) => s },
      preloadedState: { auth: { user: { user: { preferences: { currency: 'INR', decimalPlaces: 0 } } } } },
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <Budget />
        </MemoryRouter>
      </Provider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Fuel/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText(/Notes/), { target: { value: 'only notes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/budget/bf', { notes: 'only notes' }));
  });
});
