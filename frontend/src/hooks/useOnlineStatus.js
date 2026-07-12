import { useState, useEffect } from 'react';
import {
  NETWORK_ERROR_EVENT,
  NETWORK_RESTORED_EVENT,
  notifyNetworkRestored,
} from '@/utils/networkError';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasNetworkFailure, setHasNetworkFailure] = useState(false);

  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      setHasNetworkFailure(false);
      notifyNetworkRestored();
    };
    const goOffline = () => {
      setIsOnline(false);
      setHasNetworkFailure(true);
    };
    const onNetworkError = () => setHasNetworkFailure(true);
    const onNetworkRestored = () => setHasNetworkFailure(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener(NETWORK_ERROR_EVENT, onNetworkError);
    window.addEventListener(NETWORK_RESTORED_EVENT, onNetworkRestored);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener(NETWORK_ERROR_EVENT, onNetworkError);
      window.removeEventListener(NETWORK_RESTORED_EVENT, onNetworkRestored);
    };
  }, []);

  return {
    isOnline,
    isOffline: !isOnline || hasNetworkFailure,
  };
}
