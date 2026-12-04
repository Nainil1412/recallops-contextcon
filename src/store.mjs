import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
export const dataDir = fileURLToPath(new URL('../.data/', import.meta.url));
export async function load() {
  try {
    return JSON.parse(await readFile(`${dataDir}/state.json`, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return { memories: [], runs: [] };
    throw e;
  }
}
export async function persist(state) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(`${dataDir}/state.tmp`, JSON.stringify(state, null, 2), {
    mode: 0o600,
  });
  await rename(`${dataDir}/state.tmp`, `${dataDir}/state.json`);
}
