import { describe, expect, it } from 'vitest';
import { anonymizeOldRanks, insertRank, RANK_ANONYMIZE_DAYS } from './ranks-db';
import type { D1Like, D1PreparedLike } from './env';

// node:sqlite (Node 22.5+) has no type declarations in this repo's @types/node: load it untyped.
interface SqliteStatement {
  run(...params: unknown[]): { changes: number | bigint };
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
}
interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}
const sqliteModule = 'node:sqlite';
const { DatabaseSync } = (await import(sqliteModule)) as { DatabaseSync: new (path: string) => SqliteDb };

/** A real SQLite database behind the small D1 surface ranks-db uses. */
function sqliteD1(): { d1: D1Like; sql: SqliteDb } {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE ranks (
    id INTEGER PRIMARY KEY AUTOINCREMENT, track_key TEXT NOT NULL, value INTEGER NOT NULL,
    ip_hash TEXT NOT NULL, created_at INTEGER NOT NULL)`);
  const d1: D1Like = {
    prepare(query: string): D1PreparedLike {
      let bound: unknown[] = [];
      const stmt: D1PreparedLike = {
        bind(...values: unknown[]) {
          bound = values;
          return stmt;
        },
        async run() {
          const r = sql.prepare(query).run(...bound);
          return { meta: { changes: Number(r.changes) } };
        },
        async all<T>() {
          return { results: sql.prepare(query).all(...bound) as T[] };
        },
        async first<T>() {
          return (sql.prepare(query).get(...bound) ?? null) as T | null;
        },
      };
      return stmt;
    },
  };
  return { d1, sql };
}

describe('SongRank ledger anonymizing', () => {
  it('keeps every rating, and after 90 days nothing ties one to the listener', async () => {
    const { d1, sql } = sqliteD1();
    const DAY = 86_400;
    expect(RANK_ANONYMIZE_DAYS).toBe(90);
    await insertRank(d1, { trackKey: 'a', value: 5, ipHash: 'ann', at: 0 });
    await insertRank(d1, { trackKey: 'b', value: 2, ipHash: 'ann', at: 2 * DAY });
    await insertRank(d1, { trackKey: 'a', value: 4, ipHash: 'bob', at: 10 * DAY });

    expect(await anonymizeOldRanks(d1, 90 * DAY)).toBe(0); // exactly 90 days: still tied
    expect(await anonymizeOldRanks(d1, 92 * DAY + 1)).toBe(2);
    const rows = sql.prepare('SELECT id, track_key, value, ip_hash, created_at FROM ranks ORDER BY id').all() as {
      id: number; track_key: string; value: number; ip_hash: string; created_at: number;
    }[];
    expect(rows.map((r) => r.ip_hash)).toEqual([`anon:${rows[0].id}`, `anon:${rows[1].id}`, 'bob']);
    expect(rows.map((r) => [r.track_key, r.value, r.created_at])).toEqual([['a', 5, 0], ['b', 2, 2 * DAY], ['a', 4, 10 * DAY]]);
    expect(await anonymizeOldRanks(d1, 92 * DAY + 1)).toBe(0); // already anonymous: untouched
  });
});
