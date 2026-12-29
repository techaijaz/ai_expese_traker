import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import reducer, { setAuthUser, updateRegion, updateSettings } from '@/features/auth/state/authSlice';
import { ACCENTS, CURRENCIES, DATE_FORMATS, FISCAL_YEARS, LANGUAGES, THEMES } from './options';

describe('the phone app offers the same choices as the web', () => {
  const regions = readFileSync(resolve(process.cwd(), '../mobileapp/src/regions.js'), 'utf8');

  it('same currencies with the same names', () => {
    CURRENCIES.forEach(([code, label]) => expect(regions).toContain(`['${code}', '${label}']`));
  });
  it('same languages, themes and accent colours', () => {
    [...LANGUAGES, ...THEMES].forEach(([value, label]) => expect(regions).toContain(`['${value}', '${label}']`));
    // the phone paints the dots in the accent's real colour, so only key and name are shared
    ACCENTS.forEach((a) => expect(regions).toMatch(new RegExp(`key: '${a.key}', color: '#[0-9a-f]{6}', name: '${a.name}'`)));
  });
  it('same date formats and financial years', () => {
    DATE_FORMATS.forEach(([value]) => expect(regions).toContain(`'${value}'`));
    FISCAL_YEARS.forEach(([value, label]) => expect(regions).toContain(`['${value}', '${label}']`));
  });
});

describe('country and time zone after onboarding or a Settings change', () => {
  it('land on the user, where the Settings card reads them, and not in the settings', () => {
    let state = reducer(undefined, setAuthUser({ id: 1, settings: { currency: 'INR' } }));
    state = reducer(state, updateRegion({ country: 'US', timezone: 'America/New_York' }));
    state = reducer(state, updateSettings({ currency: 'USD' }));

    expect(state.user).toMatchObject({ country: 'US', timezone: 'America/New_York', settings: { currency: 'USD' } });
    expect(state.user.settings).not.toHaveProperty('country');
  });
});
