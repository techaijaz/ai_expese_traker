import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter } from 'react-router-dom';
import SignIn from '../components/SignIn';
import authReducer from '@/features/auth/state/authSlice';
import accountReducer from '@/features/accounts/state/accountSlice';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';
import { lockFlag } from '@/features/appLock/appLock';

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
    expect(screen.getByPlaceholderText('you@example.com')).toBeDefined();
    expect(screen.getByPlaceholderText('Enter your password')).toBeDefined();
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
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
      target: { value: 'testqa@capistat.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'Password@123' },
    });

    // Submit the form
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    // Verify API was called correctly
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/users/login', {
        email: 'testqa@capistat.com',
        password: 'Password@123',
      });
    });

    // The toast says what is wrong and carries a real Resend button
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Please verify your email before logging in.',
        expect.objectContaining({ action: expect.objectContaining({ label: 'Resend email' }) })
      );
    });

    // Pressing it asks for a new link for the email that was typed, and a second press inside 45 seconds is refused
    const { action } = toast.error.mock.calls[0][1];
    api.post.mockResolvedValueOnce({ success: true });
    await action.onClick();
    expect(api.post).toHaveBeenLastCalledWith('/users/resend-verification', { email: 'testqa@capistat.com' });
    expect(toast.success).toHaveBeenCalledWith('A new verification link has been sent to your inbox.');

    api.post.mockClear();
    await action.onClick();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenLastCalledWith('Please wait 45 seconds before requesting another email.');
  });

  it('successful authentication redirects to onboarding if brand new (TC_AUTH_EX_05)', async () => {
    const mockResponse = {
      success: true,
      message: 'Welcome back, John!',
      data: {
        user: {
          id: 'user-123',
          email: 'testqa@capistat.com',
          firstName: 'John',
          onboardingDone: 0
        },
        accessToken: 'fake-access',
        refreshToken: 'fake-refresh',
        accounts: [],
        categories: []
      }
    };
    
    api.post.mockResolvedValueOnce(mockResponse);
    
    renderWithProviders(<SignIn />);
    
    // Fill the form
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'testqa@capistat.com' } });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: 'Password@123' } });
    
    // Submit the form
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    
    await waitFor(() => {
      // Check API was called
      expect(api.post).toHaveBeenCalledWith('/users/login', {
        email: 'testqa@capistat.com',
        password: 'Password@123'
      });
      
      // Check toast notification
      expect(toast.success).toHaveBeenCalledWith('Welcome back, John!');
      
      // Checking for redirection would ideally be done via Mock Router.
      // We are just validating that the API acts correctly and the success toast runs.
    });
  });

  it('a sign-in that keeps this browser\'s app lock remembers it (lock stays on in Settings)', async () => {
    localStorage.clear();
    api.post.mockResolvedValueOnce({
      success: true,
      message: 'Welcome back, John!',
      data: {
        user: { id: 'user-123', email: 'testqa@capistat.com', firstName: 'John', onboardingDone: 1 },
        accessToken: 'locked-access',
        deviceLock: { idleSeconds: 60 },
        accounts: [],
        categories: [],
      },
    });
    renderWithProviders(<SignIn />);
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'testqa@capistat.com' } });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: 'Password@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => expect(lockFlag.get()).toBe(true));
    expect(lockFlag.idle()).toBe(60);
  });

  it('toggles password visibility with the eye button', () => {
    renderWithProviders(<SignIn />);
    const input = screen.getByPlaceholderText('Enter your password');
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input.type).toBe('password');
  });

  it('locks the form after too many attempts (429)', async () => {
    api.post.mockRejectedValueOnce({ response: { status: 429 } });
    renderWithProviders(<SignIn />);
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: 'Password@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByText(/Too many login attempts/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Sign In/i }).disabled).toBe(true);
  });
});
