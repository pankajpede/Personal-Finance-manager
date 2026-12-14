import type * as SQLite from 'expo-sqlite';
import {
  assertSyncEntityType,
  enqueueSyncMutation,
  type SyncEntityType,
} from '../sqlite/outbox';

/**
 * Inserts or updates a row in SQLite and queues the corresponding Supabase outbox mutation
 * within the same exclusive SQLite transaction.
 */
export async function writeAndEnqueue(
  txn: SQLite.SQLiteDatabase,
  params: {
    userId: string;
    entityType: SyncEntityType;
    entityId: string;
    operation: 'create' | 'update';
    sqliteRow: Record<string, string | number | null>;
    remotePayload: Record<string, unknown>;
    baseServerUpdatedAt?: string | null;
  },
): Promise<void> {
  const table = assertSyncEntityType(params.entityType);
  const cols = Object.keys(params.sqliteRow);
  const values = cols.map((col) => params.sqliteRow[col] ?? null);
  const placeholders = cols.map(() => '?').join(', ');
  const updates = cols
    .filter((col) => col !== 'id')
    .map((col) => `${col} = excluded.${col}`)
    .join(', ');

  await txn.runAsync(
    `INSERT INTO ${table} (${cols.join(', ')})
     VALUES (${placeholders})
     ON CONFLICT(id) DO UPDATE SET ${updates}`,
    values,
  );

  const payload =
    params.operation === 'update' && params.baseServerUpdatedAt
      ? { ...params.remotePayload, base_server_updated_at: params.baseServerUpdatedAt }
      : params.remotePayload;

  await enqueueSyncMutation(txn, {
    userId: params.userId,
    entityType: table,
    entityId: params.entityId,
    operation: params.operation,
    payload,
  });
}

/**
 * Deletes a row from SQLite and enqueues a remote delete in the outbox.
 */
export async function deleteAndEnqueue(
  txn: SQLite.SQLiteDatabase,
  params: {
    userId: string;
    entityType: SyncEntityType;
    entityId: string;
  },
): Promise<void> {
  const table = assertSyncEntityType(params.entityType);
  const ownerCol = table === 'profiles' ? 'id' : 'user_id';
  await txn.runAsync(`DELETE FROM ${table} WHERE id = ? AND ${ownerCol} = ?`, [
    params.entityId,
    params.userId,
  ]);

  await enqueueSyncMutation(txn, {
    userId: params.userId,
    entityType: table,
    entityId: params.entityId,
    operation: 'delete',
    payload: { id: params.entityId },
  });
}

export function boolFromSqlite(value: unknown): boolean {
  return value === 1 || value === true || value === '1';
}
