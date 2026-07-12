import { useEffect, useState, useCallback } from 'react';
import { getStoredToken } from '../api/httpClient';
import NotificationService from '../services/NotificationService';
import SmsService from '../services/SmsService';

function findNotificationBySmsId(notifications, pendingSmsId) {
  return notifications.find((n) => {
    if (n.type !== 'ACTION') return false;
    try {
      const msg = JSON.parse(n.message);
      return msg.pendingSmsId === pendingSmsId;
    } catch {
      return false;
    }
  });
}

export default function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await NotificationService.getAll();
      if (res.success) {
        const list = Array.isArray(res.data?.notifications) ? res.data.notifications : [];
        setNotifications(list);
        setUnreadCount(
          typeof res.data?.unreadCount === 'number'
            ? res.data.unreadCount
            : list.filter((n) => !n.isRead).length,
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addLiveNotification = useCallback((data) => {
    if (!data?.publicId) return;
    setNotifications((prev) => {
      if (prev.some((n) => n.publicId === data.publicId)) return prev;
      return [data, ...prev];
    });
    if (!data.isRead) {
      setUnreadCount((c) => c + 1);
    }
  }, []);

  const markRead = async (publicId) => {
    await NotificationService.markRead(publicId);
    setNotifications((prev) =>
      prev.map((n) => (n.publicId === publicId ? { ...n, isRead: true } : n)),
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await NotificationService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const markSmsActionRead = (pendingSmsId) => {
    setNotifications((prev) => {
      const notification = findNotificationBySmsId(prev, pendingSmsId);
      if (notification && !notification.isRead) {
        NotificationService.markRead(notification.publicId).catch(() => {});
        setUnreadCount((c) => Math.max(0, c - 1));
        return prev.map((n) => (n.publicId === notification.publicId ? { ...n, isRead: true } : n));
      }
      return prev;
    });
  };

  const approveSms = async (pendingSmsId, options = {}) => {
    await SmsService.approve(pendingSmsId, options);
    markSmsActionRead(pendingSmsId);
  };

  const rejectSms = async (pendingSmsId) => {
    await SmsService.reject(pendingSmsId);
    markSmsActionRead(pendingSmsId);
  };

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return {
    notifications,
    unreadCount,
    isLoading,
    fetchNotifications,
    addLiveNotification,
    markRead,
    markAllRead,
    approveSms,
    rejectSms,
  };
}

export async function initSocket(onNotification) {
  try {
    const token = await getStoredToken();
    if (!token) return null;
    const { io } = await import('socket.io-client');
    const base = (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.16:8080/api/v1').replace('/api/v1', '');
    const socket = io(base, { auth: { token }, transports: ['websocket'] });
    socket.on('new_notification', (data) => onNotification?.(data));
    return socket;
  } catch {
    return null;
  }
}
