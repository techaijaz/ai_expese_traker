import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approveRequest, badgeText, bodyOf, canClear, categoryOptions, clearReadRequest, effectText, isWaiting, lookOf, noAccountText, readAllRequest, readRequest, rejectRequest, removeRequest, runList, settleSms, smsView } from './notifyLogic.js'

const money = (n) => `₹${Number(n).toFixed(2)}`
const account = { publicId: 'a1', name: 'HDFC Card', type: 'CREDIT_CARD', balance: -12000, isActive: true }
const sms = (extra = {}) => ({ pendingSmsId: 's1', status: 'PENDING', amount: 640, type: 'expense', merchant: 'Swiggy', bank: 'HDFC', last4: '1234', isCreditCard: true, smsContent: 'x', receivedAt: '2026-12-11T08:41:00Z', account, target: null, gullakMissing: false, ...extra })

test('the badge: nothing, the number, or 99+', () => {
  assert.equal(badgeText(0), '')
  assert.equal(badgeText(-1), '')
  assert.equal(badgeText(undefined), '')
  assert.equal(badgeText(3), '3')
  assert.equal(badgeText(99), '99')
  assert.equal(badgeText(100), '99+')
})

test('an SMS still waiting for an answer is never cleared; read ones are', () => {
  assert.equal(isWaiting({ sms: { status: 'PENDING' } }), true)
  assert.equal(isWaiting({ sms: { status: 'APPROVED' } }), false)
  assert.equal(isWaiting({}), false)
  assert.equal(canClear([{ isRead: false }, { isRead: true, sms: { status: 'PENDING' } }]), false)
  assert.equal(canClear([{ isRead: true }]), true)
  assert.equal(canClear([]), false)
})

test('each notification type has a look; an unknown one is plain info', () => {
  assert.deepEqual(lookOf('WARNING'), { icon: 'TriangleAlert', tone: 'warn' })
  assert.equal(lookOf('ERROR').icon, 'CircleX')
  assert.equal(lookOf('SUCCESS').icon, 'CircleCheck')
  assert.equal(lookOf('ACTION').icon, 'MessageSquare')
  assert.equal(lookOf('SOMETHING').icon, 'Info')
})

test('an ACTION notification never shows its message: it holds the raw SMS data', () => {
  assert.equal(bodyOf({ type: 'ACTION', message: '{"smsContent":"Rs.5 debited"}' }), '')
  assert.equal(bodyOf({ type: 'INFO', message: 'Food is at 80%' }), 'Food is at 80%')
})

test('the card state follows what the server knows', () => {
  assert.equal(smsView(sms()).state, 'ready')
  assert.equal(smsView(sms()).addLabel, 'Add to account')
  assert.equal(smsView(sms()).canAdd, true)
  assert.equal(smsView(sms()).needsCategory, undefined)
  assert.equal(smsView(sms({ account: null })).state, 'noAccount')
  assert.equal(smsView(sms({ account: null })).canAdd, false)
  assert.equal(smsView(sms({ account: null, last4: null })).state, 'noDigits')
  assert.equal(smsView(sms({ account: { ...account, isActive: false } })).state, 'inactive')
  assert.equal(smsView(sms({ account: { ...account, isActive: false } })).canAdd, false)
  assert.equal(smsView(sms({ status: 'APPROVED' })).state, 'added')
  assert.equal(smsView(sms({ status: 'REJECTED' })).state, 'ignored')
})

test('money to Gullak is a transfer: its own button, no category', () => {
  const view = smsView(sms({ type: 'transfer', target: { publicId: 'g', name: 'Gullak' } }))
  assert.equal(view.state, 'transfer')
  assert.equal(view.addLabel, 'Add as transfer')
  assert.equal(view.showCategory, false)
  assert.equal(smsView(sms()).showCategory, true)
})

test('when no account matches, it says which account is missing', () => {
  assert.equal(noAccountText(sms({ account: null })), 'No matching account for HDFC ••1234')
  assert.equal(noAccountText(sms({ account: null, bank: null })), 'No matching account for ••1234')
  assert.equal(noAccountText(sms({ account: null, last4: null })), 'This SMS has no account digits, so add it by hand.')
})

test('the effect on the account, in words', () => {
  assert.equal(effectText(sms(), money), 'HDFC Card dues: ₹12000.00 → ₹12640.00')
  const bank = { ...account, name: 'SBI', type: 'BANK', balance: 5000 }
  assert.equal(effectText(sms({ account: bank, amount: 200 }), money), 'SBI balance: ₹5000.00 → ₹4800.00')
  assert.equal(effectText(sms({ account: bank, amount: 200, type: 'income' }), money), 'SBI balance: ₹5000.00 → ₹5200.00')
  const gullak = sms({ account: bank, amount: 200, type: 'transfer', target: { name: 'Gullak' } })
  assert.equal(effectText(gullak, money), 'SBI: ₹5000.00 → ₹4800.00. Gullak grows by ₹200.00.')
})

test('the requests are the ones the web sends', () => {
  assert.deepEqual(approveRequest(sms(), 'c1'), { method: 'POST', path: '/sms/s1/approve', body: { categoryId: 'c1' } })
  assert.deepEqual(approveRequest(sms(), ''), { method: 'POST', path: '/sms/s1/approve', body: {} })
  assert.deepEqual(approveRequest(sms({ target: { name: 'G' } }), 'c1'), { method: 'POST', path: '/sms/s1/approve', body: {} }, 'a transfer carries no category')
  assert.deepEqual(rejectRequest(sms()), { method: 'POST', path: '/sms/s1/reject' })
  assert.deepEqual(readRequest('n1'), { method: 'PATCH', path: '/notifications/n1' })
  assert.deepEqual(readAllRequest(), { method: 'POST', path: '/notifications/mark-all-read' })
  assert.deepEqual(removeRequest('n1'), { method: 'DELETE', path: '/notifications/n1' })
  assert.deepEqual(clearReadRequest(), { method: 'DELETE', path: '/notifications/read' })
})

test('the category choices are those of the SMS direction', () => {
  const grouped = { EXPENSE: [{ id: 'e1', name: 'Food' }], INCOME: [{ id: 'i1', name: 'Salary' }] }
  assert.deepEqual(categoryOptions(grouped, 'expense'), [{ value: 'e1', label: 'Food' }])
  assert.deepEqual(categoryOptions(grouped, 'income'), [{ value: 'i1', label: 'Salary' }])
  assert.deepEqual(categoryOptions(grouped, 'transfer'), [])
  assert.deepEqual(categoryOptions(undefined, 'expense'), [])
})

// the order of things when Add or Ignore is tapped
const run = (answers) => {
  const log = []
  const send = async (request) => {
    log.push(`${request.method} ${request.path}`)
    const answer = answers[`${request.method} ${request.path}`]
    if (answer) throw Object.assign(new Error(answer.message || ''), { status: answer.status })
  }
  return { log, deps: { send, emit: () => log.push('emit'), reload: async () => { log.push('reload') } } }
}

test('Add: books, marks the notification read, tells the other screens, reloads', async () => {
  const { log, deps } = run({})
  const result = await settleSms({ kind: 'approve', sms: sms(), notificationId: 'n1', categoryId: 'c1', ...deps })
  assert.deepEqual(result, { ok: true })
  assert.deepEqual(log, ['POST /sms/s1/approve', 'emit', 'PATCH /notifications/n1', 'reload'])
})

test('Ignore: rejects, marks read, reloads, and does not refresh the money screens', async () => {
  const { log, deps } = run({})
  assert.deepEqual(await settleSms({ kind: 'reject', sms: sms(), notificationId: 'n1', ...deps }), { ok: true })
  assert.deepEqual(log, ['POST /sms/s1/reject', 'PATCH /notifications/n1', 'reload'])
})

test('a refusal shows the reason, tells nobody the money moved, and still reloads the card', async () => {
  const { log, deps } = run({ 'POST /sms/s1/approve': { status: 400, message: 'This would take SBI below zero.' } })
  const result = await settleSms({ kind: 'approve', sms: sms(), notificationId: 'n1', ...deps })
  assert.deepEqual(result, { ok: false, message: 'This would take SBI below zero.' })
  assert.deepEqual(log, ['POST /sms/s1/approve', 'reload'])
})

test('no answer: says to try again (safe, the server books an SMS once), tells the money screens, reloads', async () => {
  const { log, deps } = run({ 'POST /sms/s1/approve': { status: 0, message: 'No connection' } })
  const result = await settleSms({ kind: 'approve', sms: sms(), notificationId: 'n1', ...deps })
  assert.equal(result.ok, false)
  assert.match(result.message, /Try again/)
  assert.deepEqual(log, ['POST /sms/s1/approve', 'emit', 'reload'])
})

test('a failed mark-as-read after a good Add does not look like a failed Add', async () => {
  const { log, deps } = run({ 'PATCH /notifications/n1': { status: 500 } })
  assert.deepEqual(await settleSms({ kind: 'approve', sms: sms(), notificationId: 'n1', ...deps }), { ok: true })
  assert.deepEqual(log, ['POST /sms/s1/approve', 'emit', 'PATCH /notifications/n1', 'reload'])
})

test('a reload that fails after a good Add is not an error either', async () => {
  const { deps } = run({})
  deps.reload = async () => { throw new Error('offline') }
  assert.deepEqual(await settleSms({ kind: 'approve', sms: sms(), notificationId: 'n1', ...deps }), { ok: true })
})

test('the list actions (tick, X, Mark all, Clear read): one request, then a reload; the reason on failure', async () => {
  const good = run({})
  assert.deepEqual(await runList({ request: removeRequest('n1'), ...good.deps }), { ok: true })
  assert.deepEqual(good.log, ['DELETE /notifications/n1', 'reload'])

  const bad = run({ 'PATCH /notifications/n1': { status: 0, message: 'No connection' } })
  const result = await runList({ request: readRequest('n1'), ...bad.deps })
  assert.equal(result.ok, false)
  assert.match(result.message, /Try again/)
  assert.deepEqual(bad.log, ['PATCH /notifications/n1'], 'a list action never refreshes the money screens')
})

test('how long ago, in a few words', async () => {
  const { ago } = await import('./notifyLogic.js')
  const now = new Date('2026-12-11T12:00:00Z')
  const at = (ms) => new Date(now.getTime() - ms).toISOString()
  assert.equal(ago(at(20 * 1000), now), 'Just now')
  assert.equal(ago(at(5 * 60 * 1000), now), '5 min ago')
  assert.equal(ago(at(2 * 3600 * 1000), now), '2 hours ago')
  assert.equal(ago(at(1 * 3600 * 1000), now), '1 hour ago')
  assert.equal(ago(at(30 * 3600 * 1000), now), 'Yesterday')
  assert.equal(ago(at(3 * 24 * 3600 * 1000), now), '3 days ago')
  assert.equal(ago(at(20 * 24 * 3600 * 1000), now), '21 Nov')
  assert.equal(ago('nonsense', now), '')
  assert.equal(ago(at(-10 * 60 * 1000), now), 'Just now', 'a clock a little ahead is not the future')
})
