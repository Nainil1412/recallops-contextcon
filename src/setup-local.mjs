import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, stat, chmod } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(
  await readFile(new URL('model-manifest.json', root), 'utf8'),
);
const python = process.argv[2] || process.env.RECALLOPS_PYTHON || 'python3.12';
const run = (cmd, args, env = process.env) =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', cwd: root, env });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`)),
    );
  });
await mkdir(new URL('.tools/models/', root), { recursive: true });
const model = new URL(`.tools/models/${manifest.filename}`, root);
let ready = false;
try {
  ready = (await stat(model)).size === manifest.bytes;
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
if (!ready) {
  const url = `https://huggingface.co/${manifest.repository}/resolve/${manifest.revision}/${manifest.filename}`;
  console.log(`Downloading the free local model (${manifest.bytes} bytes)`);
  const response = await fetch(url, { signal: AbortSignal.timeout(1800000) });
  if (!response.ok) throw new Error(`Model download HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(model));
}
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
if (hash.digest('hex') !== manifest.sha256)
  throw new Error(
    'Local model checksum mismatch; remove the incomplete file and retry',
  );
await run(python, [
  '-m',
  'pip',
  'install',
  '--target',
  '.tools/python',
  '-r',
  'requirements-local.txt',
  '--extra-index-url',
  `https://abetlen.github.io/llama-cpp-python/whl/${process.platform === 'darwin' ? 'metal' : 'cpu'}`,
]);
let env = '';
try {
  env = await readFile(new URL('.env', root), 'utf8');
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const settings = {
  RECALLOPS_AGENT_MODE: 'local',
  RECALLOPS_MODEL_PATH: fileURLToPath(model),
  RECALLOPS_MODEL_SHA256: manifest.sha256,
  RECALLOPS_PYTHON: python,
};
if (!/^RECALLOPS_LOCAL_TOKEN=.+$/m.test(env))
  settings.RECALLOPS_LOCAL_TOKEN = randomBytes(32).toString('hex');
for (const [k, v] of Object.entries(settings)) {
  const pattern = new RegExp(`^${k}=.*$`, 'm');
  env = pattern.test(env)
    ? env.replace(pattern, `${k}=${v}`)
    : env + `\n${k}=${v}`;
}
await writeFile(new URL('.env', root), env + '\n', { mode: 0o600 });
await chmod(new URL('.env', root), 0o600);
await run(process.execPath, ['src/bootstrap.mjs']);
console.log(
  'Run npm run local:model in one terminal, then npm start in another. No paid model API is configured.',
);
