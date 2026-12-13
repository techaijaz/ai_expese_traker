import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import FinancialAnalysis from './FinancialAnalysis';
import axiosInstance from '@/utils/axiosInstance';

vi.mock('@/utils/axiosInstance');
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

const overview = {
  netWorth: 1435800, totalAssets: 1875000, receivables: 37500, totalLiabilities: 476700, liquidAssets: 245000, investments: 680000, physicalAssets: 950000, overdrawn: 6500,
  breakdown: { formalLoans: 420000, creditCardDebt: 38200, informalDebt: 12000 },
};

const show = async (outlook, over = overview) => {
  axiosInstance.get.mockImplementation(async (url) => ({ data: { data: url.startsWith('/net-worth/outlook') ? outlook : over } }));
  render(
    <Provider store={store()}>
      <MemoryRouter>
        <FinancialAnalysis />
      </MemoryRouter>
    </Provider>,
  );
  await screen.findByText('Your growth goal');
};

beforeEach(() => vi.clearAllMocks());

describe('Analysis', () => {
  it('says how far behind the goal the real pace is, in points and in rupees', async () => {
    await show(base());
    expect(screen.getByText('3.0 points behind')).toBeInTheDocument();
    expect(screen.getByText(/\$40290 short of your goal/)).toBeInTheDocument();
    expect(screen.getByText('A GUESS, NOT REAL DATA')).toBeInTheDocument();
  });

  it('says ahead, not a negative number, when the pace beats the goal', async () => {
    await show({ ...base(), pace: { status: 'ready', pct: 12, months: 12, from: 1 }, goalCheck: { from: 1, months: 12, shouldBe: 1400000, short: -35800, pointsBehind: -2 } });
    expect(screen.getByText('2.0 points ahead')).toBeInTheDocument();
    expect(screen.getByText(/\$35800 ahead of your goal/)).toBeInTheDocument();
  });

  it('says it is still collecting when there is too little history, and makes no pace guess', async () => {
    await show({ ...base(), pace: { status: 'collecting' }, goalCheck: null, projections: [{ years: 5, goal: 2312370, pace: null, gap: null, goalToday: 1727938, paceToday: null }] });
    expect(screen.getByText('Collecting')).toBeInTheDocument();
    expect(screen.queryByText(/points behind/)).not.toBeInTheDocument();
  });

  it('asks for a goal when there is none', async () => {
    await show({ ...base(), goalPct: null, goal: { pct: null, targetAmount: null, targetDate: null }, goalCheck: null });
    expect(screen.getByRole('button', { name: 'Set a goal' })).toBeInTheDocument();
  });

  it('does not project a net worth at or below zero, and explains why', async () => {
    await show({ ...base(), netWorth: -50000, notPositive: true, projections: null, goalCheck: null, pace: { status: 'unavailable' } });
    expect(screen.getByText(/at or below zero/)).toBeInTheDocument();
    expect(screen.queryByText('What could happen')).not.toBeInTheDocument();
  });

  it('marks a card rate as assumed and shows what paying a debt first would cost', async () => {
    await show({
      ...base(),
      debtPlan: {
        extra: 0,
        minimumsOnly: { months: 40, interest: 58000 },
        withPlan: { months: 13, interest: 28000 },
        interestSaved: 30000,
        order: [
          { step: 1, name: 'HDFC card', kind: 'Credit card', balance: 24200, apr: 40, assumed: true, clearedInMonths: 3, savedIfFirst: 30000, costIfFirst: 0 },
          { step: 2, name: 'SBI loan', kind: 'Loan', balance: 150000, apr: 11, assumed: false, clearedInMonths: 10, savedIfFirst: 24000, costIfFirst: 6000 },
        ],
      },
    });
    expect(screen.getByText(/Credit card · assumed 40% a year/)).toBeInTheDocument();
    expect(screen.getByText(/Loan · 11% a year/)).toBeInTheDocument();
    expect(screen.getByText('Best first')).toBeInTheDocument();
    expect(screen.getByText(/\+\$6000/)).toBeInTheDocument();
  });

  it('shows what you own and owe as shares, with the balance against the healthy line', async () => {
    await show(base());
    expect(screen.getByText('You owe ₹0.25 for every ₹1 you own')).toBeInTheDocument();
    expect(screen.getByText(/Bank loans/)).toBeInTheDocument();
    expect(screen.getByText(/88%/)).toBeInTheDocument();
  });

  it('keeps the header and AI button while the outlook is still loading', async () => {
    axiosInstance.get.mockReturnValue(new Promise(() => {}));
    render(
      <Provider store={store()}>
        <MemoryRouter>
          <FinancialAnalysis />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByRole('button', { name: 'Analyze with AI' })).toBeInTheDocument();
  });
});
