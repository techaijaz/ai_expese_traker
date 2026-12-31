import { test } from 'node:test'
import assert from 'node:assert/strict'
import { menuHeader, menuItems } from './menuLogic.js'

test('the menu names the person, or falls back to the email', () => {
  assert.deepEqual(menuHeader({ firstName: 'Aijaz', lastName: 'Ahmad', email: 'a@b.test' }), { name: 'Aijaz Ahmad', email: 'a@b.test' })
  assert.deepEqual(menuHeader({ firstName: 'Aijaz', email: 'a@b.test' }), { name: 'Aijaz', email: 'a@b.test' })
  assert.deepEqual(menuHeader({ email: 'a@b.test' }), { name: 'a@b.test', email: 'a@b.test' })
  assert.deepEqual(menuHeader(null), { name: 'Account', email: '' })
})

test('three entries: Settings, the look inside Settings, and Log out last', () => {
  const items = menuItems()
  assert.deepEqual(items.map((i) => i.key), ['settings', 'appearance', 'logout'])
  assert.deepEqual(items[0], { key: 'settings', label: 'Account settings', icon: 'User', page: 'settings' })
  assert.deepEqual(items[1], { key: 'appearance', label: 'Theme and colour', icon: 'Palette', page: 'settings', focus: 'appearance' })
  assert.deepEqual(items[2], { key: 'logout', label: 'Log out', icon: 'LogOut', danger: true })
})
