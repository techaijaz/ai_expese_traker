// The bell: what its rows look like and what its buttons send. Plain functions, so they can be tested without a phone.
import { actionFailure } from './accountsLogic.js'

export const badgeText = (count) => (Number(count) > 99 ? '99+' : Number(count) > 0 ? String(count) : '')

// An SMS the person has not answered yet is never cleared away
export const isWaiting = (notification) => notification?.sms?.status === 'PENDING'
export const canClear = (list) => list.some((n) => n.isRead && !isWaiting(n))

const LOOKS = {
  INFO: { icon: 'Info', tone: 'saved' },
  WARNING: { icon: 'TriangleAlert', tone: 'warn' },
  SUCCESS: { icon: 'CircleCheck', tone: 'in' },
  ERROR: { icon: 'CircleX', tone: 'out' },
  ACTION: { icon: 'MessageSquare', tone: 'saved' }
}
export const lookOf = (type) => LOOKS[type] || LOOKS.INFO

// An ACTION notification keeps the raw SMS data in its message: never shown
export const bodyOf = (notification) => (notification.type === 'ACTION' ? '' : notification.message || '')

// What the card of a bank SMS offers
export function smsView(sms) {
  if (sms.status === 'APPROVED') return { state: 'added', canAdd: false }
  if (sms.status === 'REJECTED') return { state: 'ignored', canAdd: false }
  if (!sms.account) return { state: sms.last4 ? 'noAccount' : 'noDigits', canAdd: false }
  if (!sms.account.isActive) return { state: 'inactive', canAdd: false }
  if (sms.target) return { state: 'transfer', canAdd: true, addLabel: 'Add as transfer', showCategory: false }
  return { state: 'ready', canAdd: true, addLabel: 'Add to account', showCategory: true }
}

export function noAccountText(sms) {
  if (!sms.last4) return 'This SMS has no account digits, so add it by hand.'
  return `No matching account for ${sms.bank ? `${sms.bank} ` : ''}••${sms.last4}`
}

const cents = (n) => Math.round(n * 100) / 100

// What booking the entry does to the account, in words. A card keeps its dues as a negative balance.
export function effectText({ account, amount, type, target }, money) {
  if (target) return `${account.name}: ${money(account.balance)} → ${money(cents(account.balance - amount))}. ${target.name} grows by ${money(amount)}.`
  const after = cents(account.balance + (type === 'expense' ? -amount : amount))
  return account.type === 'CREDIT_CARD'
    ? `${account.name} dues: ${money(-account.balance)} → ${money(-after)}`
    : `${account.name} balance: ${money(account.balance)} → ${money(after)}`
}

// The category list of the SMS direction; a transfer has none
export const categoryOptions = (grouped, type) => (grouped?.[String(type).toUpperCase()] ?? []).map((c) => ({ value: c.id, label: c.name }))

// The same requests the web sends
export const approveRequest = (sms, categoryId) => ({ method: 'POST', path: `/sms/${sms.pendingSmsId}/approve`, body: categoryId && !sms.target ? { categoryId } : {} })
export const rejectRequest = (sms) => ({ method: 'POST', path: `/sms/${sms.pendingSmsId}/reject` })
export const readRequest = (id) => ({ method: 'PATCH', path: `/notifications/${id}` })
export const readAllRequest = () => ({ method: 'POST', path: '/notifications/mark-all-read' })
export const removeRequest = (id) => ({ method: 'DELETE', path: `/notifications/${id}` })
export const clearReadRequest = () => ({ method: 'DELETE', path: '/notifications/read' })

// Money may have moved when there was no answer, so the other screens refresh then too (not after a plain refusal)
const unknown = (err) => !(Number(err?.status) >= 400 && Number(err?.status) < 500 && err.status !== 401)

// Add or Ignore on an SMS card. The server books an SMS once (the claim is atomic), so trying again is safe.
// `send(request)` sends, `emit()` tells Dashboard, Transactions and Accounts that numbers changed, `reload()` refreshes the bell.
export async function settleSms({ kind, sms, notificationId, categoryId, send, emit, reload }) {
  const request = kind === 'approve' ? approveRequest(sms, categoryId) : rejectRequest(sms)
  try {
    await send(request)
  } catch (err) {
    if (kind === 'approve' && unknown(err)) emit()
    await reload().catch(() => {}) // a refusal ("already settled") may mean the card is out of date
    return { ok: false, message: actionFailure(err, true) }
  }
  if (kind === 'approve') emit()
  // the entry is made: a notification that stays unread must never look like a failed Add
  await send(readRequest(notificationId)).catch(() => {})
  await reload().catch(() => {})
  return { ok: true }
}

// A tick, X, Mark all or Clear read: one request, then the list again. Never touches the money screens.
export async function runList({ request, send, reload }) {
  try {
    await send(request)
  } catch (err) {
    return { ok: false, message: actionFailure(err, true) }
  }
  await reload().catch(() => {})
  return { ok: true }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "5 min ago", "Yesterday", "21 Nov"
export function ago(value, now = new Date()) {
  const then = new Date(value)
  if (Number.isNaN(then.getTime())) return ''
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return `${then.getDate()} ${MONTHS[then.getMonth()]}`
}
