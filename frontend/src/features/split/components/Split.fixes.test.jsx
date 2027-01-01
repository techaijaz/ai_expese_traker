import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DATA_CHANGED } from '@/hooks/useDataChanged';
import { configureStore } from '@reduxjs/toolkit';
import SplitDashboard from './SplitDashboard';
import EventDetail from './EventDetail';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.unmock('@/components/ui/select');
vi.unmock('@/components/ui/popover');
vi.unmock('@/components/ui/calendar');

const me = 'riya';
const store = () =>
  configureStore({
    reducer: { auth: authReducer, accounts: (s = { accounts: [] }) => s, category: (s = { categories: { EXPENSE: [] } }) => s },
    preloadedState: { auth: { user: { user: { id: me, preferences: { currency: 'INR' } } } } },
  });
const page = (ui, path = '/split') =>
  render(
    <Provider store={store()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/split" element={ui} />
          <Route path="/split/:id" element={ui} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

const invited = { publicId: 'e1', name: 'Goa trip', status: 'active', my_status: 'pending', admin_name: 'Sam', member_count: 2, pending_count: 1, total_spent: null, my_balance: null };

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => vi.clearAllMocks());

describe('Bill split list', () => {
  it('says so when the events cannot load, with Try again, instead of loading for ever', async () => {
    api.get.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ data: [invited], summary: { owed_to_me: 0, i_owe: 0, open_events: 0 } });
    page(<SplitDashboard />);
    expect(await screen.findByText('Could not load your events.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Goa trip')).toBeInTheDocument();
  });

  it('keeps the list and shows a strip when a refresh fails', async () => {
    api.get.mockResolvedValueOnce({ data: [invited], summary: { owed_to_me: 0, i_owe: 0, open_events: 0 } }).mockRejectedValue(new Error('down'));
    page(<SplitDashboard />);
    expect(await screen.findByText('Goa trip')).toBeInTheDocument();
    window.dispatchEvent(new Event(DATA_CHANGED));
    expect(await screen.findByText('Could not refresh your events.')).toBeInTheDocument();
    expect(screen.getByText('Goa trip')).toBeInTheDocument();
  });

  it('answers an invite once even when tapped twice quickly', async () => {
    api.get.mockResolvedValue({ data: [invited], summary: { owed_to_me: 0, i_owe: 0, open_events: 0 } });
    let release;
    api.post.mockImplementation(() => new Promise((resolve) => { release = resolve; }));
    page(<SplitDashboard />);
    const accept = await screen.findByRole('button', { name: 'Accept: Goa trip' });
    fireEvent.click(accept);
    fireEvent.click(accept);
    expect(api.post).toHaveBeenCalledTimes(1);
    release({});
  });
});

const detail = (over = {}) => ({
  data: {
    event: { publicId: 'e1', name: 'Goa trip', admin: me, status: 'active' },
    members: [{ user_id: me, user_name: 'Riya Shah', status: 'accepted' }, { user_id: 'sam', user_name: 'Sam Roy', status: 'accepted' }, { user_id: 'nina', user_name: 'Nina Rao', status: 'accepted' }],
    transactions: [{ split_tx_id: 's1', paid_by: 'sam', paid_by_name: 'Sam Roy', amount: 100, description: 'Dinner', date: '2026-12-01', categoryIcon: 'Utensils' }],
    settlement: [],
    settlementSummary: {
      settlements: [], perMemberShare: 33.33, totalSpent: 100,
      memberBalances: [{ userId: me, name: 'Riya Shah', paid: 0, share: 33.34, balance: -33.34 }, { userId: 'sam', name: 'Sam Roy', paid: 100, share: 33.33, balance: 66.67 }, { userId: 'nina', name: 'Nina Rao', paid: 0, share: 33.33, balance: -33.33 }],
    },
    ...over,
  },
});

describe('Bill split detail', () => {
  it('shows the person\'s own share, not a rounded average that one of them does not pay', async () => {
    api.get.mockResolvedValue(detail());
    page(<EventDetail />, '/split/e1');
    expect(await screen.findByText('Your share')).toBeInTheDocument();
    expect(screen.getByText('Your share').parentElement.textContent).toMatch(/33\.34/);
    expect(screen.queryByText(/Each of/)).not.toBeInTheDocument();
  });

  it('shows Try again and keeps what it had when a refresh fails', async () => {
    api.get.mockResolvedValueOnce(detail()).mockRejectedValue(new Error('down'));
    page(<EventDetail />, '/split/e1');
    expect(await screen.findByText('Dinner')).toBeInTheDocument();
    window.dispatchEvent(new Event(DATA_CHANGED));
    expect(await screen.findByText('Could not refresh this event.')).toBeInTheDocument();
    expect(screen.getByText('Dinner')).toBeInTheDocument();
  });

  it('an invite not answered yet shows Accept and Decline and no money', async () => {
    api.get.mockResolvedValue(detail({
      members: [{ user_id: me, user_name: 'Riya Shah', status: 'pending' }],
      event: { publicId: 'e1', name: 'Goa trip', admin: 'sam', status: 'active' },
      transactions: [], settlement: [], settlementSummary: null,
    }));
    page(<EventDetail />, '/split/e1');
    expect(await screen.findByRole('button', { name: 'Accept' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\+ Add spend/ })).not.toBeInTheDocument();
    // no numbers the server did not send: a 0 here would read as "nothing was spent"
    for (const text of ['Total spent', 'Your share', 'Everyone is settled up.', 'No spends yet.', 'Members', 'Expenses']) expect(screen.queryByText(text)).not.toBeInTheDocument();
    expect(screen.getByText(/Accept to see the spends and your share/)).toBeInTheDocument();
  });

  it('declining leaves the event page at once, with no failed refresh of what it may no longer read', async () => {
    api.get.mockImplementation(async (url) => {
      if (url === '/split-events') return { data: [], summary: { owed_to_me: 0, i_owe: 0, open_events: 0 } };
      return detail({ members: [{ user_id: me, user_name: 'Riya Shah', status: 'pending' }], event: { publicId: 'e1', name: 'Goa trip', admin: 'sam', status: 'active' }, transactions: [], settlement: [], settlementSummary: null });
    });
    api.post.mockResolvedValue({});
    page(<EventDetail />, '/split/e1');
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/split-events/e1/reject'));
    await new Promise((r) => setTimeout(r, 50));
    expect(api.get.mock.calls.filter(([url]) => url === '/split-events/e1')).toHaveLength(1);
    expect(screen.queryByText('Could not refresh this event.')).not.toBeInTheDocument();
  });
});
