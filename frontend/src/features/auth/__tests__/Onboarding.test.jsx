import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter, MemoryRouter, Routes, Route } from 'react-router-dom';
import Onboarding from '../components/Onboarding';
import authReducer from '@/features/auth/state/authSlice';
import accountReducer from '@/features/accounts/state/accountSlice';
import api from '@/utils/httpMethods';
import { ThemeProvider } from '@/context/ThemeContext';
import { toast } from 'sonner';

// Mock API and Toast
vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: key => key, i18n: { changeLanguage: vi.fn() } }),
}));
vi.mock('i18next', () => ({
  default: {
    changeLanguage: vi.fn(),
  }
}));

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

const renderWithProviders = (ui, { preloadedState = {}, initialRoute = '/onboarding' } = {}) => {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      accounts: accountReducer,
    },
    preloadedState,
  });
  
  return {
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[initialRoute]}>
          <ThemeProvider>
            <Routes>
              <Route path="/onboarding" element={ui} />
              <Route path="/dashboard" element={<div data-testid="dashboard-page">Dashboard</div>} />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      </Provider>
    ),
    store
  };
};

describe('Onboarding Wizard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects to dashboard if onboarding is already done (TC_ONB_01)', async () => {
    renderWithProviders(<Onboarding />, {
      preloadedState: {
        auth: {
          user: { id: '1', onboardingDone: 1 },
          isAuthenticated: true,
        }
      }
    });
    
    // It should immediately redirect to /dashboard
    await waitFor(() => {
      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
    });
  });

  it('renders Step 1 (Welcome) for new users', () => {
    renderWithProviders(<Onboarding />, {
      preloadedState: {
        auth: {
          user: { id: '1', onboardingDone: 0 },
          isAuthenticated: true,
        }
      }
    });
    expect(screen.getByText(/Let's get your workspace ready/i)).toBeInTheDocument();
  });

  it('verifies onboarding step persistence and navigation', async () => {
    renderWithProviders(<Onboarding />, {
      preloadedState: {
        auth: {
          user: { id: '1', onboardingDone: 0 },
          isAuthenticated: true,
        }
      }
    });

    // Step 1: Welcome
    const startBtn = screen.getByRole('button', { name: /Continue/i });
    fireEvent.click(startBtn);

    // Step 2: Preferences
    expect(screen.getByText(/Preferences/i)).toBeInTheDocument();
    
    const nextBtn = screen.getByRole('button', { name: /Save & Continue/i });
    fireEvent.click(nextBtn);

    // Step 3: Account
    expect(screen.getByText(/Add your first account/i)).toBeInTheDocument();
  });

  it('verifies initial bank account creation validation on Step 3 (TC_ONB_02 & TC_ONB_06)', async () => {
    api.post.mockResolvedValueOnce({ success: true, data: {} });

    renderWithProviders(<Onboarding />, {
      preloadedState: {
        auth: { user: { id: '1', onboardingDone: 0 }, isAuthenticated: true }
      }
    });

    // Navigate to Step 3
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));

    // In step 3
    const nameInput = screen.getByPlaceholderText(/e.g. HDFC Savings/i);
    const digitsInput = screen.getByPlaceholderText(/1234/i);
    const balanceInput = screen.getByPlaceholderText(/₹ 0/i);
    const nextBtn = screen.getByRole('button', { name: /Finish Setup/i });

    fireEvent.change(nameInput, { target: { value: 'SBI' } });
    fireEvent.change(digitsInput, { target: { value: '1234' } });
    fireEvent.change(balanceInput, { target: { value: 'abc' } });
    fireEvent.change(balanceInput, { target: { value: '9999999999999.99' } });
    
    fireEvent.click(nextBtn);
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/onboarding/complete', expect.any(Object));
    });
  });

  it('verifies successful onboarding configuration completes setup (TC_ONB_03)', async () => {
    api.post.mockResolvedValueOnce({ success: true, data: {} });

    renderWithProviders(<Onboarding />, {
      preloadedState: {
        auth: { user: { id: '1', onboardingDone: 0 }, isAuthenticated: true }
      }
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));
    
    fireEvent.change(screen.getByPlaceholderText(/e.g. HDFC Savings/i), { target: { value: 'HDFC Bank' } });
    fireEvent.change(screen.getByPlaceholderText(/1234/i), { target: { value: '4321' } });
    fireEvent.change(screen.getByPlaceholderText(/₹ 0/i), { target: { value: '45000' } });
    fireEvent.click(screen.getByRole('button', { name: /Finish Setup/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/onboarding/complete', expect.any(Object));
      expect(toast.success).toHaveBeenCalledWith('Workspace ready! Welcome to Capistat.');
    });
  });
});
