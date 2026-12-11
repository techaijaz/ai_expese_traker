import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import axiosInstance from '@/utils/axiosInstance';
import useFormat from '@/hooks/useFormat';
import dayjs from 'dayjs';
import useDataChanged from '@/hooks/useDataChanged';
import { getAccounts } from '@/features/accounts/state/accountSlice';
import PayEMIPopup from '@/features/loans/components/PayEMIPopup';
import { periodPresets, presetOf } from '@/utils/periodPresets';
import PeriodPicker from '@/components/common/PeriodPicker';
import Panel, { CARD } from './Panel';
import Hero from './Hero';
import ConfirmPayment from './ConfirmPayment';
import PeriodTotals from './PeriodTotals';
import UpcomingPayments from './UpcomingPayments';
import BudgetOverview from './BudgetOverview';
import CategoryBars from './CategoryBars';
import RecentTransactionsMini from './RecentTransactionsMini';

function VerifyEmail({ email }) {
  const [sending, setSending] = useState(false);

  const resend = async () => {
    setSending(true);
    try {
      const response = await axiosInstance.post('/users/resend-verification', { email });
      if (response.data.success) toast.success('Verification email sent. Check your inbox.');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not send the email');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--amber)] bg-bg2 px-4 py-2.5 text-[13px] text-text">
      <span>Your email address is not verified yet.</span>
      <button type="button" onClick={resend} disabled={sending} className="text-xs font-semibold text-accent disabled:opacity-50">
        {sending ? 'Sending...' : 'Resend email'}
      </button>
    </div>
  );
}

export default function Dashboard() {
  const dispatch = useDispatch();
  const outlet = useOutletContext();
  const { user } = useSelector((state) => state.auth);
  const { accounts = [] } = useSelector((state) => state.accounts);
  const { dateRange } = useSelector((state) => state.dashboard);
  const { formatAmount } = useFormat();
  const daysLeft = Math.max(1, dayjs().daysInMonth() - dayjs().date());
  const [data, setData] = useState({});
  const [tick, setTick] = useState(0);
  const reload = () => setTick((t) => t + 1);
  const [paying, setPaying] = useState(null);

  // Each kind of due payment is recorded the way its own screen records it
  const pay = (p) => {
    if (p.kind === 'card') {
      outlet?.openTransactionPopup({ type: 'transfer', toaccount: String(p.id), amount: String(p.amount), description: p.title });
    } else {
      setPaying(p);
    }
  };

  useDataChanged(reload);

  useEffect(() => {
    let cancelled = false;
    const params = dateRange.from && dateRange.to ? { startDate: dateRange.from, endDate: dateRange.to } : {};
    const requests = {
      accounts: ['/accounts'],
      overview: ['/reports/overview', { params }],
      categories: ['/reports/categories', { params }],
      // Always month by month for the last 6 months, whatever period is chosen
      trend: ['/reports/trend', { params: { period: 'last6months', groupBy: 'month' } }],
      recent: ['/reports/recent'],
      upcoming: ['/reports/upcoming'],
      budgets: ['/budget/performance'],
    };

    // Each part arrives and fails on its own
    Object.entries(requests).forEach(async ([key, [url, config]]) => {
      let value;
      try {
        value = (await axiosInstance.get(url, config)).data?.data;
        if (key === 'categories') value = value?.categories;
        if (key !== 'overview') value = Array.isArray(value) ? value : [];
      } catch (e) {
        value = e instanceof Error ? e : new Error(String(e));
      }
      if (cancelled) return;
      if (key === 'accounts' && !(value instanceof Error)) dispatch(getAccounts(value));
      setData((current) => ({ ...current, [key]: value }));
    });

    return () => {
      cancelled = true;
    };
  }, [dateRange, tick, dispatch]);

  const nothingYet = Array.isArray(data.recent) && data.recent.length === 0;
  const common = { onRetry: reload };
  const period = presetOf(periodPresets(), dateRange)?.label || 'Selected period';
  const accountsFailed = accounts.length === 0 && data.accounts instanceof Error;
  const accountsWaiting = accounts.length === 0 && !Array.isArray(data.accounts);
  const due = Array.isArray(data.upcoming) ? data.upcoming : [];

  return (
    <div className="page-body space-y-[18px]">
      {user && Number(user.isAccountConfirmed) === 0 && <VerifyEmail email={user.email} />}

      <div className="md:hidden">
        <PeriodPicker />
      </div>

      {accountsWaiting ? (
        <Panel title="Net balance" data={accountsFailed ? data.accounts : undefined} what="your accounts" {...common} />
      ) : (
        <Hero accounts={accounts} upcoming={data.upcoming} trend={data.trend} onRetry={reload} />
      )}

      {nothingYet && (
        <div className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h2 className="text-sm font-semibold text-text">Add your first transaction</h2>
            <p className="text-[13px] text-text2">Your spending, budgets and charts will show up here.</p>
          </div>
          <button type="button" onClick={() => outlet?.openTransactionPopup()} className="rounded-[999px] bg-[image:var(--accent-gradient)] px-5 py-3 text-[13px] font-semibold text-white">
            New transaction
          </button>
        </div>
      )}

      <div className="grid items-stretch gap-[18px] lg:grid-cols-2">
        <Panel title={period} data={data.overview} what="income and expense" {...common}>
          {(overview) => <PeriodTotals overview={overview} />}
        </Panel>
        <Panel
          title="Pay next"
          aside={due.length > 0 && `${formatAmount(due.reduce((sum, p) => sum + p.amount, 0))} in ${due.length} ${due.length === 1 ? 'payment' : 'payments'}`}
          data={data.upcoming}
          what="upcoming payments"
          {...common}
        >
          {(payments) => <UpcomingPayments payments={payments} onPay={pay} />}
        </Panel>
        <Panel title="Budgets" note={`${daysLeft} days left in ${dayjs().format('MMMM')}`} to="/budget" linkText="Manage" data={data.budgets} what="budgets" {...common}>
          {(budgets) => <BudgetOverview budgets={budgets} />}
        </Panel>
        <Panel title="Where it went" data={data.categories} what="categories" {...common}>
          {(categories) => <CategoryBars categories={categories} />}
        </Panel>
      </div>

      <Panel title="Recent" to="/transactions" data={data.recent} what="recent transactions" {...common}>
        {(transactions) => <RecentTransactionsMini transactions={transactions} />}
      </Panel>

      <ConfirmPayment payment={paying?.kind === 'recurring' ? paying : null} onClose={() => setPaying(null)} />
      <PayEMIPopup open={paying?.kind === 'emi'} setOpen={() => setPaying(null)} loanId={paying?.kind === 'emi' ? paying.id : null} onPaid={reload} />
    </div>
  );
}
