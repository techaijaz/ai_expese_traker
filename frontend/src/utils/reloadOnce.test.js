import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadOnce } from './reloadOnce';

describe('reloadOnce', () => {
  beforeEach(() => {
    sessionStorage.clear();
    Object.defineProperty(window, 'location', { configurable: true, value: { reload: vi.fn() } });
  });

  it('reloads the first time, then not again within 30 seconds', () => {
    expect(reloadOnce(100000)).toBe(true);
    expect(reloadOnce(110000)).toBe(false);
    expect(window.location.reload).toHaveBeenCalledTimes(1);
  });

  it('can reload again after 30 seconds', () => {
    reloadOnce(100000);
    expect(reloadOnce(131000)).toBe(true);
  });
});
