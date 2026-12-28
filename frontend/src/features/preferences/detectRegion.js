import Country from 'country-state-city/lib/country'; // not the barrel: it would pull in every state and city
import { CURRENCIES } from './options';

const SUPPORTED = CURRENCIES.map(([code]) => code);
const FALLBACK = 'IN';

const zonesOf = (country) => (country?.timezones || []).map((z) => z.zoneName);
const regionOf = (tag) => {
  try {
    return new Intl.Locale(tag).region;
  } catch {
    return undefined;
  }
};

/** Month before day only where the country writes it that way (the United States). */
function dateFormatFor(code) {
  try {
    const parts = new Intl.DateTimeFormat(`en-${code}`).formatToParts(new Date(2000, 10, 25));
    const order = parts.filter((p) => ['day', 'month'].includes(p.type)).map((p) => p.type);
    return order[0] === 'month' ? 'MM/DD/YYYY' : 'DD/MM/YYYY';
  } catch {
    return 'DD/MM/YYYY';
  }
}

/**
 * What a country implies for the rest of the preferences. Only a start: the person can change any of it.
 * The currency is one of the few the server accepts; anywhere else it is USD.
 */
export function suggestFor(code, timeZone, countries = Country.getAllCountries()) {
  const country = countries.find((c) => c.isoCode === code);
  const zones = zonesOf(country);
  return {
    timezone: zones.includes(timeZone) ? timeZone : zones[0] || timeZone || 'UTC',
    currency: code === 'IN' ? 'INR' : SUPPORTED.includes(country?.currency) ? country.currency : 'USD',
    dateFormat: dateFormatFor(code),
    fiscalYear: code === 'IN' ? 'APR-MAR' : 'JAN-DEC',
  };
}

/**
 * What to change when the person picks another country. Anything they chose by hand (`chosen`: key names)
 * stays, except a time zone the new country does not have.
 */
export function changeCountry(code, { chosen = [], timezone, browserZone }, countries = Country.getAllCountries()) {
  const next = suggestFor(code, browserZone, countries);
  const kept = Object.fromEntries(Object.entries(next).filter(([key]) => !chosen.includes(key)));
  if (chosen.includes('timezone') && zonesOf(countries.find((c) => c.isoCode === code)).includes(timezone)) kept.timezone = timezone;
  else kept.timezone = next.timezone;
  return { country: code, ...kept };
}

/**
 * Works out country, time zone and the rest from what the browser reports.
 * The time zone is the firm clue; the language's region only settles a zone that several countries share.
 * Nothing found: India, with `detected: false` so the screen can say it is a guess.
 */
export function detectRegion({ timeZone, languages = [] } = {}, countries = Country.getAllCountries()) {
  const sharing = countries.filter((c) => zonesOf(c).includes(timeZone));
  const wanted = languages.map(regionOf).filter(Boolean);
  const country = sharing.find((c) => wanted.includes(c.isoCode)) || sharing[0];
  const code = country?.isoCode || FALLBACK;
  return { country: code, detected: Boolean(country), ...suggestFor(code, country ? timeZone : undefined, countries) };
}

/** The browser's own answer, for use outside tests. */
export const detectFromBrowser = () =>
  detectRegion({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    languages: typeof navigator === 'undefined' ? [] : navigator.languages || [navigator.language],
  });
