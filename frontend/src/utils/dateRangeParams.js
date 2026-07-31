/**
 * Calendar-day params for API filters without UTC day-shift.
 * react-day-picker gives local midnights; toISOString() moves IST dates
 * to the previous UTC day and leaves dateTo at 00:00:00, so a single-day
 * (or inclusive end date) drops almost all that day's DATETIME rows.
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

/** Local calendar day start (no Z — wall-clock local) */
export function toLocalDateStartParam(date) {
  const p = parts(date);
  if (!p) return undefined;
  return `${p.y}-${p.m}-${p.day}T00:00:00`;
}

/** Local calendar day end inclusive */
export function toLocalDateEndParam(date) {
  const p = parts(date);
  if (!p) return undefined;
  return `${p.y}-${p.m}-${p.day}T23:59:59`;
}

/** Date-only YYYY-MM-DD for APIs that expand with startOf/endOf day */
export function toLocalDateOnlyParam(date) {
  const p = parts(date);
  if (!p) return undefined;
  return `${p.y}-${p.m}-${p.day}`;
}
