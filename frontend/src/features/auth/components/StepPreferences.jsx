import { useRef, useState } from 'react';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import Country from 'country-state-city/lib/country'; // not the barrel: it would pull in every state and city
import { AuButton } from './AuthShell';
import { ACCENTS, CURRENCIES, DATE_FORMATS, FISCAL_YEARS, LANGUAGES, THEMES } from '@/features/preferences/options';
import { changeCountry as changeCountryChoices } from '@/features/preferences/detectRegion';

const COUNTRIES = Country.getAllCountries().map((c) => [c.isoCode, `${c.flag} ${c.name}`]);

/** Labelled dropdown. options: [value, text][] */
export function Pick({ id, label, value, onChange, options }) {
  return (
    <div className="au-field">
      <Label className="au-label" htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="au-input">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="au-menu">
          {options.map(([v, text]) => (
            <SelectItem key={v} value={v}>{text}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const sample = ({ currency }) =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(123456.5);

export default function StepPreferences({ data, update, onNext, guessed }) {
  const [more, setMore] = useState(false);
  // what the person chose by hand is not changed when they change the country
  const chosen = useRef(new Set());
  const set = (key) => (value) => {
    chosen.current.add(key);
    update({ [key]: value });
  };
  const zones = Country.getCountryByCode(data.country)?.timezones || [];
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const changeCountry = (code) =>
    update(changeCountryChoices(code, { chosen: [...chosen.current], timezone: data.timezone, browserZone }));
  const summary = [
    LANGUAGES.find(([v]) => v === data.language)[1],
    data.dateFormat,
    FISCAL_YEARS.find(([v]) => v === data.fiscalYear)[1],
  ].join(' · ');
  const zone = zones.find((z) => z.zoneName === data.timezone);

  return (
    <>
      <Pick id="country" label="Country" value={data.country} onChange={changeCountry} options={COUNTRIES} />
      {zones.length > 1 ? (
        <Pick id="timezone" label="Time zone" value={data.timezone} onChange={set('timezone')}
          options={zones.map((z) => [z.zoneName, `${z.gmtOffsetName} ${z.zoneName}`])} />
      ) : (
        <p className="ob-note">Time zone: {zone ? `${zone.abbreviation} · ${zone.zoneName} (${zone.gmtOffsetName})` : data.timezone}</p>
      )}
      {guessed && <p className="ob-note">We could not tell where you are, so we started with India. Change it above if needed.</p>}

      <Pick id="currency" label="Currency" value={data.currency} onChange={set('currency')} options={CURRENCIES} />

      <div className="au-field">
        <span className="au-label">Theme</span>
        <Tabs value={data.theme} onValueChange={set('theme')}>
          <TabsList className="ob-seg">
            {THEMES.map(([v, text]) => <TabsTrigger key={v} value={v}>{text}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>

      <div className="au-field">
        <span className="au-label">Accent colour</span>
        <div className="ob-dots">
          {ACCENTS.map(({ key, name, color }) => (
            <Button key={key} variant="ghost" size="icon" className="ob-dot" style={{ background: color }}
              aria-label={name} aria-pressed={data.accentColor === key} onClick={() => update({ accentColor: key })} />
          ))}
        </div>
      </div>

      {/* a full-width row with a chevron, so it is plain that something opens */}
      <Button variant="ghost" className="ob-more h-auto normal-case tracking-normal" aria-expanded={more} onClick={() => setMore(!more)}>
        <span>
          <b>Language, date, financial year</b>
          <small>{summary}</small>
        </span>
        <ChevronDown size={20} />
      </Button>
      {more && (
        <div className="ob-two">
          <Pick id="language" label="Language" value={data.language} onChange={set('language')} options={LANGUAGES} />
          <Pick id="dateFormat" label="Date format" value={data.dateFormat} onChange={set('dateFormat')} options={DATE_FORMATS} />
          <Pick id="fiscalYear" label="Financial year" value={data.fiscalYear} onChange={set('fiscalYear')} options={FISCAL_YEARS} />
        </div>
      )}

      <div className="ob-preview">An expense will look like <b>{sample(data)}</b></div>
      <AuButton onClick={onNext}>Continue</AuButton>
    </>
  );
}
