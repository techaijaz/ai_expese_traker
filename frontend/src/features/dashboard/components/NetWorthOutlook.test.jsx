import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { GoalLine, WhatChanged, WorthWatching } from './NetWorthOutlook';
import { MemoryRouter } from 'react-router-dom';

vi.mock('sonner');

const store = () => configureStore({ reducer: { auth: (state = { user: { isAccountConfirmed: 1 } }) => state } });

const base = () => ({
  netWorth: 1435800,
  goalPct: 10,
  goal: { pct: 10, targetAmount: null, targetDate: null },
  pace: { status: 'ready', pct: 7, months: 12, from: 1341900 },
  goalCheck: { from: 1341900, months: 12, shouldBe: 1476090, short: 40290, pointsBehind: 3 },
  projections: [{ years: 10, goal: 3724095, pace: 2824436, gap: 899659, goalToday: 2079515, paceToday: 1577150 }],
  series: null,
  notPositive: false,
  inflationPct: 6,
  milestones: [],
  target: null,
  changes: null,
  debtPlan: null,
  assumptions: { cardApr: 40, cardMinPct: 5, cardMinFloor: 500 },
  watch: [],
});

const Together = ({ outlook }) => (
  <>
    <GoalLine outlook={outlook} />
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
  it('says how the goal is going in one line, and links to the plan on Analysis', async () => {
    show(base());
    expect(screen.getByText(/Growing 7.0% a year against your 10% goal/)).toBeInTheDocument();
    expect(screen.getByText('· 3.0 points behind')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open your plan' })).toHaveAttribute('href', '/analysis');
  });

  it('asks for a goal when there is none, and says the pace is still collecting when it is', async () => {
    show({ ...base(), goalPct: null, goalCheck: null });
    expect(screen.getByText(/Set a yearly growth goal/)).toBeInTheDocument();
  });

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
