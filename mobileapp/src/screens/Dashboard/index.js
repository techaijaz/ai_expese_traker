import { useState } from 'react'
import { Text, View } from 'react-native'
import { formatAmount } from '../../format'
import { daysLeftIn } from '../../dashboardLogic'
import { Card, Icon, PanelState, Section } from '../../kit'
import { createStyles, theme } from '../../theme'
import BudgetOverview from './BudgetOverview'
import CategoryBars from './CategoryBars'
import NetWorthCard from './NetWorthCard'
import PeriodTotals from './PeriodTotals'
import RecentTransactions from './RecentTransactions'
import SafeToSpend from './SafeToSpend'
import PayEmi from '../Loans/PayEmi'
import PayConfirm from './PayConfirm'
import UpcomingPayments from './UpcomingPayments'
import useDashboardData from './useDashboardData'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// One card: a heading and a body that loads, fails and retries on its own
const Panel = ({ title, note, aside, link, onLink, data, what, onRetry, children }) => (
  <Card>
    <Section title={title} note={note} aside={data && !(data instanceof Error) ? aside : undefined} link={link} onLink={onLink} />
    <PanelState data={data} what={what} onRetry={onRetry}>{children}</PanelState>
  </Card>
)

export default function Dashboard({ onGo }) {
  const { data, reload } = useDashboardData()
  const [paying, setPaying] = useState(null) // a repeating payment to confirm
  const [emiLoan, setEmiLoan] = useState('') // the loan whose next EMI is being paid
  const pay = (row) => (row.kind === 'emi' ? setEmiLoan(row.id) : setPaying(row))
  const now = new Date()
  const daysLeft = daysLeftIn(now)
  const due = Array.isArray(data.upcoming) ? data.upcoming : []
  const accounts = Array.isArray(data.accounts) ? data.accounts : []
  // needs both answers: an Error from either shows the retry, a missing one keeps it loading
  const parts = [data.upcoming, data.accounts]
  const spendData = parts.find((v) => v instanceof Error) ?? (parts.includes(undefined) ? undefined : data.upcoming)

  return (
    <View style={st.page}>
      <View style={st.period}><Text style={st.periodText}>This month</Text><Icon name="ChevronDown" size={16} color={theme.text} /></View>
      <NetWorthCard overview={data.networth} upcoming={data.upcoming} onRetry={reload} />
      <Panel title="Pay next" aside={due.length > 0 && `${formatAmount(due.reduce((t, p) => t + p.amount, 0))} in ${due.length} ${due.length === 1 ? 'payment' : 'payments'}`} data={data.upcoming} what="upcoming payments" onRetry={reload}>
        {(payments) => <UpcomingPayments payments={payments} onPay={pay} />}
      </Panel>
      <Panel title="You can safely spend" data={spendData} what="what you can spend" onRetry={reload}>
        {(payments) => <SafeToSpend accounts={accounts} upcoming={payments} />}
      </Panel>
      <Panel title="This month" data={data.overview} what="income and expense" onRetry={reload}>
        {(overview) => <PeriodTotals overview={overview} />}
      </Panel>
      <Panel title="Budgets" note={`${daysLeft} days left in ${MONTHS[now.getMonth()]}`} link="Manage" onLink={() => onGo?.('budget')} data={data.budgets} what="budgets" onRetry={reload}>
        {(budgets) => <BudgetOverview budgets={budgets} />}
      </Panel>
      <Panel title="Where it went" data={data.categories} what="categories" onRetry={reload}>
        {(categories) => <CategoryBars categories={categories} />}
      </Panel>
      <Panel title="Recent" link="View all" onLink={() => onGo?.('transactions')} data={data.recent} what="recent transactions" onRetry={reload}>
        {(transactions) => <RecentTransactions transactions={transactions} />}
      </Panel>
      <PayConfirm payment={paying} onClose={() => setPaying(null)} />
      {emiLoan ? <PayEmi loanId={emiLoan} onClose={() => setEmiLoan('')} /> : null}
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 18 },
  period: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderWidth: 1, borderColor: theme.border, borderRadius: 999, backgroundColor: theme.bg2 },
  periodText: { fontWeight: '600', color: theme.text }
}))
