import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import authReducer, { setAuthUser } from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import useLogout from './useLogout';

vi.mock('@/utils/httpMethods', () => ({ default: { put: vi.fn() } }));
vi.mock('@/redux/store', () => ({ persistor: { pause: vi.fn(), purge: vi.fn().mockResolvedValue() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const run = async () => {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch(setAuthUser({ id: 1 }));
  const wrapper = ({ children }) => <MemoryRouter><Provider store={store}>{children}</Provider></MemoryRouter>;
  const { result } = renderHook(() => useLogout(), { wrapper });
  await result.current();
  return store;
};

describe('useLogout', () => {
  beforeEach(() => vi.clearAllMocks());

  test('signs out when the server says yes', async () => {
    api.put.mockResolvedValue({ success: true, message: 'Bye' });
    expect((await run()).getState().auth.user).toBeNull();
  });

  test('offline (no answer at all): still signs out on this device', async () => {
    api.put.mockRejectedValue(new Error('Network Error'));
    expect((await run()).getState().auth.user).toBeNull();
  });

  test('the server refusing keeps the person signed in', async () => {
    api.put.mockRejectedValue({ response: { status: 500, data: { message: 'Nope' } } });
    expect((await run()).getState().auth.user).toEqual({ id: 1 });
  });
});
