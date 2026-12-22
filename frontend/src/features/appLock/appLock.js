import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import api from '@/utils/httpMethods';
import { currentAccessToken } from '@/utils/axiosInstance';

// The page asks first and the server decides: this only remembers that a lock exists, to skip a blank flash on open.
export const LOCK_EVENT = 'app-locked';
const FLAG = 'appLock';
const IDLE = 'appLockIdle';

export const lockFlag = {
  get: () => localStorage.getItem(FLAG) === '1',
  idle: () => Number(localStorage.getItem(IDLE)) || 0,
  set: (idleSeconds) => {
    localStorage.setItem(FLAG, '1');
    if (idleSeconds !== undefined) localStorage.setItem(IDLE, String(idleSeconds));
  },
  clear: () => {
    localStorage.removeItem(FLAG);
    localStorage.removeItem(IDLE);
  },
};

/** True when this browser can ask for the phone's own fingerprint, face, PIN or pattern. */
export const deviceCanLock = async () => {
  try {
    return Boolean(window.PublicKeyCredential && (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()));
  } catch {
    return false;
  }
};

export const getStatus = async () => (await api.get('/device-lock')).data;

/** Sets the lock up. Resolves with the new access token that names the lock. */
export async function turnOn(idleSeconds) {
  const options = (await api.post('/device-lock/register/options')).data;
  const answer = await startRegistration({ optionsJSON: options });
  const done = await api.post('/device-lock/register/verify', { response: answer, idleSeconds });
  lockFlag.set(idleSeconds);
  return done.data.accessToken;
}

/** Asks for the fingerprint, face or PIN, then lets the server unlock. */
export async function unlock() {
  const options = (await api.post('/device-lock/unlock/options')).data;
  const answer = await startAuthentication({ optionsJSON: options });
  await api.post('/device-lock/unlock/verify', { response: answer });
}

// keepalive lets the request finish even when the page is being closed or put away
export const lockNow = () => {
  const token = currentAccessToken();
  return fetch(`${import.meta.env.VITE_API_URL || '/api/v1'}/device-lock/lock`, {
    method: 'POST',
    keepalive: true,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: '{}',
  });
};

/** Resolves with the access token of an ordinary (unlocked, no lock) session. */
export async function turnOff() {
  const done = await api.delete('/device-lock');
  lockFlag.clear();
  return done.data.accessToken;
}

export const setIdle = async (idleSeconds) => {
  await api.put('/device-lock', { idleSeconds });
  lockFlag.set(idleSeconds);
};
