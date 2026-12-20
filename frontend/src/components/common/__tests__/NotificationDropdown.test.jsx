import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import notificationReducer from '@/features/notifications/state/notificationSlice';
import api from '@/utils/httpMethods';
import NotificationDropdown from '../NotificationDropdown';

vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const sms = {
  pendingSmsId: 's1', status: 'PENDING', amount: 4956, type: 'expense', merchant: 'RAZFacebookIndia',
  bank: 'SBI', last4: '1234', isCreditCard: true, receivedAt: '2026-12-11T08:41:00Z',
  smsContent: 'Transaction Successful! Rs.4,956.00 has been debited',
  account: { publicId: 'a1', name: 'SBI Card', type: 'CREDIT_CARD', balance: -12000 },
};

const openWith = async (change = {}, isRead = false) => {
  const notifications = [{ publicId: 'n1', type: 'ACTION', title: 'New SMS Transaction Detected', isRead, createdAt: sms.receivedAt, message: '{}', sms: { ...sms, ...change } }];
  api.get.mockImplementation(async (url) =>
    url === '/categories' ? { data: { grouped: { EXPENSE: [{ id: 'c1', name: 'Ads' }] } } } : { data: { notifications, unreadCount: 1 } });
  const store = configureStore({ reducer: { notifications: notificationReducer } });
  render(<MemoryRouter><Provider store={store}><NotificationDropdown /></Provider></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  await screen.findByText('RAZFacebookIndia');
};

describe('SMS notification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockResolvedValue({});
    api.patch.mockResolvedValue({});
  });

  test('shows the amount, the matched account, the effect on it and the SMS, with no account to pick', async () => {
    await openWith();
    expect(screen.getByText('-₹4,956.00')).toBeInTheDocument();
    expect(screen.getByText('SBI Card ••1234')).toBeInTheDocument();
    expect(screen.getByText('SBI Card dues: ₹12,000.00 → ₹16,956.00')).toBeInTheDocument();
    expect(screen.getByText(sms.smsContent)).toBeInTheDocument();
    expect(screen.queryByText('Choose account')).not.toBeInTheDocument();
  });

  test('money sent to Gullak shows as a transfer, with no category and no minus sign', async () => {
    await openWith({ type: 'transfer', merchant: 'RAZFacebookIndia', isCreditCard: false, account: { publicId: 'a1', name: 'KOTAK', type: 'BANK', balance: 5000 }, target: { publicId: 'g', name: 'Gullak' } });
    expect(screen.getByText('₹4,956.00')).toBeInTheDocument();
    expect(screen.getByText('KOTAK ••1234 → Gullak')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-select')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add as transfer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ignore' })).toBeInTheDocument();
  });

  test('keeps its buttons after being read, and adds with the chosen category', async () => {
    await openWith({}, true);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Ads' })).toBeInTheDocument());
    fireEvent.change(screen.getByTestId('mock-select'), { target: { value: 'c1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to account' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/sms/s1/approve', { categoryId: 'c1' }));
  });

  test('says why on the card when adding fails', async () => {
    api.post.mockRejectedValue({ response: { data: { message: 'Insufficient balance' } } });
    await openWith();
    fireEvent.click(screen.getByRole('button', { name: 'Add to account' }));
    expect(await screen.findByText('Insufficient balance')).toBeInTheDocument();
  });

  test('creates the missing credit card and adds the entry to it', async () => {
    await openWith({ account: null });
    fireEvent.click(screen.getByRole('button', { name: 'Create "SBI Card ••1234" and add' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/sms/s1/approve', {}));
    expect(api.post).toHaveBeenCalledWith('/accounts', { name: 'SBI Card ••1234', type: 'CREDIT_CARD', accountNumber: '1234' });
  });

  test('sends a missing bank account to the Accounts page, which asks for its balance', async () => {
    await openWith({ account: null, isCreditCard: false });
    expect(screen.getByRole('link', { name: 'Add it in Accounts' })).toHaveAttribute('href', '/accounts');
    expect(screen.queryByRole('button', { name: /add/i })).not.toBeInTheDocument();
  });

  test('offers only Ignore when the SMS has no account digits', async () => {
    await openWith({ account: null, last4: null });
    expect(screen.queryByRole('button', { name: /add/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ignore' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/sms/s1/reject'));
  });

  test('shows where a settled SMS went, without buttons', async () => {
    await openWith({ status: 'APPROVED' });
    expect(screen.getByText('✓ Added to SBI Card ••1234')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ignore' })).not.toBeInTheDocument();
  });
});

const info = (publicId, title, isRead) => ({ publicId, type: 'INFO', title, message: 'm', isRead, createdAt: sms.receivedAt });

const openList = async (notifications) => {
  api.get.mockImplementation(async (url) =>
    url === '/categories' ? { data: { grouped: { EXPENSE: [] } } } : { data: { notifications, unreadCount: notifications.filter((n) => !n.isRead).length } });
  const store = configureStore({ reducer: { notifications: notificationReducer } });
  render(<MemoryRouter><Provider store={store}><NotificationDropdown /></Provider></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  await screen.findByText(notifications[0]?.title ?? 'You’re all caught up');
  return store;
};

describe('Clearing notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.delete.mockResolvedValue({});
  });

  test('× removes that one and keeps the rest', async () => {
    const store = await openList([info('n1', 'Budget', false), info('n2', 'Rent', true)]);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Budget' }));

    await waitFor(() => expect(screen.queryByText('Budget')).not.toBeInTheDocument());
    expect(api.delete).toHaveBeenCalledWith('/notifications/n1');
    expect(screen.getByText('Rent')).toBeInTheDocument();
    expect(store.getState().notifications.unreadCount).toBe(0);
  });

  test('Clear read asks the server and reloads the list', async () => {
    await openList([info('n2', 'Rent', true)]);
    api.get.mockResolvedValue({ data: { notifications: [], unreadCount: 0 } });

    fireEvent.click(screen.getByRole('button', { name: 'Clear read' }));

    expect(await screen.findByText('You’re all caught up')).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith('/notifications/read');
  });

  test('has nothing to clear or remove while an SMS waits for an answer', async () => {
    const waiting = { publicId: 'n3', type: 'ACTION', title: 'New SMS Transaction Detected', isRead: true, createdAt: sms.receivedAt, message: '{}', sms };
    api.get.mockImplementation(async (url) =>
      url === '/categories' ? { data: { grouped: { EXPENSE: [] } } } : { data: { notifications: [waiting], unreadCount: 0 } });
    const store = configureStore({ reducer: { notifications: notificationReducer } });
    render(<MemoryRouter><Provider store={store}><NotificationDropdown /></Provider></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    await screen.findByText('RAZFacebookIndia');

    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear read' })).not.toBeInTheDocument();
  });
});
