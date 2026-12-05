import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createSqliteStore } from './sqlite-store.mjs';
const directory = await mkdtemp(join(tmpdir(), 'recallops-load-'));
const child = spawn(process.execPath, ['src/server.mjs'], {
  cwd: new URL('../', import.meta.url),
  env: {
    ...process.env,
    PORT: '4396',
    RECALLOPS_MODE: 'offline',
    RECALLOPS_AGENT_MODE: 'rules',
    RECALLOPS_AUTH: 'demo',
    RECALLOPS_STORE: 'sqlite',
    RECALLOPS_DATA_DIR: directory,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
try {
  await Promise.race([
    once(child.stdout, 'data'),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Startup timeout')), 5000).unref(),
    ),
  ]);
  const base = 'http://127.0.0.1:4396';
  const state = await (await fetch(base + '/api/state')).json();
  const started = performance.now();
  const latencies = [];
  let completed = 0;
  let failures = 0;
  for (let batch = 0; batch < 10; batch++) {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, async () => {
        const start = performance.now();
        const response = await fetch(base + '/api/solve', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-RecallOps-Token': state.csrf,
          },
          body: JSON.stringify({ ticketId: 'T-1001', shared: false }),
        });
        const body = await response.json();
        if (response.status !== 200 || body.status !== 'resolved')
          throw new Error(`HTTP ${response.status}`);
        latencies.push(performance.now() - start);
        completed++;
      }),
    );
    failures += results.filter((r) => r.status === 'rejected').length;
  }
  const elapsedMs = performance.now() - started;
  const exit = once(child, 'exit');
  child.kill();
  await exit;
  const store = createSqliteStore(join(directory, 'recallops.sqlite'));
  const saved = await store.load();
  store.close();
  latencies.sort((a, b) => a - b);
  const report = {
    generatedAt: new Date().toISOString(),
    mode: 'Local rules-mode HTTP/SQLite load test; no inference or Meko calls',
    requests: 100,
    concurrency: 10,
    completed,
    failures,
    persistedRuns: saved.runs.length,
    elapsedMs,
    p95Ms: latencies[Math.floor(latencies.length * 0.95)],
    throughputPerSecond: completed / (elapsedMs / 1000),
    claim:
      'Representative local transactional test only. This is not a cloud, LLM, global-scale or production capacity claim.',
  };
  if (saved.runs.length !== completed)
    throw new Error('Persisted count does not match successful requests');
  await mkdir(new URL('../results/', import.meta.url), { recursive: true });
  await writeFile(
    new URL('../results/load-test.json', import.meta.url),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  if (failures) process.exitCode = 1;
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const exit = once(child, 'exit');
    child.kill();
    await exit;
  }
  await rm(directory, { recursive: true, force: true });
}
