export const ACCOUNT_TYPE_CONFIG = {
  CASH: {
    emoji: '💵',
    label: 'Cash',
    balanceColor: '#22C55E',
    badgeBg: 'rgba(34,197,94,0.12)',
    badgeBorder: 'rgba(34,197,94,0.25)',
  },
  BANK: {
    emoji: '🏛',
    label: 'Bank',
    balanceColor: '#5B8DEF',
    badgeBg: 'rgba(91,141,239,0.12)',
    badgeBorder: 'rgba(91,141,239,0.25)',
  },
  INVESTMENT: {
    emoji: '📈',
    label: 'Investment',
    balanceColor: '#A78BFA',
    badgeBg: 'rgba(167,139,250,0.12)',
    badgeBorder: 'rgba(167,139,250,0.25)',
  },
  CREDIT_CARD: {
    emoji: '💳',
    label: 'Credit',
    balanceColor: '#EF4444',
    badgeBg: 'rgba(239,68,68,0.12)',
    badgeBorder: 'rgba(239,68,68,0.25)',
    isNegative: true,
  },
  WALLET: {
    emoji: '📱',
    label: 'E-Wallet',
    balanceColor: '#14B8A6',
    badgeBg: 'rgba(20,184,166,0.12)',
    badgeBorder: 'rgba(20,184,166,0.25)',
  },
};

export const ACCOUNT_TYPE_ORDER = ['CASH', 'BANK', 'INVESTMENT', 'CREDIT_CARD', 'WALLET'];

export const getTypeConfig = (type) =>
  ACCOUNT_TYPE_CONFIG[type] || {
    emoji: '🏦',
    label: type || 'Account',
    balanceColor: '#5B8DEF',
    badgeBg: 'rgba(91,141,239,0.12)',
    badgeBorder: 'rgba(91,141,239,0.25)',
  };

export const getBillingCycleDates = (statementDay, dueDay) => {
  if (!statementDay || !dueDay) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const currentDay = today.getDate();

  let nextStatementDate = new Date(currentYear, currentMonth, statementDay);
  if (currentDay >= statementDay) {
    nextStatementDate = new Date(currentYear, currentMonth + 1, statementDay);
  }

  const lastStatementDate = new Date(nextStatementDate);
  lastStatementDate.setMonth(lastStatementDate.getMonth() - 1);

  let nextDueDate = new Date(currentYear, currentMonth, dueDay);
  if (currentDay > dueDay) {
    nextDueDate = new Date(currentYear, currentMonth + 1, dueDay);
  }

  const formatShortDate = (d) =>
    d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  const totalCycleDays =
    (nextStatementDate - lastStatementDate) / (1000 * 60 * 60 * 24);
  const daysPassed = (today - lastStatementDate) / (1000 * 60 * 60 * 24);
  const progressPercent = Math.min(100, Math.max(0, (daysPassed / totalCycleDays) * 100));

  const diffTime = nextDueDate - today;
  const daysToDue = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    lastStatementStr: formatShortDate(lastStatementDate),
    nextStatementStr: formatShortDate(nextStatementDate),
    dueDateStr: formatShortDate(nextDueDate),
    progressPercent,
    daysToDue,
  };
};
