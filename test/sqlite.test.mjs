import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSqliteStore } from '../src/sqlite-store.mjs';
import { Engine } from '../src/engine.mjs';
import { tickets } from '../src/fixtures.mjs';
test('SQLite persists approvals, rejects stale writers, and restores a real backup', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'recallops-sqlite-'));
  let a, b, backup;
  try {
    a = createSqliteStore(join(directory, 'main.sqlite'));
    b = createSqliteStore(join(directory, 'main.sqlite'));
    const stale = await b.load();
    const engine = new Engine({ state: await a.load(), persist: a.persist });
    const run = await engine.solve(tickets[0]);
    await engine.approve(run.candidateId, 'Reviewer');
    await assert.rejects(
      b.persist({ ...stale, runs: [] }),
      /revision conflict/,
    );
    assert.equal((await a.load()).runs.length, 1);
    a.backup(join(directory, 'backup.sqlite'));
    backup = createSqliteStore(join(directory, 'backup.sqlite'));
    const restored = new Engine({
      state: await backup.load(),
      persist: backup.persist,
    });
    assert.equal((await restored.solve(tickets[6])).reused, run.candidateId);
  } finally {
    a?.close();
    b?.close();
    backup?.close();
    await rm(directory, { recursive: true, force: true });
  }
});
test('failed SQLite transaction rolls back both records and revision', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'recallops-sqlite-'));
  const store = createSqliteStore(join(directory, 'main.sqlite'));
  try {
    const state = await store.load();
    await assert.rejects(
      store.persist({ ...state, memories: [{ id: 'invalid' }] }),
    );
    assert.deepEqual(await store.load(), state);
  } finally {
    store.close();
    await rm(directory, { recursive: true, force: true });
  }
});
