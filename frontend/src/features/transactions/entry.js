import { createElement } from 'react';
import CategoryIcon from '@/features/categories/components/CategoryIcon';
import { ArrowLeftRight, Handshake, Package, Wallet } from 'lucide-react';

const LABELS = { income: 'Income', expense: 'Expense', transfer: 'Transfer', debt: 'Debt', repayment: 'Repayment' };
const ICONS = { income: Wallet, transfer: ArrowLeftRight, debt: Handshake, repayment: Handshake };

/** Whether the money came in: income, money borrowed, or a loan being paid back. */
const cameIn = (type, debtType = '') =>
  type === 'income' || (type === 'debt' && debtType === 'BORROWED') || (type === 'repayment' && ['REPAY_IN', 'REPAYMENT_IN'].includes(debtType));

/** How one transaction reads, the same on its row and in its details. */
export function readEntry(t) {
  const type = (t.type || 'expense').toLowerCase();
  const label = LABELS[type] || 'Expense';
  const account = t.accountId?.name || 'Main Account';
  const route = t.targetAccountId?.name ? `${account} → ${t.targetAccountId.name}` : account;
  const moved = type === 'transfer';
  const inward = cameIn(type, (t.debtType || '').toUpperCase());

  return {
    type,
    label,
    route,
    icon: t.categoryId?.icon
      ? createElement(CategoryIcon, { name: t.categoryId.icon })
      : createElement(ICONS[type] || Package, { size: 20, 'aria-hidden': true }),
    title: t.title || 'Untitled',
    about: [t.categoryId?.name || label, t.partyId?.name, route].filter(Boolean).join(' · '),
    sign: moved ? '' : inward ? '+' : '-',
    tone: moved ? 'text-text' : inward ? 'text-green' : 'text-red',
  };
}
