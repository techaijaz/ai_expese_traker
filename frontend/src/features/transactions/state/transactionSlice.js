import { createSlice } from '@reduxjs/toolkit';
import { logout } from '@/features/auth/state/authSlice';

const transactionsSlice = createSlice({
  name: 'transactions',
  initialState: {
    transactions: [],
    // The page's filters, so that coming back to it shows the same list
    filters: null,
  },
  reducers: {
    saveFilters: (state, action) => {
      state.filters = action.payload;
    },
    setTransactions: (state, action) => {
      state.transactions = Array.isArray(action.payload) 
        ? action.payload.filter(Boolean) 
        : [];
    },
    addTransaction: (state, action) => {
      if (!action.payload) return;
      const newTransactions = Array.isArray(action.payload)
        ? action.payload
        : [action.payload];
      state.transactions = [...newTransactions.filter(Boolean), ...state.transactions].filter(Boolean);
    },
    updateTransaction: (state, action) => {
      const updatedData = Array.isArray(action.payload)
        ? action.payload
        : [action.payload];
      
      const updatedIds = updatedData.map(t => t.id);

      // Remove existing entries for these IDs
      state.transactions = state.transactions.filter(
        (t) => !updatedIds.includes(t.id)
      );

      // Add the updated ones
      state.transactions = [...updatedData, ...state.transactions];
    },
    deleteTransaction: (state, action) => {
      // action.payload is the id
      state.transactions = state.transactions.filter(
        (t) => t.id !== action.payload
      );
    },
  },
  // The next person to sign in on this device starts afresh
  extraReducers: (builder) => {
    builder.addCase(logout, (state) => {
      state.transactions = [];
      state.filters = null;
    });
  },
});

export const { saveFilters, setTransactions, addTransaction, updateTransaction, deleteTransaction } = transactionsSlice.actions;
export default transactionsSlice.reducer;

