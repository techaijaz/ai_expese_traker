import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACCENT_KEYS, modeFor, palette } from './palette.js'

// The look the app had before themes existed: light and orange must stay exactly the same.
const BEFORE = {
  bg: '#fffaf7', bg2: '#ffffff', bg3: '#fef6ef', bg4: '#fef0e5', bg5: '#fde3cf',
  text: '#2b1608', text2: '#75553f', text3: '#8a6d59',
  border: 'rgba(245, 138, 56, 0.18)',
  accent: '#f58a38', accentDark: '#f07d26', accentLight: '#ffa458', accentGlow: 'rgba(245, 138, 56, 0.15)', link: '#e0701a',
  green: '#10b981', greenBg: 'rgba(16, 185, 129, 0.1)', red: '#ef4444', redBg: 'rgba(239, 68, 68, 0.1)', amber: '#f59e0b', amberBg: 'rgba(245, 158, 11, 0.1)'
}

test('light and orange is exactly what the app looked like before', () => {
  const p = palette('light', 'orange')
  for (const [key, value] of Object.entries(BEFORE)) assert.equal(p[key], value, key)
})

test('the accent button\'s shadow is the accent at 70%, as the orange one was', () => {
  assert.equal(palette('light', 'orange').accentShadow, 'rgba(245, 138, 56, 0.7)')
})

test('dark uses the web dark surfaces and text', () => {
  const p = palette('dark', 'orange')
  assert.deepEqual([p.bg, p.bg2, p.bg3, p.bg4, p.bg5], ['#080b12', '#0e1220', '#141928', '#1c2235', '#232a3e'])
  assert.deepEqual([p.text, p.text2, p.text3], ['#eef0f8', '#8892b0', '#7a85a8'])
  assert.equal(p.border, 'rgba(255, 255, 255, 0.1)')
})

test('every accent gives its own colour, lighter in dark', () => {
  assert.deepEqual(ACCENT_KEYS, ['lightblue', 'mint', 'orange', 'purple', 'tomato', 'brown'])
  assert.equal(palette('light', 'purple').accent, '#8b5cf6')
  assert.equal(palette('dark', 'purple').accent, '#a78bfa')
  assert.equal(palette('light', 'mint').accent, '#10b981')
  assert.equal(palette('dark', 'lightblue').accent, '#60a5fa')
  assert.equal(new Set(ACCENT_KEYS.map((k) => palette('light', k).accent)).size, 6)
})

test('light surfaces take a hint of the accent, dark ones do not', () => {
  assert.equal(palette('light', 'mint').bg, '#f5fcfa')
  assert.equal(palette('dark', 'mint').bg, '#080b12')
  assert.match(palette('light', 'mint').border, /^rgba\(16, 185, 129, 0\.18\)$/)
})

test('the category bar has five shades starting with the accent', () => {
  const p = palette('light', 'orange')
  assert.equal(p.shades.length, 5)
  assert.equal(p.shades[0], '#f58a38')
  assert.equal(p.shades[2], '#6e3e19')
  assert.equal(p.shades[4], p.bg5)
})

test('an unknown accent falls back to orange', () => {
  assert.equal(palette('light', 'nope').accent, '#f58a38')
  assert.equal(palette('nope', 'orange').bg, BEFORE.bg)
})

test('the gradient and the status tones follow the palette', () => {
  const p = palette('light', 'purple')
  assert.equal(p.gradient.experimental_backgroundImage, 'linear-gradient(95deg, #8b5cf6, #7c3aed)')
  assert.equal(p.tones.late.fg, p.red)
  assert.equal(p.tones.soon.bg, p.accentGlow)
})

test('"system" follows the phone, anything else is itself, nothing saved is light', () => {
  assert.equal(modeFor('system', 'dark'), 'dark')
  assert.equal(modeFor('system', 'light'), 'light')
  assert.equal(modeFor('system', null), 'light')
  assert.equal(modeFor('dark', 'light'), 'dark')
  assert.equal(modeFor(undefined, 'dark'), 'light')
})
