import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import ResetPassword from '../components/ResetPassword';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const setup = () =>
  render(
    <MemoryRouter initialEntries={['/reset-password/tok123']}>
      <Routes>
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/signin" element={<div>Sign in page</div>} />
      </Routes>
    </MemoryRouter>,
  );

const fill = (pw, confirm = pw) => {
  fireEvent.change(screen.getByPlaceholderText('Enter a new password'), { target: { value: pw } });
  fireEvent.change(screen.getByPlaceholderText('Repeat the new password'), { target: { value: confirm } });
  fireEvent.click(screen.getByRole('button', { name: /Update password/i }));
};

describe('ResetPassword Component', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not call the API when the passwords do not match', async () => {
    setup();
    fill('Abcdefg1!x', 'Different1!x');
    await waitFor(() => expect(screen.getByText(/match/i)).toBeInTheDocument());
    expect(api.post).not.toHaveBeenCalled();
  });

  it('updates the password and goes to sign in', async () => {
    api.post.mockResolvedValueOnce({ success: true, message: 'ok' });
    setup();
    fill('Abcdefg1!x');
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/users/reset-password/tok123', { newPassword: 'Abcdefg1!x' });
  });

  it('shows the link expired screen on a 400 expired response', async () => {
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Token expired' } } });
    setup();
    fill('Abcdefg1!x');
    expect(await screen.findByRole('heading', { name: /Link expired/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Request a new link/i })).toHaveAttribute('href', '/forgot-password');
  });
});
