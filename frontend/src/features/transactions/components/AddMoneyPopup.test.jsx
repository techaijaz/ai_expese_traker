import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AddMoneyPopup from './AddMoneyPopup';
import accountReducer from '@/features/accounts/state/accountSlice';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

// Mock API and Toast
vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const renderWithProviders = (ui, { preloadedState = {} } = {}) => {
  const store = configureStore({
    reducer: {
      accounts: accountReducer,
      auth: authReducer,
    },
    preloadedState: {
      accounts: { accounts: [] },
      auth: { user: { user: { preferences: { decimalPlaces: 2 } } } },
      ...preloadedState
    },
  });
  return render(<Provider store={store}>{ui}</Provider>);
};

describe('AddMoneyPopup Component', () => {
  const mockAccount = {
    id: 'acc-123',
    publicId: 'acc-123',
    name: 'Savings',
    balance: 1000,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly when open', () => {
    renderWithProviders(
      <AddMoneyPopup open={true} setOpen={vi.fn()} account={mockAccount} />
    );
    expect(screen.getByText(/Add Money/i)).toBeDefined();
    expect(screen.getByText(/Savings/i)).toBeDefined();
  });

  it('validates amount on submit', async () => {
    renderWithProviders(
      <AddMoneyPopup open={true} setOpen={vi.fn()} account={mockAccount} />
    );
    
    const submitBtn = screen.getByRole('button', { name: /Confirm Addition/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Amount must be at least 1/i)).toBeDefined();
    });
  });

  it('submits successfully', async () => {
    api.put.mockResolvedValue({ data: { message: 'Balance updated' } });
    
    renderWithProviders(
      <AddMoneyPopup open={true} setOpen={vi.fn()} account={mockAccount} />
    );

    fireEvent.change(screen.getByPlaceholderText(/0\.00/i), { target: { value: '500' } });
    
    fireEvent.click(screen.getByRole('button', { name: /Confirm Addition/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/accounts/add-amount/acc-123', expect.objectContaining({
        amount: 500
      }), undefined);
      expect(toast.success).toHaveBeenCalledWith('Balance updated');
    });
  });
});
