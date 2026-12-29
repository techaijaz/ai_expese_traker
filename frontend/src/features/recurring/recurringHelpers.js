import dayjs from 'dayjs';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';

export const EVERY = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly', QUARTERLY: 'Every 3 months', YEARLY: 'Yearly' };
// How many times a month each comes round, on average
export const PER_MONTH = { DAILY: 365 / 12, WEEKLY: 52 / 12, MONTHLY: 1, QUARTERLY: 1 / 3, YEARLY: 1 / 12 };
/** What recording one by hand is called. */
export const DONE = { EXPENSE: 'Mark paid', INCOME: 'Mark received', TRANSFER: 'Mark done' };

export const isActive = (r) => Number(r.status) === 1;
/** Days from today to a YYYY-MM-DD date; below zero once it has passed. */
export const daysUntil = (date) => dayjs(date).diff(dayjs().startOf('day'), 'day');

/**
 * Waiting for the person: one they record by hand that has come round, or an automatic one
 * the server could not add (its account was short or inactive), which stays on a past date.
 */
export const needsYou = (r) => {
  if (!isActive(r)) return false;
  const days = daysUntil(r.nextDueDate);
  return r.entryType === 'manual' ? days <= 0 : days < 0;
};

export const whenText = (date) => {
  const days = daysUntil(date);
  if (days < 0) return days === -1 ? '1 day late' : `${-days} days late`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return days < 7 ? `In ${days} days` : dayjs(date).format('D MMM');
};

export const accountsText = (r) => [r.account?.name, r.toAccount?.name].filter(Boolean).join(' → ');

/** Adds the date a rule is due on as an entry now. The page reloads itself after. */
export async function recordNow(rule) {
  try {
    await api.post(`/recurring/${rule.publicId}/pay`, { dueDate: rule.nextDueDate });
    toast.success(`${rule.title} added`);
    return true;
  } catch (e) {
    toast.error(e?.response?.data?.message || `Could not add ${rule.title}`);
    return false;
  }
}
