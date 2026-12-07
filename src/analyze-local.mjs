import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
export function analyze(report) {
  const groups = [false, true].map((shared) => {
    const byTicket = new Map();
    for (const row of report.rows.filter((r) => r.shared === shared)) {
      const group = byTicket.get(row.ticket) || {
        ticket: row.ticket,
        errors: [],
      };
      if (row.approvalError) group.errors.push(row.approvalError);
      if (row.error) group.errors.push(row.error);
      else {
        if (group.completed)
          throw new Error('Duplicate completed ticket in benchmark');
        group.completed = row;
      }
      byTicket.set(row.ticket, group);
    }
    return byTicket;
  });
  const sharedIDs = [...groups[0].keys()].filter(
    (id) => groups[0].get(id).completed && groups[1].get(id)?.completed,
  );
  const totals = groups.map((group, index) => {
    const matched = sharedIDs.map((id) => group.get(id).completed);
    const records = [...group.values()];
    return {
      arm: index ? 'shared' : 'baseline',
      attemptedTasks: group.size,
      completedTasks: records.filter((r) => r.completed).length,
      correctProposals: records.filter((r) => r.completed?.correctProposal)
        .length,
      incorrectPositiveProposals: records.filter(
        (r) =>
          r.completed?.statusBeforeHumanReview === 'proposed' &&
          !r.completed.correctProposal,
      ).length,
      taskErrors: records
        .filter((r) => !r.completed)
        .map((r) => ({ ticket: r.ticket, errors: r.errors })),
      postProposalErrors: records
        .filter((r) => r.completed && r.errors.length)
        .map((r) => ({ ticket: r.ticket, errors: r.errors })),
      correctReusedProposals: records.filter(
        (r) => r.completed?.correctProposal && r.completed.reused,
      ).length,
      matchedInputTokens: matched.reduce((n, r) => n + r.usage.input_tokens, 0),
      matchedOutputTokens: matched.reduce(
        (n, r) => n + r.usage.output_tokens,
        0,
      ),
      matchedMeanLatencyMs: matched.length
        ? matched.reduce((n, r) => n + r.latencyMs, 0) / matched.length
        : null,
    };
  });
  return {
    generatedAt: new Date().toISOString(),
    method:
      'Quality and service errors use every unique attempted ticket. Token and latency comparisons use only tickets completed in BOTH arms, excluding unmatched tasks from BOTH denominators. Failed-task partial tokens and latency were unavailable and are not represented as zero. Post-proposal recording/approval errors are retained separately. Synthetic oracle approvals are not human feedback.',
    matchedTasksPerArm: sharedIDs.length,
    matchedTicketIDs: sharedIDs,
    unmatchedTicketIDs: [...new Set(report.rows.map((r) => r.ticket))].filter(
      (id) => !sharedIDs.includes(id),
    ),
    summaries: totals,
    inputTokenReductionPercent: totals[0].matchedInputTokens
      ? 100 * (1 - totals[1].matchedInputTokens / totals[0].matchedInputTokens)
      : null,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  let raw;
  try {
    raw = await readFile(
      new URL('../results/benchmark-local.json', import.meta.url),
      'utf8',
    );
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    raw = await readFile(
      new URL(
        '../output/evidence/final-local-ai-benchmark.json',
        import.meta.url,
      ),
      'utf8',
    );
  }
  const report = JSON.parse(raw);
  await mkdir(new URL('../results/', import.meta.url), { recursive: true });
  const result = analyze(report);
  await writeFile(
    new URL('../results/benchmark-local-analysis.json', import.meta.url),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result, null, 2));
}
