import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const processHandle = spawn(
  process.env.RECALLOPS_PYTHON || 'python3',
  [fileURLToPath(new URL('./local-inference.py', import.meta.url))],
  {
    stdio: 'inherit',
    env: { ...process.env, PYTHONPATH: `${root}.tools/python` },
  },
);
processHandle.on('exit', (code) => (process.exitCode = code || 0));
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => processHandle.kill(signal));
