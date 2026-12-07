import { readFile, writeFile } from 'node:fs/promises';
import { classify } from './engine.mjs';
import { answers } from './fixtures.mjs';
import { analyze } from './analyze-local.mjs';
const report = JSON.parse(
  await readFile(
    new URL('../results/benchmark-local-relevance.json', import.meta.url),
    'utf8',
  ),
);
const traces = JSON.parse(
  await readFile(
    new URL('../results/traces-local-relevance.json', import.meta.url),
    'utf8',
  ),
);
const changes = [];
for (const run of traces) {
  const triage = run.trace.find(
    (t) => t.agent === 'Triage' && t.action === 'Decision',
  ).detail.output.issue;
  const recognized = classify(run.ticket.text);
  if (recognized !== 'unknown' && recognized !== triage) {
    const prior = run.status;
    run.status = 'escalated';
    run.reused = null;
    delete run.candidateId;
    run.trace.push({
      at: run.createdAt,
      agent: 'Final acceptance guard',
      action: 'Recorded-decision policy replay',
      detail: {
        recognizedIssue: recognized,
        routedIssue: triage,
        approved: false,
        reason:
          'Recognized failure family conflicts with model routing; escalate',
        policyReplay: true,
      },
    });
    if (prior !== 'escalated')
      changes.push({
        ticket: run.ticket.id,
        shared: run.shared,
        previousStatus: prior,
        finalStatus: run.status,
      });
  }
}
for (const row of report.rows) {
  const run = traces.find(
    (r) => r.ticket.id === row.ticket && r.shared === row.shared,
  );
  if (run) {
    row.statusBeforeHumanReview = run.status;
    row.correctProposal =
      run.status === 'proposed' && run.proposal.source === answers[row.ticket];
    row.reused = !!run.reused;
  }
}
report.policyReplay = {
  method:
    'Final deterministic acceptance guard applied to preserved real model outputs. No new model or Meko calls. Original measured tokens and latency are retained and do not measure guard overhead. Incorrect proposals become escalations; expected labels are scorer-only.',
  sourceRunGeneratedAt: report.generatedAt,
  acceptanceChanges: changes,
};
const analysis = analyze(report);
await writeFile(
  new URL('../results/benchmark-local-final-policy.json', import.meta.url),
  JSON.stringify(report, null, 2),
);
await writeFile(
  new URL('../results/traces-local-final-policy.json', import.meta.url),
  JSON.stringify(traces, null, 2),
);
await writeFile(
  new URL(
    '../results/benchmark-local-final-policy-analysis.json',
    import.meta.url,
  ),
  JSON.stringify(analysis, null, 2),
);
console.log(
  JSON.stringify(
    {
      acceptanceChanges: changes,
      summaries: analysis.summaries,
      inputTokenReductionPercent: analysis.inputTokenReductionPercent,
    },
    null,
    2,
  ),
);
