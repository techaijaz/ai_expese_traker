import { describe, it, expect } from 'vitest';
import { closedNote, moveOf, openFirst, personLabel } from './closedParty';

const money = (n) => `₹${n}`;
const npa = { name: 'Iktidar (NPA)', netDebt: 17010.01, isNpa: true };
const closedOwe = { name: 'Shahid juhi (Closed)', netDebt: -10367.79, isNpa: true };

describe('closed people in the forms', () => {
  it('lists open people first and keeps the order inside each group', () => {
    const list = [{ name: 'a', isNpa: true }, { name: 'b' }, { name: 'c', isNpa: true }, { name: 'd' }];
    expect(openFirst(list).map((p) => p.name)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('marks an older closed person, but leaves a name that already says so', () => {
    expect(personLabel({ name: 'Iktidar', isNpa: true })).toBe('Iktidar (closed)');
    expect(personLabel({ name: 'Iktidar (NPA)', isNpa: true })).toBe('Iktidar (NPA)');
    expect(personLabel({ name: 'Iktidar (Closed 2)', isNpa: true })).toBe('Iktidar (Closed 2)');
    expect(personLabel({ name: 'Ali' })).toBe('Ali');
  });

  it('warns when lending more to someone who owes you and is closed', () => {
    expect(closedNote(npa, 'LENT', 10000, money)).toMatch(/lowers your net worth by ₹10000/);
  });

  it('warns the other way when taking more from someone you owe and is closed', () => {
    expect(closedNote(closedOwe, 'BORROWED', 5000, money)).toMatch(/raises your net worth by ₹5000/);
  });

  it('says nothing for an entry that moves the balance towards zero', () => {
    expect(closedNote(npa, 'REPAY_IN', 5000, money)).toBe('');
    expect(closedNote(closedOwe, 'LENT', 5000, money)).toBe('');
    expect(closedNote(closedOwe, 'REPAY_OUT', 5000, money)).toBe('');
  });

  it('says nothing for an open person or without an amount', () => {
    expect(closedNote({ name: 'Ali', netDebt: 100, isNpa: false }, 'LENT', 500, money)).toBe('');
    expect(closedNote(npa, 'LENT', '', money)).toBe('');
  });

  it('judges an edit by its change, so saving it unchanged shows nothing', () => {
    expect(closedNote(npa, 'LENT', 10000, money, moveOf('LENT', 10000))).toBe('');
    expect(closedNote(npa, 'LENT', 12000, money, moveOf('LENT', 10000))).toMatch(/by ₹2000/);
  });
});
