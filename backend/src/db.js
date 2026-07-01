import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Single-user shared budget: a simple key/value document store where each key
// mirrors one persisted slice of the client state (income, plan, goals, …).
// This maps 1:1 onto how the original design persisted to localStorage, so the
// app behaves identically while now being backed by SQLite.

const DB_PATH = process.env.DB_PATH || '/data/budget.db';

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS budget_state (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Keys the client is allowed to persist. Anything else is rejected so the
// endpoint can't be used as an arbitrary blob store.
export const ALLOWED_KEYS = new Set([
  'lang',
  'messages',
  'income',
  'plan',
  'goals',
  'debts',
  'extra',
  'assets',
  'sinking',
  'alloc',
  'actuals',
  'returnRate',
]);

const selectAllStmt = db.prepare('SELECT key, value FROM budget_state');
const upsertStmt = db.prepare(`
  INSERT INTO budget_state (key, value, updated_at)
  VALUES (@key, @value, datetime('now'))
  ON CONFLICT(key) DO UPDATE SET value = @value, updated_at = datetime('now')
`);
const deleteStmt = db.prepare('DELETE FROM budget_state WHERE key = ?');

export function getAllState() {
  const out = {};
  for (const row of selectAllStmt.all()) {
    try {
      out[row.key] = JSON.parse(row.value);
    } catch {
      out[row.key] = row.value;
    }
  }
  return out;
}

export function setState(key, value) {
  upsertStmt.run({ key, value: JSON.stringify(value) });
}

export function deleteState(key) {
  deleteStmt.run(key);
}

export default db;
