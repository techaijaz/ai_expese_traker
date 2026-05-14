import { createSlice } from '@reduxjs/toolkit';

export const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
  },
  reducers: {
    setAuthUser: (state, action) => {
      state.user = action.payload;
    },
    logout: (state) => {
      state.user = null;
    },
    updateAvatar: (state, action) => {
      if (state.user) {
        state.user.avatar = action.payload;
      }
    },
    updateSettings: (state, action) => {
      if (state.user) {
        state.user.settings = {
          ...(state.user.settings || {}),
          ...action.payload,
        };
      }
    },
    updatePlan: (state, action) => {
      if (state.user) {
        state.user.plan = action.payload.plan;
        state.user.subscriptionPeriod = action.payload.subscriptionPeriod;
        state.user.subscriptionStart = action.payload.subscriptionStart;
        state.user.subscriptionEnd = action.payload.subscriptionEnd;
      }
    },
    setOnboardingDone: (state, action) => {
      if (state.user) {
        state.user.onboardingDone = action.payload;
      }
    },
    updateHasPassword: (state, action) => {
      if (state.user) {
        state.user.hasPassword = action.payload;
      }
    },
    updateVerified: (state, action) => {
      if (state.user) {
        state.user.isVerified = action.payload;
      }
    },
  },
});

export const { setAuthUser, logout, updateAvatar, updateSettings, setOnboardingDone, updatePlan, updateHasPassword, updateVerified } = authSlice.actions;
export default authSlice.reducer;
