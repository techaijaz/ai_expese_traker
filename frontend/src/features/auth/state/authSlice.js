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
    // country and time zone live on the user, not in settings
    updateRegion: (state, action) => {
      if (state.user) {
        state.user.country = action.payload.country ?? state.user.country;
        state.user.timezone = action.payload.timezone ?? state.user.timezone;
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

export const { setAuthUser, logout, updateAvatar, updateSettings, updateRegion, setOnboardingDone, updateHasPassword, updateVerified } = authSlice.actions;
export default authSlice.reducer;
