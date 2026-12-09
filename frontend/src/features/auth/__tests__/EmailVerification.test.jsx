import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/state/authSlice';
import EmailVerification from '../components/EmailVerification';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

// Mock the API and Toast
vi.mock('@/utils/httpMethods', () => ({
  default: {
    put: vi.fn()
  }
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

const createMockStore = () => configureStore({
  reducer: { auth: authReducer },
  preloadedState: {
    auth: { isVerified: false }
  }
});

const renderComponent = (initialEntries = ['/verify-email?token=123&code=456']) => {
  const store = createMockStore();
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/verify-email" element={<EmailVerification />} />
          <Route path="/confirmation/:token" element={<EmailVerification />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
};

describe('EmailVerification Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows verifying state initially', () => {
    api.put.mockImplementation(() => new Promise(() => {})); // Never resolves to keep it in verifying state
    renderComponent();
    expect(screen.getByText(/Verifying your email/i)).toBeInTheDocument();
  });

  it('shows success state on successful verification', async () => {
    api.put.mockResolvedValueOnce({ success: true });
    
    renderComponent(['/confirmation/valid-token?code=123456']);
    
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Email verified/i })).toBeInTheDocument();
      expect(api.put).toHaveBeenCalledWith('/users/confirmation/valid-token?code=123456');
      expect(toast.success).toHaveBeenCalledWith('Email verified! You can now sign in.');
    });
  });

  it('shows error state on failed verification', async () => {
    api.put.mockResolvedValueOnce({ 
      success: false, 
      data: { message: 'Invalid token' } 
    });
    
    renderComponent();
    
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Verification link expired/i })).toBeInTheDocument();
      expect(screen.getByText(/Invalid token/i)).toBeInTheDocument();
    });
  });

  it('shows error state when API throws', async () => {
    api.put.mockRejectedValueOnce({
      response: { data: { message: 'Verification link invalid or expired.' } }
    });
    
    renderComponent();
    
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Verification link expired/i })).toBeInTheDocument();
      expect(screen.getByText(/Verification link invalid or expired/i)).toBeInTheDocument();
    });
  });
});
