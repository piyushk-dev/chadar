// How the app sends a request on each network tier.
// Tier 1 (4G): normal API call. Tier 2 (2G): the same call, text only, kept
// under 2 KB. Tier 3 (SMS only): the command goes as one SMS with the request
// ID and the time it was written. Tier 6 (no signal): saved in a queue on the
// phone and sent when signal comes back, SOS first.
import { api, SMS_NUMBER } from './api.js';

export const TIERS = [
  { id: '4g', label: '4G', bars: 4, data: true },
  { id: '2g', label: '2G', bars: 2, data: true },
  { id: 'sms', label: 'SMS only', bars: 1, data: false },
  { id: 'none', label: 'No signal', bars: 0, data: false },
];

const QKEY = 'chadar.queue';
const SYNCKEY = 'chadar.smsSent';
const LOOKUP_TTL = 30 * 60e3;

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b % 32]).join('');

export function hhmmIST(ms) {
  const d = new Date(ms + 5.5 * 3600e3);
  return `${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const queue = () => load(QKEY);
export const clearAll = () => { save(QKEY, []); save(SYNCKEY, []); };

export function smsText(req) {
  return `${req.text} #${req.id} @${hhmmIST(req.writtenAt)}`;
}

// Send one request on the given tier. Returns what happened.
export async function send(req, tier, phone) {
  if (tier === 'none') {
    const q = queue();
    if (!q.find((x) => x.id === req.id)) q.push(req);
    save(QKEY, q);
    return { via: 'queue', queued: q.length };
  }
  if (tier === 'sms') {
    const text = smsText(req);
    // In the demo the SMS goes through the simulated carrier to the SMS webhook.
    const r = await api('/sms', { method: 'POST', body: { from: phone, text } });
    if (req.kind === 'sos') {
      const s = load(SYNCKEY);
      s.push(req);
      save(SYNCKEY, s);
    }
    return { via: 'sms', chars: text.length, smsText: text, to: SMS_NUMBER, ...r };
  }
  const body = { from: phone, text: req.text, reqId: req.id, writtenAt: req.writtenAt, channel: tier === '2g' ? 'app (2G)' : 'app' };
  const bytes = new Blob([JSON.stringify(body)]).size;
  const r = await api('/message', { method: 'POST', body });
  return { via: tier, bytes, ...r };
}

// Called when the network changes. Sends the queue in priority order.
export async function flush(tier, phone, onEach) {
  if (tier === 'none') return;
  const now = Date.now();
  const rank = { sos: 0, report: 1, lookup: 2 };
  const q = queue()
    .filter((x) => x.kind === 'sos' || now - x.writtenAt < LOOKUP_TTL)
    .sort((a, b) => rank[a.kind] - rank[b.kind] || a.writtenAt - b.writtenAt);
  save(QKEY, []);
  for (const req of q) {
    try {
      const r = await send(req, tier, phone);
      onEach?.(req, r);
    } catch {
      const left = queue();
      left.push(req);
      save(QKEY, left);
    }
  }
  // SOS sent earlier by SMS: confirm over data with the same ID. The server
  // already has it, so this never creates a second case.
  if (tier === '4g' || tier === '2g') {
    const s = load(SYNCKEY);
    save(SYNCKEY, []);
    for (const req of s) {
      try {
        const r = await send(req, tier, phone);
        onEach?.(req, { ...r, sync: true });
      } catch { /* try again next time */ }
    }
  }
}
