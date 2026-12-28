import Country from 'country-state-city/lib/country'
import { useMemo, useState } from 'react'
import { Notice, PickerSheet, SettingRow, SettingsCard } from '../../kit/settings'
import { setRegion } from '../../format'
import { CURRENCIES, DATE_FORMATS, FISCAL_YEARS, regionFrom, zoneFor } from '../../regions'
import { api } from '../../session'

const toOptions = (pairs) => pairs.map(([value, label]) => ({ value, label }))
const CURRENCY_OPTIONS = toOptions(CURRENCIES)
const DATE_OPTIONS = DATE_FORMATS.map((f) => ({ value: f, label: f }))
const FISCAL_OPTIONS = toOptions(FISCAL_YEARS)
const COUNTRY_OPTIONS = Country.getAllCountries().map((c) => ({ value: c.isoCode, label: `${c.flag} ${c.name}` }))

// Same five choices and the same save as the web's RegionalSpecs: each choice is saved at once, with the full set of values.
export default function RegionCard({ user, onUser }) {
  const region = regionFrom(user)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null) // { row, text, tone }

  const zones = useMemo(() => {
    const list = (Country.getCountryByCode(region.country)?.timezones || []).map((z) => ({ value: z.zoneName, label: `${z.gmtOffsetName} ${z.zoneName}` }))
    // a saved zone that the country's list does not have still shows
    return list.some((z) => z.value === region.timezone) || !region.timezone ? list : [...list, { value: region.timezone, label: region.timezone }]
  }, [region.country, region.timezone])

  const save = async (row, change) => {
    setSaving(true)
    setMsg(null)
    try {
      const next = { ...region, ...change }
      const settings = await api.request('PUT', '/user-settings', next)
      const merged = await api.updateUser({ settings, country: next.country, timezone: next.timezone })
      setRegion(next)
      if (merged) onUser(merged)
      setMsg({ row, text: 'Preferences updated!', tone: 'ok' })
    } catch (e) {
      setMsg({ row, text: e.message || 'Failed to save preferences', tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const note = (row) => (msg?.row === row ? <Notice text={msg.text} tone={msg.tone} /> : null)
  const pick = (row, title, key, options, extra) => (
    <>
      <SettingRow label={title} first={row === 'currency'}>
        <PickerSheet title={title} value={region[key]} options={options} disabled={saving} onChange={(value) => save(row, { [key]: value })} {...extra} />
      </SettingRow>
      {note(row)}
    </>
  )

  return (
    <SettingsCard title="Region and format">
      <SettingRow label="Country">
        <PickerSheet
          title="Country" value={region.country} options={COUNTRY_OPTIONS} searchable disabled={saving}
          onChange={(country) => save('country', { country, timezone: zoneFor((Country.getCountryByCode(country)?.timezones || []).map((z) => z.zoneName), Intl.DateTimeFormat().resolvedOptions().timeZone) })}
        />
      </SettingRow>
      {note('country')}
      {pick('timezone', 'Time zone', 'timezone', zones)}
      {pick('currency', 'Currency', 'currency', CURRENCY_OPTIONS)}
      {pick('dateFormat', 'Date format', 'dateFormat', DATE_OPTIONS)}
      {pick('fiscalYear', 'Financial year', 'fiscalYear', FISCAL_OPTIONS)}
    </SettingsCard>
  )
}
