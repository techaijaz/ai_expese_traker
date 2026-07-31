import { createSlice } from '@reduxjs/toolkit';
import dayjs from 'dayjs';

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: {
    dateRange: {
      // Local calendar bounds — avoid UTC day-shift from toISOString()
      from: dayjs().startOf('month').format('YYYY-MM-DDTHH:mm:ss'),
      to: dayjs().endOf('month').format('YYYY-MM-DDTHH:mm:ss'),
    },
  },
  reducers: {
    setDateRange: (state, action) => {
      state.dateRange = {
        from: action.payload.from || null,
        to: action.payload.to || null,
      };
    },
  },
});

export const { setDateRange } = dashboardSlice.actions;
export default dashboardSlice.reducer;
