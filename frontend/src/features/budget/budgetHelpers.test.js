import { describe, it, expect } from 'vitest';
import { blockReason, tone } from './budgetHelpers';

const categories = [
  { id: 'food', name: 'Food', parentId: null },
  { id: 'pizza', name: 'Pizza', parentId: { publicId: 'food', name: 'Food' } },
  { id: 'fuel', name: 'Fuel', parentId: null },
];
const budgets = (...ids) => ids.map((id) => ({ id: `b-${id}`, categoryId: id, categoryName: categories.find((c) => c.id === id).name }));
const reason = (id, list, ownId) => blockReason(categories.find((c) => c.id === id), list, categories, ownId);

describe('why a category cannot get a budget', () => {
  it('has none to say for a free category', () => expect(reason('fuel', budgets('food'))).toBeNull());
  it('says the category has a budget', () => expect(reason('fuel', budgets('fuel'))).toBe('has a budget'));
  it('names the parent whose budget already counts it', () => expect(reason('pizza', budgets('food'))).toBe('Food already counts it'));
  it('names the subcategory that has a budget', () => expect(reason('food', budgets('pizza'))).toBe('Pizza has its own budget'));
  it('leaves the budget being edited out', () => expect(reason('food', budgets('food'), 'food')).toBeNull());
});

describe('the colour of a budget', () => {
  it('is red only when over, whatever the rounded percent says', () => {
    expect(tone({ over: true, percent: 101 })).toBe('red');
    expect(tone({ over: false, percent: 100 })).toBe('amber');
  });
  it('turns amber from 80 percent and is calm below', () => {
    expect(tone({ over: false, percent: 80 })).toBe('amber');
    expect(tone({ over: false, percent: 79 })).toBe('accent');
  });
});
