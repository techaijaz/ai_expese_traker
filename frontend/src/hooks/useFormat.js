import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { formatAmount as baseFormatAmount, getCurrencySymbol } from '@/utils/format';
import { formatDate as baseFormatDate } from '@/utils/utils';

/**
 * Custom hook to provide formatting functions synchronized with user preferences.
 */
export default function useFormat() {
  const { user } = useSelector((state) => state.auth);

  // Login and the settings page keep the saved choices in `settings`
  const account = user?.user || user;
  const preferences = account?.settings || account?.preferences || {};

  const currency = preferences.currency || 'INR';
  const decimalPlaces = 2; // money is stored to two places, so it is always shown that way
  const dateFormat = preferences.dateFormat || 'DD/MM/YYYY';

  /**
   * Formats an amount using the user's currency and decimal preferences.
   */
  const formatAmount = useCallback((amount, overrideCurrency, overridePrecision) => {
    return baseFormatAmount(
      amount,
      overrideCurrency || currency,
      overridePrecision ?? decimalPlaces,
    );
  }, [currency, decimalPlaces]);

  /**
   * Formats a date using the user's date format preference.
   */
  const formatDate = useCallback((date, overrideFormat) => {
    // dayjs uses different tokens than what might be in the dropdown
    // Ensuring consistency: YYYY-MM-DD, DD/MM/YYYY etc.
    return baseFormatDate(date, overrideFormat || dateFormat);
  }, [dateFormat]);

  return {
    formatAmount,
    formatDate,
    preferences,
    currency,
    currencySymbol: getCurrencySymbol(currency),
    decimalPlaces,
    dateFormat,
  };
}
