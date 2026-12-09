import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import ForgotPassword from '../components/ForgotPassword';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const setup = () => render(<MemoryRouter><ForgotPassword /></MemoryRouter>);
const send = (email) => {
  fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: email } });
  fireEvent.submit(screen.getByRole('button', { name: /Send reset link/i }).closest('form')); // submit, not click: jsdom blocks invalid type=email clicks
};

describe('ForgotPassword Component', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects an invalid email without calling the API', async () => {
    setup();
    send('nope');
    await waitFor(() => expect(screen.getByText(/Invalid email/i)).toBeInTheDocument());
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the check-your-email screen after a successful request', async () => {
    api.post.mockResolvedValueOnce({ success: true, message: 'sent' });
    setup();
    send('aarav@example.com');
    expect(await screen.findByRole('heading', { name: /Check your email/i })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/users/forgot-password', { email: 'aarav@example.com' });
    expect(screen.getByText(/aarav@example.com/)).toBeInTheDocument();
    expect(screen.getByText(/15 minutes/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to sign in/i })).toHaveAttribute('href', '/signin');
  });

  it('toasts the server message when the request fails', async () => {
    api.post.mockRejectedValueOnce({ response: { data: { message: 'Too many requests' } } });
    setup();
    send('aarav@example.com');
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Too many requests'));
    expect(screen.getByRole('heading', { name: /Forgot your password/i })).toBeInTheDocument();
  });
});
