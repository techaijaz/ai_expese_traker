// After a new deploy an open tab can ask for files that no longer exist. A reload fetches the new ones.
// Once per 30 s, so a real outage cannot turn into a reload loop.
const KEY = 'chunkReloadAt';

export function reloadOnce(now = Date.now()) {
  const last = Number(sessionStorage.getItem(KEY) || 0);
  if (now - last < 30000) return false;
  sessionStorage.setItem(KEY, String(now));
  window.location.reload();
  return true;
}
