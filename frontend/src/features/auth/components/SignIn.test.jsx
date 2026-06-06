import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter } from 'react-router-dom';
import SignIn from './SignIn';
import authReducer from '@/features/auth/state/authSlice';
import accountReducer from '@/features/accounts/state/accountSlice';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

// Mock API, Toast, and GoogleLogin
vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.mock('@react-oauth/google', () => ({
  GoogleLogin: () => <div>Google Login Mock</div>,
}));

const renderWithProviders = (ui, { preloadedState = {} } = {}) => {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      accounts: accountReducer,
    },
    preloadedState,
  });
  return render(
    <Provider store={store}>
      <BrowserRouter>
        {ui}
      </BrowserRouter>
    </Provider>
  );
};

describe('SignIn Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sign in form correctly', () => {
    renderWithProviders(<SignIn />);
    expect(screen.getByPlaceholderText('name@firm.com')).toBeDefined();
    expect(screen.getByPlaceholderText('••••••••')).toBeDefined();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeDefined();
  });

  it('verifies email verification block on a newly registered unverified account (TC_AUTH_EX_03)', async () => {
    // Mock the backend API returning a 403 error for unverified account
    const mockError = {
      response: {
        data: {
          message: 'Please verify your email before logging in. [Resend Link]',
        },
        status: 403,
      },
    };
    api.post.mockRejectedValueOnce(mockError);

    renderWithProviders(<SignIn />);

    // Fill out the form
    fireEvent.change(screen.getByPlaceholderText('name@firm.com'), {
      target: { value: 'testqa@aiexpenser.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'Password@123' },
    });

    // Submit the form
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    // Verify API was called correctly
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/users/login', {
        email: 'testqa@aiexpenser.com',
        password: 'Password@123',
      });
    });

    // Verify the error toast/banner is displayed with the exact message
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Please verify your email before logging in. [Resend Link]'
      );
    });
  });
});
