import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { setAuthUser } from '@/features/auth/state/authSlice';
import { setInMemoryToken } from '@/utils/axiosInstance';
import { deviceCanLock, getStatus, setIdle, turnOff, turnOn } from '@/features/appLock/appLock';
import { cn } from '@/utils/utils';
import { SettingsCard, SettingRow, Segmented } from './SettingsParts';

const WAITS = [[0, 'Right away'], [60, '1 min'], [300, '5 min']];

/** Switches the lock on or off for this browser only. The server keeps the real lock; see AppLockGate. */
export default function AppLockCard({ className }) {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const [canLock, setCanLock] = useState(null); // null = still asking the browser
  const [lock, setLock] = useState(null); // { enabled, idleSeconds }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    deviceCanLock().then((ok) => live && setCanLock(ok));
    getStatus()
      .then((s) => live && setLock(s || { enabled: false, idleSeconds: 0 }))
      .catch(() => live && setLock({ enabled: false, idleSeconds: 0 }));
    return () => {
      live = false;
    };
  }, []);

  if (canLock === null || lock === null) return null;

  // The old access token and the saved refresh token would work without the lock, so both are swapped out.
  const adopt = (accessToken) => {
    setInMemoryToken(accessToken);
    dispatch(setAuthUser({ ...user, accessToken, refreshToken: undefined }));
  };

  const toggle = async () => {
    setBusy(true);
    try {
      if (lock.enabled) {
        adopt(await turnOff());
        setLock({ enabled: false, idleSeconds: 0 });
        toast.success('App lock is off for this device.');
      } else {
        adopt(await turnOn(lock.idleSeconds));
        setLock({ enabled: true, idleSeconds: lock.idleSeconds });
        toast.success('App lock is on for this device.');
      }
    } catch (err) {
      const cancelled = err?.name === 'NotAllowedError' || err?.name === 'AbortError';
      toast.error(cancelled ? 'Cancelled. The app lock was not changed.' : err?.response?.data?.message || 'Could not change the app lock.');
    } finally {
      setBusy(false);
    }
  };

  const choose = async (idleSeconds) => {
    if (!lock.enabled) return setLock({ ...lock, idleSeconds });
    if (busy) return;
    setBusy(true);
    try {
      await setIdle(idleSeconds);
      setLock({ ...lock, idleSeconds });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save that.');
    } finally {
      setBusy(false);
    }
  };

  const unsupported = !canLock && !lock.enabled;

  return (
    <SettingsCard title="App lock" className={className}>
      <SettingRow label="Ask to unlock this device" hint="Fingerprint, face, or your phone's PIN / pattern. Only for this device.">
        <button
          type="button"
          role="switch"
          aria-checked={lock.enabled}
          aria-label="Ask to unlock this device"
          disabled={busy || unsupported}
          onClick={toggle}
          className={cn(
            'relative h-[26px] w-11 shrink-0 rounded-[999px] transition-colors disabled:opacity-50',
            lock.enabled ? 'bg-accent' : 'bg-bg4',
          )}
        >
          <span className={cn('absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all', lock.enabled ? 'left-[21px]' : 'left-[3px]')} />
        </button>
      </SettingRow>
      {!unsupported && (
        <SettingRow label="Lock after" hint="How long the app can stay in the background">
          <Segmented value={lock.idleSeconds} options={WAITS} onChange={choose} />
        </SettingRow>
      )}
      {unsupported && (
        <p role="note" className="rounded-xl bg-bg3 px-3 py-2.5 text-xs text-text3">
          This device has no screen lock set up. Set a PIN, pattern or fingerprint in the device settings first, then come back.
        </p>
      )}
    </SettingsCard>
  );
}
