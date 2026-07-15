import { useEffect } from 'react';
import { useSelector } from 'react-redux';

export function useAppResume() {
  const user = useSelector((state) => state.auth.user);

  useEffect(() => {
    if (!user?.id) return;

    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      window.dispatchEvent(new CustomEvent('refetch-system-metrics'));
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [user?.id]);
}
