import { describe, it, expect, vi } from 'vitest';
import { formatAmount, formatCompact, restrictDecimals, getCurrencySymbol, toMoneyText, moneyProps } from './format';

describe('format utils', () => {
  describe('getCurrencySymbol', () => {
    it('returns correct symbol for known codes', () => {
      expect(getCurrencySymbol('INR')).toBe('₹');
      expect(getCurrencySymbol('USD')).toBe('$');
      expect(getCurrencySymbol('EUR')).toBe('€');
    });

    it('returns default symbol for unknown codes', () => {
      expect(getCurrencySymbol('XYZ')).toBe('$');
    });
  });

  describe('formatAmount', () => {
    it('formats INR correctly', () => {
      // Note: Intl.NumberFormat might use non-breaking spaces or different characters depending on environment
      // We check if it contains the symbol and the value
      const result = formatAmount(1000, 'INR', 2);
      expect(result).toMatch(/₹/);
      expect(result).toMatch(/1,000.00/);
    });

    it('formats USD correctly', () => {
      const result = formatAmount(1000, 'USD', 2, 'en-US');
      expect(result).toBe('$1,000.00');
    });

    it('respects precision', () => {
      const result = formatAmount(1000, 'USD', 0, 'en-US');
      expect(result).toBe('$1,000');
    });
  });

  describe('restrictDecimals', () => {
    it('restricts decimals correctly', () => {
      expect(restrictDecimals('10.123', 2)).toBe('10.12');
      expect(restrictDecimals('10.1', 2)).toBe('10.1');
      expect(restrictDecimals('10', 2)).toBe('10');
    });

    it('handles no decimal places', () => {
      expect(restrictDecimals('10.123', 0)).toBe('10.');
    });
  });
});

describe('money boxes', () => {
  it.each([[0, '0.00'], [5, '5.00'], ['1000.5', '1000.50'], [-10, '-10.00']])('writes %s as %s', (value, text) => {
    expect(toMoneyText(value)).toBe(text);
  });

  it.each([[''], [undefined], [null]])('leaves an empty value (%s) empty, so the placeholder shows', (value) => {
    expect(toMoneyText(value)).toBe('');
  });

  it('follows the number of decimals the user picked', () => {
    expect(toMoneyText(5, 0)).toBe('5');
    expect(moneyProps(3).placeholder).toBe('0.000');
  });

  it('completes the decimals when the user leaves the box, and tells the form', () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const event = { target: { value: '5' } };

    moneyProps(2, { name: 'amount', onChange, onBlur }).onBlur(event);

    expect(event.target.value).toBe('5.00');
    expect(onChange).toHaveBeenCalledWith(event);
    expect(onBlur).toHaveBeenCalledWith(event);
  });
});

describe('formatCompact (chart ticks)', () => {
  it('uses lakh and crore for rupees', () => {
    expect(formatCompact(250000, 'INR')).toBe('2.5L');
    expect(formatCompact(30000000)).toBe('3Cr');
  });

  it('uses K and M for other currencies', () => {
    expect(formatCompact(250000, 'USD')).toBe('250K');
    expect(formatCompact(3000000, 'EUR')).toBe('3M');
  });
});
