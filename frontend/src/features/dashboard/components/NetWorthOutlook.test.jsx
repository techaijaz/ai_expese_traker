import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { WhatChanged, WorthWatching } from './NetWorthOutlook';
import { MemoryRouter } from 'react-router-dom';

vi.mock('sonner');

const store = () => configureStore({ reducer: { auth: (state = { user: { isAccountConfirmed: 1 } }) => state } });

const base = () => ({
  netWorth: 1435800,
  changes: null,
  debts: [],
  assumptions: { cardApr: 40 },
  watch: [],
});

const Together = ({ outlook }) => (
  <>
    <WhatChanged outlook={outlook} />
    <WorthWatching outlook={outlook} />
  </>
);

const show = (outlook) =>
  render(
    <Provider store={store()}>
      <MemoryRouter>
        <Together outlook={outlook} />
      </MemoryRouter>
    </Provider>,
  );

beforeEach(() => vi.clearAllMocks());

describe('Net worth outlook', () => {
  it('shows what changed last month with debts counted the right way round', async () => {
    show({ ...base(), changes: { month: '2026-11-01', total: 16900, rows: [{ key: 'investments', label: 'Investments', change: 6900 }, { key: 'physicalAssets', label: 'Things you own', change: -4000 }] } });
    expect(screen.getByText('What changed in November')).toBeInTheDocument();
    expect(screen.getByText('+$6900')).toBeInTheDocument();
    expect(screen.getByText('−$4000')).toBeInTheDocument();
  });

  it('lists what is worth watching, and nothing when there is nothing', async () => {
    show({ ...base(), watch: [{ key: 'investments-below', count: 1, amount: 12400 }] });
    expect(screen.getByText('An investment is below what you put in')).toBeInTheDocument();
    expect(screen.getByText('−$12400')).toBeInTheDocument();
  });

  it('has no watch section when all is well', async () => {
    show(base());
    expect(screen.queryByText('Worth watching')).not.toBeInTheDocument();
  });

  it('shows nothing, rather than a broken page, while the outlook is missing', () => {
    const { container } = show(null);
    expect(container).toBeEmptyDOMElement();
  });
});
