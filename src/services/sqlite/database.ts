import * as SQLite from 'expo-sqlite';
import { LOCAL_MIGRATIONS } from './schema';

const DB_NAME = 'personal_finance.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function applyMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );`,
  );

  const appliedRows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations',
  );
  const appliedVersions = new Set(appliedRows.map((row) => row.version));

  for (const migration of LOCAL_MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(migration.sql);
      await txn.runAsync(
        'INSERT OR IGNORE INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.name, new Date().toISOString()],
      );
    });
  }
}

/**
 * Returns the initialized local SQLite database singleton, running pending migrations once.
 */
export async function getLocalDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (!initPromise) {
    initPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await applyMigrations(db);
      dbInstance = db;
      return db;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }

  return initPromise;
}

/** Runs a callback inside an exclusive SQLite transaction. */
export async function runInLocalTransaction<T>(
  work: (db: SQLite.SQLiteDatabase) => Promise<T>,
): Promise<T> {
  const db = await getLocalDatabase();
  let result!: T;
  await db.withExclusiveTransactionAsync(async (txn) => {
    result = await work(txn);
  });
  return result;
}
