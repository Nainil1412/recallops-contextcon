const $ = (id) => document.getElementById(id);
const node = (tag, text) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
const datasets = window.REPLAY.datasets || [
  {
    id: 'rules-v0.1.2',
    title: 'Rules v0.1.2 · historical Meko recording',
    mode: 'rules',
    ...window.REPLAY,
  },
];
let dataset, ids;
for (const item of datasets) {
  const option = node('option', item.title);
  option.value = item.id;
  $('version').append(option);
}
function selectDataset() {
  dataset = datasets.find((d) => d.id === $('version').value) || datasets[0];
  ids = [
    ...new Set([
      ...dataset.traces.map((r) => r.ticket.id),
      ...dataset.report.rows.map((r) => r.ticket || r.id),
    ]),
  ].sort();
  $('ticket').replaceChildren();
  for (const id of ids) {
    const option = node('option', id);
    option.value = id;
    $('ticket').append(option);
  }
  const local = dataset.mode === 'local';
  const policyReplay = !!dataset.report.policyReplay;
  const [a, b] = dataset.report.summaries;
  const analysis = dataset.analysis;
  $('recording-notice').textContent = policyReplay
    ? 'Final acceptance guard replayed against preserved real model outputs and Meko records. No new AI calls were made for this replay. Tokens and latency come from the measured run and do not measure guard overhead. All AI proposals still require human confirmation. This page makes no API calls.'
    : local
      ? 'Recorded v0.2 local-AI + Meko benchmark. These are actual model outputs with measured llama.cpp tokens, recorded before human confirmation. This page makes no model or Meko API calls. Benchmark approvals were simulated by a ground-truth oracle reviewer.'
      : 'Recorded v0.1.2 rules-mode benchmark. This page does not run a live model or contact Meko. Approvals were simulated by the benchmark. Current local-AI development is documented separately in the repository.';
  const reuse = analysis
    ? analysis.summaries[1].correctReusedProposals
    : b.reused;
  $('reuse-value').textContent = `${reuse} / 24`;
  $('reuse-label').textContent = local
    ? 'repeat tasks with a correct memory-backed proposal'
    : 'repeat tickets reused a verified fix';
  const inputA = analysis
    ? analysis.summaries[0].matchedInputTokens
    : a.inputTokenEstimate;
  const inputB = analysis
    ? analysis.summaries[1].matchedInputTokens
    : b.inputTokenEstimate;
  const reduction = inputA > 0 ? 100 * (1 - inputB / inputA) : null;
  $('context-value').textContent =
    reduction === null
      ? 'n/a'
      : `${Math.abs(reduction).toFixed(1)}% ${reduction >= 0 ? 'less' : 'more'}`;
  $('context-label').textContent = local
    ? `measured input tokens · ${analysis.matchedTasksPerArm} matched completed tasks`
    : 'estimated input context, bytes ÷ 4';
  const latencyA = analysis
    ? analysis.summaries[0].matchedMeanLatencyMs
    : a.latencyMs / a.tasks;
  const latencyB = analysis
    ? analysis.summaries[1].matchedMeanLatencyMs
    : b.latencyMs / b.tasks;
  $('latency-value').textContent =
    latencyB === null ? 'n/a' : `${(latencyB / 1000).toFixed(2)} s`;
  $('latency-label').textContent =
    `shared mean recorded latency; baseline ${latencyA === null ? 'n/a' : (latencyA / 1000).toFixed(2) + ' s'}`;
  $('quality-summary').textContent = analysis
    ? analysis.summaries
        .map(
          (s) =>
            `${s.arm}: ${s.correctProposals}/${s.attemptedTasks} source-correct proposals; ${s.incorrectPositiveProposals || 0} incorrect positive proposals; ${s.taskErrors.length} task errors; ${s.postProposalErrors.length} post-proposal errors`,
        )
        .join(' · ')
    : 'Historical rules fixture: 30/30 source matches in each arm. This is fixture adherence, not language-model accuracy.';
  $('measurement-notice').textContent = local
    ? `Authored fixtures; not production accuracy. Token and latency comparisons use ${analysis.matchedTasksPerArm} tasks completed in both arms. Failed tasks are excluded from BOTH token/latency denominators and remain in the quality/error counts. Concurrency: ${dataset.report.concurrency}.`
    : 'Source adherence is measured on authored fixtures. It does not establish general support accuracy, actual LLM savings or production performance. Shared retrieval was slower in this run.';
  $('release-link').href =
    `https://github.com/Nainil1412/recallops-contextcon/releases/tag/${local ? 'v0.2.0-contextcon' : 'v0.1.2-contextcon'}`;
  render();
}
function render() {
  const shared =
    document.querySelector('input[name="arm"]:checked').value === 'shared';
  const id = $('ticket').value || ids[0];
  const run = dataset.traces.find(
    (r) => r.ticket.id === id && r.shared === shared,
  );
  const root = $('result');
  root.replaceChildren();
  const ticket =
    run?.ticket ||
    dataset.tickets?.find((t) => t.id === id) ||
    dataset.traces.find((r) => r.ticket.id === id)?.ticket;
  $('ticket-text').textContent = ticket?.text || id;
  if (!run) {
    const failure = dataset.report.rows.find(
      (r) => r.ticket === id && r.shared === shared && r.error,
    );
    root.append(
      node('h2', 'Recorded task error'),
      node(
        'p',
        failure?.error || 'No completed trace was recorded for this task.',
      ),
    );
    return;
  }
  const local = dataset.mode === 'local';
  const accepted = ['proposed', 'resolved'].includes(run.status);
  const status = node(
    'span',
    !accepted
      ? 'ESCALATED · NO ACCEPTED PROPOSAL'
      : run.reused
        ? local
          ? 'PROPOSED · REVIEWED MEMORY USED'
          : 'VERIFIED MEMORY REUSED'
        : shared
          ? 'SOURCE CONTEXT · NO ACCEPTED MEMORY'
          : 'FULL SOURCE CONTEXT',
  );
  status.className = 'badge';
  root.append(
    status,
    node(
      'h2',
      accepted
        ? `${run.proposal.source} · ${run.issue}`
        : 'Human review required',
    ),
  );
  const meta = node(
    'p',
    `${(run.latencyMs / 1000).toFixed(2)} s recorded task latency · ${run.usage.input_tokens} ${run.usage.estimated ? 'estimated' : 'measured local-model'} input tokens`,
  );
  meta.className = 'meta';
  root.append(meta);
  if (accepted) {
    const list = node('ol', '');
    for (const step of run.proposal.steps) list.append(node('li', step));
    root.append(list);
  }
  root.append(node('h3', 'Decision trace'));
  for (const event of run.trace) {
    const details = node('details', '');
    details.append(
      node('summary', `${event.agent} / ${event.action}`),
      node('pre', JSON.stringify(event.detail, null, 2)),
    );
    root.append(details);
  }
  root.append(
    node(
      'p',
      `Recorded ${new Date(dataset.report.generatedAt).toISOString().slice(0, 10)} · ${local ? 'Local Qwen model; separate worker agents' : 'Deterministic stages'} · Synthetic benchmark reviewer`,
    ),
  );
}
$('version').onchange = selectDataset;
$('ticket').onchange = render;
for (const input of document.querySelectorAll('input[name="arm"]'))
  input.onchange = render;
selectDataset();
