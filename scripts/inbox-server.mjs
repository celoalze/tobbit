/**
 * Local inbox BFF — mesma lógica de api/inbox.ts, sem precisar de `vercel login`.
 * Uso: node scripts/inbox-server.mjs  (ou npm run dev:inbox-local)
 * Serve POST http://localhost:3000/api/inbox
 *
 * Requer Node 22+ (usa type-stripping nativo para importar o .ts direto).
 */
import http from 'node:http';
import handler from '../api/inbox.ts';

const PORT = Number(process.env.INBOX_PORT || 3000);

function makeRes(nodeRes) {
  let statusCode = 200;
  const headers = {};
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader(name, value) {
      headers[name] = value;
    },
    json(obj) {
      const body = JSON.stringify(obj);
      nodeRes.writeHead(statusCode, { 'Content-Type': 'application/json', ...headers });
      nodeRes.end(body);
    },
  };
}

const server = http.createServer((nodeReq, nodeRes) => {
  const url = new URL(nodeReq.url || '/', 'http://localhost');
  if (url.pathname !== '/api/inbox') {
    nodeRes.writeHead(404, { 'Content-Type': 'application/json' });
    nodeRes.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  let raw = '';
  nodeReq.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 256 * 1024) nodeReq.destroy();
  });
  nodeReq.on('end', () => {
    let body;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      body = {};
    }
    const req = { method: nodeReq.method, headers: nodeReq.headers, body };
    Promise.resolve(handler(req, makeRes(nodeRes))).catch((err) => {
      console.error('[inbox-server] handler error:', err);
      if (!nodeRes.writableEnded) {
        nodeRes.writeHead(500, { 'Content-Type': 'application/json' });
        nodeRes.end(JSON.stringify({ error: 'Internal error' }));
      }
    });
  });
});

server.listen(PORT, () => {
  console.log(`[inbox-server] listening on http://localhost:${PORT}/api/inbox`);
});
