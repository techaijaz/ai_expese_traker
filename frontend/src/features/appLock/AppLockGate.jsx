import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import LockScreen from './LockScreen';
import { LOCK_EVENT, getStatus, lockFlag, lockNow } from './appLock';

const HEARTBEAT_MS = 40000;

/**
 * Keeps the app from drawing, or asking the server for, anything while it is locked.
 * The server is the real lock: a request from a locked browser is refused with 423, which also brings this screen up.
 */
export default function AppLockGate({ children }) {
  const signedIn = useSelector((s) => Boolean(s.auth?.user));
  const [state, setState] = useState(() => (lockFlag.get() ? 'checking' : 'open')); // checking | open | locked
  const hiddenAt = useRef(null);

  useEffect(() => {
    if (!signedIn || state !== 'checking') return;
    getStatus()
      .then((status) => {
        if (!status?.enabled) lockFlag.clear();
        if (status?.enabled) lockFlag.set(status.idleSeconds);
        setState(status?.enabled && status.locked ? 'locked' : 'open');
      })
      .catch(() => setState('open')); // the server still refuses a locked browser
  }, [signedIn, state]);

  // while the app is open and in view, tell the server so: it locks an unused app after its window
  useEffect(() => {
    if (!signedIn || state !== 'open' || !lockFlag.get()) return undefined;
    const beat = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      getStatus()
        .then((status) => status?.enabled && status.locked && setState('locked'))
        .catch(() => {});
    }, HEARTBEAT_MS);
    return () => clearInterval(beat);
  }, [signedIn, state]);

  // a refused request means the server thinks the app is locked
  useEffect(() => {
    const locked = () => {
      lockFlag.set();
      setState('locked');
    };
    window.addEventListener(LOCK_EVENT, locked);
    return () => window.removeEventListener(LOCK_EVENT, locked);
  }, []);

  // leaving the app locks it, after the time the person chose
  useEffect(() => {
    const lock = () => {
      lockNow().catch(() => {});
      setState('locked');
    };
    const onVisibility = () => {
      if (!signedIn || !lockFlag.get() || state !== 'open') return;
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
        if (lockFlag.idle() === 0) lock();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current >= lockFlag.idle() * 1000) {
        lock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [signedIn, state]);

  const unlocked = useCallback(() => window.location.reload(), []);

  if (!signedIn || state === 'open') return children;
  if (state === 'locked') return <LockScreen onUnlocked={unlocked} />;
  return null;
}
