import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import People from './People';

vi.mock('@/utils/httpMethods');
vi.mock('@/utils/axiosInstance');
vi.mock('sonner');
vi.mock('@/hooks/use-media-query', () => ({ useMediaQuery: () => true }));

const people = [
  { publicId: 'a', name: 'Amit', relation: 'FRIEND', netDebt: '100' },
  { publicId: 'r', name: 'Rahul', relation: 'FRIEND', netDebt: '-900' },
  { publicId: 'n', name: 'Neha', relation: 'FRIEND', netDebt: '0' },
  { publicId: 'i', name: 'Iktidar (NPA)', relation: 'FRIEND', netDebt: '17010.01', isNpa: true, closedAt: '2026-12-28' },
];

const show = () => {
  api.get.mockImplementation(async (url) => (url === '/parties' ? { data: people } : { data: { transactions: [] } }));
  const store = configureStore({
    reducer: { auth: authReducer, accounts: (s = { accounts: [] }) => s },
    preloadedState: { auth: { user: { user: { preferences: { currency: 'INR' } } } } },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <People />
      </MemoryRouter>
    </Provider>,
  );
};
const list = () => within(screen.getByRole('region', { name: 'All people' }));

describe('People page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the open people, the largest amount first, and keeps closed ones out of Active', async () => {
    show();
    await screen.findByRole('button', { name: /Rahul/ });
    const order = ['Rahul', 'Amit', 'Neha'].map((name) => list().getByRole('button', { name: new RegExp(name) }).textContent);
    const rows = list().getAllByRole('button').map((b) => b.textContent);
    expect(order.map((t) => rows.indexOf(t))).toEqual([0, 1, 2]);
    expect(list().queryByText(/Iktidar/)).toBeNull();
  });

  it('shows only what is still to be settled under Pending, and closed people under Closed', async () => {
    show();
    await screen.findByRole('button', { name: /Rahul/ });
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Pending' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Pending' }));
    expect(list().queryByText('Neha')).toBeNull();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Closed' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Closed' }));
    expect(await list().findByText(/Iktidar \(NPA\)/)).toBeTruthy();
    expect(list().getByText(/Owes you, not counted/)).toBeTruthy();
  });

  it('opens the person panel with the Close button', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: /Rahul/ }));
    expect(await screen.findByRole('button', { name: /Close this person/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy();
  });
});

describe('the statement', () => {
  it('asks for the days, and downloads the PDF for them', async () => {
    const { default: axiosInstance } = await import('@/utils/axiosInstance');
    axiosInstance.get.mockResolvedValue({ data: new Blob(['%PDF']), headers: { 'content-disposition': 'attachment; filename="statement_Rahul_2026-12-28.pdf"' } });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    show();
    fireEvent.click(await screen.findByRole('button', { name: /Rahul/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download statement' }));
    expect(screen.getByText('From (optional)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download statement (PDF)' }));
    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith('/parties/r/statement', expect.objectContaining({ params: {}, responseType: 'blob' })));
  });

  it('downloads the same statement as CSV with the CSV button', async () => {
    const { default: axiosInstance } = await import('@/utils/axiosInstance');
    axiosInstance.get.mockClear();
    axiosInstance.get.mockResolvedValue({ data: new Blob(['Date']), headers: {} });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    show();
    fireEvent.click(await screen.findByRole('button', { name: /Rahul/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download statement' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith('/parties/r/statement', expect.objectContaining({ params: { format: 'csv' } })));
  });
});
