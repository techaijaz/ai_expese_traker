import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import LockScreen from './LockScreen';
import { unlock } from './appLock';

vi.mock('./appLock', () => ({ unlock: vi.fn() }));
vi.mock('@/hooks/useLogout', () => ({ default: () => vi.fn() }));

beforeEach(() => vi.clearAllMocks());

describe('Lock screen while it waits for the fingerprint', () => {
  it('shows soft ripples and nothing that turns', () => {
    unlock.mockReturnValue(new Promise(() => {}));
    const { container } = render(<LockScreen onUnlocked={() => {}} />);
    expect(container.querySelectorAll('[data-ripple]')).toHaveLength(2);
    expect(container.querySelector('.animate-spin')).toBeNull();
    expect(screen.getByText('Confirm on this device to open Capistat.')).toBeInTheDocument();
  });

  it('is still after the person cancels: no ripples, and the fingerprint tries again', async () => {
    unlock.mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    const { container } = render(<LockScreen onUnlocked={() => {}} />);
    await waitFor(() => expect(screen.getByText(/Unlock was cancelled/)).toBeInTheDocument());
    expect(container.querySelectorAll('[data-ripple]')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeEnabled();
  });
});

describe('Lock screen fingerprint button', () => {
  it('is a circle: rounded-full is only 0.75rem in this project, so it would show as a square', () => {
    unlock.mockReturnValue(new Promise(() => {}));
    render(<LockScreen onUnlocked={() => {}} />);
    const cls = screen.getByRole('button', { name: 'Unlock' }).className;
    expect(cls).toContain('rounded-[999px]');
    expect(cls).not.toContain('rounded-full');
  });
});
