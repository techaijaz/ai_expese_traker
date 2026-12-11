import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import instance from '@/utils/axiosInstance';
import api from '@/utils/httpMethods';
import useTransactionData from './hooks/useTransactionData';
import useTransactionFilters from './hooks/useTransactionFilters';
import transactions, { saveFilters } from './state/transactionSlice';
import { logout } from '@/features/auth/state/authSlice';

const result = (hook) => hook.result.current;

vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(), delete: vi.fn() } }));
const dispatch = vi.hoisted(() => vi.fn());
const saved = vi.hoisted(() => ({ filters: null }));
vi.mock('react-redux', () => ({
  useDispatch: () => dispatch,
  useSelector: (pick) => pick({
    transactions: { transactions: [{ id: 't1', type: 'income', amount: 70 }], filters: saved.filters },
    category: { categories: {} },
    accounts: { accounts: [] },
  }),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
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
  saved.filters = null;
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

describe('coming back to the page', () => {
  it('remembers the filters that were set', () => {
    const first = renderHook(() => useTransactionFilters());
    act(() => result(first).setType('debt'));
    const [action] = dispatch.mock.calls.at(-1);
    expect(action.type).toBe('transactions/saveFilters');
    saved.filters = action.payload;
    first.unmount();

    const second = renderHook(() => useTransactionFilters());
    expect(result(second).type).toBe('debt');
    expect(result(second).dateRange.from).toBeInstanceOf(Date);
  });

  it('forgets them when the person signs out', () => {
    const kept = transactions(undefined, saveFilters({ type: 'debt' }));
    expect(transactions(kept, logout()).filters).toBeNull();
  });

  it('starts on the whole of this month, and clearing filters keeps the dates', () => {
    const hook = renderHook(() => useTransactionFilters());
    const { to } = result(hook).dateRange;
    expect(new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).getDate()).toBe(1);
    const range = { from: new Date(2026, 0, 1), to: new Date(2026, 0, 31) };
    act(() => result(hook).setDateRange(range));
    act(() => result(hook).setType('debt'));
    act(() => result(hook).resetFilters());
    expect(result(hook).type).toBe('all');
    expect(result(hook).dateRange).toEqual(range);
  });
});

describe('a list that has not arrived', () => {
  it('is loading, not empty, and shows no rows left over from before', () => {
    api.get.mockImplementation(() => new Promise(() => {}));
    const { result: hook } = load();
    expect(hook.current.loading).toBe(true);
    expect(hook.current.transactionsList).toEqual([]);
  });

  it('says so when it could not be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.get.mockRejectedValue(new Error('down'));
    const { result: hook } = load();
    await act(async () => {});
    expect(hook.current.listError).toBe(true);
    expect(hook.current.loading).toBe(false);
  });
});
