import { useState } from 'react'
import { Notice, SettingRow, SettingsCard, SmallButton } from '../../kit/settings'
import { api } from '../../session'

// The server emails the file; the app only starts it. The reply has no message the wrapper hands back, so the text is fixed.
export default function DataCard() {
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(null)

  const start = async (format) => {
    setBusy(format)
    setMsg(null)
    try {
      await api.request('GET', `/users/export?format=${format}`)
      setMsg({ text: 'Export started. You will get an email shortly.', tone: 'ok' })
    } catch (e) {
      setMsg({ text: e.message || 'Export failed. Please try again later.', tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <SettingsCard title="Your data">
      <SettingRow first label="Spreadsheet (CSV)" hint="Emailed to you as a ZIP file"><SmallButton title="Download" busy={busy === 'csv'} onPress={() => start('csv')} /></SettingRow>
      <SettingRow label="Full copy (JSON)" hint="Emailed to you as a ZIP file"><SmallButton title="Download" busy={busy === 'json'} onPress={() => start('json')} /></SettingRow>
      <Notice text={msg?.text} tone={msg?.tone} />
    </SettingsCard>
  )
}
