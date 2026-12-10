import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { DATA_CHANGED } from '@/hooks/useDataChanged';

export function useAppResume() {
  const user = useSelector((state) => state.auth.user);

  useEffect(() => {
    if (!user?.id) return;

    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      window.dispatchEvent(new Event(DATA_CHANGED));
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [user?.id]);
}
