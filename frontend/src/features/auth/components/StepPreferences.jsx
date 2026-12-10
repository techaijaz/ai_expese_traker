import { useState } from 'react';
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
import { AuButton } from './AuthShell';

const CURRENCIES = [
  ['INR', '₹ Indian Rupee'],
  ['USD', '$ US Dollar'],
  ['EUR', '€ Euro'],
  ['GBP', '£ British Pound'],
  ['AED', 'AED UAE Dirham'],
  ['SGD', 'S$ Singapore Dollar'],
  ['AUD', 'A$ Australian Dollar'],
  ['CAD', 'C$ Canadian Dollar'],
  ['JPY', '¥ Japanese Yen'],
  ['CNY', '¥ Chinese Yuan'],
];
const LANGUAGES = [['en', 'English'], ['hi', 'हिंदी']];
const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY'].map((f) => [f, f]);
const DECIMALS = [['2', '2'], ['0', '0'], ['3', '3']];
const FISCAL_YEARS = [['APR-MAR', 'April to March'], ['JAN-DEC', 'January to December']];
const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']];
const ACCENTS = [
  ['orange', 'Orange', '#F5A623'],
  ['lightblue', 'Blue', '#5B8DEF'],
  ['mint', 'Mint', '#2DD4A0'],
  ['purple', 'Purple', '#A78BFA'],
  ['tomato', 'Tomato', '#FF6B6B'],
];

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

const sample = ({ currency, decimalPlaces }) =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(123456.5);

export default function StepPreferences({ data, update, onNext }) {
  const [more, setMore] = useState(false);
  const set = (key) => (value) => update({ [key]: value });
  const summary = [
    LANGUAGES.find(([v]) => v === data.language)[1],
    data.dateFormat,
    `${data.decimalPlaces} decimals`,
    FISCAL_YEARS.find(([v]) => v === data.fiscalYear)[1],
  ].join(' · ');

  return (
    <>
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
          {ACCENTS.map(([key, name, color]) => (
            <Button key={key} variant="ghost" size="icon" className="ob-dot" style={{ background: color }}
              aria-label={name} aria-pressed={data.accentColor === key} onClick={() => update({ accentColor: key })} />
          ))}
        </div>
      </div>

      {/* a full-width row with a chevron, so it is plain that something opens */}
      <Button variant="ghost" className="ob-more h-auto normal-case tracking-normal" aria-expanded={more} onClick={() => setMore(!more)}>
        <span>
          <b>Language, date, decimals, financial year</b>
          <small>{summary}</small>
        </span>
        <ChevronDown size={20} />
      </Button>
      {more && (
        <div className="ob-two">
          <Pick id="language" label="Language" value={data.language} onChange={set('language')} options={LANGUAGES} />
          <Pick id="dateFormat" label="Date format" value={data.dateFormat} onChange={set('dateFormat')} options={DATE_FORMATS} />
          <Pick id="decimals" label="Decimals" value={String(data.decimalPlaces)} onChange={(v) => update({ decimalPlaces: Number(v) })} options={DECIMALS} />
          <Pick id="fiscalYear" label="Financial year" value={data.fiscalYear} onChange={set('fiscalYear')} options={FISCAL_YEARS} />
        </div>
      )}

      <div className="ob-preview">An expense will look like <b>{sample(data)}</b></div>
      <AuButton onClick={onNext}>Continue</AuButton>
    </>
  );
}
