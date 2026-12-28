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
  changes: null,
  debts: [],
  assumptions: { cardApr: 40 },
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
  await screen.findByText('What you own and owe');
};

beforeEach(() => vi.clearAllMocks());

describe('Analysis', () => {
  it('shows today\'s facts only: nothing about pace, targets, milestones or guesses', async () => {
    await show(base());
    expect(screen.queryByText(/A GUESS/i)).toBeNull();
    expect(screen.queryByText(/real pace/i)).toBeNull();
    expect(screen.queryByText(/what could happen/i)).toBeNull();
    expect(screen.queryByText(/milestones/i)).toBeNull();
    expect(screen.queryByText(/target/i)).toBeNull();
    expect(screen.queryByLabelText('Extra each month')).toBeNull();
  });

  it('lists the debts in the given order with balance and rate, marking a card\'s rate as assumed', async () => {
    await show({
      ...base(),
      debts: [
        { step: 1, name: 'HDFC card', kind: 'Credit card', balance: 24200, apr: 40, assumed: true },
        { step: 2, name: 'SBI loan', kind: 'Loan', balance: 150000, apr: 11, assumed: false },
      ],
    });
    expect(screen.getByText('Pay off debts, in this order')).toBeInTheDocument();
    expect(screen.getByText('HDFC card')).toBeInTheDocument();
    expect(screen.getByText(/Credit card · rate assumed 40% a year/)).toBeInTheDocument();
    expect(screen.getByText(/Loan · 11% a year/)).toBeInTheDocument();
    expect(screen.queryByText(/cleared|debt-free|interest you save/i)).toBeNull();
  });

  it('has no debt section when there are no debts', async () => {
    await show(base());
    expect(screen.queryByText('Pay off debts, in this order')).toBeNull();
  });

  it('shows what changed last month and what is worth watching', async () => {
    await show({
      ...base(),
      changes: { month: '2026-11-01', total: 12400, rows: [{ key: 'investments', label: 'Investments', change: 12400 }] },
      watch: [{ key: 'investments-below', count: 2, amount: 6500 }],
    });
    expect(screen.getByText(/What changed in November/)).toBeInTheDocument();
    expect(screen.getByText('Worth watching')).toBeInTheDocument();
  });

  it('shows what you own and owe as shares, with the balance against the healthy line', async () => {
    await show(base());
    expect(screen.getByText('You owe $0.25 for every $1 you own')).toBeInTheDocument();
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
