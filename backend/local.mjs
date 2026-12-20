// Local dev server with an in-memory store. Bedrock is used only if
// CHADAR_AI=1 and AWS credentials are present.
import http from 'node:http';
import { MemoryStore } from './src/store.mjs';
import { makeRouter } from './src/router.mjs';
import { Chadar } from './src/chadar.mjs';

const store = new MemoryStore();
const ai = process.env.CHADAR_AI === '1' ? (await import('./src/ai.mjs')).aiParse : null;
const route = makeRouter({ store, ai, notify: async (n) => console.log('[notify]', n.subject) });
await new Chadar({ store }).reset();

const port = Number(process.env.PORT || 8787);
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let raw = '';
  for await (const chunk of req) raw += chunk;
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type,x-liaison-key');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  try {
    const r = await route({ method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), rawBody: raw, headers: req.headers });
    res.writeHead(r.status, r.headers);
    res.end(r.body);
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end('{"error":"server"}');
  }
}).listen(port, () => console.log(`chadar api on http://localhost:${port}`));
