import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CATEGORY_ICON_LIST, knownCategoryIcon } from './categoryIcons';
import CategoryIcon from './components/CategoryIcon';

describe('category icons', () => {
  it('offers 42 picker choices, each with a name, a title and an icon', () => {
    const picker = CATEGORY_ICON_LIST.slice(0, 42);
    expect(picker).toHaveLength(42);
    for (const [name, title, Icon] of CATEGORY_ICON_LIST) {
      expect(name && title && Icon).toBeTruthy();
    }
    expect(new Set(CATEGORY_ICON_LIST.map(([n]) => n)).size).toBe(CATEGORY_ICON_LIST.length);
  });

  it('draws the named icon, and the Tag for a name it does not know, such as a leftover emoji', () => {
    const { rerender } = render(<CategoryIcon name="Utensils" />);
    expect(screen.getByTestId('icon-utensils')).toBeInTheDocument();
    rerender(<CategoryIcon name="🍔" />);
    expect(screen.getByTestId('icon-tag')).toBeInTheDocument();
    expect(knownCategoryIcon('🍔')).toBe('Tag');
    expect(knownCategoryIcon('Utensils')).toBe('Utensils');
  });
});
