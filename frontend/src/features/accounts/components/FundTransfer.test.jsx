import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import FundTransfer from './FundTransfer';
import accountReducer from '../state/accountSlice';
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

describe('FundTransfer Component', () => {
  const mockAccounts = [
    { id: 'acc-1', publicId: 'acc-1', name: 'Source Account', balance: 1000 },
    { id: 'acc-2', publicId: 'acc-2', name: 'Target Account', balance: 500 },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly when open', () => {
    renderWithProviders(
      <FundTransfer open={true} setOpen={vi.fn()} fromAccountId="acc-1" />,
      { preloadedState: { accounts: { accounts: mockAccounts } } }
    );
    expect(screen.getByText(/Fund Transfer/i)).toBeDefined();
    expect(screen.getByText(/Source Account/i)).toBeDefined();
  });

  it('validates transfer amount', async () => {
    renderWithProviders(
      <FundTransfer open={true} setOpen={vi.fn()} fromAccountId="acc-1" />,
      { preloadedState: { accounts: { accounts: mockAccounts } } }
    );
    
    const submitBtn = screen.getByRole('button', { name: /Transfer Funds/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Amount must be at least 1/i)).toBeDefined();
    });
  });

  it('submits transfer successfully', async () => {
    api.post.mockResolvedValue({ data: { message: 'Transfer successful' } });
    
    renderWithProviders(
      <FundTransfer open={true} setOpen={vi.fn()} fromAccountId="acc-1" />,
      { preloadedState: { accounts: { accounts: mockAccounts } } }
    );

    // Using standard HTML select because we might not have Shadcn Select mock working perfectly yet
    // or FundTransfer might be using native select. Let's check FundTransfer.jsx again.
    // Actually line 106 shows it uses native <select>!
    fireEvent.change(screen.getByLabelText(/To Account/i), { target: { value: 'acc-2' } });
    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '100' } });
    
    fireEvent.click(screen.getByRole('button', { name: /Transfer Funds/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/accounts/transfer-funds', expect.objectContaining({
        accountId: 'acc-1',
        targetAccountId: 'acc-2',
        amount: 100
      }), undefined);
      expect(toast.success).toHaveBeenCalledWith('Transfer successful');
    });
  });
});
