import { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchNotifications, markAsRead, markAllAsRead, removeNotification, clearReadNotifications, dismissActionError } from '@/features/notifications/state/notificationSlice';
import { Bell, X, Check, Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import dayjs from 'dayjs';
import SmsCard from '@/features/notifications/components/SmsCard';
import { Button } from '@/components/ui/button';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

// An SMS the user has not answered yet is never removed
const isWaiting = (notification) => notification.sms?.status === 'PENDING';

const NotificationDropdown = () => {
  const dispatch = useDispatch();
  const { notifications, unreadCount, loading, error, actionError, busy } = useSelector((state) => state.notifications);
  const canClear = notifications.some((n) => n.isRead && !isWaiting(n));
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
    const handleEscape = (event) => event.key === 'Escape' && setIsOpen(false);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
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
    <div className="sm:relative" ref={dropdownRef}>
      <button 
        className="relative rounded-full p-2 text-text3 transition-colors hover:bg-bg3 hover:text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        onClick={() => {
          if (!isOpen) dispatch(fetchNotifications()); // an SMS may have arrived since the page loaded
          setIsOpen(!isOpen);
        }}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell className="h-6 w-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-[var(--bg2)]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-3 right-3 top-16 z-50 overflow-hidden rounded-2xl border border-[var(--border2)] bg-[var(--bg2)] shadow-2xl sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          <div className="border-b border-[var(--border2)] px-4 py-3">
            <h3 className="text-sm font-semibold text-[var(--text)]">Notifications</h3>
            {(unreadCount > 0 || canClear) && (
              <div className="mt-2 flex gap-2">
                {unreadCount > 0 && (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={handleMarkAllAsRead}>Mark all as read</Button>
                )}
                {canClear && (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => dispatch(clearReadNotifications())}>Clear read</Button>
                )}
              </div>
            )}
          </div>

          {actionError && (
            <div role="alert" className="flex items-start justify-between gap-2 bg-red-bg px-4 py-2 text-xs text-red">
              <span>{actionError}</span>
              <button type="button" className="font-semibold underline" onClick={() => dispatch(dismissActionError())}>Dismiss</button>
            </div>
          )}

          <div className="max-h-[70vh] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="flex items-center justify-center p-6 text-center text-sm text-text3">
                 <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-accent"></div>
                 <span className="ml-2">Loading...</span>
              </div>
            ) : error && notifications.length === 0 ? (
              <div role="alert" className="p-6 text-center text-sm text-text3">
                <p className="font-semibold text-text">Could not load notifications</p>
                <p className="mb-3 text-xs">{error}</p>
                <Button variant="secondary" size="sm" onClick={() => dispatch(fetchNotifications())}>Try again</Button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-text3">
                <Bell className="h-8 w-8 mx-auto text-text3 mb-2" />
                <p className="font-semibold text-text">You’re all caught up</p>
                <p className="text-xs">New alerts will show here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border2)]">
                {notifications.map((notification) => {
                  return (
                  <li 
                    key={notification.publicId} 
                    className={`relative flex items-start gap-3 px-4 py-4 ${notification.isRead ? '' : 'bg-bg3'}`}
                    onClick={() => !notification.isRead && !notification.sms && handleMarkAsRead(notification.publicId, { stopPropagation: () => {} })}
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
                    <div className="flex flex-shrink-0 items-center gap-1">
                      {!notification.isRead && notification.type !== 'ACTION' && (
                        <button
                          onClick={(e) => handleMarkAsRead(notification.publicId, e)}
                          className="rounded-full p-1 text-accent hover:bg-bg4 transition-colors disabled:opacity-50"
                          disabled={busy}
                          title="Mark as read"
                          aria-label={`Mark ${notification.title} as read`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      {!isWaiting(notification) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch(removeNotification(notification.publicId));
                          }}
                          className="rounded-full p-1 text-text3 hover:bg-bg4 hover:text-text transition-colors disabled:opacity-50"
                          disabled={busy}
                          aria-label={`Remove ${notification.title}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                )})}
              </ul>
            )}
          </div>
          <div className="border-t border-[var(--border2)] p-2">
            <button
              onClick={() => setIsOpen(false)}
              className="block w-full py-1 text-center text-xs text-text3 hover:text-text"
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
