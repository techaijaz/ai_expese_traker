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

export const removeNotification = createAsyncThunk(
  'notifications/remove',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/notifications/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to remove the notification');
    }
  }
);

// The server decides what may go, so the list is loaded again afterwards.
export const clearReadNotifications = createAsyncThunk(
  'notifications/clearRead',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await api.delete('/notifications/read');
      await dispatch(fetchNotifications());
      return true;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to clear notifications');
    }
  }
);

export const approveSmsTransaction = createAsyncThunk(
  'notifications/approveSms',
  async ({ publicId, categoryId }, { rejectWithValue }) => {
    try {
      await api.post(`/sms/${publicId}/approve`, { categoryId });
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
  reducers: {},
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
      .addCase(removeNotification.fulfilled, (state, action) => {
        const removed = state.notifications.find((n) => n.publicId === action.payload);
        if (removed && !removed.isRead) state.unreadCount = Math.max(0, state.unreadCount - 1);
        state.notifications = state.notifications.filter((n) => n.publicId !== action.payload);
      })
      .addCase(markAllAsRead.fulfilled, (state) => {
        state.notifications.forEach((n) => {
          n.isRead = true;
        });
        state.unreadCount = 0;
      });
  },
});

export default notificationSlice.reducer;
