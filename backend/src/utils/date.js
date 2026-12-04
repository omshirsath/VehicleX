const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_INDEX = Object.fromEntries(MONTHS.map((m, i) => [m, i]));

export function formatIstDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(date);
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const month = parts.find((p) => p.type === 'month')?.value || 'Jan';
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  return `${day} ${month} ${year}`;
}

export function formatIstTime(date = new Date()) {
  return (
    new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
      .format(date)
      .toUpperCase() + ' IST'
  );
}

export function formatIstDateTime(date = new Date()) {
  return `${formatIstDate(date)}, ${formatIstTime(date)}`;
}

export function formatIsoDateIst(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function parseDisplayDatePrefix(timestamp) {
  if (!timestamp || typeof timestamp !== 'string') return null;
  const match = timestamp.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (!match) return null;
  const day = Number(match[1]);
  const monthIdx = MONTH_INDEX[match[2]];
  const year = Number(match[3]);
  if (monthIdx === undefined || Number.isNaN(day) || Number.isNaN(year)) return null;
  return new Date(Date.UTC(year, monthIdx, day));
}

export function addDaysFormattedIst(baseDate = new Date(), days = 120) {
  const target = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return formatIstDate(target);
}

export function parseSlotStartUtc(dateStr, slotTimeStr) {
  if (!dateStr || !slotTimeStr) return null;
  const dateMatch = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = String(slotTimeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!dateMatch || !timeMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  let hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const mer = timeMatch[3].toUpperCase();
  if (mer === 'PM' && hour !== 12) hour += 12;
  if (mer === 'AM' && hour === 12) hour = 0;
  // Convert IST wall time to UTC (IST = UTC+05:30)
  const utcMs = Date.UTC(year, month, day, hour, minute, 0) - (5 * 60 + 30) * 60 * 1000;
  return new Date(utcMs);
}

export function daysBetweenDisplayDates(fromTimestamp, toDate = new Date()) {
  const parsed = parseDisplayDatePrefix(fromTimestamp);
  if (!parsed) return 0;
  const todayIso = formatIsoDateIst(toDate);
  const [y, m, d] = todayIso.split('-').map(Number);
  const todayUtc = new Date(Date.UTC(y, m - 1, d));
  return Math.max(0, Math.floor((todayUtc.getTime() - parsed.getTime()) / (24 * 60 * 60 * 1000)));
}
