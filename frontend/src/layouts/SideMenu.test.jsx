import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import SideMenu from './SideMenu';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('@/hooks/useLogout', () => ({ default: () => vi.fn() }));

describe('Side menu', () => {
  it('links to Analysis under Insights', () => {
    const store = configureStore({ reducer: { auth: (state = { user: { user: { role: 'user' } } }) => state } });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/analysis']}>
          <SideMenu isOpen setIsOpen={() => {}} />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByRole('link', { name: 'common.analysis' })).toHaveAttribute('href', '/analysis');
  });
});
