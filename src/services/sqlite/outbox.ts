import type * as SQLite from 'expo-sqlite';
import { generateUuid } from '../../utils/uuid';

export type SyncEntityType =
  | 'profiles'
  | 'accounts'
  | 'categories'
  | 'transactions'
  | 'budgets'
  | 'recurring_transactions'
  | 'bills'
  | 'savings_goals'
  | 'loans'
  | 'loan_payments'
  | 'investments'
  | 'sms_imports'
  | 'notifications';

export type SyncOperation = 'create' | 'update' | 'delete';
export type RecordSyncStatus = 'synced' | 'pending' | 'failed' | 'conflict';

const VALID_SYNC_ENTITIES: ReadonlySet<string> = new Set<SyncEntityType>([
  'profiles',
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'recurring_transactions',
  'bills',
  'savings_goals',
  'loans',
  'loan_payments',
  'investments',
  'sms_imports',
  'notifications',
]);

export function assertSyncEntityType(entityType: string): SyncEntityType {
  if (!VALID_SYNC_ENTITIES.has(entityType)) {
    throw new Error(`Unsupported sync entity type: ${entityType}`);
  }
  return entityType as SyncEntityType;
}

export interface SyncQueueItem {
  id: string;
  user_id: string;
  entity_type: SyncEntityType;
  entity_id: string;
  operation: SyncOperation;
  payload_json: string;
  status: 'pending' | 'processing' | 'failed';
  retry_count: number;
  next_retry_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface SyncCounts {
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
}

const MAX_BACKOFF_MS = 5 * 60 * 1000;
const BASE_BACKOFF_MS = 5 * 1000;

/** Computes exponential backoff timestamp (5s, 10s, 20s... capped at 5m). */
export function computeNextRetryIso(retryCount: number, nowMs = Date.now()): string {
  const exponent = Math.max(0, Math.min(retryCount - 1, 10));
  const delayMs = Math.min(BASE_BACKOFF_MS * Math.pow(2, exponent), MAX_BACKOFF_MS);
  return new Date(nowMs + delayMs).toISOString();
}

/**
 * Inserts a mutation into the local outbox queue inside the caller's SQLite transaction.
 */
export async function enqueueSyncMutation(
  db: SQLite.SQLiteDatabase,
  params: {
    userId: string;
    entityType: SyncEntityType;
    entityId: string;
    operation: SyncOperation;
    payload: Record<string, unknown>;
  },
): Promise<string> {
  const id = generateUuid();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO sync_queue (
      id, user_id, entity_type, entity_id, operation, payload_json,
      status, retry_count, next_retry_at, last_error, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, NULL, NULL, ?, ?)`,
    [
      id,
      params.userId,
      params.entityType,
      params.entityId,
      params.operation,
      JSON.stringify(params.payload),
      now,
      now,
    ],
  );

  return id;
}

/** Fetches due pending/failed outbox items in FIFO order. */
export async function getDueQueueItems(
  db: SQLite.SQLiteDatabase,
  userId: string,
  nowIso = new Date().toISOString(),
  limit = 50,
): Promise<SyncQueueItem[]> {
  return db.getAllAsync<SyncQueueItem>(
    `SELECT * FROM sync_queue
     WHERE user_id = ?
       AND status IN ('pending', 'failed')
       AND (next_retry_at IS NULL OR next_retry_at <= ?)
     ORDER BY created_at ASC
     LIMIT ?`,
    [userId, nowIso, limit],
  );
}

/** Checks whether a specific local entity still has unsynchronized outbox operations. */
export async function hasPendingEntityMutation(
  db: SQLite.SQLiteDatabase,
  entityType: SyncEntityType,
  entityId: string,
): Promise<boolean> {
  const row = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM sync_queue
     WHERE entity_type = ? AND entity_id = ?`,
    [entityType, entityId],
  );
  return (row?.cnt ?? 0) > 0;
}

/** Marks an outbox item completed and updates local row sync_status if no other queued ops remain. */
export async function completeQueueItem(
  db: SQLite.SQLiteDatabase,
  item: SyncQueueItem,
  serverUpdatedAt?: string,
): Promise<void> {
  const table = assertSyncEntityType(item.entity_type);
  await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [item.id]);

  const remaining = await hasPendingEntityMutation(db, table, item.entity_id);
  if (!remaining) {
    if (serverUpdatedAt) {
      await db.runAsync(
        `UPDATE ${table}
         SET sync_status = 'synced', server_updated_at = ?
         WHERE id = ?`,
        [serverUpdatedAt, item.entity_id],
      );
    } else {
      await db.runAsync(
        `UPDATE ${table}
         SET sync_status = 'synced'
         WHERE id = ?`,
        [item.entity_id],
      );
    }
  }
}

/** Records failure with exponential backoff on an outbox item. */
export async function failQueueItem(
  db: SQLite.SQLiteDatabase,
  item: SyncQueueItem,
  errorMessage: string,
): Promise<void> {
  const table = assertSyncEntityType(item.entity_type);
  const nextRetryCount = item.retry_count + 1;
  const nextRetryAt = computeNextRetryIso(nextRetryCount);
  const now = new Date().toISOString();

  await db.runAsync(
    `UPDATE sync_queue
     SET status = 'failed',
         retry_count = ?,
         next_retry_at = ?,
         last_error = ?,
         updated_at = ?
     WHERE id = ?`,
    [nextRetryCount, nextRetryAt, errorMessage, now, item.id],
  );

  await db.runAsync(
    `UPDATE ${table}
     SET sync_status = 'failed'
     WHERE id = ? AND sync_status <> 'conflict'`,
    [item.entity_id],
  );
}

/** Returns summary counts of pending, failed, and conflicted local records. */
export async function getSyncCounts(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<SyncCounts> {
  const pendingRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM sync_queue WHERE user_id = ? AND status = 'pending'`,
    [userId],
  );
  const failedRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM sync_queue WHERE user_id = ? AND status = 'failed'`,
    [userId],
  );
  const conflictRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT (
      (SELECT COUNT(*) FROM accounts WHERE user_id = ? AND sync_status = 'conflict') +
      (SELECT COUNT(*) FROM transactions WHERE user_id = ? AND sync_status = 'conflict') +
      (SELECT COUNT(*) FROM budgets WHERE user_id = ? AND sync_status = 'conflict')
    ) as cnt`,
    [userId, userId, userId],
  );

  return {
    pendingCount: pendingRow?.cnt ?? 0,
    failedCount: failedRow?.cnt ?? 0,
    conflictCount: conflictRow?.cnt ?? 0,
  };
}

export async function getSyncMeta(
  db: SQLite.SQLiteDatabase,
  key: string,
): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM sync_meta WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setSyncMeta(
  db: SQLite.SQLiteDatabase,
  key: string,
  value: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO sync_meta (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, new Date().toISOString()],
  );
}
