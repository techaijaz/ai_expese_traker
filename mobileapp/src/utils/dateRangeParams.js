/**
 * Local calendar-day params (avoid toISOString UTC day-shift).
 */

function pad(n) {
  return String(n).padStart(2, '0');
}

function parts(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return {
    y: d.getFullYear(),
    m: pad(d.getMonth() + 1),
    day: pad(d.getDate()),
  };
}

export function toLocalDateStartParam(date) {
  const p = parts(date);
  if (!p) return undefined;
  return `${p.y}-${p.m}-${p.day}T00:00:00`;
}

export function toLocalDateEndParam(date) {
  const p = parts(date);
  if (!p) return undefined;
  return `${p.y}-${p.m}-${p.day}T23:59:59`;
}

export function toLocalDateOnlyParam(date) {
  const p = parts(date);
  if (!p) return undefined;
  return `${p.y}-${p.m}-${p.day}`;
}
