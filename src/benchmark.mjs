import { mkdir, writeFile } from 'node:fs/promises';
import { Engine, Model, digest } from './engine.mjs';
import { tickets, answers } from './fixtures.mjs';
import { Meko } from './meko.mjs';
const live = process.env.RECALLOPS_MODE === 'live';
let meko;
if (live) {
  meko = new Meko();
  await meko.connect();
}
const rows = [];
const traces = [];
for (const shared of [false, true]) {
  const state = { memories: [], runs: [] };
  const engine = new Engine({ state, meko, model: new Model() });
  for (let offset = 0; offset < tickets.length; offset += 6) {
    const batch = tickets.slice(offset, offset + 6);
    const outcomes = await Promise.allSettled(
      batch.map(async (ticket) => {
        const run = await engine.solve(ticket, { shared });
        // Benchmark-only simulated reviewer. Never presented as human approval.
        if (run.candidateId)
          await engine.approve(run.candidateId, 'synthetic benchmark reviewer');
        rows.push({
          ticket: ticket.id,
          shared,
          status: run.status,
          correct:
            run.status === 'resolved' &&
            run.proposal.source === answers[ticket.id],
          reused: Boolean(run.reused),
          inputEstimate: run.usage.input_tokens,
          outputEstimate: run.usage.output_tokens,
          latencyMs: run.latencyMs,
          steps: run.trace.length,
        });
        traces.push(run);
        console.log(
          `${shared ? 'shared' : 'baseline'} ${ticket.id} ${run.status} ${run.reused ? 'reused' : ''}`,
        );
      }),
    );
    for (const outcome of outcomes)
      if (outcome.status === 'rejected') throw outcome.reason;
  }
}
const summaries = [false, true].map((shared) => {
  const r = rows.filter((x) => x.shared === shared);
  return {
    arm: shared ? 'shared' : 'baseline',
    tasks: r.length,
    correct: r.filter((x) => x.correct).length,
    reused: r.filter((x) => x.reused).length,
    inputTokenEstimate: r.reduce((n, x) => n + x.inputEstimate, 0),
    latencyMs: r.reduce((n, x) => n + x.latencyMs, 0),
    paidLLMCalls: 0,
  };
});
const report = {
  generatedAt: new Date().toISOString(),
  mode: live ? 'Meko retrieval with deterministic agents' : 'offline fixture',
  concurrency: 6,
  claim:
    'No paid LLM calls. Token estimates are UTF-8 bytes/4 proxies, not provider usage. Synthetic reviewer used for benchmark approvals.',
  datasetHash: digest(tickets),
  summaries,
  rows,
};
await mkdir(new URL('../results/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../results/benchmark.json', import.meta.url),
  JSON.stringify(report, null, 2),
);
await writeFile(
  new URL('../results/traces.json', import.meta.url),
  JSON.stringify(traces, null, 2),
);
if (meko)
  await meko.call('artifact_put', {
    filename: 'recallops-benchmark.json',
    content_type: 'application/json',
    content_base64: Buffer.from(JSON.stringify(report)).toString('base64'),
    agent_id: 'recallops',
    conversation_id: traces.at(-1).conversation,
  });
console.log(JSON.stringify(summaries, null, 2));
