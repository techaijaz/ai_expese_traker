import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, it, expect } from 'vitest';
import { Button } from './button';

it('loading shows a spinner, is busy and cannot be pressed', async () => {
  const onClick = vi.fn();
  render(<Button loading onClick={onClick}>Save</Button>);
  const btn = screen.getByRole('button', { name: /save/i });
  expect(btn).toBeDisabled();
  expect(btn).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByTestId('icon-loader2')).toBeInTheDocument();
  await userEvent.click(btn);
  expect(onClick).not.toHaveBeenCalled();
});

it('without loading it works as before', async () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Save</Button>);
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('icon-loader2')).toBeNull();
});
