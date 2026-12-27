import { useState } from 'react'
import { SettingRow, SettingsCard, SmallButton } from '../../kit/settings'
import { api } from '../../session'
import { PasswordDialog, SetPasswordDialog } from './PasswordDialog'

const ERASE = {
  title: 'Erase all data',
  text: 'This permanently deletes all your transactions, categories, accounts and people. It cannot be undone. Enter your password to confirm.',
  confirmLabel: 'Execute Purge'
}
const DELETE = {
  title: 'Delete account',
  text: 'This permanently deletes your account and all your data. It cannot be undone. Enter your password to confirm.',
  confirmLabel: 'Delete my account'
}

// Both actions ask for the password; an account without one (Google sign-in) sets it first.
export default function DangerCard({ user, onUser, onErased, onDeleted }) {
  const [dialog, setDialog] = useState(null) // 'set:erase' | 'set:delete' | 'erase' | 'delete'
  const ask = (action) => setDialog(user?.hasPassword ? action : `set:${action}`)

  const setPassword = async (newPassword) => {
    await api.changePassword({ newPassword })
    const next = await api.updateUser({ hasPassword: true })
    if (next) onUser(next)
    setDialog(dialog.replace('set:', ''))
  }
  const erase = async (password) => {
    await api.request('POST', '/users/hard-reset', { password })
    setDialog(null)
    onErased()
  }
  const remove = async (password) => {
    await api.request('DELETE', '/users/me', { password })
    setDialog(null)
    await onDeleted()
  }

  return (
    <SettingsCard title="Danger zone" danger>
      <SettingRow first label="Erase all data" hint="Removes accounts, entries, categories and people. Your login stays.">
        <SmallButton danger title="Erase data" onPress={() => ask('erase')} />
      </SettingRow>
      <SettingRow label="Delete account" hint="Removes your login and everything in it. This cannot be undone.">
        <SmallButton danger title="Delete account" onPress={() => ask('delete')} />
      </SettingRow>
      {dialog?.startsWith('set:') ? <SetPasswordDialog onConfirm={setPassword} onCancel={() => setDialog(null)} /> : null}
      {dialog === 'erase' ? <PasswordDialog {...ERASE} danger onConfirm={erase} onCancel={() => setDialog(null)} /> : null}
      {dialog === 'delete' ? <PasswordDialog {...DELETE} danger onConfirm={remove} onCancel={() => setDialog(null)} /> : null}
    </SettingsCard>
  )
}
