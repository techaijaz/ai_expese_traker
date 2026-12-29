import { it, expect } from 'vitest';
import { cardBackground } from './accountColour';

it('uses the bank colour when the name says the bank', () => {
  expect(cardBackground('KOTAK CC')).toContain('#D9151D');
  expect(cardBackground('SBI CC')).toContain('#22409A');
  expect(cardBackground('Indian bank')).toContain('#0A2F5C');
  expect(cardBackground('Indian Overseas Bank')).toContain('#013CC8');
  expect(cardBackground('State Bank savings')).toContain('#22409A');
});

it('falls back to the accent from Settings when the bank is not known', () => {
  expect(cardBackground('Federal Bank')).toContain('var(--accent)');
  expect(cardBackground('Cash')).toContain('var(--accent)');
  expect(cardBackground()).toContain('var(--accent)');
});
