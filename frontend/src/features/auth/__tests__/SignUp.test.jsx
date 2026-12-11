import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter } from 'react-router-dom';
import SignUp from '../components/SignUp';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.mock('@react-oauth/google', () => ({ GoogleLogin: () => <div>Google Login Mock</div> }));

const setup = () =>
  render(
    <Provider store={configureStore({ reducer: { auth: authReducer } })}>
      <BrowserRouter>
        <SignUp />
      </BrowserRouter>
    </Provider>,
  );

const type = (placeholder, value) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

// Fill every field with valid data; phone is optional.
const fillValid = (phone = '9876543210') => {
  type('Aarav', 'Aarav');
  type('Sharma', 'Sharma');
  type('you@example.com', 'aarav@example.com');
  if (phone) type('98765 43210', phone);
  type('Create a password', 'Abcdefg1!x');
  fireEvent.click(screen.getByRole('checkbox'));
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

describe('SignUp Component', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows validation errors and does not call the API on an empty form', async () => {
    setup();
    submit();
    expect(await screen.findByText(/First name is required/i)).toBeDefined();
    expect(screen.getByText('Email is required')).toBeDefined();
    expect(screen.getByText(/agree to the terms/i)).toBeDefined();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('sends the phone as +91 plus the 10 digits the backend expects', async () => {
    api.post.mockResolvedValueOnce({ success: true, message: 'ok' });
    setup();
    fillValid();
    submit();
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/users/register',
        expect.objectContaining({ email: 'aarav@example.com', phone: '+919876543210', consent: 1 }),
      ),
    );
  });

  it('sends an empty phone when the optional field is left blank', async () => {
    api.post.mockResolvedValueOnce({ success: true, message: 'ok' });
    setup();
    fillValid('');
    submit();
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/users/register', expect.objectContaining({ phone: '' })),
    );
  });

  it('shows an inline error when the email is already registered', async () => {
    api.post.mockRejectedValueOnce({ response: { status: 422, data: { message: 'User already exist' } } });
    setup();
    fillValid();
    submit();
    expect(await screen.findByText('This email address is already registered.')).toBeDefined();
  });

  it('rates password strength as the user types', () => {
    setup();
    type('Create a password', 'abc');
    expect(screen.getByText('Weak')).toBeDefined();
    type('Create a password', 'Abcdefg1!x');
    expect(screen.getByText('Very strong')).toBeDefined();
  });
});
