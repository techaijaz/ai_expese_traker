import { describe, it, expect } from 'vitest';
import { activeAccounts } from './transactionFormUtils';

const accounts = [
  { id: 'on', isActive: 1 },
  { id: 'off', isActive: 0 },
  { id: 'gone', isActive: 1, isDeleted: 1 },
];
const ids = (list) => list.map((a) => a.id);

describe('activeAccounts', () => {
  it('offers only active accounts for a new entry', () => {
    expect(ids(activeAccounts(accounts))).toEqual(['on']);
  });

  it('keeps the account an edited item already uses', () => {
    expect(ids(activeAccounts(accounts, 'off', undefined))).toEqual(['on', 'off']);
  });
});
