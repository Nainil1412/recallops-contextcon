import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, Model, gate } from '../src/engine.mjs';
import { tickets } from '../src/fixtures.mjs';
const fresh = () => ({ memories: [], runs: [] });
test('issue keywords alone do not establish a matching failure', async () => {
  const engine = new Engine({ state: fresh() });
  for (const text of [
    'How do I change the invoice colour?',
    'Employee directory question',
    'Please explain webhook signatures',
    'Where is the upload button?',
    'Which timezone should I choose?',
    'Show the stock catalogue',
    'Electronic signature failed',
    'Employee directory timed out',
  ]) {
    assert.equal(
      (await engine.solve({ ...tickets[0], text })).status,
      'escalated',
      text,
    );
  }
});
test('a model turn evaluates its fixture exactly once', async () => {
  let calls = 0;
  const r = await new Model().turn('test', {}, () => ({ calls: ++calls }));
  assert.equal(calls, 1);
  assert.equal(r.value.calls, 1);
});
test('ambiguous ticket escalates instead of selecting the first matching issue', async () => {
  const engine = new Engine({ state: fresh() });
  const r = await engine.solve({
    ...tickets[0],
    text: 'Invoice duplicates and webhook signature failures occur together',
  });
  assert.equal(r.status, 'escalated');
});
test('runbooks cannot resolve an unsupported product', async () => {
  const engine = new Engine({ state: fresh() });
  const r = await engine.solve({ ...tickets[0], product: 'OtherCloud' });
  assert.equal(r.status, 'escalated');
});
test('an expired candidate cannot be approved', async () => {
  let now = new Date('2026-01-01');
  const state = fresh();
  const engine = new Engine({ state, now: () => now });
  const first = await engine.solve(tickets[0]);
  now = new Date('2026-03-01');
  await assert.rejects(
    engine.approve(first.candidateId, 'Reviewer'),
    /expired/i,
  );
});
test('approved evidence with modified contents is rejected', async () => {
  const state = fresh();
  const engine = new Engine({ state });
  const first = await engine.solve(tickets[0]);
  await engine.approve(first.candidateId, 'Reviewer');
  state.memories[0].reviewer = 'Changed without approval';
  assert.ok(gate(state.memories[0], tickets[0]));
});
test('revocation during a remote approval cannot be overwritten', async () => {
  const state = fresh();
  const engine = new Engine({ state });
  const first = await engine.solve(tickets[0]);
  let release;
  let entered;
  const waiting = new Promise((r) => (entered = r));
  engine.meko = {
    call: async (name) => {
      if (name === 'conversation_create') return { conversation_id: 'test' };
      if (name === 'memory_add') {
        entered();
        await new Promise((r) => (release = r));
      }
      return {};
    },
  };
  const approval = engine.approve(first.candidateId, 'Reviewer');
  await waiting;
  await engine.revoke(first.candidateId);
  release();
  await assert.rejects(approval, /changed|revoked/i);
  assert.equal(state.memories[0].status, 'revoked');
});
test('revocation during a resolution prevents the final reuse claim', async () => {
  const state = fresh();
  const engine = new Engine({ state });
  const first = await engine.solve(tickets[0]);
  await engine.approve(first.candidateId, 'Reviewer');
  const base = new Model();
  let once = false;
  engine.model = {
    turn: async (role, input, fixture) => {
      if (role === 'Specialist' && !once) {
        once = true;
        await engine.revoke(first.candidateId);
      }
      return base.turn(role, input, fixture);
    },
  };
  const r = await engine.solve(tickets[6]);
  assert.equal(r.status, 'escalated');
  assert.equal(r.reused, null);
});
test('partial retrieval-source failure cannot masquerade as a successful empty search', async () => {
  const { Meko } = await import('../src/meko.mjs');
  const meko = new Meko({ key: 'test', datapack: 'test' });
  meko.request = async () => ({
    structuredContent: {
      results: {
        memory: { status: 'error', error: 'unavailable' },
        knowledge_base: [],
      },
    },
  });
  await assert.rejects(meko.call('context_search', {}), /source error/i);
});
