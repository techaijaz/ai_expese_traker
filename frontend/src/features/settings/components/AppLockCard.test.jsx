import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AppLockCard from './AppLockCard';
import { deviceCanLock, getStatus, setIdle, turnOff, turnOn } from '@/features/appLock/appLock';
import { setInMemoryToken } from '@/utils/axiosInstance';

vi.mock('@/features/appLock/appLock', () => ({
  deviceCanLock: vi.fn(),
  getStatus: vi.fn(),
  setIdle: vi.fn(() => Promise.resolve()),
  turnOn: vi.fn(),
  turnOff: vi.fn(),
}));
vi.mock('@/utils/axiosInstance', () => ({ setInMemoryToken: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const saved = [];
const store = configureStore({
  reducer: { auth: (state = { user: { id: 1, accessToken: 'old', refreshToken: 'shared-year-long-token' } }, action) => (action.type === 'auth/setAuthUser' ? (saved.push(action.payload), { user: action.payload }) : state) },
});
const show = () => render(<Provider store={store}><AppLockCard /></Provider>);
const toggle = () => screen.findByRole('switch', { name: 'Ask to unlock this device' });

beforeEach(() => {
  vi.clearAllMocks();
  saved.length = 0;
  deviceCanLock.mockResolvedValue(true);
  getStatus.mockResolvedValue({ enabled: false, locked: false, idleSeconds: 0 });
});

describe('AppLockCard', () => {
  it('says so, and keeps the switch off, when the device has no screen lock', async () => {
    deviceCanLock.mockResolvedValue(false);
    show();
    expect(await toggle()).toBeDisabled();
    expect(screen.getByRole('note')).toHaveTextContent('no screen lock');
  });

  it('turns the lock on with the chosen wait, and swaps out the tokens that would work without it', async () => {
    turnOn.mockResolvedValue('locked-token');
    show();
    fireEvent.click(await screen.findByRole('button', { name: '1 min' }));
    fireEvent.click(await toggle());

    await waitFor(() => expect(turnOn).toHaveBeenCalledWith(60));
    expect(setInMemoryToken).toHaveBeenCalledWith('locked-token');
    await waitFor(() => expect(saved.at(-1)).toMatchObject({ accessToken: 'locked-token', refreshToken: undefined }));
    expect(await toggle()).toHaveAttribute('aria-checked', 'true');
  });

  it('leaves the lock off when the person cancels the phone prompt', async () => {
    turnOn.mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    show();
    fireEvent.click(await toggle());
    await waitFor(() => expect(turnOn).toHaveBeenCalled());
    expect(await toggle()).toHaveAttribute('aria-checked', 'false');
    expect(setInMemoryToken).not.toHaveBeenCalled();
  });

  it('turns the lock off and takes the ordinary token back', async () => {
    getStatus.mockResolvedValue({ enabled: true, locked: false, idleSeconds: 300 });
    turnOff.mockResolvedValue('plain-token');
    show();
    fireEvent.click(await toggle());
    await waitFor(() => expect(turnOff).toHaveBeenCalled());
    expect(setInMemoryToken).toHaveBeenCalledWith('plain-token');
    expect(await toggle()).toHaveAttribute('aria-checked', 'false');
  });

  it('saves a new wait straight away while the lock is on', async () => {
    getStatus.mockResolvedValue({ enabled: true, locked: false, idleSeconds: 0 });
    show();
    fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
    await waitFor(() => expect(setIdle).toHaveBeenCalledWith(300));
  });
});
