const PAGES = {
  '/dashboard': ['dashboard', 'Your money at a glance'],
  '/transactions': ['transactions', 'All your income and spending'],
  '/accounts': ['accounts', 'Banks, cards and cash'],
  '/loans': ['loans', 'Borrowed and lent'],
  '/reports': ['reports', 'Charts and exports'],
  '/budget': ['budget', 'Monthly spending limits'],
  '/recurring': ['recurring', 'Repeating payments'],
  '/people': ['people', 'Who you lend to and borrow from'],
  '/split': ['bill_split', 'Shared expenses'],
  '/net-worth': ['net_worth', 'What you own and owe'],
  '/zakat': ['zakat', 'Your yearly giving'],
  '/assets': ['assets', 'Things you own'],
  '/analysis': ['analysis', 'A closer look'],
  '/categories': ['categories', 'Group your entries'],
  '/settings': ['settings', 'Your preferences'],
  '/admin/dashboard': ['administration', 'How the app is doing'],
  '/admin/users': ['users', 'Everyone using the app'],
};

export const isActivePath = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

/** Title and subtitle shown in the top bar. */
export const pageMeta = (pathname, t) => {
  const path = Object.keys(PAGES).find((p) => isActivePath(pathname, p)) || '/dashboard';
  const [key, sub] = PAGES[path];
  return { title: t(`common.${key}`), sub };
};
