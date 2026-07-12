import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'sms_processed_hashes';
const MAX_STORED = 500;

function buildHash(sender, body, timestamp) {
  return `${sender || ''}|${body || ''}|${timestamp || ''}`;
}

export async function isSmsProcessed(sender, body, timestamp) {
  const hash = buildHash(sender, body, timestamp);
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) && list.includes(hash);
  } catch {
    return false;
  }
}

export async function markSmsProcessed(sender, body, timestamp) {
  const hash = buildHash(sender, body, timestamp);
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? [...list, hash] : [hash];
    const trimmed = next.slice(-MAX_STORED);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}
