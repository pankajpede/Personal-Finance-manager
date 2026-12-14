import type * as SQLite from 'expo-sqlite';
import { getSupabaseClient } from '../supabase/client';
import { getSyncMeta, hasPendingEntityMutation, setSyncMeta } from '../sqlite/outbox';
import { TABLE_SYNC_SPECS, type TableSyncSpec } from './tableSpecs';

export interface PullSummary {
  pulled: number;
  conflicts: number;
}

function toSqliteValue(
  spec: TableSyncSpec,
  remoteCol: string,
  value: unknown,
): string | number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (spec.booleanColumns.includes(remoteCol)) {
    return value ? 1 : 0;
  }

  if (spec.jsonColumnMap && remoteCol in spec.jsonColumnMap) {
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  if (typeof value === 'number' || typeof value === 'string') {
    return value;
  }

  return JSON.stringify(value);
}

/**
 * Upserts a single remote record into SQLite while preserving pending local edits
 * and flagging conflicts if the server record advanced concurrently.
 */
async function mergeRemoteRow(
  db: SQLite.SQLiteDatabase,
  spec: TableSyncSpec,
  row: Record<string, unknown>,
): Promise<'pulled' | 'conflict' | 'skipped'> {
  const rowId = String(row.id);
  const remoteUpdatedAt =
    typeof row[spec.timestampColumn] === 'string' ? (row[spec.timestampColumn] as string) : null;

  const existingLocal = await db.getFirstAsync<{
    sync_status: string;
    server_updated_at: string | null;
  }>(`SELECT sync_status, server_updated_at FROM ${spec.table} WHERE id = ?`, [rowId]);

  const hasPending = await hasPendingEntityMutation(db, spec.table, rowId);

  if (existingLocal && (existingLocal.sync_status !== 'synced' || hasPending)) {
    const remoteTs = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : 0;
    const baseTs = existingLocal.server_updated_at
      ? Date.parse(existingLocal.server_updated_at)
      : 0;

    if (remoteTs > baseTs && baseTs > 0) {
      await db.runAsync(`UPDATE ${spec.table} SET sync_status = 'conflict' WHERE id = ?`, [rowId]);
      return 'conflict';
    }
    return 'skipped';
  }

  const localColumns: string[] = [];
  const localValues: Array<string | number | null> = [];

  for (const remoteCol of spec.columns) {
    const localCol = spec.jsonColumnMap?.[remoteCol] ?? remoteCol;
    localColumns.push(localCol);
    localValues.push(toSqliteValue(spec, remoteCol, row[remoteCol]));
  }

  localColumns.push('server_updated_at', 'sync_status');
  localValues.push(remoteUpdatedAt, 'synced');

  const placeholders = localColumns.map(() => '?').join(', ');
  const updateAssignments = localColumns
    .filter((col) => col !== 'id')
    .map((col) => `${col} = excluded.${col}`)
    .join(', ');

  await db.runAsync(
    `INSERT INTO ${spec.table} (${localColumns.join(', ')})
     VALUES (${placeholders})
     ON CONFLICT(id) DO UPDATE SET ${updateAssignments}`,
    localValues,
  );

  return 'pulled';
}

/**
 * Pulls remote rows changed since the last pull watermark for the given user.
 */
export async function pullRemoteChanges(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<PullSummary> {
  const supabase = getSupabaseClient();
  const watermarkKey = `last_pulled_at:${userId}`;
  const lastPulledAt = await getSyncMeta(db, watermarkKey);
  const pullStartedAt = new Date().toISOString();

  const summary: PullSummary = { pulled: 0, conflicts: 0 };

  for (const spec of TABLE_SYNC_SPECS) {
    let query = supabase
      .from(spec.table as 'accounts')
      .select('*')
      .eq(spec.userColumn, userId);

    if (lastPulledAt) {
      query = query.gte(spec.timestampColumn, lastPulledAt);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Pull failed for ${spec.table}: ${error.message}`);
    }

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    if (rows.length === 0) {
      continue;
    }

    await db.withExclusiveTransactionAsync(async (txn) => {
      for (const row of rows) {
        const result = await mergeRemoteRow(txn, spec, row);
        if (result === 'pulled') {
          summary.pulled += 1;
        } else if (result === 'conflict') {
          summary.conflicts += 1;
        }
      }
    });
  }

  await setSyncMeta(db, watermarkKey, pullStartedAt);
  return summary;
}
