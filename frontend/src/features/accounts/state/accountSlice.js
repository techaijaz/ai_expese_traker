import { createSlice } from '@reduxjs/toolkit';

const accountsSlice = createSlice({
  name: 'accounts',
  initialState: {
    accounts: [],
  },
  reducers: {
    getAccounts: (state, action) => {
      state.accounts = action.payload;
    },
    setAccounts: (state, action) => {
      state.accounts = action.payload;
    },
    addAccount: (state, action) => {
      // If the new account is default, clear default from others
      if (Number(action.payload.isDefault) === 1) {
        state.accounts.forEach(a => { a.isDefault = 0; });
      }
      state.accounts.unshift(action.payload);
    },
    updateAccount: (state, action) => {
      const updated = action.payload;
      // If updated account is now default, clear default from all others
      if (Number(updated.isDefault) === 1) {
        state.accounts.forEach(a => { a.isDefault = 0; });
      }
      const index = state.accounts.findIndex(a => a.id === updated.id);
      if (index !== -1) {
        state.accounts[index] = { ...state.accounts[index], ...updated };
      }
    },
    removeAccount: (state, action) => {
      // action.payload = account id
      state.accounts = state.accounts.filter(a => a.id !== action.payload);
    },
  },
});

export const { getAccounts, setAccounts, addAccount, updateAccount, removeAccount } =
  accountsSlice.actions;
export default accountsSlice.reducer;
