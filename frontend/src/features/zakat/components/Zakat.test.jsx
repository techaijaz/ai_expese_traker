import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import dayjs from 'dayjs';
import Zakat from './Zakat';
import axiosInstance from '@/utils/axiosInstance';

vi.mock('@/utils/axiosInstance');
vi.mock('sonner');

const store = () => configureStore({ reducer: { auth: (state = { user: { isAccountConfirmed: 1 } }) => state } });

const rules = { silverPrice: 105, goldPrice: null, nisabBasis: 'silver', debtMode: 'dues_year', hijriMonth: 9, hijriDay: 1 };
const sum = (over = {}) => ({
  rules,
  nisab: 64298,
  nisabGrams: 612.36,
  items: [
    { key: 'account:a', kind: 'account', name: 'Kotak', type: 'BANK', value: 245000, counted: true },
    { key: 'asset:v', kind: 'asset', name: 'Honda City', type: 'VEHICLE', value: 620000, counted: false },
  ],
  wealth: 1122500,
  debts: { cards: 38200, overdrawn: 6500, informal: 12000, loans: 256800, total: 313500 },
  net: 809000,
  base: 819000,
  due: true,
  zakat: 20475,
  zakatDate: { next: '2027-02-08', previous: '2026-02-18', hijri: { day: 1, month: 9, year: 1448 } },
  payments: [{ id: 'p1', paidOn: '2026-03-01', amount: 10000, recipient: 'Orphan fund', note: null, accountName: 'Kotak', forHijriYear: 1448, thisYear: true }],
  given: 10000,
  remaining: 10475,
  ...over,
});

const show = async (data) => {
  axiosInstance.get.mockResolvedValue({ data: { data } });
  render(
    <Provider store={store()}>
      <MemoryRouter>
        <Zakat />
      </MemoryRouter>
    </Provider>,
  );
  await screen.findByText('How it is worked out');
};

beforeEach(() => vi.clearAllMocks());

describe('Zakat page', () => {
  it('shows what is due, on what, and what is still to give', async () => {
    await show(sum());
    expect(screen.getByText('Zakat due')).toBeInTheDocument();
    expect(screen.getAllByText('$20475').length).toBeGreaterThan(0);
    expect(screen.getByText(/still to give \$10475/)).toBeInTheDocument();
    expect(screen.getByText(/1 Ramadan 1448/)).toBeInTheDocument();
  });

  it('shows the debt rule as a short label with the full line under it', async () => {
    await show(sum());
    expect(screen.getByText('Dues + EMIs')).toBeInTheDocument();
    expect(screen.getByText("What you owe now and this year's loan instalments")).toBeInTheDocument();
  });

  it('says not due, and does not name the person as someone who may receive zakat', async () => {
    await show(sum({ net: -60000, base: -60000, due: false, zakat: 0, remaining: 0, given: 0, payments: [] }));
    expect(screen.getAllByText('Not due').length).toBeGreaterThan(0);
    expect(screen.getByText(/This app does not decide that/)).toBeInTheDocument();
  });

  it('asks for a price when there is none', async () => {
    await show(sum({ nisab: null, due: null, zakat: 0 }));
    expect(screen.getByRole('button', { name: 'Set the price' })).toBeInTheDocument();
  });

  it('asks which account the zakat is paid from and sends it', async () => {
    await show(sum());
    axiosInstance.get.mockImplementation(async (url) =>
      url === '/accounts'
        ? { data: { data: [{ id: 'acc-1', name: 'Kotak', type: 'BANK', balance: 245000, isDefault: 1, isActive: 1 }] } }
        : { data: { data: sum() } },
    );
    axiosInstance.post.mockResolvedValue({ data: { data: sum() } });
    await userEvent.click(screen.getByRole('button', { name: '+ Record zakat paid' }));
    expect(await screen.findByText('Paid from')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(axiosInstance.post).toHaveBeenCalledWith('/zakat/payments', expect.objectContaining({ accountId: 'acc-1', amount: 10475, forYear: 'this' }), expect.anything()),
    );
  });

  it('a date just after the last zakat date is for last year, until the person picks', async () => {
    const data = sum();
    data.zakatDate = { ...data.zakatDate, previous: dayjs().subtract(10, 'day').format('YYYY-MM-DD') };
    await show(data);
    axiosInstance.get.mockImplementation(async (url) =>
      url === '/accounts' ? { data: { data: [{ id: 'acc-1', name: 'Kotak', type: 'BANK', balance: 245000, isDefault: 1, isActive: 1 }] } } : { data: { data: data } },
    );
    axiosInstance.post.mockResolvedValue({ data: { data } });
    await userEvent.click(screen.getByRole('button', { name: '+ Record zakat paid' }));
    expect(await screen.findByText(/1 Ramadan 1447 \(last year\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/zakat/payments', expect.objectContaining({ forYear: 'last' }), expect.anything()));
  });

  it('removing a payment asks first, and only the second tap deletes it', async () => {
    await show(sum());
    axiosInstance.delete.mockResolvedValue({ data: { data: sum({ payments: [], given: 0 }) } });
    await userEvent.click(screen.getByRole('button', { name: 'Remove and refund' }));
    expect(axiosInstance.delete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(axiosInstance.delete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove and refund' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(axiosInstance.delete).toHaveBeenCalledWith('/zakat/payments/p1', expect.anything()));
  });

  it('a payment from a deleted account cannot be removed', async () => {
    await show(sum({ payments: [{ id: 'p1', paidOn: '2026-03-01', amount: 10000, recipient: 'Orphan fund', note: null, accountName: 'Kotak', accountDeleted: true, forHijriYear: 1448, thisYear: true }] }));
    expect(screen.getByText('Orphan fund')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove and refund' })).toBeNull();
  });

  it('tapping an item changes whether it counts', async () => {
    await show(sum());
    axiosInstance.put.mockResolvedValue({ data: { data: sum() } });
    await userEvent.click(screen.getByRole('button', { name: /Honda City/ }));
    await waitFor(() => expect(axiosInstance.put).toHaveBeenCalledWith('/zakat/rules', { counted: { 'asset:v': true } }, expect.anything()));
  });
});
