import useDataChanged from '@/hooks/useDataChanged';
import { useState, useEffect } from 'react';
import PremiumKpiCard from '@/components/ui/PremiumKpiCard';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import {
  Calendar,
  Download,
  TrendingUp,
  TrendingDown,
  Wallet,
  FileText,
  FileSpreadsheet,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import { formatCompact } from '@/utils/format';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const Reports = () => {
  const { formatAmount, preferences, currency } = useFormat();
  const compactAmount = (v) => formatCompact(v, currency);

  const fyLabel =
    preferences?.fiscalYear === 'JAN-DEC'
      ? 'FY (Jan-Dec)'
      : 'FY (Apr-Mar)';

  const [activeTab, setActiveTab] = useState('Overview');
  const [period, setPeriod] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [data, setData] = useState({
    overview: null,
    categories: [],
    trend: [],
  });

  const periods = [
    { id: 'monthly', label: 'Monthly' },
    { id: 'quarterly', label: 'Quarterly' },
    { id: 'yearly', label: 'Yearly' },
    { id: 'fy', label: fyLabel },
  ];

  const fetchReportData = async ({ silent } = {}) => {
    if (!silent) setLoading(true);
    try {
      // Determine what type of categories to fetch based on tab
      let type = 'expense';
      if (activeTab === 'Income') type = 'income';

      const [overviewRes, categoriesRes, trendRes] = await Promise.all([
        api.get(`/reports/overview?period=${period}`),
        api.get(`/reports/categories?period=${period}&type=${type}`),
        api.get(`/reports/trend?period=${period}`),
      ]);

      setData({
        overview: overviewRes.data,
        categories: categoriesRes.data?.categories || [],
        trend: trendRes.data || [],
      });
    } catch (error) {
      console.error('Error fetching report data:', error);
      toast.error('Failed to load report data');
    } finally {
      setLoading(false);
    }
  };

  useDataChanged(() => fetchReportData({ silent: true }));

  useEffect(() => {
    fetchReportData();
    // Loads again only when the period or tab changes; fetchReportData is rebuilt on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, activeTab]);

  const handleExport = async (type) => {
    setExporting(true);
    toast.info(`Generating ${type.toUpperCase()} report...`);
    try {
      const response = await api.post('/reports/export', { type, period });
      if (response.success) {
        toast.success(`Report zipped and emailed successfully!`);
      } else {
        toast.error(response.message || 'Export failed');
      }
    } catch (error) {
      console.error('Export error:', error);
      if (error.response && error.response.data && error.response.data.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error('An error occurred during export');
      }
    } finally {
      setExporting(false);
    }
  };

  const formatCurrency = (amount) => formatAmount(amount, null, 0);

  if (loading && !data.overview) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-accent" />
        <p className="text-text2 font-medium">Analyzing financial data...</p>
      </div>
    );
  }

  const { currentMonth, comparison } = data.overview || {};

  const getActivePeriodLabel = () =>
    periods.find((p) => p.id === period)?.label || 'Monthly';

  return (
    <div className="page-body">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div className="mb-4 md:mb-0">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-text font-headline mb-1">
            Reports & Analytics
          </h1>
          <p className="text-text2 text-xs md:text-sm">
            Visualizing your financial ecosystem
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          {/* Combined Period Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="px-3.5 py-1.5 bg-transparent border border-[var(--border2)] rounded-[var(--r2)] text-[var(--text2)] font-medium flex items-center gap-2 min-w-[140px] transition-all hover:border-[var(--border3)] hover:text-[var(--text)]">
                <Calendar className="w-4 h-4 text-accent" />
                {getActivePeriodLabel()}
                <ChevronDown className="w-3 h-3 opacity-50" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="bg-bg2 border-border text-text min-w-[160px]"
            >
              {periods.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onClick={() => setPeriod(p.id)}
                    className={`cursor-pointer gap-2 ${period === p.id ? 'text-accent font-bold bg-accent-glow' : 'text-text2'}`}
                  >
                    {p.label}
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="px-4 py-1.5 bg-[var(--accent)] border-none rounded-[var(--r2)] text-white font-semibold flex items-center justify-center gap-2 min-w-[120px] transition-all hover:bg-[var(--accent2)] hover:-translate-y-[1px]"
                disabled={exporting}
              >
                {exporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Export
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="bg-bg2 border-border text-text"
            >
              <DropdownMenuItem
                onClick={() => handleExport('csv')}
                className="gap-2 cursor-pointer focus:bg-accent-glow focus:text-accent"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export CSV (Email)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleExport('pdf')}
                className="gap-2 cursor-pointer focus:bg-accent-glow focus:text-accent"
              >
                <FileText className="w-4 h-4" />
                Export PDF (Email)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Tabs */}
      <div className="report-tabs mb-8 flex overflow-x-auto hide-scrollbar whitespace-nowrap p-1 bg-bg3/50 backdrop-blur-sm border border-border rounded-xl w-full md:w-fit">
        {['Overview', 'Income', 'Expense', 'Savings', 'Cash Flow'].map(
          (tab) => (
            <button
              key={tab}
              className={`report-tab flex-1 md:flex-none px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === tab
                  ? 'bg-bg2 text-accent shadow-sm border border-border/50'
                  : 'text-text2 hover:text-text hover:bg-bg4/30'
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ),
        )}
      </div>

      {/* Dynamic Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <PremiumKpiCard
          title="Total Income"
          value={formatCurrency(currentMonth?.income || 0)}
          subtitle={`vs last ${period}`}
          icon={TrendingUp}
          trend={{
            value: `${comparison?.incomeChange || 0}%`,
            direction: comparison?.incomeChange >= 0 ? 'up' : 'down',
            label: 'from last period',
          }}
          color="green"
          delay={100}
        />

        <PremiumKpiCard
          title="Total Expenses"
          value={formatCurrency(currentMonth?.expense || 0)}
          subtitle={`vs last ${period}`}
          icon={TrendingDown}
          trend={{
            value: `${Math.abs(comparison?.expenseChange || 0)}%`,
            direction: comparison?.expenseChange <= 0 ? 'up' : 'down', // In expenses, down is good (up trend)
            label: 'from last period',
          }}
          color="red"
          delay={200}
        />

        {(activeTab === 'Overview' ||
          activeTab === 'Savings' ||
          activeTab === 'Cash Flow') && (
          <PremiumKpiCard
            title={activeTab === 'Cash Flow' ? 'Net Cash Flow' : 'Net Savings'}
            value={formatCurrency(currentMonth?.savings || 0)}
            subtitle={`${period} performance`}
            icon={Wallet}
            badge={{
              text: currentMonth?.income > 0
                ? `${Math.round((currentMonth.savings / currentMonth.income) * 100)}% Rate`
                : '0% Rate',
              variant: 'default'
            }}
            color="purple"
            delay={300}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Main Trend Chart */}
        <div className="card h-full min-h-[350px] md:min-h-[450px] flex flex-col p-6 bg-bg2 border border-border rounded-2xl shadow-sm">
          <div className="card-header border-b border-border/50 pb-4 mb-6">
            <div className="card-title text-base font-bold text-text">
              {activeTab} Trend
            </div>
            <div className="flex items-center gap-4 text-[10px] uppercase tracking-wider font-bold">
              {(activeTab === 'Overview' ||
                activeTab === 'Income' ||
                activeTab === 'Cash Flow') && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent"></span>{' '}
                  Income
                </div>
              )}
              {(activeTab === 'Overview' ||
                activeTab === 'Expense' ||
                activeTab === 'Cash Flow') && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red opacity-70"></span>{' '}
                  Expense
                </div>
              )}
              {activeTab === 'Savings' && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple"></span>{' '}
                  Savings
                </div>
              )}
            </div>
          </div>
          <div className="flex-1 w-full h-[250px] md:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              {activeTab === 'Savings' ? (
                <AreaChart
                  data={data.trend}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="colorSavings"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--purple)"
                        stopOpacity={0.4}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--purple)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                    <linearGradient
                      id="colorAccent"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--accent)"
                        stopOpacity={0.8}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--accent)"
                        stopOpacity={0.4}
                      />
                    </linearGradient>
                    <linearGradient id="colorRed" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="var(--red)"
                        stopOpacity={0.8}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--red)"
                        stopOpacity={0.4}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--text3)', fontSize: 10 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--text3)', fontSize: 10 }}
                    width={44}
                    tickFormatter={compactAmount}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg2)',
                      borderColor: 'var(--border)',
                      borderRadius: '12px',
                    }}
                    itemStyle={{ color: 'var(--text)' }}
                  />
                  <Area
                    type="monotone"
                    dataKey={(val) => val.income - val.expense}
                    name="Savings"
                    stroke="var(--purple)"
                    fillOpacity={1}
                    fill="url(#colorSavings)"
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={data.trend}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="barColorAccent" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.4} />
                    </linearGradient>
                    <linearGradient id="barColorRed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--red)" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="var(--red)" stopOpacity={0.4} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--text3)', fontSize: 10 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--text3)', fontSize: 10 }}
                    width={44}
                    tickFormatter={compactAmount}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--bg4)', opacity: 0.4 }}
                    contentStyle={{
                      backgroundColor: 'var(--bg2)',
                      borderColor: 'var(--border)',
                      borderRadius: '12px',
                    }}
                  />
                  {(activeTab === 'Overview' ||
                    activeTab === 'Income' ||
                    activeTab === 'Cash Flow') && (
                    <Bar
                      dataKey="income"
                      name="Income"
                      fill="url(#barColorAccent)"
                      radius={[6, 6, 0, 0]}
                      barSize={period === 'monthly' ? 14 : 32}
                    />
                  )}
                  {(activeTab === 'Overview' ||
                    activeTab === 'Expense' ||
                    activeTab === 'Cash Flow') && (
                    <Bar
                      dataKey="expense"
                      name="Expense"
                      fill="url(#barColorRed)"
                      fillOpacity={0.8}
                      radius={[6, 6, 0, 0]}
                      barSize={period === 'monthly' ? 14 : 32}
                    />
                  )}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Categories for Current Tab */}
        {activeTab === 'Overview' ||
        activeTab === 'Income' ||
        activeTab === 'Expense' ? (
          <div className="card h-full flex flex-col p-6 bg-bg2 border border-border rounded-2xl shadow-sm">
            <div className="card-header border-b border-border/50 pb-4 mb-6">
              <div className="card-title text-base font-bold text-text">
                Top {activeTab === 'Income' ? 'Income' : 'Spending'} Categories
              </div>
            </div>
            <div className="top-cats flex-1 flex flex-col gap-6">
              {data.categories.length > 0 ? (
                data.categories.slice(0, 5).map((cat, idx) => (
                  <div key={idx} className="flex flex-col gap-3 group/cat">
                    <div className="flex justify-between items-end">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-bg3 text-[10px] font-bold font-mono text-text3 border border-border group-hover/cat:border-accent/30 group-hover/cat:text-accent transition-colors">
                          {idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-text2 tracking-tight group-hover/cat:text-text transition-colors">
                          {cat.categoryName}
                        </span>
                      </div>
                      <span className="text-sm font-bold font-mono text-text">
                        {formatCurrency(cat.totalAmount)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-bg3 rounded-full overflow-hidden border border-border/50">
                      <div
                        className="h-full rounded-full transition-all duration-1000 ease-out relative overflow-hidden"
                        style={{
                          width: `${cat.percentageOfTotal}%`,
                          backgroundColor:
                            activeTab === 'Income'
                              ? 'var(--green)'
                              : idx === 0
                                ? 'var(--red)'
                                : idx === 1
                                  ? 'var(--amber)'
                                  : idx === 2
                                    ? 'var(--purple)'
                                    : idx === 3
                                      ? 'var(--green)'
                                      : 'var(--teal)',
                        }}
                      >
                        <div className="absolute inset-0 bg-white/10" />
                      </div>
                    </div>
                    <div className="text-[10px] text-text3 font-medium flex gap-1.5 items-center pl-9">
                      <TrendingUp
                        className={`w-3 h-3 ${activeTab === 'Income' ? '' : 'rotate-180 text-red/70'}`}
                      />
                      <span className="text-text2">
                        {cat.percentageOfTotal}%
                      </span>{' '}
                      of total {activeTab === 'Income' ? 'income' : 'spending'}
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center flex-1 text-text3 gap-2 py-10">
                  <FileText className="w-12 h-12 opacity-20" />
                  <p>No category data for this period</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="card h-full flex flex-col p-8 items-center justify-center text-center">
            <div className="w-16 h-16 bg-accent-glow rounded-full flex items-center justify-center mb-4">
              <TrendingUp className="w-8 h-8 text-accent" />
            </div>
            <h3 className="text-lg font-bold text-text mb-2">
              {activeTab} Analysis
            </h3>
            <p className="text-sm text-text2 max-w-[280px]">
              Detailed category breakdowns are available in the Income and
              Expense tabs. Use this view to monitor net performance.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
