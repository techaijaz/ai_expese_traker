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
      let updated = action.payload;
      // Legacy callers: { id, updatedAccount }
      if (updated?.updatedAccount) {
        updated = {
          publicId: updated.id,
          id: updated.id,
          ...updated.updatedAccount,
        };
      }
      if (!updated) return;

      // If updated account is now default, clear default from all others
      if (Number(updated.isDefault) === 1) {
        state.accounts.forEach((a) => {
          a.isDefault = 0;
        });
      }
      const key = updated.publicId || updated.id;
      if (!key) return;
      const index = state.accounts.findIndex(
        (a) => (a.publicId || a.id) === key,
      );
      if (index !== -1) {
        state.accounts[index] = { ...state.accounts[index], ...updated };
      }
    },
    removeAccount: (state, action) => {
      // action.payload = account publicId or id
      const key = action.payload;
      state.accounts = state.accounts.filter(
        (a) => (a.publicId || a.id) !== key,
      );
    },
  },
});

export const { getAccounts, setAccounts, addAccount, updateAccount, removeAccount } =
  accountsSlice.actions;
export default accountsSlice.reducer;
