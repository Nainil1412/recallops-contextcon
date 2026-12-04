import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../src/store.mjs';
import { Engine } from '../src/engine.mjs';
import { tickets } from '../src/fixtures.mjs';
test('approved learning survives a fresh store and engine instance', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'recallops-audit-'));
  try {
    const store = createStore(directory);
    const first = new Engine({
      state: await store.load(),
      persist: store.persist,
    });
    const solved = await first.solve(tickets[0]);
    await first.approve(solved.candidateId, 'Test reviewer');
    const reopened = createStore(directory);
    const state = await reopened.load();
    const second = new Engine({ state, persist: reopened.persist });
    assert.equal((await second.solve(tickets[6])).reused, solved.candidateId);
    await second.revoke(solved.candidateId);
    const third = new Engine({
      state: await reopened.load(),
      persist: reopened.persist,
    });
    assert.equal((await third.solve(tickets[12])).reused, null);
    assert.equal(
      (await stat(join(directory, 'state.json'))).mode & 0o777,
      0o600,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test('invalid JSON is rejected rather than silently resetting saved approvals', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'recallops-audit-'));
  try {
    await writeFile(join(directory, 'state.json'), '{broken');
    await assert.rejects(createStore(directory).load(), SyntaxError);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test('invalid state shape fails before the application can serve it', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'recallops-audit-'));
  try {
    await writeFile(join(directory, 'state.json'), '{}');
    await assert.rejects(createStore(directory).load(), /Invalid stored state/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
