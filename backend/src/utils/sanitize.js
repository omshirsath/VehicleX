export function hasDangerousKeys(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousKeys(item, depth + 1));
  }
  if (typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor') {
        return true;
      }
      if (hasDangerousKeys(val, depth + 1)) return true;
    }
  }
  return false;
}

export function normalizeMobile(mobile) {
  return String(mobile || '').replace(/\s+/g, '').trim();
}

export function normalizePlate(plate) {
  return String(plate || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

export function compactPlate(plate) {
  return String(plate || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function initialsFromName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  return parts.map((p) => p[0].toUpperCase()).join('') || 'US';
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}
