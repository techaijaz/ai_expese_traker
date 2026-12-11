import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSelector } from 'react-redux';
import useFormat from './useFormat';

// Unmock the hook if it was mocked in vitest.setup.jsx
vi.unmock('@/hooks/useFormat');

vi.mock('react-redux', () => ({
  useSelector: vi.fn(),
}));

describe('useFormat hook', () => {
  it('returns default values when user is not logged in', () => {
    useSelector.mockReturnValue({ user: null });
    
    const { result } = renderHook(() => useFormat());
    
    expect(result.current.currency).toBe('INR');
    expect(result.current.decimalPlaces).toBe(2);
    expect(result.current.dateFormat).toBe('DD/MM/YYYY');
  });

  it('returns user preferences when available', () => {
    useSelector.mockReturnValue({
      user: {
        preferences: {
          currency: 'USD',
          decimalPlaces: 0,
          dateFormat: 'YYYY-MM-DD'
        }
      }
    });
    
    const { result } = renderHook(() => useFormat());
    
    expect(result.current.currency).toBe('USD');
    // two places always: an old saved choice is ignored
    expect(result.current.decimalPlaces).toBe(2);
    expect(result.current.dateFormat).toBe('YYYY-MM-DD');
  });

  it('formats amount using user preferences', () => {
    useSelector.mockReturnValue({
      user: {
        preferences: {
          currency: 'USD',
          decimalPlaces: 2
        }
      }
    });
    
    const { result } = renderHook(() => useFormat());
    const formatted = result.current.formatAmount(1000);
    
    expect(formatted).toBe('$1,000.00');
  });

  it('allows overriding currency and precision', () => {
    useSelector.mockReturnValue({
      user: {
        preferences: {
          currency: 'USD',
          decimalPlaces: 2
        }
      }
    });
    
    const { result } = renderHook(() => useFormat());
    const formatted = result.current.formatAmount(1000, 'EUR', 0);
    
    // Note: Locale is hardcoded to en-IN in baseFormatAmount if not provided, 
    // but Intl.NumberFormat(undefined) uses system locale.
    // In Vitest JSDOM it might be en-US or similar.
    expect(formatted).toMatch(/€/);
    expect(formatted).toMatch(/1,000/);
  });

  // Login and the settings page both keep the saved choices in user.settings
  it('follows the settings the user saved', () => {
    useSelector.mockReturnValue({
      user: { preferences: null, settings: { currency: 'USD', dateFormat: 'YYYY-MM-DD' } },
    });

    const { result } = renderHook(() => useFormat());

    expect(result.current.formatAmount(100000)).toBe('$100,000.00');
    expect(result.current.currencySymbol).toBe('$');
    expect(result.current.formatDate('2026-12-31T10:00:00')).toBe('2026-12-31');
  });

  it('keeps Indian grouping for rupees', () => {
    useSelector.mockReturnValue({ user: { settings: { currency: 'INR' } } });

    const { result } = renderHook(() => useFormat());

    expect(result.current.formatAmount(100000)).toBe('₹1,00,000.00');
    expect(result.current.currencySymbol).toBe('₹');
  });
});
