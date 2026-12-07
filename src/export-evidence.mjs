import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tickets } from './fixtures.mjs';
const root = new URL('../', import.meta.url);
const privateKeys = new Set([
  'user_id',
  'owner_id',
  'workspace_id',
  'project_id',
  'organization_id',
  'meko_datapack_id',
  'datapack_id',
  'conversation_id',
  'conversation',
  'session_id',
  'run_id',
  'message_id',
  'api_key',
  'access_token',
  'refresh_token',
  'authorization',
  'token',
  'password',
  'download_url',
  'upload_url',
  'signed_url',
]);
const secrets = new Set();
try {
  for (const line of (await readFile(new URL('.env', root), 'utf8')).split(
    '\n',
  )) {
    const at = line.indexOf('=');
    if (at < 0) continue;
    const key = line.slice(0, at),
      value = line.slice(at + 1).trim();
    if (/KEY|TOKEN|MEKO_DATAPACK_ID/.test(key) && value.length > 8)
      secrets.add(value);
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
async function load(local, published) {
  try {
    return JSON.parse(await readFile(new URL(local, root), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' || !published) throw error;
    return JSON.parse(await readFile(new URL(published, root), 'utf8'));
  }
}
const finalReport = await load(
  'results/benchmark-local-final-policy.json',
  'output/evidence/final-local-ai-benchmark.json',
);
const finalTraces = await load(
  'results/traces-local-final-policy.json',
  'output/evidence/final-local-ai-traces-redacted.json',
);
const finalAnalysis = await load(
  'results/benchmark-local-final-policy-analysis.json',
  'output/evidence/final-local-ai-analysis.json',
);
const measuredReport = await load(
  'results/benchmark-local-relevance.json',
  'output/evidence/measured-local-ai-benchmark.json',
);
const measuredTraces = await load(
  'results/traces-local-relevance.json',
  'output/evidence/measured-local-ai-traces-redacted.json',
);
const measuredAnalysis = await load(
  'results/benchmark-local-relevance-analysis.json',
  'output/evidence/measured-local-ai-analysis.json',
);
const initialReport = await load(
  'results/benchmark-local-initial.json',
  'output/evidence/initial-local-ai-benchmark.json',
);
const initialTraces = await load(
  'results/traces-local-initial.json',
  'output/evidence/initial-local-ai-traces-redacted.json',
);
const initialAnalysis = await load(
  'results/benchmark-local-initial-analysis.json',
  'output/evidence/initial-local-ai-analysis.json',
);
const historicalReport = await load('output/evidence/benchmark.json');
const historicalTraces = await load('output/evidence/traces-redacted.json');
function collect(value) {
  if (Array.isArray(value)) {
    value.forEach(collect);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (privateKeys.has(key) && typeof item === 'string' && item.length > 8)
        secrets.add(item);
      collect(item);
    }
  }
}
[finalTraces, measuredTraces, initialTraces, historicalTraces].forEach(collect);
const replacements = [...secrets].sort((a, b) => b.length - a.length);
function redact(value) {
  if (typeof value === 'string') {
    let text = value;
    for (const secret of replacements)
      if (text.includes(secret)) text = text.replaceAll(secret, '[redacted]');
    return text.replace(
      /(X-Amz-Signature|X-Amz-Credential|Signature|api_key|access_token)=([^&\s"]+)/gi,
      '$1=[redacted]',
    );
  }
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !privateKeys.has(key))
        .map(([key, item]) => [key, redact(item)]),
    );
  return value;
}
const datasets = redact([
  {
    id: 'local-v0.2',
    title: 'Final acceptance guard · replay of measured local AI',
    mode: 'local',
    report: finalReport,
    traces: finalTraces,
    analysis: finalAnalysis,
    tickets,
  },
  {
    id: 'measured-local',
    title: 'Measured local AI · before final acceptance guard',
    mode: 'local',
    report: measuredReport,
    traces: measuredTraces,
    analysis: measuredAnalysis,
    tickets,
  },
  {
    id: 'initial-local',
    title: 'Initial local-AI experiment · before relevance fix',
    mode: 'local',
    report: initialReport,
    traces: initialTraces,
    analysis: initialAnalysis,
    tickets,
  },
  {
    id: 'rules-v0.1.2',
    title: 'Rules v0.1.2 · historical Meko recording',
    mode: 'rules',
    report: historicalReport,
    traces: historicalTraces,
    tickets,
  },
]);
await mkdir(new URL('output/evidence/', root), { recursive: true });
for (const [name, value] of Object.entries({
  'final-local-ai-benchmark': finalReport,
  'final-local-ai-traces-redacted': finalTraces,
  'final-local-ai-analysis': finalAnalysis,
  'measured-local-ai-benchmark': measuredReport,
  'measured-local-ai-traces-redacted': measuredTraces,
  'measured-local-ai-analysis': measuredAnalysis,
  'initial-local-ai-benchmark': initialReport,
  'initial-local-ai-traces-redacted': initialTraces,
  'initial-local-ai-analysis': initialAnalysis,
}))
  await writeFile(
    new URL(`output/evidence/${name}.json`, root),
    JSON.stringify(redact(value), null, 2),
  );
const serialized = JSON.stringify({ datasets });
for (const secret of secrets)
  if (secret.length > 8 && serialized.includes(secret))
    throw new Error('Private identifier remains in replay export');
await writeFile(
  new URL('docs/replay/data.js', root),
  `window.REPLAY=${serialized};\n`,
);
const assetHash = createHash('sha256')
  .update(serialized)
  .digest('hex')
  .slice(0, 12);
const appHash = createHash('sha256')
  .update(await readFile(new URL('docs/replay/app.js', root)))
  .digest('hex')
  .slice(0, 12);
const htmlFile = new URL('docs/replay/index.html', root);
const html = (await readFile(htmlFile, 'utf8'))
  .replace(/src="data[.]js[^"]*"/, `src="data.js?v=${assetHash}"`)
  .replace(/src="app[.]js[^"]*"/, `src="app.js?v=${appHash}"`);
await writeFile(htmlFile, html);
console.log(
  `Exported ${datasets.length} recorded builds; private account identifiers and configured credentials excluded.`,
);
