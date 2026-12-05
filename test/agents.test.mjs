import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { AgentTeam } from '../src/agent-team.mjs';
import { LocalModel } from '../src/local-model.mjs';
import { Engine } from '../src/engine.mjs';
import { tickets } from '../src/fixtures.mjs';
test('independent workers hand off structured results without shared chat history', async () => {
  const token = 't'.repeat(64);
  const requests = [];
  const server = createServer(async (req, res) => {
    assert.equal(req.headers.authorization, `Bearer ${token}`);
    let body = '';
    for await (const c of req) body += c;
    const request = JSON.parse(body);
    requests.push(request);
    const value =
      request.role === 'Triage'
        ? { issue: 'webhook', reason: 'fixture' }
        : request.role === 'Specialist'
          ? { source: 'KB-101', reason: 'fixture' }
          : { approved: true, reason: 'fixture' };
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        value,
        usage: { input_tokens: 10, output_tokens: 5, estimated: false },
        model: 'protocol-test-fixture',
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const team = new AgentTeam({
    url: `http://127.0.0.1:${server.address().port}`,
    token,
  });
  try {
    const result = await new Engine({
      state: { memories: [], runs: [] },
      model: team,
    }).solve(tickets[0]);
    assert.equal(result.status, 'proposed');
    const agents = result.trace.filter((t) => t.action === 'Decision');
    assert.equal(new Set(agents.map((t) => t.detail.agentInstance)).size, 3);
    assert.equal(result.usage.estimated, false);
    assert.equal(requests.length, 3);
    assert.ok(requests.every((r) => !('messages' in r.input)));
  } finally {
    await team.close();
    server.close();
    await once(server, 'close');
  }
});
test('local model rejects non-loopback providers before sending credentials', () => {
  assert.throws(
    () =>
      new LocalModel({ url: 'https://api.example.com', token: 't'.repeat(64) }),
    /loopback/,
  );
});
test('failed workers reject subsequent turns rather than hanging', async () => {
  const team = new AgentTeam({ token: 'short' });
  try {
    await assert.rejects(team.turn('Triage', {}), /token/);
    await assert.rejects(team.turn('Triage', {}), /token|exited/);
  } finally {
    await team.close();
  }
});
