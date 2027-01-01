import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { toast } from 'sonner';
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
    reducer: { auth: authReducer, accounts: (s = { accounts: [{ publicId: 'acc1', name: 'HDFC', balance: 48000, type: 'BANK', isActive: 1 }, { publicId: 'acc2', name: 'SBI', balance: 1000, type: 'BANK', isActive: 1 }] }) => s, category: (s = { categories: { EXPENSE: [{ publicId: 'c1', name: 'Travel' }] } }) => s },
    preloadedState: { auth: { user: { user: { id: me, preferences: { currency: 'INR' } } } } },
  });
const page = () =>
  render(
    <Provider store={store()}>
      <MemoryRouter initialEntries={['/split/e1']}>
        <Routes>
          <Route path="/split/:id" element={<EventDetail />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

const mine = { split_tx_id: 's1', paid_by: me, amount: 2000, description: 'Hotel', date: '2026-12-01T09:30:00.000Z', accountPublicId: 'acc1', accountName: 'HDFC', categoryPublicId: null };
const theirs = { split_tx_id: 's2', paid_by: 'sam', paid_by_name: 'Sam Roy', amount: 500, description: 'Dinner', date: '2026-12-01T09:30:00.000Z' };
const detail = (status = 'active') => ({
  data: {
    event: { publicId: 'e1', name: 'Goa trip', admin: me, status },
    members: [{ user_id: me, user_name: 'Riya Shah', status: 'accepted' }, { user_id: 'sam', user_name: 'Sam Roy', status: 'accepted' }],
    transactions: [mine, theirs],
    settlement: [],
    settlementSummary: { settlements: [], totalSpent: 2500, memberBalances: [{ userId: me, paid: 2000, share: 1250, balance: 750 }, { userId: 'sam', paid: 500, share: 1250, balance: -750 }] },
  },
});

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
  api.get.mockResolvedValue(detail());
});

const pick = async (combo, name) => {
  fireEvent.click(combo);
  fireEvent.click(await screen.findByRole('option', { name }));
};

describe('Bill split spend Edit and Delete', () => {
  it('switches the account it was paid from, and sends only that', async () => {
    api.patch.mockResolvedValue({});
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Hotel' }));
    const [account] = await screen.findAllByRole('combobox');
    expect(account).toHaveTextContent('HDFC');
    await pick(account, /SBI/);
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/split-events/e1/transactions/s1', { accountId: 'acc2' }));
  });

  it('can take the category off again', async () => {
    api.get.mockResolvedValue({ data: { ...detail().data, transactions: [{ ...mine, categoryPublicId: 'c1' }, theirs] } });
    api.patch.mockResolvedValue({});
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Hotel' }));
    const combos = await screen.findAllByRole('combobox');
    expect(combos[1]).toHaveTextContent('Travel');
    await pick(combos[1], 'No category');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/split-events/e1/transactions/s1', { categoryId: '' }));
  });

  it('shows Edit and Delete on a spend you paid, and on nobody else\'s', async () => {
    page();
    expect(await screen.findByRole('button', { name: 'Edit Hotel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Hotel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Dinner' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Dinner' })).not.toBeInTheDocument();
  });

  it('shows no buttons once the event is completed', async () => {
    api.get.mockResolvedValue(detail('completed'));
    page();
    expect(await screen.findByText('Hotel')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete) / })).not.toBeInTheDocument();
  });

  it('opens the form filled in and sends only what was changed, so the date and time stay', async () => {
    api.patch.mockResolvedValue({});
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Hotel' }));
    const what = await screen.findByDisplayValue('Hotel');
    expect(screen.getByDisplayValue('2000')).toBeInTheDocument();
    expect(screen.getByText(/moves your money between accounts right away/)).toBeInTheDocument();
    fireEvent.change(what, { target: { value: 'Hotel stay' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch).toHaveBeenCalledWith('/split-events/e1/transactions/s1', { description: 'Hotel stay' });
  });

  it('saving with nothing changed sends nothing', async () => {
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Hotel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument());
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('shows the server\'s reason when the edit is refused, and saves once even when tapped twice', async () => {
    let fail;
    api.patch.mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Hotel' }));
    fireEvent.change(await screen.findByDisplayValue('2000'), { target: { value: '90000' } });
    const save = screen.getByRole('button', { name: 'Save changes' });
    fireEvent.click(save);
    fireEvent.click(save);
    expect(api.patch).toHaveBeenCalledTimes(1);
    fail({ response: { data: { message: 'Insufficient balance' } } });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Insufficient balance'));
  });

  it('asks before deleting, and deletes once even when tapped twice', async () => {
    let done;
    api.delete.mockImplementation(() => new Promise((resolve) => { done = resolve; }));
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Hotel' }));
    expect(api.delete).not.toHaveBeenCalled();
    expect(await screen.findByText(/goes back to HDFC and the split/)).toBeInTheDocument();
    const go = screen.getByRole('button', { name: 'Delete spend' });
    fireEvent.click(go);
    fireEvent.click(go);
    expect(api.delete).toHaveBeenCalledTimes(1);
    expect(api.delete).toHaveBeenCalledWith('/split-events/e1/transactions/s1');
    done({});
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Spend deleted'));
  });

  it('shows the server\'s reason when the delete is refused', async () => {
    api.delete.mockRejectedValue({ response: { data: { message: 'This event is completed.' } } });
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Hotel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete spend' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This event is completed.'));
  });
});
