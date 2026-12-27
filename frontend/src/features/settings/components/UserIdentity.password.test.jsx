import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import UserIdentity from './UserIdentity';

vi.mock('@/utils/httpMethods', () => ({ default: { put: vi.fn() } }));

const user = { firstName: 'A', lastName: 'B', email: 'a@b.co', hasPassword: true, loginMethod: 'email' };
const store = configureStore({ reducer: { auth: (s = { user }) => s } });

async function openForm() {
  const u = userEvent.setup();
  render(<Provider store={store}><UserIdentity /></Provider>);
  await u.click(screen.getByRole('button', { name: 'Change password' }));
  return u;
}

describe('Change password form', () => {
  it('has a show/hide eye on every password field', async () => {
    const u = await openForm();
    const eyes = screen.getAllByRole('button', { name: 'Show password' });
    expect(eyes).toHaveLength(3);
    await u.click(eyes[1]);
    expect(screen.getByLabelText('New Password')).toHaveAttribute('type', 'text');
    expect(screen.getAllByRole('button', { name: 'Hide password' })).toHaveLength(1);
  });

  it('tells you while typing whether the two passwords match', async () => {
    const u = await openForm();
    await u.type(screen.getByLabelText('New Password'), 'Abcdef1!');
    await u.type(screen.getByLabelText('Confirm New Password'), 'Abcdef1');
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    await u.type(screen.getByLabelText('Confirm New Password'), '!');
    expect(screen.queryByText('Passwords do not match')).not.toBeInTheDocument();
    expect(screen.getByText('Passwords match')).toBeInTheDocument();
  });

  it('tells you while typing if the new password is the same as the current one', async () => {
    const u = await openForm();
    await u.type(screen.getByLabelText('Current Password'), 'Abcdef1!');
    await u.type(screen.getByLabelText('New Password'), 'Abcdef1!');
    expect(screen.getByText('Must be different from current')).toBeInTheDocument();
  });
});

describe('profile photo', () => {
  it('has a Take photo button that opens the phone camera, next to Change photo', () => {
    render(<Provider store={store}><UserIdentity /></Provider>);
    expect(screen.getByRole('button', { name: 'Change photo' })).toBeInTheDocument();
    const take = screen.getByRole('button', { name: 'Take photo' });
    const cameraInput = document.querySelector('input[type="file"][capture]');
    const click = vi.spyOn(cameraInput, 'click');
    take.click();
    expect(click).toHaveBeenCalled();
    expect(cameraInput).toHaveAttribute('accept', 'image/*');
  });
});
