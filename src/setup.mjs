import { Meko } from './meko.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runbooks } from './fixtures.mjs';
const meko = new Meko();
await meko.connect();
const session = await meko.call('conversation_create', {
  agent_id: 'recallops',
  session_id: crypto.randomUUID(),
  title: 'RecallOps setup',
});
const conversationId =
  session.conversation_id || session.data?.conversation_id || session.id;
if (!conversationId)
  throw new Error(`Conversation not created: ${JSON.stringify(session)}`);
const existing = await meko.call('datapack_search', {
  name: 'recallops-contextcon',
  limit: 10,
  conversation_id: conversationId,
});
let list = existing.datapacks || existing.data?.datapacks || [];
let id = list[0]?.datapack_id || list[0]?.id;
if (!id) {
  const created = await meko.call('datapack_create', {
    name: 'recallops-contextcon',
    conversation_id: crypto.randomUUID(),
  });
  id = created.datapack_id || created.data?.datapack_id || created.id;
  if (!id) {
    console.log(JSON.stringify(created));
    throw new Error('Datapack creation did not return an ID');
  }
}
meko.datapack = id;
const env = await readFile(new URL('../.env', import.meta.url), 'utf8');
await writeFile(
  new URL('../.env', import.meta.url),
  env
    .replace(/^MEKO_DATAPACK_ID=.*$/m, `MEKO_DATAPACK_ID=${id}`)
    .replace(/^RECALLOPS_MODE=.*$/m, 'RECALLOPS_MODE=live'),
  { mode: 0o600 },
);
const content = Buffer.from(JSON.stringify(runbooks, null, 2));
const upload = await meko.call('knowledgebase_upload_document', {
  filename: 'recallops-runbooks.json',
  size: content.length,
  content_hash: createHash('sha256').update(content).digest('hex'),
  content_head_base64: content.subarray(0, 3072).toString('base64'),
  conversation_id: crypto.randomUUID(),
});
const u = upload.data || upload;
if (!u.already_uploaded) {
  const form = new FormData();
  for (const [key, value] of Object.entries(u.fields || {}))
    form.append(key, value);
  form.append(
    'file',
    new Blob([content], { type: 'application/json' }),
    'recallops-runbooks.json',
  );
  const response = await fetch(u.url, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`Runbook upload HTTP ${response.status}`);
}
console.log(
  JSON.stringify({
    datapack: id,
    knowledgeUploaded: true,
    alreadyUploaded: Boolean(u.already_uploaded),
    documentKey: u.key,
  }),
);
