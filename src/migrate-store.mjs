import { createStore } from './store.mjs';
export async function migrateLegacy(store, directory) {
  const current = await store.load();
  if (current._revision !== 0 || current.runs.length || current.memories.length)
    return current;
  const legacy = await createStore(directory).load();
  if (!legacy.runs.length && !legacy.memories.length) return current;
  const migrated = {
    memories: legacy.memories,
    runs: legacy.runs,
    _revision: 0,
  };
  await store.persist(migrated);
  return migrated;
}
