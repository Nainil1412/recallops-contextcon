import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { Engine, Model } from './engine.mjs';
import { Meko } from './meko.mjs';
import { createStore } from './store.mjs';
import { resolve, join } from 'node:path';
import { tickets, runbooks } from './fixtures.mjs';
import { AgentTeam } from './agent-team.mjs';
import { Auth } from './auth.mjs';
import { MutationQueue } from './mutation-queue.mjs';
import { createSqliteStore } from './sqlite-store.mjs';
import { migrateLegacy } from './migrate-store.mjs';
import { fileURLToPath } from 'node:url';
const port = Number(process.env.PORT || 4317);
const live = process.env.RECALLOPS_MODE === 'live';
const directory = process.env.RECALLOPS_DATA_DIR
  ? resolve(process.env.RECALLOPS_DATA_DIR)
  : fileURLToPath(new URL('../.data/', import.meta.url));
const store =
  process.env.RECALLOPS_STORE === 'sqlite'
    ? createSqliteStore(join(directory, 'recallops.sqlite'))
    : createStore(directory);
const state =
  process.env.RECALLOPS_STORE === 'sqlite'
    ? await migrateLegacy(store, directory)
    : await store.load();
let meko;
if (live) {
  meko = new Meko();
  await meko.connect();
}
const agentMode =
  process.env.RECALLOPS_AGENT_MODE === 'local' ? 'local' : 'rules';
const authRequired =
  process.env.RECALLOPS_AUTH === 'required' || live || agentMode === 'local';
const auth = authRequired
  ? new Auth(
      JSON.parse(
        await readFile(
          new URL(
            process.env.RECALLOPS_ACCOUNTS_FILE || '.data/accounts.json',
            new URL('../', import.meta.url),
          ),
          'utf8',
        ),
      ),
    )
  : null;
const team = agentMode === 'local' ? new AgentTeam() : new Model();
if (agentMode === 'local') {
  try {
    const response = await fetch(
      `${process.env.RECALLOPS_LOCAL_URL || 'http://127.0.0.1:4318'}/health`,
      { signal: AbortSignal.timeout(5000) },
    );
    const health = await response.json();
    if (
      !response.ok ||
      !health.local ||
      (process.env.RECALLOPS_MODEL_SHA256 &&
        health.sha256 !== process.env.RECALLOPS_MODEL_SHA256)
    )
      throw new Error('Local inference readiness check failed');
  } catch (error) {
    await team.close();
    throw new Error(
      `Start the verified local model with npm run local:model before starting this app: ${error.message}`,
    );
  }
}
const engine = new Engine({
  state,
  persist: store.persist,
  meko,
  model: team,
});
const csrf = randomBytes(32).toString('hex');
const mutations = new MutationQueue();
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
    let principal = auth?.get(req);
    if (req.method === 'GET' && path === '/api/session')
      return json(res, 200, {
        authRequired,
        principal: principal
          ? {
              username: principal.username,
              role: principal.role,
              tenant: principal.tenant,
            }
          : null,
      });
    if (req.method === 'POST' && path === '/api/login') {
      if (!auth)
        return json(res, 400, { error: 'Demo mode does not require sign-in' });
      if (
        req.headers.origin &&
        ![`http://${expected}`, `http://localhost:${port}`].includes(
          req.headers.origin,
        )
      )
        return json(res, 403, { error: 'Invalid request origin' });
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 2000)
          return json(res, 413, { error: 'Request too large' });
      }
      const input = JSON.parse(body);
      const signed = auth.login(
        input.username,
        input.password,
        req.socket.remoteAddress,
      );
      res.setHeader('Set-Cookie', auth.cookie(signed.token));
      return json(res, 200, { signedIn: true });
    }
    if (authRequired && !principal)
      return json(res, 401, { error: 'Sign in required' });
    if (req.method === 'GET' && path === '/api/state')
      return json(res, 200, {
        sources: runbooks.map(({ id, title }) => ({ id, title })),
        memories: state.memories.filter(
          (m) => !principal || m.tenant === principal.tenant,
        ),
        runs: state.runs.filter(
          (r) => !principal || r.ticket.tenant === principal.tenant,
        ),
        tickets: tickets.filter(
          (t) => !principal || t.tenant === principal.tenant,
        ),
        mode: live ? 'live' : 'offline',
        agentMode,
        csrf: principal?.csrf || csrf,
        principal: principal
          ? {
              username: principal.username,
              role: principal.role,
              tenant: principal.tenant,
            }
          : null,
      });
    if (req.method !== 'POST') return json(res, 404, { error: 'Not found' });
    if (
      req.headers['x-recallops-token'] !== (principal?.csrf || csrf) ||
      (req.headers.origin &&
        ![`http://${expected}`, `http://localhost:${port}`].includes(
          req.headers.origin,
        ))
    )
      return json(res, 403, { error: 'Invalid request origin' });
    const release = await mutations.acquire();
    try {
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (Buffer.byteLength(text) > 16000)
          return json(res, 413, { error: 'Request too large' });
      }
      const body = JSON.parse(text || '{}');
      if (authRequired) {
        principal = auth.get(req);
        if (!principal)
          return json(res, 401, {
            error: 'Session expired while waiting; sign in again',
          });
      }
      if (path === '/api/logout') {
        auth?.logout(req);
        if (auth) res.setHeader('Set-Cookie', auth.cookie('', true));
        return json(res, 200, { signedOut: true });
      }
      if (path === '/api/solve') {
        let ticket = tickets.find((t) => t.id === body.ticketId);
        if (typeof body.text === 'string') {
          const text = body.text.trim();
          if (text.length < 15 || text.length > 4000)
            return json(res, 400, {
              error: 'Describe the issue in 15–4000 characters',
            });
          ticket = {
            id: `CUSTOM-${randomBytes(6).toString('hex')}`,
            text,
            product: 'StudioCloud',
            version: '2',
            tenant: principal?.tenant || 'demo-studio',
            language: 'en',
          };
        }
        if (!ticket)
          return json(res, 400, { error: 'Select a fixture ticket' });
        if (principal && ticket.tenant !== principal.tenant)
          return json(res, 404, { error: 'Ticket not found' });
        if (live && ticket.tenant !== 'demo-studio')
          return json(res, 403, {
            error: 'No separate Meko workspace configured for this tenant',
          });
        return json(
          res,
          200,
          await engine.solve(ticket, { shared: body.shared !== false }),
        );
      }
      if (path === '/api/approve') {
        if (auth)
          auth.requireReviewer(
            principal,
            state.memories.find((m) => m.id === body.id),
          );
        return json(
          res,
          200,
          await engine.approve(body.id, principal?.username || body.reviewer),
        );
      }
      if (path === '/api/revoke') {
        if (auth)
          auth.requireReviewer(
            principal,
            state.memories.find((m) => m.id === body.id),
          );
        return json(res, 200, await engine.revoke(body.id));
      }
      if (path === '/api/confirm') {
        const run = state.runs.find((r) => r.id === body.id);
        if (auth)
          auth.requireReviewer(
            principal,
            run ? { tenant: run.ticket.tenant } : null,
          );
        return json(
          res,
          200,
          await engine.confirmRun(
            body.id,
            principal?.username || body.reviewer,
          ),
        );
      }
      if (path === '/api/reject-resolution') {
        const run = state.runs.find((r) => r.id === body.id);
        if (auth)
          auth.requireReviewer(
            principal,
            run ? { tenant: run.ticket.tenant } : null,
          );
        return json(
          res,
          200,
          await engine.rejectRun(
            body.id,
            principal?.username || body.reviewer,
            body.reason,
          ),
        );
      }
      if (path === '/api/reject') {
        if (auth)
          auth.requireReviewer(
            principal,
            state.memories.find((m) => m.id === body.id),
          );
        return json(
          res,
          200,
          await engine.rejectCandidate(
            body.id,
            principal?.username || body.reviewer,
            body.reason,
          ),
        );
      }
      if (path === '/api/correct') {
        const run = state.runs.find((r) => r.id === body.id);
        if (auth)
          auth.requireReviewer(
            principal,
            run ? { tenant: run.ticket.tenant } : null,
          );
        return json(
          res,
          200,
          await engine.correctRun(
            body.id,
            body.source,
            principal?.username || body.reviewer,
            body.note,
          ),
        );
      }
      return json(res, 404, { error: 'Not found' });
    } finally {
      release();
    }
  } catch (e) {
    if (e.status === 409) {
      try {
        Object.assign(state, await store.load());
      } catch {
        return json(res, 503, { error: 'Workspace storage is unavailable' });
      }
    }
    if (['ENOSPC', 'EIO', 'EACCES'].includes(e.code))
      return json(res, 503, { error: 'Workspace storage is unavailable' });
    json(res, e.status || 400, { error: e.message });
  }
});
server.requestTimeout = 10000;
server.headersTimeout = 5000;
server.listen(port, '127.0.0.1', () =>
  console.log(
    `RecallOps ${live ? 'LIVE' : 'OFFLINE FIXTURE'}: http://127.0.0.1:${port}`,
  ),
);
