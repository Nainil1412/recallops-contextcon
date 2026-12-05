import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { request } from 'node:http';
test('loopback server rejects cross-origin mutations and serves a usable offline fixture', async () => {
  const child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PORT: '4398', RECALLOPS_MODE: 'offline' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error('Server startup timed out')),
          5000,
        ).unref(),
      ),
    ]);
    const root = await fetch('http://127.0.0.1:4398');
    assert.equal(root.status, 200);
    assert.equal((await fetch('http://127.0.0.1:4398/toString')).status, 404);
    const malformedStatus = await new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          port: 4398,
          path: 'http://[',
          headers: { Host: '127.0.0.1:4398' },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        },
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(malformedStatus, 400);
    assert.equal((await fetch('http://127.0.0.1:4398/')).status, 200);
    assert.match(
      root.headers.get('content-security-policy'),
      /frame-ancestors 'none'/,
    );
    const state = await (await fetch('http://127.0.0.1:4398/api/state')).json();
    assert.equal(state.mode, 'offline');
    assert.equal(state.tickets.length, 30);
    assert.equal('key' in state, false);
    const denied = await fetch('http://127.0.0.1:4398/api/solve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://attacker.example',
        'X-RecallOps-Token': state.csrf,
      },
      body: JSON.stringify({ ticketId: 'T-1001' }),
    });
    assert.equal(denied.status, 403);
    const invalid = await fetch('http://127.0.0.1:4398/api/solve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-RecallOps-Token': state.csrf,
      },
      body: JSON.stringify({ ticketId: 'invented' }),
    });
    assert.equal(invalid.status, 400);
    const unfinished = request(
      'http://127.0.0.1:4398/api/solve',
      {
        method: 'POST',
        headers: {
          'X-RecallOps-Token': state.csrf,
          'Content-Type': 'application/json',
        },
      },
      (res) => res.resume(),
    );
    unfinished.on('error', () => {});
    unfinished.write('{');
    await new Promise((resolve) => setTimeout(resolve, 25));
    const overlapping = fetch('http://127.0.0.1:4398/api/solve', {
      method: 'POST',
      headers: {
        'X-RecallOps-Token': state.csrf,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    unfinished.end('}');
    await once(unfinished, 'close');
    assert.equal((await overlapping).status, 400);
  } finally {
    if (child.exitCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }
});
