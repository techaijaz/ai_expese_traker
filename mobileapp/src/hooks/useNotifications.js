import { useEffect, useState, useCallback } from 'react';
import { getStoredToken } from '../api/httpClient';
import NotificationService from '../services/NotificationService';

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

  const markRead = async (id) => {
    await NotificationService.markRead(id);
    await fetchNotifications();
  };

  const markAllRead = async () => {
    await NotificationService.markAllRead();
    await fetchNotifications();
  };

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return { notifications, unreadCount, isLoading, fetchNotifications, markRead, markAllRead };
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
