import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Loans from './Loans';
import authReducer from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.unmock('@/components/ui/select');
vi.unmock('@/components/ui/popover');
vi.unmock('@/components/ui/calendar');

const hdfc = { publicId: 'hdfc', name: 'HDFC', isActive: 1, isDefault: 1 };
const people = [{ publicId: 'ravi', name: 'Ravi', netDebt: '5000.00' }];
const home = {
  publicId: 'home', bankName: 'SBI Home', loanType: 'HOME', principal: 400000, interestRate: 9, tenureMonths: 24, emiAmount: 18000,
  outstandingBalance: 300000, status: 'ACTIVE', startDate: '2026-01-05', nextDueDate: '2027-01-05', emisLeft: 13, associatedAccountId: { id: 'hdfc', name: 'HDFC' },
};
const row = (no, over) => ({ publicId: `s${no}`, installmentNo: no, dueDate: `2026-${String(no).padStart(2, '0')}-05`, emiAmount: 18000, principalComponent: 15000, interestComponent: 3000, status: 'PENDING', paidBefore: false, ...over });

const renderPage = (get) => {
  api.get.mockImplementation(get);
  api.post.mockResolvedValue({ data: {} });
  api.patch.mockResolvedValue({ data: {} });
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

describe('Loans: failures and honest numbers', () => {
  beforeAll(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.clearAllMocks());

  it('says so when the people cannot load, keeps the bank loans, and shows dashes for what it does not know', async () => {
    renderPage(async (url) => {
      if (url === '/parties') throw new Error('down');
      if (url === '/formal-loans') return { data: [home] };
      return { data: [] };
    });
    expect(await screen.findByText('Could not load the people.')).toBeInTheDocument();
    expect(await screen.findByText('SBI Home')).toBeInTheDocument();
    expect(total('Others owe you')).toContain('—');
    expect(total('You owe people')).toContain('—');
    expect(total('Bank loans left')).toContain('300000');
    expect(screen.queryByLabelText('Loading')).toBeNull();
  });

  it('says so when the bank loans cannot load, and Try again loads them', async () => {
    let fail = true;
    renderPage(async (url) => {
      if (url === '/parties') return { data: people };
      if (url === '/formal-loans') {
        if (fail) throw new Error('down');
        return { data: [home] };
      }
      return { data: [] };
    });
    expect(await screen.findByText('Could not load your bank loans.')).toBeInTheDocument();
    expect(total('Bank loans left')).toContain('—');
    expect(total('EMIs a month')).toContain('—');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('SBI Home')).toBeInTheDocument();
    expect(total('EMIs a month')).toContain('18000');
  });

  it('keeps the loans on screen when a refresh fails, and says it could not refresh', async () => {
    let fail = false;
    renderPage(async (url) => {
      if (url === '/parties') return { data: people };
      if (url === '/formal-loans') {
        if (fail) throw new Error('down');
        return { data: [home] };
      }
      return { data: [] };
    });
    expect(await screen.findByText('SBI Home')).toBeInTheDocument();
    fail = true;
    window.dispatchEvent(new Event('data-changed'));
    expect(await screen.findByText('Could not refresh your bank loans.')).toBeInTheDocument();
    expect(screen.getByText('SBI Home')).toBeInTheDocument();
    expect(total('Bank loans left')).toContain('300000');
  });

  it('a loan whose detail cannot load says so instead of loading for ever', async () => {
    renderPage(async (url) => {
      if (url === '/parties') return { data: [] };
      if (url === '/formal-loans') return { data: [home] };
      throw new Error('down');
    });
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    expect(await screen.findByText('Could not load this loan.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Loading')).toBeNull();
  });

  it('the Pay EMI button names the EMI that will be paid, not the regular one', async () => {
    renderPage(async (url) => {
      if (url === '/parties') return { data: [] };
      if (url === '/formal-loans') return { data: [home] };
      if (url === '/formal-loans/home') return { data: { loan: { ...home, termsLocked: true }, schedule: [row(1, { status: 'PAID' }), row(2, { emiAmount: 17990.5 })] } };
      return { data: [] };
    });
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    expect(await screen.findByRole('button', { name: /Pay EMI/ })).toHaveTextContent(/17990/);
  });

  it('the terms stay locked when the server says money is recorded, even with no EMI paid here (a prepayment)', async () => {
    renderPage(async (url) => {
      if (url === '/parties') return { data: [] };
      if (url === '/formal-loans') return { data: [home] };
      if (url === '/formal-loans/home') return { data: { loan: { ...home, termsLocked: true }, schedule: [row(1), row(2)] } };
      return { data: [] };
    });
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    expect(screen.getByLabelText('Months')).toBeDisabled();
    expect(within(document.body).getByLabelText('Bank or lender')).not.toBeDisabled();
  });
});

describe('A loan panel that cannot refresh', () => {
  it('keeps the loan it has and says it could not refresh, so an old balance is not trusted', async () => {
    let fail = false;
    renderPage(async (url) => {
      if (url === '/parties') return { data: [] };
      if (url === '/formal-loans') return { data: [home] };
      if (url === '/formal-loans/home') {
        if (fail) throw new Error('down');
        return { data: { loan: { ...home, termsLocked: false }, schedule: [row(1)] } };
      }
      return { data: [] };
    });
    fireEvent.click(await screen.findByRole('button', { name: /SBI Home/ }));
    expect(await screen.findByRole('button', { name: /Pay EMI/ })).toBeInTheDocument();
    fail = true;
    window.dispatchEvent(new Event('data-changed'));
    expect(await screen.findByText('Could not refresh this loan.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pay EMI/ })).toBeInTheDocument();
  });
});
