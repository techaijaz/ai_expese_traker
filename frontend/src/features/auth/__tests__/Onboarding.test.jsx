import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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

  it('greets a new user by name on step 1', () => {
    renderWithProviders(<Onboarding />, {
      preloadedState: {
        auth: {
          user: { id: '1', onboardingDone: 0 },
          isAuthenticated: true,
        }
      }
    });
    expect(screen.getByText('Two quick steps. First, how should money look?')).toBeInTheDocument();
  });

  const start = () => renderWithProviders(<Onboarding />, {
    preloadedState: { auth: { user: { id: '1', firstName: 'Aman', onboardingDone: 0 }, isAuthenticated: true } }
  });
  const toAccountStep = () => {
    start();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  };
  const pickType = (name) => fireEvent.mouseDown(screen.getByRole('tab', { name }));
  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const finish = () => fireEvent.click(screen.getByRole('button', { name: 'Finish setup' }));
  const sent = async () => {
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/onboarding/complete', expect.any(Object)));
    return api.post.mock.calls[0][1];
  };

  it('has two steps, with the less used settings behind a button', () => {
    start();
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
    expect(screen.queryByText('Financial year')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Language, date, financial year/ }));
    expect(screen.getByText('Financial year')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
  });

  it('sends every credit card detail it asks for', async () => {
    api.post.mockResolvedValueOnce({ success: true });
    toAccountStep();
    pickType(/Credit card/);
    type('Card name', 'ICICI');
    type('Last 4 digits', '4321');
    type('Amount due today', '1200');
    type('Credit limit', '50000');
    type('Statement day', '5');
    type('Due day', '25');
    finish();

    expect((await sent()).account).toEqual({
      type: 'CREDIT_CARD', name: 'ICICI', accountNumber: '4321', balance: 1200,
      creditLimit: 50000, creditCardType: 'VISA', statementDay: 5, dueDay: 25
    });
  });

  it('does not ask a wallet for card digits', async () => {
    api.post.mockResolvedValueOnce({ success: true });
    toAccountStep();
    pickType(/Wallet/);
    expect(screen.queryByLabelText('Last 4 digits')).not.toBeInTheDocument();
    type('Wallet name', 'Paytm');
    finish();

    expect((await sent()).account).toEqual({ type: 'WALLET', name: 'Paytm', accountNumber: '', balance: 0 });
  });

  it('keeps the chosen settings when the account is skipped', async () => {
    api.post.mockResolvedValueOnce({ success: true });
    toAccountStep();
    fireEvent.click(screen.getByRole('button', { name: /Skip/ }));

    const payload = await sent();
    expect(payload.account).toBeNull();
    expect(payload.preferences).toMatchObject({ currency: 'INR', theme: 'light', accentColor: 'orange' });
  });

  it('applies the chosen theme and colour straight away', async () => {
    api.post.mockResolvedValueOnce({ success: true });
    start();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mint' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: /Skip/ }));

    await waitFor(() => expect(localStorage.getItem('capistat-theme')).toBe('dark'));
    expect(localStorage.getItem('capistat-accent')).toBe('mint');
  });

  it('shows why the server refused', async () => {
    api.post.mockRejectedValueOnce({ response: { data: { message: 'A CASH account is already active.' } } });
    toAccountStep();
    fireEvent.click(screen.getByRole('button', { name: /Skip/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('A CASH account is already active.'));
  });

  it('explains what is missing instead of sending', () => {
    toAccountStep();
    finish();

    expect(screen.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('Must be exactly 4 digits')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('Onboarding country and time zone', () => {
  const asIfIn = (timeZone) =>
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone, locale: 'en-US' });
  const begin = () => renderWithProviders(<Onboarding />, {
    preloadedState: { auth: { user: { id: '1', firstName: 'Aman', onboardingDone: 0 }, isAuthenticated: true } },
  });
  const finishWithoutAccount = async () => {
    api.post.mockResolvedValueOnce({ success: true });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: /Skip/ }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/onboarding/complete', expect.any(Object)));
    return api.post.mock.calls.at(-1)[1].preferences;
  };

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it('starts from the browser: an Indian browser gets India, IST and rupees', async () => {
    asIfIn('Asia/Kolkata');
    begin();
    expect(screen.getByText(/IST · Asia\/Kolkata/)).toBeInTheDocument();
    expect(screen.queryByText('Time zone')).not.toBeInTheDocument(); // one zone: a note, no picker
    const sentPrefs = await finishWithoutAccount();
    expect(sentPrefs).toEqual(expect.objectContaining({
      country: 'IN', timezone: 'Asia/Kolkata', currency: 'INR', fiscalYear: 'APR-MAR', dateFormat: 'DD/MM/YYYY', language: 'en',
    }));
    expect(sentPrefs).not.toHaveProperty('detected');
  });

  it('a New York browser gets the United States with its own time zone, not the first on the list', async () => {
    asIfIn('America/New_York');
    begin();
    expect(screen.getByText('Time zone')).toBeInTheDocument(); // several zones: a picker with its label, not a note
    const sentPrefs = await finishWithoutAccount();
    expect(sentPrefs).toEqual(expect.objectContaining({ country: 'US', timezone: 'America/New_York', currency: 'USD', fiscalYear: 'JAN-DEC' }));
  });

  it('says so when it could not tell where the person is', () => {
    asIfIn('Mars/Base');
    begin();
    expect(screen.getByText(/could not tell where you are/)).toBeInTheDocument();
  });
});
