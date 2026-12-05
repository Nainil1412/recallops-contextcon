import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
export function createSqliteStore(filename) {
  mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  chmodSync(filename, 0o600);
  db.exec(
    'PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS metadata (id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL); INSERT OR IGNORE INTO metadata VALUES(1,0); CREATE TABLE IF NOT EXISTS memories(id TEXT PRIMARY KEY,tenant TEXT NOT NULL,payload TEXT NOT NULL); CREATE INDEX IF NOT EXISTS memory_tenant ON memories(tenant); CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY,tenant TEXT NOT NULL,payload TEXT NOT NULL); CREATE INDEX IF NOT EXISTS run_tenant ON runs(tenant);',
  );
  const revision = db.prepare('SELECT revision FROM metadata WHERE id=1');
  const upsert = db.prepare(
    'INSERT INTO memories VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET tenant=excluded.tenant,payload=excluded.payload WHERE payload<>excluded.payload',
  );
  const insert = db.prepare(
    'INSERT INTO runs VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET tenant=excluded.tenant,payload=excluded.payload WHERE payload<>excluded.payload',
  );
  return {
    async load() {
      return {
        memories: db
          .prepare('SELECT payload FROM memories ORDER BY rowid')
          .all()
          .map((r) => JSON.parse(r.payload)),
        runs: db
          .prepare('SELECT payload FROM runs ORDER BY rowid')
          .all()
          .map((r) => JSON.parse(r.payload)),
        _revision: revision.get().revision,
      };
    },
    async persist(state) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const previous = revision.get().revision;
        if (previous !== (state._revision || 0))
          throw Object.assign(
            new Error(
              'Storage revision conflict; reload the workspace before retrying',
            ),
            { status: 409 },
          );
        for (const m of state.memories)
          upsert.run(m.id, m.tenant, JSON.stringify(m));
        for (const r of state.runs)
          insert.run(r.id, r.ticket.tenant, JSON.stringify(r));
        db.prepare('UPDATE metadata SET revision=? WHERE id=1').run(
          previous + 1,
        );
        db.exec('COMMIT');
        state._revision = previous + 1;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    backup(path) {
      db.exec('PRAGMA wal_checkpoint(FULL)');
      db.exec(`VACUUM INTO '${path.replaceAll("'", "''")}'`);
      chmodSync(path, 0o600);
    },
    close() {
      db.close();
    },
  };
}
