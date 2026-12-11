import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchNotifications, markAsRead, markAllAsRead } from '@/features/notifications/state/notificationSlice';
import { Bell, Check, Trash2, Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import dayjs from 'dayjs';
import SmsCard from '@/features/notifications/components/SmsCard';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const NotificationDropdown = () => {
  const dispatch = useDispatch();
  const { notifications, unreadCount, loading } = useSelector((state) => state.notifications);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // No live push: load on mount and whenever the user comes back to the tab.
  useEffect(() => {
    const load = () => dispatch(fetchNotifications());
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [dispatch]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) && !event.target.closest?.('[data-radix-popper-content-wrapper]')) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = (id, event) => {
    event.stopPropagation();
    dispatch(markAsRead(id));
  };

  const handleMarkAllAsRead = (event) => {
    event.stopPropagation();
    dispatch(markAllAsRead());
  };

  const getIcon = (type) => {
    switch (type) {
      case 'WARNING': return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'SUCCESS': return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'ERROR': return <XCircle className="h-5 w-5 text-red-500" />;
      case 'ACTION': return <Info className="h-5 w-5 text-purple-500" />;
      case 'INFO':
      default: return <Info className="h-5 w-5 text-blue-500" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        className="relative p-2 text-gray-500 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500 rounded-full hover:bg-gray-100 transition-colors"
        onClick={() => {
          if (!isOpen) dispatch(fetchNotifications()); // an SMS may have arrived since the page loaded
          setIsOpen(!isOpen);
        }}
        aria-label="Notifications"
      >
        <Bell className="h-6 w-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-[var(--bg2)]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[var(--border2)] bg-[var(--bg2)] shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border2)] px-4 py-3">
            <h3 className="text-sm font-semibold text-[var(--text)]">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                className="text-xs text-primary-600 hover:text-primary-800 font-medium transition-colors"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-[70vh] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-500 flex justify-center items-center">
                 <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600"></div>
                 <span className="ml-2">Loading...</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-500">
                <Bell className="h-8 w-8 mx-auto text-gray-300 mb-2" />
                No new notifications
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border2)]">
                {notifications.map((notification) => {
                  return (
                  <li 
                    key={notification.publicId} 
                    className="relative flex items-start space-x-4 px-4 py-4"
                    onClick={() => !notification.isRead && handleMarkAsRead(notification.publicId, { stopPropagation: () => {} })}
                  >
                    {notification.sms ? (
                      <SmsCard notification={notification} />
                    ) : (
                      <>
                        <div className="flex-shrink-0 mt-1">
                          {getIcon(notification.type)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-medium ${!notification.isRead ? 'text-[var(--text)]' : 'text-[var(--text2)]'}`}>
                            {notification.title}
                          </p>
                          {notification.type !== 'ACTION' && (
                            <p className="mt-1 text-xs text-[var(--text2)] line-clamp-2">{notification.message}</p>
                          )}
                          <p className="mt-1 text-xs text-[var(--text3)]">{dayjs(notification.createdAt).fromNow()}</p>
                        </div>
                      </>
                    )}
                    {!notification.isRead && notification.type !== 'ACTION' && (
                      <div className="flex-shrink-0">
                        <button
                          onClick={(e) => handleMarkAsRead(notification.publicId, e)}
                          className="rounded-full p-1 text-primary-600 hover:bg-primary-50 transition-colors"
                          title="Mark as read"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </li>
                )})}
              </ul>
            )}
          </div>
          <div className="border-t border-[var(--border2)] p-2">
            <button
              onClick={() => setIsOpen(false)}
              className="block w-full text-center text-xs text-gray-500 hover:text-gray-700 py-1"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;
