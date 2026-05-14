import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AddAccounts from './AddAccounts';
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
      auth: { user: { user: { role: 'user', plan: 'free', preferences: { currency: 'INR', decimalPlaces: 2 } } } },
      ...preloadedState
    },
  });
  return render(<Provider store={store}>{ui}</Provider>);
};

describe('AddAccounts Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly initially', () => {
    renderWithProviders(<AddAccounts btnLabel="Add New" />);
    expect(screen.getByText(/Add New/i)).toBeDefined();
  });

  it('opens modal when clicking button', async () => {
    renderWithProviders(<AddAccounts btnLabel="Add New" />);
    fireEvent.click(screen.getByText(/Add New/i));
    
    await waitFor(() => {
      expect(screen.getByText(/Initialize Account/i)).toBeDefined();
    });
  });

  it('validates required fields on submit', async () => {
    renderWithProviders(<AddAccounts btnLabel="Add New" />);
    fireEvent.click(screen.getByText(/Add New/i)); // Open modal
    
    await waitFor(() => {
      // Find the submit button inside the modal
      const submitBtn = screen.getByRole('button', { name: /Initialize Account/i });
      fireEvent.click(submitBtn);
    });

    await waitFor(() => {
      expect(screen.getByText(/Name is required/i)).toBeDefined();
    });
  });

  it('submits a new account successfully', async () => {
    api.post.mockResolvedValue({ 
      data: { publicId: 'new-acc', name: 'New Savings', balance: 500 } 
    });
    
    renderWithProviders(<AddAccounts btnLabel="Add New" />);
    fireEvent.click(screen.getByText(/Add New/i));
    
    await waitFor(() => {
      fireEvent.change(screen.getByPlaceholderText('e.g. HDFC Savings'), { target: { value: 'New Savings' } });
      fireEvent.change(screen.getByPlaceholderText('1234'), { target: { value: '1234' } });
      fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '500' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Initialize Account/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/accounts', expect.objectContaining({
        name: 'New Savings',
        type: 'BANK',
        accountNumber: '1234',
        balance: 500
      }));
      expect(toast.success).toHaveBeenCalledWith('Account created successfully!');
    });
  });

  it('renders correctly in edit mode and updates successfully', async () => {
    // Mock opening balance fetch
    api.get.mockResolvedValue({ data: { amount: 1000 } });
    api.patch.mockResolvedValue({ 
      data: { publicId: 'acc-123', name: 'Updated Name', balance: 1200 } 
    });
    
    const mockAccount = {
      id: 'acc-123',
      publicId: 'acc-123',
      name: 'Old Name',
      type: 'BANK',
      balance: 1000,
    };

    renderWithProviders(<AddAccounts editAccount={mockAccount} />);
    
    await waitFor(() => {
      expect(screen.getByText(/Refine Account/i)).toBeDefined();
      expect(screen.getByDisplayValue('Old Name')).toBeDefined();
    });

    // Wait for opening balance to be fetched
    await waitFor(() => expect(screen.getByPlaceholderText('0.00')).not.toBeDisabled());

    fireEvent.change(screen.getByPlaceholderText('e.g. HDFC Savings'), { target: { value: 'Updated Name' } });
    fireEvent.change(screen.getByPlaceholderText('1234'), { target: { value: '5678' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Details/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/accounts/acc-123', expect.objectContaining({
        name: 'Updated Name',
        accountNumber: '5678'
      }));
      expect(toast.success).toHaveBeenCalledWith('Account updated successfully!');
    });
  });
});
