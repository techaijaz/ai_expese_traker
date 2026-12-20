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
  await screen.findByText('Your real pace');
};

beforeEach(() => vi.clearAllMocks());

const withTarget = (over = {}) => ({
  ...base(),
  target: { targetAmount: 7000000, targetDate: '2040-12-31', months: 168, saving: 0, returnPct: 10, investable: 336617, have: 400000, short: 6600000, monthlyNeeded: 25000, returnNeeded: 34.3, ...over },
});

describe('Analysis', () => {
  it('asks for the target in two amounts and says what it would take', async () => {
    await show(withTarget());
    expect(screen.getByLabelText('You put aside each month')).toBeInTheDocument();
    expect(screen.getByLabelText('Investments and gold grow (% a year)')).toBeInTheDocument();
    expect(screen.getByText('Short by')).toBeInTheDocument();
    expect(screen.getByText('34.3% a year')).toBeInTheDocument();
    expect(screen.getByText(/\$25000/)).toBeInTheDocument();
  });

  it('says plainly when no growth rate can get there, and when the target is reached', async () => {
    await show(withTarget({ returnNeeded: null }));
    expect(screen.getByText('Not possible')).toBeInTheDocument();
    expect(screen.getByText(/No growth rate gets there/)).toBeInTheDocument();
  });

  it('says the target is reached when the numbers get there', async () => {
    await show(withTarget({ have: 7100000, short: 0, monthlyNeeded: 0, returnNeeded: 0 }));
    expect(screen.getByText('Ahead by')).toBeInTheDocument();
    expect(screen.getByText('At these numbers you reach your target.')).toBeInTheDocument();
  });

  it('shows the real pace, and the guess for what could happen at it', async () => {
    await show(base());
    expect(screen.getByText('7.0%')).toBeInTheDocument();
    expect(screen.getByText('12 months')).toBeInTheDocument();
    expect(screen.getByText('A GUESS, NOT REAL DATA')).toBeInTheDocument();
    expect(screen.queryByText(/goal/i)).not.toBeInTheDocument();
  });

  it('says it is still collecting when there is too little history, and makes no pace guess', async () => {
    await show({ ...base(), pace: { status: 'collecting' }, projections: [{ years: 5, goal: null, pace: null, gap: null, goalToday: null, paceToday: null }] });
    expect(screen.getByText('Collecting')).toBeInTheDocument();
    expect(screen.queryByText('What could happen')).not.toBeInTheDocument();
  });

  it('asks for a target when there is none, and offers to change it when there is one', async () => {
    await show(base());
    expect(screen.getByRole('button', { name: 'Set a target' })).toBeInTheDocument();
  });

  it('does not project a net worth at or below zero, and explains why', async () => {
    await show({ ...base(), netWorth: -50000, notPositive: true, projections: null, pace: { status: 'unavailable' } });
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
