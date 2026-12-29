import { test, expect } from 'vitest';
import resolveConfig from 'tailwindcss/resolveConfig';
import config from '../../tailwind.config.js';

const { colors } = resolveConfig(config).theme;

// A theme colour given as one string replaces the whole palette, so classes
// like bg-red-500 silently produce nothing.
test.each(['red', 'green', 'amber'])('%s keeps its shades beside the theme colour', (name) => {
  expect(colors[name].DEFAULT).toBe(`var(--${name})`);
  expect(colors[name]['500']).toMatch(/^#/);
});
