import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import Taxonomy from './Taxonomy';
import Counterparties from './Counterparties';
import DataExport from './DataExport';
import api from '@/utils/httpMethods';

vi.mock('@/utils/httpMethods', () => ({ default: { get: vi.fn() } }));
vi.mock('@/features/categories/components/AddCategoryPopup', () => ({ default: () => null }));
vi.mock('./AddPartyPopup', () => ({ default: () => null }));

const store = configureStore({
  reducer: {
    category: () => ({ categories: { EXPENSE: [{ id: 'e', name: 'Food', type: 'EXPENSE' }] } }),
    auth: () => ({ user: {} }),
  },
});
const show = (node) => render(<Provider store={store}>{node}</Provider>);

// A phone has no pointer to hover with, so the buttons may only hide where hovering exists
const alwaysThereOnTouch = (button) => !/(^|\s)opacity-0(\s|$)/.test(button.parentElement.className);

describe('settings cards', () => {
  it('shows edit and delete for a category on a phone', () => {
    show(<Taxonomy />);
    for (const name of ['Edit Food', 'Delete Food']) {
      expect(alwaysThereOnTouch(screen.getByRole('button', { name }))).toBe(true);
    }
  });

  it('shows edit and delete for a person on a phone', async () => {
    api.get.mockResolvedValue({ data: [{ publicId: 'p1', name: 'Amit', relation: 'FRIEND', netDebt: 0 }] });
    show(<Counterparties />);
    for (const name of ['Edit Amit', 'Delete Amit']) {
      expect(alwaysThereOnTouch(await screen.findByRole('button', { name }))).toBe(true);
    }
  });

  it('does not claim the export is encrypted', () => {
    const { container } = show(<DataExport />);
    expect(container.textContent).not.toMatch(/encrypt/i);
  });
});
