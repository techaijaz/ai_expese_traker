import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchNotifications, markAsRead, markAllAsRead, approveSmsTransaction, rejectSmsTransaction, addLiveNotification } from '@/features/notifications/state/notificationSlice';
import { Bell, Check, Trash2, Info, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { initSocket, disconnectSocket } from '@/utils/socket';

dayjs.extend(relativeTime);

const NotificationDropdown = () => {
  const dispatch = useDispatch();
  const { notifications, unreadCount, loading } = useSelector((state) => state.notifications);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const token = useSelector((state) => state.auth.user?.accessToken);

  useEffect(() => {
    dispatch(fetchNotifications());
    
    if (token) {
      const socket = initSocket(token);
      socket.on('new_notification', (data) => {
        dispatch(addLiveNotification(data));
      });

      return () => {
        socket.off('new_notification');
        // We do not disconnect the global socket here if it's used elsewhere, but for simplicity, we can clean up if it's strictly local.
      };
    }
  }, [dispatch, token]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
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

  const handleSmsApprove = (publicId, e) => {
    e.stopPropagation();
    dispatch(approveSmsTransaction({ publicId }));
  };

  const handleSmsReject = (publicId, e) => {
    e.stopPropagation();
    dispatch(rejectSmsTransaction(publicId));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        className="relative p-2 text-gray-500 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500 rounded-full hover:bg-gray-100 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Bell className="h-6 w-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white/80 backdrop-blur-xl shadow-2xl ring-1 ring-black ring-opacity-5 z-50 overflow-hidden border border-gray-100">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 bg-gray-50/50">
            <h3 className="text-sm font-semibold text-gray-900">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                className="text-xs text-primary-600 hover:text-primary-800 font-medium transition-colors"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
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
              <ul className="divide-y divide-gray-100">
                {notifications.map((notification) => {
                  let isSmsAction = notification.type === 'ACTION';
                  let parsedMsg = null;
                  
                  if (isSmsAction) {
                    try {
                      parsedMsg = JSON.parse(notification.message);
                    } catch(e) {}
                  }

                  return (
                  <li 
                    key={notification.publicId} 
                    className={`relative flex items-start space-x-4 px-4 py-4 transition-colors hover:bg-gray-50 ${!notification.isRead ? 'bg-blue-50/30' : ''}`}
                    onClick={() => !notification.isRead && handleMarkAsRead(notification.publicId, { stopPropagation: () => {} })}
                  >
                    <div className="flex-shrink-0 mt-1">
                      {getIcon(notification.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-medium ${!notification.isRead ? 'text-gray-900' : 'text-gray-600'}`}>
                        {notification.title}
                      </p>
                      
                      {isSmsAction && parsedMsg ? (
                        <div className="mt-2 space-y-2">
                          <div className="bg-white rounded border border-gray-100 p-2 text-xs">
                            <p className="font-semibold text-gray-800 flex justify-between">
                              <span>{parsedMsg.merchant}</span>
                              <span className={parsedMsg.type === 'expense' ? 'text-red-500' : 'text-green-500'}>
                                {parsedMsg.type === 'expense' ? '-' : '+'}${parsedMsg.amount}
                              </span>
                            </p>
                            <p className="text-gray-400 mt-1 italic truncate">{parsedMsg.smsContent}</p>
                            {parsedMsg.accountName && (
                              <p className="text-[10px] text-gray-500 mt-1 bg-gray-50 p-1 rounded inline-block">
                                💳 via {parsedMsg.accountName}
                              </p>
                            )}
                          </div>
                          {!notification.isRead && (
                            <div className="flex items-center space-x-2 mt-2">
                              <button
                                onClick={(e) => handleSmsApprove(parsedMsg.pendingSmsId, e)}
                                className="flex-1 bg-primary-600 hover:bg-primary-700 text-white text-xs py-1.5 px-3 rounded-lg transition-colors font-medium"
                              >
                                Accept
                              </button>
                              <button
                                onClick={(e) => handleSmsReject(parsedMsg.pendingSmsId, e)}
                                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs py-1.5 px-3 rounded-lg transition-colors font-medium"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-gray-500 line-clamp-2">
                          {notification.message}
                        </p>
                      )}

                      <p className="mt-1 text-xs text-gray-400">
                        {dayjs(notification.createdAt).fromNow()}
                      </p>
                    </div>
                    {!notification.isRead && !isSmsAction && (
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
          <div className="border-t border-gray-100 bg-gray-50/50 p-2">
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
