const cfg = window.CHADAR || {};
export const API = (cfg.api || '/api').replace(/\/$/, '');
export const MAP_KEY = cfg.mapKey || '';
export const REGION = cfg.region || 'ap-south-1';
export const SMS_NUMBER = cfg.smsNumber || '+91 90000 12345';

export async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

export const clock = (ms) =>
  new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });

export function ago(ms, now = Date.now()) {
  const m = Math.max(0, Math.round((now - ms) / 60e3));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}
