import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import notificationReducer from '@/features/notifications/state/notificationSlice';
import { logout } from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import NotificationDropdown from '../NotificationDropdown';

vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const note = (extra = {}) => ({ publicId: 'n1', type: 'INFO', title: 'Budget warning', message: 'Food is at 80%', isRead: false, createdAt: '2026-12-11T08:41:00Z', ...extra });
const smsNote = () => note({ type: 'ACTION', title: 'New SMS Transaction Detected', message: '{}', sms: { pendingSmsId: 's1', status: 'PENDING', amount: 100, type: 'expense', merchant: 'Shop', bank: 'SBI', last4: '1', isCreditCard: false, receivedAt: '2026-12-11T08:41:00Z', smsContent: 'x', account: null } });

const setup = (list) => {
  api.get.mockImplementation(async (url) => {
    if (url === '/categories') return { data: { grouped: { EXPENSE: [] } } };
    if (list instanceof Error) throw list;
    return { data: { notifications: list, unreadCount: list.filter((n) => !n.isRead).length } };
  });
  const store = configureStore({ reducer: { notifications: notificationReducer } });
  render(<MemoryRouter><Provider store={store}><NotificationDropdown /></Provider></MemoryRouter>);
  return store;
};
const open = () => fireEvent.click(screen.getByRole('button', { name: /^Notifications/ }));

describe('Notification bell: failures are shown, not hidden', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.patch.mockResolvedValue({});
    api.post.mockResolvedValue({});
    api.delete.mockResolvedValue({});
  });

  test('a list that could not be loaded says so and offers Try again, not "all caught up"', async () => {
    setup(Object.assign(new Error('down'), { response: { data: { message: 'Server is down' } } }));
    open();
    expect(await screen.findByText('Could not load notifications')).toBeInTheDocument();
    expect(screen.queryByText(/all caught up/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  test('a failed Mark as read shows the reason and keeps the notification unread', async () => {
    setup([note()]);
    open();
    api.patch.mockRejectedValue({ response: { data: { message: 'Could not mark it' } } });
    fireEvent.click(await screen.findByRole('button', { name: 'Mark Budget warning as read' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not mark it');
    expect(screen.getByRole('button', { name: /^Notifications, 1 unread/ })).toBeInTheDocument();
  });

  test('buttons are disabled while one request runs', async () => {
    setup([note()]);
    open();
    let finish;
    api.post.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark all as read' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove Budget warning' })).toBeDisabled());
    finish({});
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove Budget warning' })).not.toBeDisabled());
  });

  test('the bell tells how many are unread, says whether it is open, and Escape closes it', async () => {
    setup([note()]);
    const bell = screen.getByRole('button', { name: /^Notifications/ });
    await waitFor(() => expect(bell).toHaveAccessibleName('Notifications, 1 unread'));
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    open();
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(bell).toHaveAttribute('aria-expanded', 'false');
  });

  test('clicking inside an SMS card does not mark it read; only its own answer does', async () => {
    setup([smsNote()]);
    open();
    fireEvent.click(await screen.findByText('Shop'));
    expect(api.patch).not.toHaveBeenCalled();
  });

  test('clicking an ordinary notification still marks it read', async () => {
    setup([note()]);
    open();
    fireEvent.click(await screen.findByText('Budget warning'));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/notifications/n1'));
  });

  test('signing out empties the list and the badge, so the next person sees none of it', async () => {
    const store = setup([note()]);
    await waitFor(() => expect(store.getState().notifications.unreadCount).toBe(1));
    store.dispatch(logout());
    expect(store.getState().notifications).toMatchObject({ notifications: [], unreadCount: 0, error: null });
  });
});
