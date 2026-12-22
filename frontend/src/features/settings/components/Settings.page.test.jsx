import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import Settings from './Settings';
import Taxonomy from './Taxonomy';
import Counterparties from './Counterparties';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/features/categories/components/AddCategoryPopup', () => ({ default: () => null }));
vi.mock('./AddPartyPopup', () => ({ default: () => null }));
vi.mock('./UserIdentity', () => ({ default: () => null }));
vi.mock('./Appearance', () => ({ default: () => null }));
vi.mock('./AppLockCard', () => ({ default: () => null }));
vi.mock('./RegionalSpecs', () => ({ default: () => null }));

const expense = Array.from({ length: 11 }, (_, i) => ({ id: `e${i + 1}`, name: `Spend ${i + 1}`, type: 'EXPENSE' }));
const store = configureStore({
  reducer: {
    category: () => ({ categories: { EXPENSE: expense, INCOME: [{ id: 'i', name: 'Salary', type: 'INCOME' }] } }),
    auth: () => ({ user: { hasPassword: 1, lastLoginAt: '2026-12-01T10:30:00' } }),
    accounts: () => ({ accounts: [{ id: 'a' }, { id: 'b' }] }),
  },
});
const show = (node) =>
  render(
    <Provider store={store}>
      <MemoryRouter>{node}</MemoryRouter>
    </Provider>,
  );
const names = () => screen.getAllByRole('button', { name: /^Edit / }).map((b) => b.getAttribute('aria-label').slice(5));
const search = (box, text) => fireEvent.change(screen.getByRole('searchbox', { name: box }), { target: { value: text } });

const people = [
  { publicId: '1', name: 'Neha', netDebt: 0 },
  { publicId: '2', name: 'Amit', netDebt: -700 },
  { publicId: '3', name: 'Rahul', netDebt: 1500 },
];

beforeEach(() => {
  api.get.mockImplementation(async (url) => ({
    data: url === '/parties' ? people : url === '/users/storage-stats' ? { transactions: 128, parties: 3, usagePercent: 2 } : [],
  }));
});

describe('long lists on settings', () => {
  it('shows four categories at a time and moves through them', () => {
    show(<Taxonomy />);
    expect(names()).toEqual(['Spend 1', 'Spend 2', 'Spend 3', 'Spend 4']);
    expect(screen.getByText('1–4 of 11')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(names()[0]).toBe('Spend 5');
  });

  it('searches every category, not only the page on screen', () => {
    show(<Taxonomy />);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    search('Search categories', 'spend 11');
    expect(names()).toEqual(['Spend 11']);
  });

  it('keeps income apart from expense', () => {
    show(<Taxonomy />);
    fireEvent.click(screen.getByRole('button', { name: 'Income' }));
    expect(names()).toEqual(['Salary']);
  });

  it('puts money still to be settled first, and can show only that', async () => {
    show(<Counterparties />);
    await screen.findByRole('button', { name: 'Edit Rahul' });
    expect(names()).toEqual(['Rahul', 'Amit', 'Neha']);
    fireEvent.click(screen.getByRole('button', { name: 'Pending' }));
    expect(names()).toEqual(['Rahul', 'Amit']);
  });
});

describe('settings page', () => {
  it('asks for the password before erasing, and has no made-up metrics', () => {
    show(<Settings />);
    expect(screen.queryByText(/storage usage/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Erase data' }));
    expect(screen.getByPlaceholderText(/password/i)).toBeTruthy();
  });
});

describe('system metrics', () => {
  it('counts what is really stored and shows no invented figures', async () => {
    show(<Settings />);
    const card = (await screen.findByRole('heading', { name: 'System metrics' })).closest('section');
    await screen.findByText('128');
    const read = (label) => within(card).getByText(label).previousSibling.textContent;
    expect([read('Transactions'), read('Accounts'), read('Categories'), read('People')]).toEqual(['128', '2', '12', '3']);
    expect(card.textContent).toContain('Previous sign in: 2026-12-01, 10:30');
    expect(card.textContent).not.toMatch(/%|storage/i);
  });
});

