import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { Engine, Model, digest } from './engine.mjs';
import { AgentTeam } from './agent-team.mjs';
const contextHoldout = process.argv.includes('--context-holdout');
const heldout = process.argv.includes('--holdout') || contextHoldout;
const reportName = contextHoldout
  ? 'local-context-holdout'
  : heldout
    ? 'local-holdout'
    : 'local-evaluation';
const cases = JSON.parse(
  await readFile(
    new URL(
      contextHoldout
        ? '../evaluation/context-holdout.json'
        : heldout
          ? '../evaluation/holdout.json'
          : '../evaluation/cases.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
const team = new AgentTeam();
const state = { memories: [], runs: [] };
if (contextHoldout) {
  const { tickets } = await import('./fixtures.mjs');
  const seed = new Engine({ state, model: new Model() });
  for (const ticket of tickets.slice(0, 6)) {
    const run = await seed.solve({ ...ticket, tenant: 'evaluation' });
    await seed.approve(run.candidateId, 'synthetic context-test oracle');
  }
}
const engine = new Engine({ state, model: team });
const rows = [];
await mkdir(new URL('../results/', import.meta.url), { recursive: true });
try {
  for (const example of cases) {
    const started = performance.now();
    try {
      const run = await engine.solve(
        {
          id: example.id,
          text: example.text,
          product: 'StudioCloud',
          version: '2',
          tenant: 'evaluation',
          language: 'en',
        },
        { shared: contextHoldout },
      );
      const predicted = ['resolved', 'proposed'].includes(run.status)
        ? run.proposal.source
        : null;
      rows.push({
        id: example.id,
        group: example.group,
        expected: example.expected,
        predicted,
        correct: predicted === example.expected,
        status: run.status,
        usage: run.usage,
        latencyMs: performance.now() - started,
        trace: run.trace,
      });
      console.log(
        `${example.id} ${predicted || 'escalated'} ${predicted === example.expected ? 'PASS' : 'FAIL'}`,
      );
      await writeFile(
        new URL(`../results/${reportName}-progress.json`, import.meta.url),
        JSON.stringify({ completed: rows.length, rows }, null, 2),
      );
    } catch (error) {
      rows.push({
        id: example.id,
        group: example.group,
        expected: example.expected,
        error: error.message,
        correct: false,
      });
      console.log(`${example.id} ERROR ${error.message}`);
    }
  }
} finally {
  await team.close();
}
const summary = {
  tasks: rows.length,
  correct: rows.filter((r) => r.correct).length,
  incorrectPositiveProposals: rows.filter(
    (r) => r.predicted && r.predicted !== r.expected,
  ).length,
  correctEscalations: rows.filter((r) => r.expected === null && r.correct)
    .length,
  errors: rows.filter((r) => r.error).length,
  measuredInputTokens: rows.reduce(
    (n, r) => n + (r.usage?.input_tokens || 0),
    0,
  ),
  measuredOutputTokens: rows.reduce(
    (n, r) => n + (r.usage?.output_tokens || 0),
    0,
  ),
};
const report = {
  generatedAt: new Date().toISOString(),
  datasetHash: digest(cases),
  method: heldout
    ? 'Frozen authored synthetic holdout. Labels are used only by the scorer. Not independent customer data. Proposals are scored before human confirmation.'
    : 'Authored development cases used to evaluate and refine the prompts. Labels are used only by this scorer. This is development-set performance, not independently collected user tickets or an untouched holdout.',
  summary,
  rows,
};
await mkdir(new URL('../results/', import.meta.url), { recursive: true });
await writeFile(
  new URL(`../results/${reportName}.json`, import.meta.url),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(summary, null, 2));
