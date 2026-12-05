import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { passwordRecord } from './auth.mjs';
const root = new URL('../', import.meta.url);
const directory = new URL('.data/', root);
await mkdir(directory, { recursive: true });
const accountsFile = new URL('accounts.json', directory);
let exists = false;
try {
  await readFile(accountsFile);
  exists = true;
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
if (!exists) {
  const credentials = ['operator', 'reviewer'].map((username) => ({
    username,
    role: username,
    tenant: 'demo-studio',
    password: randomBytes(18).toString('base64url'),
  }));
  const accounts = credentials.map(({ password, ...account }) => ({
    ...account,
    ...passwordRecord(password),
  }));
  await writeFile(accountsFile, JSON.stringify(accounts, null, 2), {
    mode: 0o600,
  });
  await writeFile(
    new URL('credentials.json', directory),
    JSON.stringify(credentials, null, 2),
    { mode: 0o600 },
  );
}
let env = '';
try {
  env = await readFile(new URL('.env', root), 'utf8');
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
for (const [key, value] of Object.entries({
  RECALLOPS_AUTH: 'required',
  RECALLOPS_ACCOUNTS_FILE: '.data/accounts.json',
  RECALLOPS_STORE: 'sqlite',
})) {
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  env = pattern.test(env)
    ? env.replace(pattern, `${key}=${value}`)
    : env + `\n${key}=${value}`;
}
await writeFile(new URL('.env', root), env + '\n', { mode: 0o600 });
await chmod(new URL('.env', root), 0o600);
console.log(
  'Authenticated operator and reviewer accounts are configured. Read .data/credentials.json locally for the generated passwords; do not publish it.',
);
