import { WifiOff, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { Button } from '@/components/ui/button';

export default function OfflineBanner() {
  const { isOffline } = useOnlineStatus();

  const handleRetry = () => {
    if (navigator.onLine) {
      window.location.reload();
      return;
    }
    toast.error('Still no internet connection. Please check your network.');
  };

  if (!isOffline) return null;

  return (
    <>
      <div className="fixed top-0 left-0 right-0 z-[100] flex items-center justify-center gap-3 bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black shadow-md">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>No internet connection. Some features may not work.</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRetry}
          className="h-7 border-black/20 bg-black/10 px-3 text-xs font-bold text-black hover:bg-black/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
      <div className="h-11 shrink-0" aria-hidden="true" />
    </>
  );
}
