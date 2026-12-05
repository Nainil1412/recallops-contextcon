import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordRecord } from '../src/auth.mjs';
test('HTTP sessions enforce reviewer identity, tenant boundaries, CSRF and logout', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'recallops-auth-'));
  const password = 'local-test-password-only';
  const accounts = [
    ['operator', 'operator', 'A'],
    ['reviewer', 'reviewer', 'A'],
    ['other', 'reviewer', 'B'],
  ].map(([username, role, tenant]) => ({
    username,
    role,
    tenant,
    ...passwordRecord(password),
  }));
  const path = join(directory, 'accounts.json');
  await writeFile(path, JSON.stringify(accounts));
  const child = spawn(process.execPath, ['src/server.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      PORT: '4397',
      RECALLOPS_MODE: 'offline',
      RECALLOPS_AGENT_MODE: 'rules',
      RECALLOPS_AUTH: 'required',
      RECALLOPS_ACCOUNTS_FILE: path,
      RECALLOPS_DATA_DIR: directory,
      RECALLOPS_STORE: 'sqlite',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const base = 'http://127.0.0.1:4397';
  const login = async (username) => {
    const response = await fetch(base + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const state = await (
      await fetch(base + '/api/state', { headers: { Cookie: cookie } })
    ).json();
    return { cookie, state };
  };
  const post = (url, session, body, csrf = session.state.csrf) =>
    fetch(base + url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: session.cookie,
        'X-RecallOps-Token': csrf,
      },
      body: JSON.stringify(body),
    });
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Startup timeout')), 5000).unref(),
      ),
    ]);
    assert.equal((await fetch(base + '/api/state')).status, 401);
    const operator = await login('operator');
    const reviewer = await login('reviewer');
    const other = await login('other');
    assert.equal(
      (
        await post(
          '/api/solve',
          operator,
          { text: 'Webhook signature mismatch after middleware update' },
          'wrong',
        )
      ).status,
      403,
    );
    const result = await (
      await post('/api/solve', operator, {
        text: 'Webhook signature mismatch after middleware update',
        tenant: 'B',
      })
    ).json();
    assert.equal(result.ticket.tenant, 'A');
    assert.ok(result.candidateId);
    assert.equal(result.status, 'proposed');
    assert.equal(
      (await post('/api/confirm', operator, { id: result.id })).status,
      403,
    );
    assert.equal(
      (await post('/api/confirm', other, { id: result.id })).status,
      404,
    );
    assert.equal(
      (
        await post('/api/reject', operator, {
          id: result.candidateId,
          reason: 'Incorrect diagnostic evidence',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await post('/api/reject', other, {
          id: result.candidateId,
          reason: 'Incorrect diagnostic evidence',
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await post('/api/approve', operator, {
          id: result.candidateId,
          reviewer: 'forged',
        })
      ).status,
      403,
    );
    assert.equal(
      (await post('/api/approve', other, { id: result.candidateId })).status,
      404,
    );
    const approved = await (
      await post('/api/approve', reviewer, {
        id: result.candidateId,
        reviewer: 'forged',
      })
    ).json();
    assert.equal(approved.reviewer, 'reviewer');
    const confirmedState = await (
      await fetch(base + '/api/state', { headers: { Cookie: reviewer.cookie } })
    ).json();
    assert.equal(
      confirmedState.runs.find((r) => r.id === result.id).confirmedBy,
      'reviewer',
    );
    const pending = await (
      await post('/api/solve', operator, {
        text: 'Invitation expired and the user cannot join the organization',
      })
    ).json();
    const rejection = await post('/api/reject', reviewer, {
      id: pending.candidateId,
      reason: 'The diagnosis needs further customer investigation',
      reviewer: 'forged',
    });
    assert.equal(rejection.status, 200);
    assert.equal((await rejection.json()).reviewer, 'reviewer');
    assert.equal(
      (
        await post('/api/correct', operator, {
          id: pending.id,
          source: 'KB-102',
          note: 'Customer confirmed the expired invitation',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await post('/api/correct', other, {
          id: pending.id,
          source: 'KB-102',
          note: 'Customer confirmed the expired invitation',
        })
      ).status,
      404,
    );
    const corrected = await post('/api/correct', reviewer, {
      id: pending.id,
      source: 'KB-102',
      note: 'Customer confirmed the expired invitation',
      reviewer: 'forged',
    });
    assert.equal(corrected.status, 200);
    const correction = await corrected.json();
    assert.equal(correction.trace.at(-1).detail.reviewer, 'reviewer');
    const confirmation = await post('/api/confirm', reviewer, {
      id: pending.id,
      reviewer: 'forged',
    });
    assert.equal(confirmation.status, 200);
    assert.equal((await confirmation.json()).confirmedBy, 'reviewer');
    const repeated = await (
      await post('/api/solve', operator, {
        text: 'Invitation expired and the user cannot join the organization',
      })
    ).json();
    assert.equal(
      (
        await post('/api/reject-resolution', operator, {
          id: repeated.id,
          reason: 'Needs a separate diagnosis',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await post('/api/reject-resolution', other, {
          id: repeated.id,
          reason: 'Needs a separate diagnosis',
        })
      ).status,
      404,
    );
    const declined = await post('/api/reject-resolution', reviewer, {
      id: repeated.id,
      reason: 'Needs a separate diagnosis',
      reviewer: 'forged',
    });
    assert.equal(declined.status, 200);
    assert.equal((await declined.json()).reviewedBy, 'reviewer');
    const otherState = await (
      await fetch(base + '/api/state', { headers: { Cookie: other.cookie } })
    ).json();
    assert.equal(otherState.memories.length, 0);
    assert.equal(otherState.runs.length, 0);
    assert.equal((await post('/api/logout', reviewer, {})).status, 200);
    assert.equal(
      (
        await fetch(base + '/api/state', {
          headers: { Cookie: reviewer.cookie },
        })
      ).status,
      401,
    );
  } finally {
    if (child.exitCode === null) {
      const exit = once(child, 'exit');
      child.kill();
      await exit;
    }
    await rm(directory, { recursive: true, force: true });
  }
});
