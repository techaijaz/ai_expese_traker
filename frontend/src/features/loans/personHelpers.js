import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import { setAccounts } from '@/features/accounts/state/accountSlice';
import { activeAccounts, resolveEntityId, spendableAccounts } from '@/utils/transactionFormUtils';

/** Above zero they owe you; below zero you owe them. */
export const owed = (party) => Number(party?.netDebt) || 0;
export const owedText = (party, formatAmount) => {
  const n = owed(party);
  if (!n) return 'Settled';
  return n > 0 ? `owes you ${formatAmount(n)}` : `you owe ${formatAmount(-n)}`;
};

/** A day picked in a form, at the time it is now, as the moment the entry happened. */
export const momentOf = (day) => dayjs(`${day}T${dayjs().format('HH:mm:ss')}`).toISOString();

/** `spend` lists only accounts money can be paid from; without it every active account. */
export function useAccounts(spend = false) {
  const dispatch = useDispatch();
  const { accounts = [] } = useSelector((state) => state.accounts);
  useEffect(() => {
    if (!accounts.length) api.get('/accounts').then((res) => dispatch(setAccounts(res?.data || []))).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const options = spend ? spendableAccounts(accounts) : activeAccounts(accounts);
  const preferred = resolveEntityId(options.find((a) => a.isDefault));
  const spendable = spendableAccounts(accounts);
  const spendablePreferred = resolveEntityId(spendable.find((a) => a.isDefault) || spendable[0]);
  return { options, spendable, preferred, spendablePreferred };
}

/** The account a record already uses stays listed even when it is no longer offered for new ones. */
export function withOwnAccount(options, own) {
  return own && !options.some((a) => resolveEntityId(a) === own.id) ? [...options, { publicId: own.id, name: own.deleted ? `${own.name} (deleted)` : own.name }] : options;
}
