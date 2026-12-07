import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Engine } from '../src/engine.mjs';
import { tickets } from '../src/fixtures.mjs';
import { createSqliteStore } from '../src/sqlite-store.mjs';
const custom = { ...tickets[0], id: 'CUSTOM-review' };
test('human confirmation and rejection survive SQLite restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'recallops-review-'));
  const file = join(dir, 'state.sqlite');
  let store = createSqliteStore(file);
  try {
    const engine = new Engine({
      state: await store.load(),
      persist: store.persist,
    });
    const first = await engine.solve(custom);
    assert.equal(first.status, 'proposed');
    await engine.confirmRun(first.id, 'Reviewer');
    const second = await engine.solve({ ...tickets[1], id: 'CUSTOM-reject' });
    await engine.rejectCandidate(
      second.candidateId,
      'Reviewer',
      'The customer requires another diagnostic step',
    );
    store.close();
    store = createSqliteStore(file);
    const state = await store.load();
    assert.equal(state.runs.find((r) => r.id === first.id).status, 'resolved');
    assert.equal(
      state.runs.find((r) => r.id === first.id).confirmedBy,
      'Reviewer',
    );
    assert.equal(
      state.runs.find((r) => r.id === second.id).status,
      'escalated',
    );
    assert.equal(
      state.memories.find((m) => m.id === second.candidateId).status,
      'rejected',
    );
  } finally {
    store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test('reused proposals cannot be confirmed after evidence is revoked', async () => {
  const engine = new Engine({ state: { memories: [], runs: [] } });
  const first = await engine.solve(custom);
  await engine.confirmRun(first.id, 'Reviewer');
  const repeat = await engine.solve({ ...custom, id: 'CUSTOM-repeat' });
  assert.equal(repeat.reused, first.candidateId);
  await engine.revoke(first.candidateId);
  await assert.rejects(
    engine.confirmRun(repeat.id, 'Reviewer'),
    /no longer eligible/,
  );
  assert.equal(
    engine.state.runs.find((r) => r.id === repeat.id).status,
    'proposed',
  );
});
test('human escalation corrections are audited and remain unavailable until approved', async () => {
  const engine = new Engine({ state: { memories: [], runs: [] } });
  const run = await engine.solve({
    ...custom,
    text: 'Payment notifications stopped validating after we inserted middleware that decodes JSON before the handler.',
  });
  assert.equal(run.status, 'escalated');
  await assert.rejects(
    engine.correctRun(run.id, 'made-up', 'Reviewer', 'Manual diagnosis'),
    /current supported source/,
  );
  const corrected = await engine.correctRun(
    run.id,
    'KB-101',
    'Reviewer',
    'Raw body handling breaks callback verification',
  );
  assert.equal(corrected.status, 'proposed');
  assert.equal(
    engine.state.memories.find((m) => m.id === corrected.candidateId).status,
    'pending',
  );
  assert.equal(corrected.trace.at(-1).action, 'Correct diagnosis');
  await engine.confirmRun(run.id, 'Reviewer');
  assert.equal(
    engine.state.runs.find((r) => r.id === run.id).status,
    'resolved',
  );
  const repeat = await engine.solve({
    ...custom,
    id: 'CUSTOM-after-correction',
  });
  assert.equal(repeat.reused, corrected.candidateId);
  await assert.rejects(
    engine.correctRun(
      run.id,
      'KB-103',
      'Reviewer',
      'Change confirmed diagnosis',
    ),
    /Reviewable ticket/,
  );
});
test('correction supersedes a pending candidate and requires reviewer evidence', async () => {
  const engine = new Engine({ state: { memories: [], runs: [] } });
  const run = await engine.solve(custom);
  await assert.rejects(
    engine.correctRun(run.id, 'KB-101', 'Reviewer', ''),
    /correction reason/,
  );
  await assert.rejects(engine.confirmRun(run.id, ''), /Reviewer/);
  const corrected = await engine.correctRun(
    run.id,
    'KB-101',
    'Reviewer',
    'Customer confirmed the callback failure',
  );
  assert.notEqual(corrected.candidateId, run.candidateId);
  assert.equal(
    engine.state.memories.find((m) => m.id === run.candidateId).status,
    'rejected',
  );
  await assert.rejects(
    engine.approve(run.candidateId, 'Reviewer'),
    /Pending memory/,
  );
});
test('ticket traces do not disclose another tenant’s memory identifiers', async () => {
  const engine = new Engine({ state: { memories: [], runs: [] } });
  const run = await engine.solve({ ...custom, tenant: 'private-A' });
  await engine.confirmRun(run.id, 'Reviewer');
  const foreign = await engine.solve({
    ...custom,
    id: 'CUSTOM-B',
    tenant: 'private-B',
  });
  assert.equal(foreign.reused, null);
  assert.equal(JSON.stringify(foreign.trace).includes(run.candidateId), false);
});
test('reviewed examples reach later triage only after approval and within the same tenant', async () => {
  const { Model } = await import('../src/engine.mjs');
  const delegate = new Model();
  const inputs = [];
  const model = {
    turn: async (role, input, evaluate) => {
      if (role === 'Triage') inputs.push(input);
      return delegate.turn(role, input, evaluate);
    },
  };
  const engine = new Engine({ state: { memories: [], runs: [] }, model });
  const first = await engine.solve(custom);
  await engine.solve({ ...custom, id: 'CUSTOM-pending' });
  assert.equal(inputs.at(-1).reviewedExamples, undefined);
  await engine.confirmRun(first.id, 'Reviewer');
  await engine.solve({ ...custom, id: 'CUSTOM-learned' });
  assert.equal(inputs.at(-1).reviewedExamples[0].problem, custom.text);
  await engine.solve({ ...custom, id: 'CUSTOM-foreign', tenant: 'other' });
  assert.equal(inputs.at(-1).reviewedExamples, undefined);
  await engine.revoke(first.candidateId);
  await engine.solve({ ...custom, id: 'CUSTOM-revoked' });
  assert.equal(inputs.at(-1).reviewedExamples, undefined);
});
test('reviewed examples are revalidated after a remote search races with revocation', async () => {
  const { Model } = await import('../src/engine.mjs');
  const delegate = new Model();
  let triage;
  const engine = new Engine({
    state: { memories: [], runs: [] },
    model: {
      turn: async (role, input, evaluate) => {
        if (role === 'Triage') triage = input;
        return delegate.turn(role, input, evaluate);
      },
    },
  });
  const first = await engine.solve(custom);
  await engine.confirmRun(first.id, 'Reviewer');
  const approved = engine.state.memories.find(
    (m) => m.id === first.candidateId,
  );
  let searched = false;
  engine.meko = {
    call: async (name) => {
      if (name === 'conversation_create')
        return { conversation_id: 'fixture-conversation' };
      if (name === 'context_search') {
        if (!searched) {
          searched = true;
          await engine.revoke(approved.id);
        }
        return { text: `RECALLOPS:${approved.id}:${approved.hash}` };
      }
      return {};
    },
  };
  const repeat = await engine.solve({ ...custom, id: 'CUSTOM-remote-race' });
  assert.equal(triage.reviewedExamples, undefined);
  assert.equal(repeat.reused, null);
});
test('a reviewer-rejected proposal cannot inflate accepted memory reuse', async () => {
  const { Model } = await import('../src/engine.mjs');
  const delegate = new Model();
  let decline = false;
  const model = {
    turn: async (role, input, evaluate) => {
      const output = await delegate.turn(role, input, evaluate);
      if (role === 'Reviewer' && decline) output.value.approved = false;
      return output;
    },
  };
  const engine = new Engine({ state: { memories: [], runs: [] }, model });
  const first = await engine.solve(custom);
  await engine.confirmRun(first.id, 'Reviewer');
  decline = true;
  const repeat = await engine.solve({ ...custom, id: 'CUSTOM-declined' });
  assert.equal(repeat.status, 'escalated');
  assert.equal(repeat.retrievedMemory, first.candidateId);
  assert.equal(repeat.reused, null);
});
test('a human can decline a reused proposal without revoking a valid shared learning', async () => {
  const engine = new Engine({ state: { memories: [], runs: [] } });
  const first = await engine.solve(custom);
  await engine.confirmRun(first.id, 'Reviewer');
  const repeat = await engine.solve({ ...custom, id: 'CUSTOM-human-declined' });
  assert.equal(repeat.reused, first.candidateId);
  await engine.rejectRun(
    repeat.id,
    'Reviewer',
    'This customer needs additional diagnosis',
  );
  const rejected = engine.state.runs.find((r) => r.id === repeat.id);
  assert.equal(rejected.status, 'escalated');
  assert.equal(rejected.reused, null);
  assert.equal(rejected.reviewedBy, 'Reviewer');
  assert.equal(
    engine.state.memories.find((m) => m.id === first.candidateId).status,
    'approved',
  );
});
test('an approved invoice example cannot steer webhook triage', async () => {
  const { relevantExample } = await import('../src/engine.mjs');
  assert.equal(
    relevantExample(
      { issue: 'invoice', observedProblem: 'Duplicate invoice after retry' },
      { text: 'Callback signature rejected after upgrade' },
    ),
    false,
  );
  assert.equal(
    relevantExample(
      { issue: 'webhook', observedProblem: 'Webhook signature mismatch' },
      { text: 'Callback signature rejected after upgrade' },
    ),
    true,
  );
});
test('unknown wording receives only an exact reviewed precedent, never unrelated labels', async () => {
  const { relevantExample } = await import('../src/engine.mjs');
  const memory = {
    issue: 'webhook',
    observedProblem:
      'Payment notifications stopped validating after middleware decodes JSON',
  };
  assert.equal(
    relevantExample(memory, {
      text: '  PAYMENT notifications stopped validating after middleware decodes JSON  ',
    }),
    true,
  );
  assert.equal(
    relevantExample(memory, { text: 'How much does the software cost?' }),
    false,
  );
  assert.equal(
    relevantExample(memory, { text: 'Please change the invoice colour' }),
    false,
  );
});
test('a model cannot approve another issue family for a recognized webhook failure', async () => {
  const { runbooks } = await import('../src/fixtures.mjs');
  const invoice = runbooks.find((b) => b.id === 'KB-103');
  const model = {
    turn: async (role) => ({
      value:
        role === 'Triage'
          ? { issue: 'invoice' }
          : role === 'Specialist'
            ? { source: invoice.id, steps: invoice.steps }
            : { approved: true },
      usage: { input_tokens: 1, output_tokens: 1, estimated: false },
      model: 'cross-family-regression-fixture',
    }),
  };
  const engine = new Engine({ state: { memories: [], runs: [] }, model });
  const run = await engine.solve({
    ...custom,
    text: 'Callback signature rejected after upgrade',
  });
  assert.equal(run.status, 'escalated');
  assert.equal(run.reused, null);
  assert.equal(run.candidateId, undefined);
  assert.match(run.trace.at(-1).detail.reason, /conflicts with model routing/);
});
