import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Country } from 'country-state-city';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import { updateSettings } from '@/features/auth/state/authSlice';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SettingsCard, SettingRow } from './SettingsParts';

export default function RegionalSpecs({ className }) {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);

  const [currency, setCurrency] = useState('INR');
  const [fiscalYear, setFiscalYear] = useState('APR-MAR');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [timezone, setTimezone] = useState('UTC');
  const [country, setCountry] = useState('IN');
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    const prefs = user?.settings;
    if (prefs) {
      setCurrency(prefs.currency || 'INR');
      setFiscalYear(prefs.fiscalYear || 'APR-MAR');
      setDateFormat(prefs.dateFormat || 'DD/MM/YYYY');
    }
    
    if (user?.country) {
      setCountry(user.country);
    }
    if (user?.timezone) {
      setTimezone(user.timezone);
    } else if (!prefs) {
      const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (browserTz) {
        setTimezone(browserTz);
        const allCountries = Country.getAllCountries();
        const matchedCountry = allCountries.find((c) =>
          c.timezones.some((tz) => tz.zoneName === browserTz),
        );
        if (matchedCountry) {
          setCountry(matchedCountry.isoCode);
        }
      }
    }
  }, [user]);

  const handleSavePreferences = async (updates = {}) => {
    setSavingPrefs(true);
    const payload = {
      currency,
      fiscalYear,
      dateFormat,
      country,
      timezone,
      ...updates,
    };

    try {
      const resData = await api.put('/user-settings', payload);
      dispatch(updateSettings(resData.data));
      toast.success('Preferences updated!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <SettingsCard title="Region and format" className={className}>
      <SettingRow label="Currency">
        <Select
          value={currency}
          onValueChange={(val) => {
            setCurrency(val);
            handleSavePreferences({ currency: val });
          }}
          disabled={savingPrefs}
        >
          <SelectTrigger aria-label="Currency" className="h-10 w-[180px] max-w-full rounded-[999px] bg-bg3">
            <SelectValue placeholder="Select currency" />
          </SelectTrigger>
          <SelectContent>
            {[
              ['INR', 'INR (₹)'],
              ['USD', 'USD ($)'],
              ['EUR', 'EUR (€)'],
              ['GBP', 'GBP (£)'],
              ['JPY', 'JPY (¥)'],
              ['AUD', 'AUD (A$)'],
              ['CAD', 'CAD (C$)'],
              ['SGD', 'SGD (S$)'],
              ['AED', 'AED (د.إ)'],
              ['CNY', 'CNY (¥)'],
            ].map(([v, l]) => (
              <SelectItem key={v} value={v}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label="Date format">
        <Select
          value={dateFormat}
          onValueChange={(val) => {
            setDateFormat(val);
            handleSavePreferences({ dateFormat: val });
          }}
          disabled={savingPrefs}
        >
          <SelectTrigger aria-label="Date format" className="h-10 w-[180px] max-w-full rounded-[999px] bg-bg3">
            <SelectValue placeholder="Select date format" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
            <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
            <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
            <SelectItem value="YYYY/MM/DD">YYYY/MM/DD</SelectItem>
            <SelectItem value="DD-MM-YYYY">DD-MM-YYYY</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label="Financial year">
        <Select
          value={fiscalYear}
          onValueChange={(val) => {
            setFiscalYear(val);
            handleSavePreferences({ fiscalYear: val });
          }}
          disabled={savingPrefs}
        >
          <SelectTrigger aria-label="Financial year" className="h-10 w-[180px] max-w-full rounded-[999px] bg-bg3">
            <SelectValue placeholder="Select fiscal year" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="JAN-DEC">Jan - Dec</SelectItem>
            <SelectItem value="APR-MAR">Apr - Mar</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label="Country">
        <Select
          value={country}
          onValueChange={(val) => {
            setCountry(val);
            const countryData = Country.getCountryByCode(val);
            const firstTz = countryData?.timezones?.[0]?.zoneName || 'UTC';
            setTimezone(firstTz);
            handleSavePreferences({ country: val, timezone: firstTz });
          }}
          disabled={savingPrefs}
        >
          <SelectTrigger aria-label="Country" className="h-10 w-[180px] max-w-full rounded-[999px] bg-bg3">
            <SelectValue placeholder="Select country" />
          </SelectTrigger>
          <SelectContent className="max-h-[300px]">
            {Country.getAllCountries().map((c) => (
              <SelectItem key={c.isoCode} value={c.isoCode}>
                <span className="flex items-center gap-2">
                  <span>{c.flag}</span>
                  <span>{c.name}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label="Time zone">
        <Select
          value={timezone}
          onValueChange={(val) => {
            setTimezone(val);
            handleSavePreferences({ timezone: val });
          }}
          disabled={savingPrefs}
        >
          <SelectTrigger aria-label="Time zone" className="h-10 w-[180px] max-w-full rounded-[999px] bg-bg3">
            <SelectValue placeholder="Select timezone" />
          </SelectTrigger>
          <SelectContent>
            {Country.getCountryByCode(country)?.timezones?.map((tz) => (
              <SelectItem key={tz.zoneName} value={tz.zoneName}>
                <span className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400">{tz.gmtOffsetName}</span>
                  <span>{tz.zoneName}</span>
                </span>
              </SelectItem>
            )) || []}
            {timezone && !Country.getCountryByCode(country)?.timezones?.some(
              (t) => t.zoneName === timezone,
            ) && <SelectItem value={timezone}>{timezone}</SelectItem>}
          </SelectContent>
        </Select>
      </SettingRow>
    </SettingsCard>
  );
}
