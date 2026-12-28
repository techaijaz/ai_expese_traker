import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from './ThemeContext';

vi.mock('i18next', () => ({ default: { changeLanguage: vi.fn() } }));

const show = (user) => {
  const store = configureStore({ reducer: { auth: (s = { user }) => s } });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ThemeProvider>x</ThemeProvider>
      </MemoryRouter>
    </Provider>
  );
};

describe('ThemeProvider uses the signed-in user\'s saved look', () => {
  beforeEach(() => {
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    localStorage.clear(); // what logout does
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
  });

  it('applies theme and accent from user.settings after the browser forgot them', () => {
    show({ settings: { theme: 'dark', accentColor: 'purple', language: 'en' } });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('purple');
  });

  it('does nothing when the user has no saved settings', () => {
    show({});
    expect(document.documentElement.getAttribute('data-theme')).toBe('orange');
  });
});
