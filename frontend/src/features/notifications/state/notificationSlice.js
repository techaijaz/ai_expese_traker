import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '@/utils/httpMethods';

export const fetchNotifications = createAsyncThunk(
  'notifications/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/notifications');
      return response.data; // { notifications, unreadCount }
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch notifications');
    }
  }
);

export const markAsRead = createAsyncThunk(
  'notifications/markAsRead',
  async (id, { rejectWithValue }) => {
    try {
      await api.patch(`/notifications/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to mark as read');
    }
  }
);

export const markAllAsRead = createAsyncThunk(
  'notifications/markAllAsRead',
  async (_, { rejectWithValue }) => {
    try {
      await api.post('/notifications/mark-all-read');
      return true;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to mark all as read');
    }
  }
);

export const approveSmsTransaction = createAsyncThunk(
  'notifications/approveSms',
  async ({ publicId, accountId, categoryId }, { rejectWithValue }) => {
    try {
      await api.post(`/sms/${publicId}/approve`, { accountId, categoryId });
      return publicId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to approve SMS transaction');
    }
  }
);

export const rejectSmsTransaction = createAsyncThunk(
  'notifications/rejectSms',
  async (publicId, { rejectWithValue }) => {
    try {
      await api.post(`/sms/${publicId}/reject`);
      return publicId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to reject SMS transaction');
    }
  }
);

const initialState = {
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addLiveNotification: (state, action) => {
      state.notifications.unshift(action.payload);
      state.unreadCount += 1;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        state.notifications = action.payload.notifications;
        state.unreadCount = action.payload.unreadCount;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(markAsRead.fulfilled, (state, action) => {
        const id = action.payload;
        const notification = state.notifications.find((n) => n.publicId === id);
        if (notification && !notification.isRead) {
          notification.isRead = true;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(markAllAsRead.fulfilled, (state) => {
        state.notifications.forEach((n) => {
          n.isRead = true;
        });
        state.unreadCount = 0;
      })
      .addCase(approveSmsTransaction.fulfilled, (state, action) => {
        const id = action.payload; // This is the pendingSmsId
        // Find notification that holds this smsId in message JSON
        const notification = state.notifications.find((n) => {
            if (n.type === 'ACTION') {
                try {
                    const msg = JSON.parse(n.message);
                    return msg.pendingSmsId === id;
                } catch(e) { return false; }
            }
            return false;
        });
        if (notification && !notification.isRead) {
            notification.isRead = true;
            state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(rejectSmsTransaction.fulfilled, (state, action) => {
        const id = action.payload;
        const notification = state.notifications.find((n) => {
            if (n.type === 'ACTION') {
                try {
                    const msg = JSON.parse(n.message);
                    return msg.pendingSmsId === id;
                } catch(e) { return false; }
            }
            return false;
        });
        if (notification && !notification.isRead) {
            notification.isRead = true;
            state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      });
  },
});

export const { addLiveNotification } = notificationSlice.actions;
export default notificationSlice.reducer;
