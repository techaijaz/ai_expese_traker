// The one list the bottom bar and the More panel are built from. Adding a page = one entry here and one screen in Shell.
export const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', section: null, bar: true, ready: true },
  { key: 'transactions', label: 'Transactions', icon: 'ArrowLeftRight', section: null, bar: true, ready: false },
  { key: 'accounts', label: 'Accounts', icon: 'Building2', section: null, bar: true, ready: false },
  { key: 'budget', label: 'Budget', icon: 'Wallet', section: 'Money', bar: false, ready: false },
  { key: 'recurring', label: 'Recurring', icon: 'RefreshCcw', section: 'Money', bar: false, ready: false },
  { key: 'loans', label: 'Loans', icon: 'Handshake', section: 'Money', bar: false, ready: false },
  { key: 'split', label: 'Bill Split', icon: 'Users', section: 'Money', bar: false, ready: false },
  { key: 'networth', label: 'Net Worth', icon: 'TrendingUp', section: 'Money', bar: false, ready: false },
  { key: 'zakat', label: 'Zakat', icon: 'HandCoins', section: 'Money', bar: false, ready: false },
  { key: 'reports', label: 'Reports', icon: 'FileText', section: 'Insights', bar: false, ready: false },
  { key: 'analysis', label: 'Analysis', icon: 'ChartLine', section: 'Insights', bar: false, ready: false },
  { key: 'admin-dashboard', label: 'Dashboard', icon: 'ShieldCheck', section: 'Administration', bar: false, ready: false, adminOnly: true },
  { key: 'admin-users', label: 'Users', icon: 'Users', section: 'Administration', bar: false, ready: false, adminOnly: true },
  { key: 'settings', label: 'Settings', icon: 'Settings', section: 'footer', bar: false, ready: true }
]

export const visibleNav = (user) => NAV.filter((i) => !i.adminOnly || user?.role === 'admin')
export const barItems = () => NAV.filter((i) => i.bar)
export const canOpen = (key) => NAV.some((i) => i.key === key && i.ready)
