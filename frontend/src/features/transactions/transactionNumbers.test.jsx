import { render, screen, act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import instance from '@/utils/axiosInstance';
import api from '@/utils/httpMethods';
import TransactionTable from './components/TransactionTable';
import TransactionSummary from './components/TransactionSummary';
import TransactionFilters from './components/TransactionFilters';
import useTransactionData from './hooks/useTransactionData';
import useTransactionFilters from './hooks/useTransactionFilters';

vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(), delete: vi.fn() } }));
const dispatch = vi.hoisted(() => vi.fn());
vi.mock('react-redux', () => ({
  useDispatch: () => dispatch,
  useSelector: (pick) => pick({
    transactions: { transactions: [{ id: 't1', type: 'income', amount: 70 }] },
    category: { categories: {} },
    accounts: { accounts: [] },
  }),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
// The arrow and its colour are the card's props
vi.mock('@/components/ui/PremiumKpiCard', () => ({
  default: ({ title, value, trend }) => (
    <div data-testid={title}>{`${value}|${trend?.direction}|${trend?.sentiment}|${trend?.label}`}</div>
  ),
}));

const filters = (over = {}) => ({
  debouncedSearch: '', category: 'all', account: 'all', type: 'all', party: 'all',
  dateRange: { from: new Date(2026, 11, 1), to: new Date(2026, 11, 11) },
  page: 1, limit: 20, setPage: vi.fn(), ...over,
});

const answer = ({ pages = 1, overview = { currentMonth: { income: 5, expense: 3 } } } = {}) => {
  api.get.mockImplementation(async (url) => {
    if (url === '/transactions') return { data: { transactions: [], pagination: { total: 0, pages } } };
    if (url === '/reports/overview') {
      if (overview instanceof Error) throw overview;
      return { data: overview };
    }
    return { data: [] };
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  answer();
});

// The filters stay the same object between renders, as the real hook's state does
const load = (over) => {
  const same = filters(over);
  return renderHook(() => useTransactionData(same));
};

describe('every request says how far the person’s clock is from UTC', () => {
  it('sends the offset', async () => {
    let sent;
    await instance.get('/anything', {
      adapter: async (config) => {
        sent = config.headers['X-Tz-Offset'];
        return { data: {}, status: 200, config, headers: {} };
      },
    });
    expect(Number(sent)).toBe(-new Date().getTimezoneOffset());
  });
});

describe('money that comes back is not shown as spent', () => {
  const row = (debtType) => ({ id: debtType, type: 'repayment', debtType, amount: 500, title: 'Ravi', date: '2026-12-01' });
  const list = (transactions) => render(
    <TransactionTable transactions={transactions} page={1} totalPages={1} setPage={() => {}} />,
  );

  it('marks a repayment received with a plus', () => {
    list([row('REPAY_IN')]);
    expect(screen.getAllByText('REPAYMENT')).not.toHaveLength(0);
    expect(screen.getAllByText('+$500')).not.toHaveLength(0);
    expect(screen.queryByText('EXPENSE')).toBeNull();
  });

  it('marks a repayment given with a minus', () => {
    list([row('REPAY_OUT')]);
    expect(screen.getAllByText('-$500')).not.toHaveLength(0);
  });

  it('can be filtered for', () => {
    render(
      <TransactionFilters
        search="" dateRange={{}} type="all" account="all" category="all" party="all"
        accounts={[]} categoriesList={[]} parties={[]}
      />,
    );
    expect(screen.getByRole('option', { name: /repayment/i })).toHaveValue('repayment');
  });
});

describe('what the comparison arrow says', () => {
  const show = (expenseChange, periodLabel) => render(
    <TransactionSummary
      inflow={10} outflow={10} netPrecision={0} periodLabel={periodLabel}
      overview={{ comparison: { incomeChange: 4, expenseChange, savingsChange: 1 } }}
    />,
  );

  it('points down, in green, when less was spent', () => {
    show(-8, 'vs last month');
    expect(screen.getByTestId('Money out')).toHaveTextContent('down|positive|vs last month');
  });

  it('points up, in red, when more was spent', () => {
    show(8, 'vs previous period');
    expect(screen.getByTestId('Money out')).toHaveTextContent('up|negative|vs previous period');
  });

  it('shows a dash while the totals are not known', () => {
    render(<TransactionSummary inflow={null} outflow={null} netPrecision={null} overview={null} />);
    expect(screen.getByTestId('Money in')).toHaveTextContent('—');
    expect(screen.getByTestId('Saved')).toHaveTextContent('—');
  });
});

describe('the totals match the list', () => {
  const overviewParams = () => api.get.mock.calls.find(([url]) => url === '/reports/overview')[1];

  it('adds up everything when the dates are cleared', async () => {
    load({ dateRange: undefined });
    await waitFor(() => expect(overviewParams().period).toBe('all'));
  });

  it('says nothing rather than adding up the rows on screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    answer({ overview: new Error('down') });
    const { result } = load();
    await act(async () => {});
    expect(result.current.inflow).toBeNull();
    expect(result.current.netPrecision).toBeNull();
  });

  it.each([
    [{ from: new Date(2026, 11, 1), to: new Date(2026, 11, 11) }, 'vs last month'],
    [{ from: new Date(2026, 11, 5), to: new Date(2026, 11, 11) }, 'vs previous period'],
  ])('names what it compares with', async (dateRange, label) => {
    const { result } = load({ dateRange });
    expect(result.current.periodLabel).toBe(label);
    await act(async () => {});
  });
});

describe('an empty page is not left on screen', () => {
  it('goes back to page 1 when the dates change', () => {
    const { result } = renderHook(() => useTransactionFilters());
    act(() => result.current.setPage(3));
    act(() => result.current.setDateRange({ from: new Date(2026, 0, 1), to: new Date(2026, 0, 31) }));
    expect(result.current.page).toBe(1);
  });

  it('steps back when the last row of the last page is gone', async () => {
    answer({ pages: 2 });
    const setPage = vi.fn();
    load({ page: 3, setPage });
    await waitFor(() => expect(setPage).toHaveBeenCalledWith(2));
  });
});

describe('a delete the server refuses', () => {
  it('shows the server’s reason', async () => {
    api.delete.mockRejectedValue({ response: { data: { message: 'This is a loan payment' } } });
    const { result } = load();
    await act(() => result.current.confirmDelete('t1'));
    expect(toast.error).toHaveBeenCalledWith('This is a loan payment');
  });
});

describe('deleting an EMI entry', () => {
  it('says the instalment is due again', async () => {
    api.delete.mockResolvedValue({ data: { success: true, reopenedEmi: 3 } });
    const { result } = load();
    await act(() => result.current.confirmDelete('t1'));
    expect(toast.success).toHaveBeenCalledWith('Deleted. EMI #3 is due again.');
  });
});
