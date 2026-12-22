import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import AppLockGate from './AppLockGate';
import { LOCK_EVENT, getStatus, lockFlag, lockNow } from './appLock';

vi.mock('./appLock', async (original) => ({
  ...(await original()),
  getStatus: vi.fn(),
  lockNow: vi.fn(() => Promise.resolve()),
  unlock: vi.fn(() => Promise.reject(Object.assign(new Error('closed'), { name: 'NotAllowedError' }))),
}));
vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('@/redux/store', () => ({ persistor: { pause: vi.fn(), purge: vi.fn() } }));

const mounted = vi.fn();
function Data() {
  mounted();
  return <p>your money</p>;
}

const show = (user = { id: 1 }) =>
  render(
    <Provider store={configureStore({ reducer: { auth: () => ({ user }) } })}>
      <MemoryRouter>
        <AppLockGate>
          <Data />
        </AppLockGate>
      </MemoryRouter>
    </Provider>,
  );

const hide = (state) => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  hide('visible');
});

describe('AppLockGate', () => {
  it('shows the app when no lock was ever turned on', () => {
    show();
    expect(screen.getByText('your money')).toBeInTheDocument();
    expect(getStatus).not.toHaveBeenCalled();
  });

  it('keeps the app out of the page, and never mounts it, while the server says locked', async () => {
    lockFlag.set(0);
    getStatus.mockResolvedValue({ enabled: true, locked: true, idleSeconds: 0 });
    show();
    expect(await screen.findByText('Capistat is locked')).toBeInTheDocument();
    expect(screen.queryByText('your money')).not.toBeInTheDocument();
    expect(mounted).not.toHaveBeenCalled();
  });

  it('shows the app once the server says it is unlocked', async () => {
    lockFlag.set(60);
    getStatus.mockResolvedValue({ enabled: true, locked: false, idleSeconds: 60 });
    show();
    expect(await screen.findByText('your money')).toBeInTheDocument();
  });

  it('forgets a lock the server no longer has', async () => {
    lockFlag.set(0);
    getStatus.mockResolvedValue({ enabled: false, locked: false, idleSeconds: 0 });
    show();
    expect(await screen.findByText('your money')).toBeInTheDocument();
    expect(lockFlag.get()).toBe(false);
  });

  it('a refused request (423) brings the lock screen up even with no remembered lock', async () => {
    show();
    act(() => window.dispatchEvent(new Event(LOCK_EVENT)));
    expect(await screen.findByText('Capistat is locked')).toBeInTheDocument();
    expect(screen.queryByText('your money')).not.toBeInTheDocument();
  });

  it('locks the moment the app is left when the choice is "right away"', async () => {
    lockFlag.set(0);
    getStatus.mockResolvedValue({ enabled: true, locked: false, idleSeconds: 0 });
    show();
    await screen.findByText('your money');
    act(() => hide('hidden'));
    expect(await screen.findByText('Capistat is locked')).toBeInTheDocument();
    expect(lockNow).toHaveBeenCalled();
  });

  it('stays open for a short trip away when the choice is longer', async () => {
    lockFlag.set(300);
    getStatus.mockResolvedValue({ enabled: true, locked: false, idleSeconds: 300 });
    show();
    await screen.findByText('your money');
    act(() => hide('hidden'));
    act(() => hide('visible'));
    await waitFor(() => expect(screen.getByText('your money')).toBeInTheDocument());
    expect(lockNow).not.toHaveBeenCalled();
  });

  it('keeps asking the server while the app is open, and locks when it says so', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    lockFlag.set(60);
    getStatus.mockResolvedValue({ enabled: true, locked: false, idleSeconds: 60 });
    show();
    await screen.findByText('your money');
    getStatus.mockResolvedValue({ enabled: true, locked: true, idleSeconds: 60 });
    await act(() => vi.advanceTimersByTimeAsync(41000));
    expect(await screen.findByText('Capistat is locked')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('does nothing on the sign-in pages', () => {
    lockFlag.set(0);
    show(null);
    expect(screen.getByText('your money')).toBeInTheDocument();
    expect(getStatus).not.toHaveBeenCalled();
  });
});
