import assert from 'node:assert/strict'
import { test } from 'node:test'
import { palette } from './palette.js'
import { gradient, lazyStyles, setLook, theme, tones } from './lookState.js'

test('theme, tones and the gradient read the current look every time', () => {
  setLook(palette('light', 'orange'))
  assert.equal(theme.bg, '#fffaf7')
  assert.equal(tones.late.fg, '#ef4444')
  setLook(palette('dark', 'purple'))
  assert.equal(theme.bg, '#080b12')
  assert.equal(theme.accent, '#a78bfa')
  assert.equal(tones.soon.fg, '#a78bfa')
  assert.deepEqual({ ...gradient }, { experimental_backgroundImage: 'linear-gradient(95deg, #a78bfa, #8b5cf6)' })
})

test('styles are built from the look that is current, again after it changes, and only once per look', () => {
  let builds = 0
  const st = lazyStyles((t) => { builds++; return { card: { backgroundColor: t.bg2 }, title: { color: t.text } } }, (s) => s)
  setLook(palette('light', 'orange'))
  assert.equal(st.card.backgroundColor, '#ffffff')
  assert.equal(st.title.color, '#2b1608')
  assert.equal(builds, 1)
  setLook(palette('dark', 'orange'))
  assert.equal(st.card.backgroundColor, '#0e1220')
  assert.equal(builds, 2)
  assert.equal(st.title.color, '#eef0f8')
  assert.equal(builds, 2)
})

test('the same look set again does not rebuild', () => {
  let builds = 0
  const st = lazyStyles(() => { builds++; return { a: {} } }, (s) => s)
  const look = palette('light', 'mint')
  setLook(look)
  void st.a
  setLook(look)
  void st.a
  assert.equal(builds, 1)
})
