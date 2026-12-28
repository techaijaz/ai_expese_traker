import { describe, it, expect } from 'vitest';
import { changeCountry, detectRegion, suggestFor } from './detectRegion';

const zone = (zoneName) => ({ zoneName });
const countries = [
  { isoCode: 'IN', currency: 'INR', timezones: [zone('Asia/Kolkata')] },
  { isoCode: 'US', currency: 'USD', timezones: [zone('America/Adak'), zone('America/New_York')] },
  { isoCode: 'GG', currency: 'GBP', timezones: [zone('Europe/London')] },
  { isoCode: 'GB', currency: 'GBP', timezones: [zone('Europe/London')] },
  { isoCode: 'PK', currency: 'PKR', timezones: [zone('Asia/Karachi')] },
];

describe('detectRegion', () => {
  it('India from an Indian time zone', () => {
    expect(detectRegion({ timeZone: 'Asia/Kolkata', languages: ['en-US'] }, countries)).toMatchObject({
      country: 'IN', timezone: 'Asia/Kolkata', currency: 'INR', fiscalYear: 'APR-MAR', dateFormat: 'DD/MM/YYYY', detected: true,
    });
  });

  it('keeps the browser time zone for a country with many, not the first on the list', () => {
    const found = detectRegion({ timeZone: 'America/New_York', languages: ['en-US'] }, countries);
    expect(found).toMatchObject({ country: 'US', timezone: 'America/New_York', currency: 'USD', fiscalYear: 'JAN-DEC', dateFormat: 'MM/DD/YYYY' });
  });

  it('a zone shared by several countries goes to the one the language names', () => {
    expect(detectRegion({ timeZone: 'Europe/London', languages: ['en-GB'] }, countries).country).toBe('GB');
    expect(detectRegion({ timeZone: 'Europe/London', languages: ['en-GG'] }, countries).country).toBe('GG');
  });

  it('a language that names no region does not decide', () => {
    expect(detectRegion({ timeZone: 'Asia/Kolkata', languages: ['en'] }, countries).country).toBe('IN');
  });

  it('a currency the server does not accept becomes USD', () => {
    expect(detectRegion({ timeZone: 'Asia/Karachi' }, countries)).toMatchObject({ country: 'PK', currency: 'USD' });
  });

  it('finding nothing falls back to India and says it was a guess', () => {
    expect(detectRegion({}, countries)).toMatchObject({ country: 'IN', detected: false, currency: 'INR' });
    expect(detectRegion({ timeZone: 'Mars/Base' }, countries)).toMatchObject({ country: 'IN', detected: false });
  });
});

describe('suggestFor', () => {
  it('moves the time zone and currency with the country', () => {
    expect(suggestFor('US', 'Asia/Kolkata', countries)).toMatchObject({ timezone: 'America/Adak', currency: 'USD' });
    expect(suggestFor('IN', 'America/New_York', countries)).toMatchObject({ timezone: 'Asia/Kolkata', currency: 'INR' });
  });
});

describe('changeCountry', () => {
  const us = [zone('America/Adak'), zone('America/Chicago'), zone('America/New_York')];
  const all = [...countries.filter((c) => c.isoCode !== 'US'), { isoCode: 'US', currency: 'USD', timezones: us }];

  it('keeps a currency picked by hand, moves the rest', () => {
    const next = changeCountry('US', { chosen: ['currency'], timezone: 'Asia/Kolkata', browserZone: 'Asia/Kolkata' }, all);
    expect(next).toMatchObject({ country: 'US', timezone: 'America/Adak', fiscalYear: 'JAN-DEC' });
    expect(next).not.toHaveProperty('currency');
  });

  it('keeps a time zone picked by hand while it is in the new country', () => {
    expect(changeCountry('US', { chosen: ['timezone'], timezone: 'America/Chicago', browserZone: 'Asia/Kolkata' }, all).timezone).toBe('America/Chicago');
  });

  it('drops a hand-picked time zone the new country does not have', () => {
    expect(changeCountry('IN', { chosen: ['timezone'], timezone: 'America/Chicago', browserZone: 'America/Chicago' }, all)).toMatchObject({ country: 'IN', timezone: 'Asia/Kolkata' });
  });
});
