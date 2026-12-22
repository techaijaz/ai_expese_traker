import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useLogout from '@/hooks/useLogout';
import { unlock } from './appLock';

/** Shown instead of the whole app while the lock is on. Nothing behind it is loaded. */
export default function LockScreen({ onUnlocked }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const asking = useRef(false);
  const signOut = useLogout();

  const ask = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    setBusy(true);
    setError('');
    try {
      await unlock();
      onUnlocked();
    } catch (err) {
      // the person closing the phone's sheet is not an error worth shouting about
      const cancelled = err?.name === 'NotAllowedError' || err?.name === 'AbortError';
      setError(cancelled ? 'Unlock was cancelled. Tap Unlock to try again.' : err?.response?.data?.message || 'Could not unlock. Please try again.');
    } finally {
      asking.current = false;
      setBusy(false);
    }
  }, [onUnlocked]);

  // open the phone's sheet by itself, now and whenever the person comes back to the app
  useEffect(() => {
    if (document.visibilityState === 'visible') ask();
    const back = () => document.visibilityState === 'visible' && ask();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [ask]);

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-accent text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.35)]">
        <Lock className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="font-headline text-xl font-semibold text-text">Capistat is locked</h1>
      <p className="max-w-xs text-sm text-text3">Unlock to see your money.</p>
      {error && (
        <p role="alert" className="max-w-xs text-sm text-red">
          {error}
        </p>
      )}
      <Button className="mt-2 min-w-[140px] rounded-[999px]" disabled={busy} onClick={ask}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Waiting" /> : 'Unlock'}
      </Button>
      <button type="button" className="text-sm text-text3 underline" onClick={signOut}>
        Sign out instead
      </button>
    </main>
  );
}
