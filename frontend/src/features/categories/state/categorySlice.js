import { createSlice } from '@reduxjs/toolkit';

const categorySlice = createSlice({
  name: 'category',
  initialState: {
    categories: {
      INCOME: [],
      EXPENSE: [],
      TRANSFER: [],
      DEBT: [],
    },
  },
  reducers: {
    setCategories: (state, action) => {
      // action.payload should be the grouped object from backend
      state.categories = action.payload;
    },
    addCatagory: (state, action) => {
      const { type } = action.payload;
      if (state.categories[type]) {
        state.categories[type].unshift(action.payload);
      }
    },
    removeCategory: (state, action) => {
      const { id, type } = action.payload;
      if (state.categories[type]) {
        state.categories[type] = state.categories[type].filter(
          (c) => c.id !== id,
        );
      }
    },
    updateCategory: (state, action) => {
      const { id, type } = action.payload;
      Object.keys(state.categories).forEach((key) => {
        state.categories[key] = state.categories[key].filter((c) => c.id !== id);
      });
      if (state.categories[type]) {
        state.categories[type].unshift(action.payload);
      }
    },
  },
});

export const {
  setCategories,
  addCatagory,
  removeCategory,
  updateCategory,
} = categorySlice.actions;

// Selector for flat categories if needed by some components
export const selectFlatCategories = (state) => {
  const { INCOME, EXPENSE, TRANSFER } = state.category.categories;
  return [...(INCOME || []), ...(EXPENSE || []), ...(TRANSFER || [])];
};
export default categorySlice.reducer;
