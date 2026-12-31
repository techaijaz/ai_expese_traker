import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Recurring from './Recurring';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.unmock('@/components/ui/select');
vi.unmock('@/components/ui/popover');
vi.unmock('@/components/ui/calendar');

const hdfc = { publicId: 'hdfc', name: 'HDFC', isActive: 1, isDefault: 1 };
const rule = (over) => ({
  publicId: 'r', title: 'Rent', amount: '9000.00', type: 'EXPENSE', frequency: 'MONTHLY', status: 1, entryType: 'auto', startDate: '2026-12-20', nextDueDate: '2026-12-20',
  account: { publicId: 'hdfc', name: 'HDFC' }, toAccount: null, category: { publicId: 'home', name: 'Home', icon: 'House' }, notes: '', ...over,
});

const renderPage = (get) => {
  api.get.mockImplementation(get);
  api.post.mockResolvedValue({ data: { publicId: 'new' } });
  api.patch.mockResolvedValue({ data: {} });
  const store = configureStore({
    reducer: {
      auth: authReducer,
      accounts: (s = { accounts: [hdfc] }) => s,
      category: (s = { categories: { EXPENSE: [{ publicId: 'home', name: 'Home', icon: 'House' }], INCOME: [], TRANSFER: [] } }) => s,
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
const list = (rows) => async (url) => (url === '/recurring' ? { data: rows } : { data: [] });

describe('Repeating payments: failures and honest numbers', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('says it could not load, with a way to try again, instead of a skeleton forever', async () => {
    let fail = true;
    renderPage(async (url) => {
      if (fail) throw new Error('down');
      return list([rule()])(url);
    });
    expect(await screen.findByText(/Could not load your repeating payments/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /^Rent/ })).toBeInTheDocument();
  });

  it('keeps the rules it has when a refresh fails, and says so', async () => {
    let fail = false;
    renderPage(async (url) => {
      if (fail) throw new Error('down');
      return list([rule()])(url);
    });
    await screen.findByRole('button', { name: /^Rent/ });
    fail = true;
    window.dispatchEvent(new Event('data-changed'));
    expect(await screen.findByText(/Could not refresh/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Rent/ })).toBeInTheDocument();
  });

  it('shows dashes, not zeros, for the month until the rules are known', async () => {
    renderPage(() => new Promise(() => {}));
    await screen.findByText('Goes out');
    expect(screen.getByText('Goes out').nextSibling).toHaveTextContent('—');
    expect(screen.getByText('Comes in').nextSibling).toHaveTextContent('—');
    expect(screen.getByText('Next').nextSibling).toHaveTextContent('—');
  });

  it('shows what a rule added, with its date and account', async () => {
    api.get.mockImplementation(async (url) => {
      if (url === '/recurring/r/history') return { data: [{ publicId: 't1', title: '[Auto] Rent', amount: '9000.00', date: '2026-12-05T00:00:00', accountId: { publicId: 'hdfc', name: 'HDFC' } }] };
      return { data: [rule()] };
    });
    renderPage(api.get.getMockImplementation());
    fireEvent.click(await screen.findByRole('button', { name: /^Rent/ }));
    expect(await screen.findByText('[Auto] Rent')).toBeInTheDocument();
    expect(screen.getByText('5 Dec 2026 · HDFC')).toBeInTheDocument();
  });

  it('pause and resume say which state they want, so a repeated tap cannot undo itself', async () => {
    renderPage(list([rule()]));
    fireEvent.click(await screen.findByRole('button', { name: /^Rent/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/recurring/r/toggle', { status: 0 }));
  });

  it('tells why Add is not ready: a title of 3 letters and an amount of at least 1', async () => {
    renderPage(list([]));
    fireEvent.click((await screen.findAllByRole('button', { name: '+ Add' }))[0]);
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'ab' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '0.5' } });
    expect(screen.getByText('The name needs at least 3 letters.')).toBeInTheDocument();
    expect(screen.getByText('The amount must be at least 1.')).toBeInTheDocument();
  });
});
