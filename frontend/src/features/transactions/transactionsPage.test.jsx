import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import dayjs from 'dayjs';
import MonthSummary from './components/MonthSummary';
import TransactionList from './components/TransactionList';
import TransactionDetail from './components/TransactionDetail';
import TransactionToolbar from './components/TransactionToolbar';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 11, 12));
});
afterEach(() => vi.useRealTimers());

const month = (m) => ({ from: dayjs(new Date(2026, m, 1)).toDate(), to: dayjs(new Date(2026, m, 1)).endOf('month').toDate() });
const day = (date) => dayjs(date).format('YYYY-MM-DD HH:mm');

describe('the month and its totals', () => {
  const overview = (comparison, previous = { start: '2026-11-01 00:00:00', end: '2026-11-11 23:59:59' }) => ({
    comparison, previousMonth: previous && {}, period: { previous },
  });
  const show = (props) => render(
    <MonthSummary
      dateRange={month(11)} setDateRange={vi.fn()} inflow={1000} outflow={400} saved={600}
      overview={overview({ incomeChange: 0, expenseChange: -8, savingsChange: 3 })} {...props}
    />,
  );

  it('names the month and shows what came in, went out and stayed', () => {
    show();
    expect(screen.getByRole('heading', { name: 'December 2026' })).toBeInTheDocument();
    expect(screen.getByText('$1000')).toBeInTheDocument();
    expect(screen.getByText('$400')).toBeInTheDocument();
    expect(screen.getByText('+$600')).toBeInTheDocument();
    expect(screen.getByText('Surplus')).toBeInTheDocument();
  });

  it('says which days it is compared with, and that spending less is good', () => {
    show();
    expect(screen.getByText('same as 1–11 Nov')).toBeInTheDocument();
    expect(screen.getByText('↓ 8% vs 1–11 Nov')).toHaveClass('text-green');
    expect(screen.getByText('↑ 3% vs 1–11 Nov')).toHaveClass('text-green');
  });

  it('marks more spending in red, and a loss as a deficit', () => {
    show({ saved: -100, overview: overview({ incomeChange: 1, expenseChange: 12, savingsChange: -5 }, { start: '2026-02-23 00:00:00', end: '2026-03-04 23:59:59' }) });
    expect(screen.getByText('↑ 12% vs 23 Feb – 4 Mar')).toHaveClass('text-red');
    expect(screen.getByText('Deficit')).toBeInTheDocument();
  });

  it('shows dashes while the totals are not known', () => {
    show({ inflow: null, outflow: null, saved: null, overview: null });
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.queryByText('Surplus')).toBeNull();
  });

  it('compares all time with nothing', () => {
    show({ dateRange: undefined, overview: overview({ incomeChange: 0, expenseChange: 0, savingsChange: 0 }, null) });
    expect(screen.getByRole('heading', { name: 'All time' })).toBeInTheDocument();
    expect(screen.queryByText(/vs |same as/)).toBeNull();
  });

  it.each([['Previous month', 10, '2026-11-01 00:00', '2026-11-30 23:59'], ['Next month', 11, '2027-01-01 00:00', '2027-01-31 23:59']])(
    '%s picks the whole month', (name, _m, from, to) => {
      const setDateRange = vi.fn();
      show({ setDateRange });
      fireEvent.click(screen.getByRole('button', { name }));
      const [range] = setDateRange.mock.calls[0];
      expect([day(range.from), day(range.to)]).toEqual([from, to]);
    },
  );

  it('shows other ranges by their dates and offers a custom one', () => {
    show({ dateRange: { from: new Date(2026, 11, 3), to: new Date(2026, 11, 9) } });
    expect(screen.getByRole('heading', { name: '3 Dec – 9 Dec 2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Custom dates' }));
    expect(screen.getByTestId('mock-calendar')).toBeInTheDocument();
  });
});

const entry = (over) => ({
  id: over.title, type: 'expense', amount: 100, date: new Date(2026, 11, 11, 9).toISOString(),
  accountId: { name: 'HDFC', publicId: 'a1' }, ...over,
});
const rows = [
  entry({ title: 'Dinner', amount: 450, categoryId: { name: 'Food', icon: '🍔' } }),
  entry({ title: 'Ravi paid back', type: 'repayment', debtType: 'REPAY_IN', amount: 2000, partyId: { name: 'Ravi' } }),
  entry({ title: 'Salary', type: 'income', amount: 60000, date: new Date(2026, 11, 10, 9).toISOString() }),
  entry({ title: 'To wallet', type: 'transfer', amount: 700, date: new Date(2026, 11, 7, 9).toISOString(), targetAccountId: { name: 'Paytm' }, pendingStatus: 1 }),
  entry({ title: 'Opening Balance', type: 'income', amount: 9, date: new Date(2026, 11, 7, 8).toISOString() }),
];
const list = (props) => render(
  <TransactionList
    transactions={rows} loading={false} error={false} page={1} totalPages={1} startRecord={1} endRecord={5} totalRecords={5}
    setPage={vi.fn()} onOpen={vi.fn()} onClearFilters={vi.fn()} onRetry={vi.fn()} {...props}
  />,
);
const heading = (name) => screen.getByRole('heading', { name }).parentElement;

describe('the list, day by day', () => {
  it('heads each day, with what it spent and earned', () => {
    list();
    expect(heading('Today · 11 Dec')).toHaveTextContent('Spent $450');
    expect(heading('Yesterday · 10 Dec')).toHaveTextContent('+$60000');
    // A transfer and an opening balance are neither spent nor earned
    expect(heading('Mon · 7 Dec')).toHaveTextContent(/^Mon · 7 Dec$/);
  });

  it('heads a day once, even while an edited entry sits out of order', () => {
    list({ transactions: [rows[2], ...rows.filter((r) => r !== rows[2])] });
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Today · 11 Dec', 'Yesterday · 10 Dec', 'Mon · 7 Dec']);
  });

  it('gives no total for a day that continues on another page', () => {
    list({ page: 2, totalPages: 3 });
    expect(heading('Today · 11 Dec')).toHaveTextContent(/^Today · 11 Dec$/);
    expect(heading('Yesterday · 10 Dec')).toHaveTextContent('+$60000');
    expect(heading('Mon · 7 Dec')).toHaveTextContent(/^Mon · 7 Dec$/);
  });

  it('says on the row who, where to and what is pending', () => {
    list();
    const row = (title) => screen.getByRole('button', { name: new RegExp(title) });
    expect(row('Dinner')).toHaveTextContent('Food · HDFC');
    expect(row('Ravi paid back')).toHaveTextContent('Repayment · Ravi · HDFC');
    expect(row('Ravi paid back')).toHaveTextContent('+$2000');
    expect(row('To wallet')).toHaveTextContent('Transfer · HDFC → Paytm');
    expect(row('To wallet')).toHaveTextContent('Pending');
    expect(row('Dinner')).toHaveTextContent('-$450');
  });

  it('opens an entry when its row is pressed', () => {
    const onOpen = vi.fn();
    list({ onOpen });
    fireEvent.click(screen.getByRole('button', { name: /Dinner/ }));
    expect(onOpen).toHaveBeenCalledWith(rows[0]);
  });

  it('moves between pages', () => {
    const setPage = vi.fn();
    list({ page: 2, totalPages: 3, setPage });
    fireEvent.click(screen.getByRole('button', { name: /Older/ }));
    fireEvent.click(screen.getByRole('button', { name: /Newer/ }));
    expect(setPage.mock.calls).toEqual([[3], [1]]);
  });

  it('waits, then offers a way out when nothing matches or loading failed', () => {
    const onClearFilters = vi.fn();
    const onRetry = vi.fn();
    const first = list({ transactions: [], loading: true });
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    first.unmount();

    const second = list({ transactions: [], onClearFilters });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalled();
    second.unmount();

    list({ error: true, onRetry });
    expect(screen.queryByText('Dinner')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('one entry', () => {
  const show = (transaction, props) => render(
    <TransactionDetail transaction={transaction} onClose={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} {...props} />,
  );

  it('shows everything recorded about it, with edit and delete', () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const dinner = { ...rows[0], notes: 'Team dinner', tags: ['work', 'food'] };
    show(dinner, { onEdit, onDelete });
    for (const text of ['Team dinner', 'work, food', 'Food', 'HDFC', 'Dinner', '-$450']) expect(screen.getByText(text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onEdit).toHaveBeenCalledWith(dinner);
    expect(onDelete).toHaveBeenCalledWith(dinner);
  });

  it('offers no edit or delete for an entry of a deleted account, and says why', () => {
    show({ ...rows[0], accountDeleted: true });
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.getByText(/This account was deleted, so this entry stays as it is and cannot be changed/)).toBeInTheDocument();
  });

  it('offers no Edit for an EMI, only Delete, and says how to correct it', () => {
    show(entry({ title: 'EMI Payment - HDFC (Inst#3)', type: 'repayment', debtType: 'REPAY_OUT' }));
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.getByText(/cannot be edited. Delete it to make the instalment due again/)).toBeInTheDocument();
  });

  it('offers no Edit for a loan prepayment', () => {
    show(entry({ title: 'Prepayment - HDFC', type: 'repayment', debtType: 'REPAY_OUT' }));
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.getByText(/prepayment cannot be edited/)).toBeInTheDocument();
  });

  it('still offers Edit for an ordinary repayment', () => {
    show(entry({ title: 'Paid Ali', type: 'repayment', debtType: 'REPAY_OUT' }));
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('shows nothing until an entry is chosen', () => {
    show(null);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });
});

describe('search and filter', () => {
  const show = (over = {}) => {
    const props = {
      search: '', setSearch: vi.fn(), type: 'all', setType: vi.fn(), account: 'all', setAccount: vi.fn(),
      category: 'all', setCategory: vi.fn(), party: 'all', setParty: vi.fn(), setPage: vi.fn(), resetFilters: vi.fn(),
      accounts: [{ publicId: 'a1', name: 'HDFC' }, { publicId: 'a2', name: 'Old', isDeleted: 1 }],
      categoriesList: [{ publicId: 'c1', name: 'Food' }], parties: [{ publicId: 'p1', name: 'Ravi' }], ...over,
    };
    render(<TransactionToolbar {...props} />);
    return props;
  };

  it('keeps the filters in a panel that opens', () => {
    const props = show();
    expect(screen.queryByRole('option', { name: 'HDFC' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(screen.getByRole('option', { name: 'HDFC' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Old' })).toBeNull();
    for (const name of ['All', 'Expense', 'Income', 'Transfer', 'Debt', 'Repayment']) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Repayment' }));
    expect(props.setType).toHaveBeenCalledWith('repayment');
    expect(props.setPage).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(props.resetFilters).toHaveBeenCalled();
  });

  it('shows what is applied, and removes it from there', () => {
    const props = show({ type: 'debt', account: 'a1', party: 'p1' });
    expect(screen.getByRole('button', { name: 'Filter (3)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove HDFC' }));
    expect(props.setAccount).toHaveBeenCalledWith('all');
    expect(screen.getByRole('button', { name: 'Remove Debt' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Ravi' })).toBeInTheDocument();
  });

  it('searches as you type', () => {
    const props = show();
    act(() => { fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tea' } }); });
    expect(props.setSearch).toHaveBeenCalledWith('tea');
  });
});
