import { mkdir, writeFile } from 'node:fs/promises';
import { Engine, digest } from './engine.mjs';
import { AgentTeam } from './agent-team.mjs';
import { tickets, answers } from './fixtures.mjs';
import { Meko } from './meko.mjs';
const live = process.env.RECALLOPS_MODE === 'live';
const meko = live ? new Meko() : null;
if (meko) await meko.connect();
const team = new AgentTeam();
const rows = [];
const traces = [];
const concurrency = 3;
try {
  for (const shared of [false, true]) {
    const engine = new Engine({
      state: { memories: [], runs: [] },
      meko,
      model: team,
    });
    for (let offset = 0; offset < tickets.length; offset += 6) {
      // Introduce each family before repeat batches; approvals are scorer-oracle
      // simulations, not real user feedback or claims of executed remediation.
      const batch = tickets.slice(offset, offset + 6);
      for (let start = 0; start < batch.length; start += concurrency) {
        await Promise.all(
          batch.slice(start, start + concurrency).map(async (ticket) => {
            try {
              const run = await engine.solve(ticket, { shared });
              const correct =
                run.status === 'proposed' &&
                run.proposal.source === answers[ticket.id];
              const row = {
                ticket: ticket.id,
                shared,
                statusBeforeHumanReview: run.status,
                correctProposal: correct,
                reused: !!run.reused,
                retrievedMemory: !!run.retrievedMemory,
                usage: run.usage,
                latencyMs: run.latencyMs,
                traceSteps: run.trace.length,
              };
              rows.push(row);
              traces.push(run);
              if (run.candidateId && correct) {
                try {
                  await engine.confirmRun(
                    run.id,
                    'synthetic benchmark oracle reviewer',
                  );
                } catch (error) {
                  row.approvalError = error.message;
                }
              }
              console.log(
                `${shared ? 'shared' : 'baseline'} ${ticket.id} ${correct ? 'CORRECT PROPOSAL' : 'INCORRECT OR ESCALATED'} ${run.reused ? 'REUSED' : ''}`,
              );
            } catch (error) {
              rows.push({
                ticket: ticket.id,
                shared,
                correctProposal: false,
                error: error.message,
              });
              console.log(`${ticket.id} ERROR ${error.message}`);
            }
          }),
        );
      }
      await mkdir(new URL('../results/', import.meta.url), { recursive: true });
      await writeFile(
        new URL('../results/benchmark-local-progress.json', import.meta.url),
        JSON.stringify({ rows }, null, 2),
      );
    }
  }
} finally {
  await team.close();
}
const summaries = [false, true].map((shared) => {
  const arm = rows.filter((r) => r.shared === shared);
  return {
    arm: shared ? 'shared' : 'baseline',
    tasks: arm.length,
    correctProposals: arm.filter((r) => r.correctProposal).length,
    errors: arm.filter((r) => r.error).length,
    approvalErrors: arm.filter((r) => r.approvalError).length,
    reused: arm.filter((r) => r.reused && r.correctProposal).length,
    memoryContextUsed: arm.filter((r) => r.retrievedMemory).length,
    measuredInputTokens: arm.reduce(
      (n, r) => n + (r.usage?.input_tokens || 0),
      0,
    ),
    measuredOutputTokens: arm.reduce(
      (n, r) => n + (r.usage?.output_tokens || 0),
      0,
    ),
    sumTaskLatencyMs: arm.reduce((n, r) => n + (r.latencyMs || 0), 0),
  };
});
const report = {
  generatedAt: new Date().toISOString(),
  mode: live
    ? 'Real Meko retrieval with local AI workers'
    : 'Offline retrieval with local AI workers',
  concurrency,
  datasetHash: digest(tickets),
  method:
    'Same 30 authored synthetic tickets and authoritative sources per arm. Separate fresh local approval registries. Baseline runs first; order is not randomized. Actual llama.cpp token usage. Correct proposals are scored before confirmation. Shared-arm approvals use a synthetic ground-truth oracle reviewer, not a human. Reuse totals include only source-correct proposals with accepted memory; rejected contexts are not successful reuse. No customer action is executed. No paid model API calls.',
  summaries,
  rows,
};
await writeFile(
  new URL('../results/benchmark-local.json', import.meta.url),
  JSON.stringify(report, null, 2),
);
await writeFile(
  new URL('../results/traces-local.json', import.meta.url),
  JSON.stringify(traces, null, 2),
);
if (meko && traces.length)
  await meko.call('artifact_put', {
    filename: 'recallops-local-ai-benchmark.json',
    content_type: 'application/json',
    content_base64: Buffer.from(JSON.stringify(report)).toString('base64'),
    agent_id: 'recallops',
    conversation_id: traces.at(-1).conversation,
  });
console.log(JSON.stringify(summaries, null, 2));
