import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint, LogOut, TrendingUp } from 'lucide-react';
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
      setError(cancelled ? 'Unlock was cancelled. Tap the fingerprint to try again.' : err?.response?.data?.message || 'Could not unlock. Please try again.');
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
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-background px-6 text-center">
      <div className="absolute top-8 flex items-center gap-2 text-[15px] font-extrabold text-text">
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-accent text-white">
          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        Capistat
      </div>
      <button
        type="button"
        onClick={ask}
        disabled={busy}
        aria-label="Unlock"
        className="relative flex h-[104px] w-[104px] items-center justify-center rounded-[999px] border border-border bg-bg2 text-accent shadow-[0_18px_40px_-22px_rgba(0,0,0,0.45)]"
      >
        {/* while the phone asks for the fingerprint, soft circles spread out and fade: nothing turns */}
        {busy && (
          <>
            <span aria-hidden="true" data-ripple className="lock-ripple" />
            <span aria-hidden="true" data-ripple className="lock-ripple [animation-delay:1.2s]" />
          </>
        )}
        <Fingerprint className="h-11 w-11" aria-hidden="true" />
      </button>
      <h1 className="mt-6 font-headline text-xl font-semibold text-text">Capistat is locked</h1>
      <p className="mt-1.5 max-w-xs text-sm text-text3">
        {busy ? 'Confirm on this device to open Capistat.' : 'Tap the fingerprint to unlock. Your device may ask for a face, PIN or pattern.'}
      </p>
      {error && (
        <p role="alert" className="mt-4 max-w-xs rounded-xl bg-red-bg px-3.5 py-2.5 text-[13px] text-red">
          {error}
        </p>
      )}
      <button type="button" className="absolute bottom-6 flex items-center gap-1.5 p-2 text-[13px] text-text3" onClick={signOut}>
        <LogOut className="h-[15px] w-[15px]" aria-hidden="true" />
        Sign out instead
      </button>
    </main>
  );
}
