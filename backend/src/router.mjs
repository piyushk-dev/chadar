// HTTP routes. Used by the Lambda handler and by the local dev server.
import { Chadar } from './chadar.mjs';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-liaison-key', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const json = (status, body) => ({ status, body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...CORS } });

function parseBody(raw, contentType = '') {
  if (!raw) return {};
  if (contentType.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  try { return JSON.parse(raw); } catch { return {}; }
}

const xml = (s) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

export function makeRouter(ctx) {
  const app = new Chadar(ctx);
  const liaisonKey = process.env.LIAISON_KEY || 'liaison-demo';

  return async function route({ method, path, query = {}, rawBody = '', headers = {} }) {
    const ct = headers['content-type'] || headers['Content-Type'] || '';
    const body = parseBody(rawBody, ct);
    const p = path.replace(/^\/api/, '') || '/';
    let m;
    if (method === 'OPTIONS') return { status: 204, body: '', headers: CORS };

    if (method === 'GET' && p === '/health') return json(200, { ok: true, service: 'chadar' });
    if (method === 'GET' && p === '/state') return json(200, await app.state());

    // App and phone simulator. Same command text as an SMS.
    if (method === 'POST' && p === '/message') {
      if (!body.from || !body.text) return json(400, { error: 'from and text are required' });
      const r = await app.handleMessage({ from: body.from, text: body.text, channel: body.channel || 'app', reqId: body.reqId || null, writtenAt: body.writtenAt || null });
      return json(200, r);
    }

    // SMS gateway webhook. Accepts JSON {from,text}, or Twilio / Exotel form posts.
    if (method === 'POST' && p === '/sms') {
      const from = body.from || body.From || body.CallFrom;
      const text = body.text || body.Body || body.body;
      if (!from || !text) return json(400, { error: 'from and text are required' });
      const r = await app.handleMessage({ from, text, channel: 'sms' });
      if (body.Body) {
        return { status: 200, headers: { 'content-type': 'text/xml' }, body: `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${xml(r.reply || '')}</Message></Response>` };
      }
      return json(200, r);
    }

    if (method === 'POST' && p === '/missed-call') {
      const from = body.from || body.CallFrom || body.From;
      if (!from) return json(400, { error: 'from is required' });
      return json(200, await app.missedCall(from));
    }

    if (method === 'GET' && p === '/outbox') {
      if (!query.phone) return json(400, { error: 'phone is required' });
      return json(200, { messages: await app.outbox(query.phone, Number(query.since || 0)) });
    }

    if (method === 'GET' && p === '/stock') {
      const r = await app.stockFind(query.from || 'web', (query.item || 'LPG').toUpperCase(), (query.area || 'LEH').toUpperCase());
      return json(200, r);
    }

    if (method === 'POST' && (m = p.match(/^\/cases\/([A-Z0-9-]+)\/(assign|forward|close)$/))) {
      const r = await app.caseAction(m[1], m[2], body);
      return json(r.error ? 404 : 200, r);
    }

    if (method === 'POST' && (m = p.match(/^\/incidents\/([A-Z]+#[A-Z]+|[A-Z]+%23[A-Z]+)\/(fixed)$/))) {
      const r = await app.incidentAction(decodeURIComponent(m[1]), m[2]);
      return json(r.error ? 404 : 200, r);
    }

    if (method === 'POST' && p === '/alerts') {
      if (!body.area || !body.text) return json(400, { error: 'area and text are required' });
      return json(200, await app.alert(String(body.area).toUpperCase(), String(body.text).slice(0, 140)));
    }

    if (p.startsWith('/liaison')) {
      const key = headers['x-liaison-key'] || query.key;
      if (key !== liaisonKey) return json(403, { error: 'Liaison key needed.' });
      if (method === 'GET' && p === '/liaison') return json(200, { cases: await app.liaisonView() });
      if (method === 'POST' && (m = p.match(/^\/liaison\/([A-Z0-9-]+)\/(ack|accept|airborne|picked|handed|weather)$/))) {
        const r = await app.caseAction(m[1], m[2] === 'ack' ? 'accept' : m[2], body);
        return json(r.error ? 400 : 200, r.error ? { error: r.error } : { ok: true });
      }
    }

    if (method === 'POST' && p === '/demo/reset') return json(200, await app.reset());

    return json(404, { error: `No route ${method} ${p}` });
  };
}
