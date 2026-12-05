import { spawnSync } from 'node:child_process';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const files = (await readdir(new URL('../test/', import.meta.url)))
  .filter((f) => f.endsWith('.test.mjs'))
  .sort()
  .map((f) => `test/${f}`);
const rounds = [];
for (let round = 1; round <= 10; round++) {
  const started = Date.now();
  const result = spawnSync(process.execPath, ['--test', ...files], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 4 * 1024 * 1024,
  });
  const output = result.stdout + result.stderr;
  rounds.push({
    round,
    status: result.status,
    durationMs: Date.now() - started,
    output,
    error: result.error?.message,
  });
  console.log(`Pass ${round}: ${result.status === 0 ? 'PASS' : 'FAIL'}`);
  if (result.status !== 0) {
    console.error(output);
    break;
  }
}
await mkdir(new URL('../results/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../results/ten-pass-validation-v0.2.json', import.meta.url),
  JSON.stringify(
    { generatedAt: new Date().toISOString(), testFiles: files, rounds },
    null,
    2,
  ),
);
if (rounds.length !== 10 || rounds.some((r) => r.status !== 0))
  process.exitCode = 1;
