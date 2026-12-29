import { beforeAll, describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Loans from './Loans';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
// The shared setup swaps these for stand-ins; the forms are tested with the real ones
vi.unmock('@/components/ui/select');
vi.unmock('@/components/ui/popover');
vi.unmock('@/components/ui/calendar');

const hdfc = { publicId: 'hdfc', name: 'HDFC', isActive: 1, isDefault: 1 };
const parties = [
  { publicId: 'ravi', name: 'Ravi', netDebt: '5000.00' },
  { publicId: 'asha', name: 'Asha', netDebt: '-2000.00' },
  { publicId: 'old', name: 'Old friend', netDebt: '0.00' },
];
const bank = (over) => ({
  publicId: 'home', bankName: 'SBI Home', loanType: 'HOME', principal: 400000, interestRate: 9, tenureMonths: 24, emiAmount: 18000,
  outstandingBalance: 300000, status: 'ACTIVE', startDate: '2026-01-05', nextDueDate: '2027-01-05', emisLeft: 13, associatedAccountId: { id: 'hdfc', name: 'HDFC' }, ...over,
});
const loans = [bank(), bank({ publicId: 'car', bankName: 'Car loan', outstandingBalance: 200000, emiAmount: 9000, associatedAccountId: { id: 'old', name: 'Old bank', deleted: true } }), bank({ publicId: 'gone', bankName: 'Old loan', status: 'CLOSED', outstandingBalance: 0 })];
const row = (no, over) => ({ publicId: `s${no}`, installmentNo: no, dueDate: `2026-${String(no).padStart(2, '0')}-05`, emiAmount: 18000, principalComponent: 15000, interestComponent: 3000, status: 'PENDING', paidBefore: false, ...over });

const renderPage = (schedule, people = parties) => {
  api.get.mockImplementation(async (url) => {
    if (url === '/parties') return { data: people };
    if (url === '/formal-loans') return { data: loans };
    if (url.startsWith('/formal-loans/')) return { data: { loan: loans.find((l) => url.endsWith(l.publicId)), schedule } };
    return { data: { transactions: [] } };
  });
  api.post.mockResolvedValue({ data: {} });
  api.patch.mockResolvedValue({ data: { publicId: 'home' } });
  const store = configureStore({
    reducer: { auth: authReducer, accounts: (s = { accounts: [hdfc] }) => s },
    preloadedState: { auth: { user: { user: { preferences: { currency: 'INR' } } } } },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Loans />
      </MemoryRouter>
    </Provider>,
  );
};

const total = (label) => screen.getByText(label).parentElement.textContent;
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));

const choose = (label, option) => {
  fireEvent.keyDown(screen.getByRole('combobox', { name: label }), { key: 'Enter' });
  fireEvent.keyDown(screen.getByRole('option', { name: option }), { key: 'Enter' });
};
const pickDay = (label, day) => {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole('gridcell', { name: String(day) }));
};
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const at10 = (day) => new Date(`${day}T10:00:00`).toISOString();

describe('Loans', () => {
  // jsdom lacks these, and the dropdowns and checkbox call them
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('adds the totals up as numbers, leaving out settled people and closed loans', async () => {
    renderPage([]);
    await screen.findByText('Car loan');
    expect(total('Others owe you')).toMatch(/\D5,?000$/);
    expect(total('You owe people')).toMatch(/\D2,?000$/);
    expect(total('Bank loans left')).toMatch(/\D5,?00,?000$/);
    expect(total('EMIs a month')).toMatch(/\D27,?000$/);
    expect(within(screen.getByRole('region', { name: 'People' })).queryByText('Old friend')).toBeNull();
  });

  it('leaves a bad debt (NPA) out of what others owe you, and says so', async () => {
    renderPage([], [...parties, { publicId: 'ik', name: 'Iktidar', netDebt: '97010.01', isNpa: true }]);
    await screen.findByText('Car loan');
    expect(total('Others owe you')).toMatch(/\D5,?000$/);
    expect(screen.getByText(/Not counted: bad debt.*97,?010/)).toBeInTheDocument();
    const row = screen.getByRole('button', { name: /Iktidar/ });
    expect(within(row).getByText('NPA')).toBeInTheDocument();
    expect(within(row).getByText('Owes you, not counted')).toBeInTheDocument();
  });

  it('records money coming back, never more than is owed', async () => {
    renderPage([]);
    fireEvent.click(await screen.findByRole('button', { name: /Ravi/ }));
    press('Record repayment');
    const amount = screen.getByLabelText('Amount received');
    expect(Number(amount.value)).toBe(5000);
    fireEvent.change(amount, { target: { value: '6000' } });
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.change(amount, { target: { value: '1500' } });
    press('Save');
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/transactions', expect.objectContaining({ type: 'repayment', debtType: 'REPAY_IN', partyId: 'ravi', accountId: 'hdfc', amount: 1500 })));
  });

  it('closes a person whose money will not come back, and says what it does to net worth', async () => {
    renderPage([]);
    fireEvent.click(await screen.findByRole('button', { name: /Ravi/ }));
    press('Close this person (bad debt)');
    expect(screen.getByText(/net worth goes down by/)).toBeInTheDocument();
    expect(screen.getByText(/Ravi \(NPA\)/)).toBeInTheDocument();
    type('Why (optional)', 'Gone');
    press('Close this person');
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/parties/ravi/close', { expected: 5000, date: '2026-12-11', reason: 'Gone' }));
  });

  it('offers no closing for a person who is closed already', async () => {
    renderPage([], [{ publicId: 'ik', name: 'Iktidar (NPA)', netDebt: '17010.01', isNpa: true }]);
    fireEvent.click(await screen.findByRole('button', { name: /Iktidar/ }));
    expect(screen.queryByRole('button', { name: /Close this person/ })).toBeNull();
    expect(screen.getByText(/This person is closed/)).toBeInTheDocument();
  });

  it('pays the first EMI still due', async () => {
    renderPage([row(1, { status: 'PAID' }), row(2), row(3)]);
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Pay EMI/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Pay EMI' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/formal-loans/pay-emi', { scheduleId: 's2', accountId: 'hdfc' }));
  });

  it('sends the first EMI date as a day, and keeps EMIs paid before as paid', async () => {
    renderPage([row(1, { status: 'PAID', paidBefore: true }), row(2)]);
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    expect(screen.getByRole('checkbox')).toBeChecked();
    fireEvent.change(screen.getByLabelText('Interest a year (%)'), { target: { value: '8.5' } });
    press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/formal-loans/home', expect.objectContaining({ startDate: '2026-01-05', interestRate: 8.5, pastPaid: true, associatedAccountId: 'hdfc' })));
  });

  it('adds a bank loan with the first EMI on the day picked, years back if need be', async () => {
    renderPage([]);
    await screen.findByText('Car loan');
    press('+ Bank loan');
    type('Bank or lender', 'HDFC Car');
    type('Amount', '100000');
    type('Interest a year (%)', '8');
    type('Months', '36');
    fireEvent.click(screen.getByLabelText('First EMI date'));
    choose('Year', '2025');
    choose('Month', 'March');
    // The first 5 is March's; April's shows greyed at the end
    fireEvent.click(screen.getAllByRole('gridcell', { name: '5' })[0]);
    fireEvent.click(screen.getByRole('checkbox'));
    press('Add loan');

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/formal-loans', expect.objectContaining({ startDate: '2025-03-05', principal: 100000, tenureMonths: 36, associatedAccountId: null, pastPaid: false })),
    );
    await waitFor(() => expect(screen.queryByLabelText('Months')).not.toBeInTheDocument());
  }, 60000);

  it('lends on the day picked, due back on a plain day', async () => {
    renderPage([]);
    await screen.findByText('Car loan');
    press('+ Lend or borrow');
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/parties'));
    choose('Person', 'Asha');
    type('Amount', '100');
    pickDay('Date', 8);
    pickDay('Due back (optional)', 20);
    press('Save');

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/loans', { type: 'LENT', partyId: 'asha', accountId: 'hdfc', amount: 100, date: at10('2026-12-08'), dueDate: '2026-12-20' }),
    );
  }, 60000);

  it('drops a due-back day that the date has moved past', async () => {
    renderPage([]);
    await screen.findByText('Car loan');
    press('+ Lend or borrow');
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/parties'));
    choose('Person', 'Asha');
    type('Amount', '100');
    pickDay('Date', 8);
    pickDay('Due back (optional)', 9);
    pickDay('Date', 10);
    expect(screen.getByLabelText('Due back (optional)')).toHaveTextContent('No date');
    press('Save');

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/loans', { type: 'LENT', partyId: 'asha', accountId: 'hdfc', amount: 100, date: at10('2026-12-10') }));
  }, 60000);

  it('saving a new person from the Lend form does not also save the loan', async () => {
    renderPage([]);
    await screen.findByText('Car loan');
    press('+ Lend or borrow');
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/parties'));
    choose('Person', 'Asha');
    type('Amount', '100');
    press('+ New person');
    api.post.mockResolvedValue({ data: { publicId: 'meena', name: 'Meena', relation: 'FRIEND' } });
    fireEvent.change(screen.getByPlaceholderText('Enter full name...'), { target: { value: 'Meena' } });
    press(/Confirm Counterparty/);

    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Person' })).toHaveTextContent('Meena'));
    expect(api.post.mock.calls.map(([url]) => url)).toEqual(['/parties']);
  }, 60000);

  it('prepays on the day picked', async () => {
    renderPage([row(1, { status: 'PAID' }), row(2)]);
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Prepay' }));
    type('Amount', '5000');
    pickDay('Date', 3);
    press('Prepay');

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/formal-loans/prepay', { loanId: 'home', amount: 5000, accountId: 'hdfc', date: at10('2026-12-03') }));
  }, 60000);

  it('marks the account of a loan as deleted, on the card and in the form', async () => {
    renderPage([row(1), row(2)]);
    fireEvent.click(await screen.findByRole('button', { name: /Car loan/ }));
    expect((await screen.findAllByText(/Old bank \(deleted\)/)).length).toBeGreaterThan(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    expect(screen.getByRole('combobox', { name: /EMIs paid from/ })).toHaveTextContent('Old bank (deleted)');
  });

  it('once EMIs are paid here, still lets the loan be renamed', async () => {
    renderPage([row(1, { status: 'PAID' }), row(2)]);
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    expect(screen.getByLabelText('Months')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Bank or lender'), { target: { value: 'SBI Housing' } });
    press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/formal-loans/home', expect.objectContaining({ bankName: 'SBI Housing', principal: 400000, tenureMonths: 24 })));
  });
});
