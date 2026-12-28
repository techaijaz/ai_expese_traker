import { describe, it, expect } from 'vitest';
import { directionSentence, FIRST_DIRECTION, LOAN_OPTIONS, REPAY_OPTIONS } from './debtDirection';

describe('the sentence under the direction buttons', () => {
  it('names the person and says what happens to the account and to their balance', () => {
    expect(directionSentence('LENT', 'Hassan', 5000)).toBe('You give Hassan money. Your account goes down. Hassan will owe you more.');
    expect(directionSentence('REPAY_IN', 'Hassan', 5000)).toBe('Hassan pays you back. Your account goes up. What Hassan owes you goes down.');
  });

  it('is right when you are the one who owes', () => {
    expect(directionSentence('LENT', 'Ali', -300)).toBe('You give Ali money. Your account goes down. What you owe Ali goes down.');
    expect(directionSentence('REPAY_OUT', 'Ali', -300)).toBe('You pay Ali back. Your account goes down. What you owe Ali goes down.');
    expect(directionSentence('BORROWED', 'Ali', -300)).toBe('Ali gives you money. Your account goes up. You will owe Ali more.');
  });

  it('says only the account part until a person is picked', () => {
    expect(directionSentence('BORROWED', '', 0)).toBe('They give you money. Your account goes up.');
    expect(directionSentence('', 'Ali', 0)).toBe('');
  });

  it('offers the two directions of each kind, starting on the usual one', () => {
    expect(LOAN_OPTIONS.map((o) => o.value)).toEqual(['LENT', 'BORROWED']);
    expect(REPAY_OPTIONS.map((o) => o.value)).toEqual(['REPAY_IN', 'REPAY_OUT']);
    expect(FIRST_DIRECTION).toEqual({ debt: 'LENT', repayment: 'REPAY_IN' });
  });
});
