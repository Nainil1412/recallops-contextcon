import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
export const dataDir = fileURLToPath(new URL('../.data/', import.meta.url));
export function createStore(directory = dataDir) {
  async function load() {
    try {
      const state = JSON.parse(
        await readFile(`${directory}/state.json`, 'utf8'),
      );
      if (
        !state ||
        !Array.isArray(state.memories) ||
        !Array.isArray(state.runs)
      )
        throw new Error(
          'Invalid stored state: memories and runs must be arrays',
        );
      return state;
    } catch (e) {
      if (e.code === 'ENOENT') return { memories: [], runs: [] };
      throw e;
    }
  }
  async function persist(state) {
    await mkdir(directory, { recursive: true });
    await writeFile(`${directory}/state.tmp`, JSON.stringify(state, null, 2), {
      mode: 0o600,
    });
    await rename(`${directory}/state.tmp`, `${directory}/state.json`);
  }
  return { load, persist };
}
export const { load, persist } = createStore();
