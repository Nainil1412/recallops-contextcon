import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { Engine, Model } from './engine.mjs';
import { Meko } from './meko.mjs';
import { load, persist } from './store.mjs';
import { tickets } from './fixtures.mjs';
const port = Number(process.env.PORT || 4317);
const live = process.env.RECALLOPS_MODE === 'live';
const state = await load();
let meko;
if (live) {
  meko = new Meko();
  await meko.connect();
}
const engine = new Engine({
  state,
  persist,
  meko,
  model: new Model({ live: false }),
});
const csrf = randomBytes(32).toString('hex');
let busy = false;
const assets = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
};
const json = (res, status, value) => {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(value));
};
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
  );
  const expected = `127.0.0.1:${port}`;
  if (req.headers.host !== expected && req.headers.host !== `localhost:${port}`)
    return json(res, 403, { error: 'Local host required' });
  try {
    const path = new URL(req.url, `http://${expected}`).pathname;
    if (req.method === 'GET' && Object.hasOwn(assets, path)) {
      const [file, type] = assets[path];
      res.writeHead(200, { 'Content-Type': type });
      return res.end(
        await readFile(new URL(`../public/${file}`, import.meta.url)),
      );
    }
    if (req.method === 'GET' && path === '/api/state')
      return json(res, 200, {
        ...state,
        tickets,
        mode: live ? 'live' : 'offline',
        csrf,
      });
    if (req.method !== 'POST') return json(res, 404, { error: 'Not found' });
    if (
      req.headers['x-recallops-token'] !== csrf ||
      (req.headers.origin &&
        ![`http://${expected}`, `http://localhost:${port}`].includes(
          req.headers.origin,
        ))
    )
      return json(res, 403, { error: 'Invalid request origin' });
    if (busy) return json(res, 409, { error: 'Another operation is running' });
    busy = true;
    try {
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (Buffer.byteLength(text) > 16000)
          return json(res, 413, { error: 'Request too large' });
      }
      const body = JSON.parse(text || '{}');
      if (path === '/api/solve') {
        const ticket = tickets.find((t) => t.id === body.ticketId);
        if (!ticket)
          return json(res, 400, { error: 'Select a fixture ticket' });
        return json(
          res,
          200,
          await engine.solve(ticket, { shared: body.shared !== false }),
        );
      }
      if (path === '/api/approve')
        return json(res, 200, await engine.approve(body.id, body.reviewer));
      if (path === '/api/revoke')
        return json(res, 200, await engine.revoke(body.id));
      return json(res, 404, { error: 'Not found' });
    } finally {
      busy = false;
    }
  } catch (e) {
    json(res, 400, { error: e.message });
  }
});
server.listen(port, '127.0.0.1', () =>
  console.log(
    `RecallOps ${live ? 'LIVE' : 'OFFLINE FIXTURE'}: http://127.0.0.1:${port}`,
  ),
);
