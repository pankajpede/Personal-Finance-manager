import type * as SQLite from 'expo-sqlite';
import { getSupabaseClient } from '../supabase/client';
import {
  assertSyncEntityType,
  completeQueueItem,
  failQueueItem,
  getDueQueueItems,
  type SyncQueueItem,
} from '../sqlite/outbox';
import { TABLE_SPEC_BY_NAME } from './tableSpecs';

export interface PushSummary {
  pushed: number;
  failed: number;
  conflicts: number;
}

interface TransactionMutationPayload {
  id: string;
  account_id: string;
  to_account_id?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  merchant?: string | null;
  payment_method?: string | null;
  transaction_date?: string;
  description?: string | null;
  notes?: string | null;
  attachment_path?: string | null;
  source?: string;
  reference_id?: string | null;
  base_server_updated_at?: string | null;
}

/**
 * Checks whether a remote record was modified more recently than the client's known baseline.
 * Prevents silently overwriting newer cloud state on edit conflicts.
 */
async function hasRemoteConflict(
  table: string,
  userColumn: 'id' | 'user_id',
  entityId: string,
  userId: string,
  baseServerUpdatedAt?: string | null,
): Promise<boolean> {
  if (!baseServerUpdatedAt) {
    return false;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(table as 'accounts')
    .select('updated_at')
    .eq('id', entityId)
    .eq(userColumn, userId)
    .maybeSingle();

  if (error || !data) {
    return false;
  }

  const remoteTs = Date.parse((data as { updated_at?: string }).updated_at ?? '');
  const baseTs = Date.parse(baseServerUpdatedAt);
  return Number.isFinite(remoteTs) && Number.isFinite(baseTs) && remoteTs > baseTs;
}

async function markConflict(db: SQLite.SQLiteDatabase, item: SyncQueueItem): Promise<void> {
  const table = assertSyncEntityType(item.entity_type);
  await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [item.id]);
  await db.runAsync(
    `UPDATE ${table} SET sync_status = 'conflict' WHERE id = ?`,
    [item.entity_id],
  );
}

async function pushTransactionItem(
  db: SQLite.SQLiteDatabase,
  item: SyncQueueItem,
  payload: TransactionMutationPayload,
): Promise<'pushed' | 'conflict'> {
  const supabase = getSupabaseClient();

  if (item.operation === 'create') {
    const { data, error } = await supabase.rpc('record_transaction', {
      p_id: payload.id,
      p_account_id: payload.account_id,
      p_to_account_id: payload.to_account_id ?? undefined,
      p_category_id: payload.category_id ?? undefined,
      p_subcategory_id: payload.subcategory_id ?? undefined,
      p_type: payload.type,
      p_amount: payload.amount,
      p_merchant: payload.merchant ?? undefined,
      p_payment_method: payload.payment_method ?? undefined,
      p_transaction_date: payload.transaction_date,
      p_description: payload.description ?? undefined,
      p_notes: payload.notes ?? undefined,
      p_attachment_path: payload.attachment_path ?? undefined,
      p_source: payload.source ?? 'manual',
      p_reference_id: payload.reference_id ?? undefined,
    });

    if (error) {
      throw new Error(error.message);
    }

    await completeQueueItem(db, item, data?.updated_at);
    return 'pushed';
  }

  if (item.operation === 'update') {
    const conflict = await hasRemoteConflict(
      'transactions',
      'user_id',
      item.entity_id,
      item.user_id,
      payload.base_server_updated_at,
    );
    if (conflict) {
      await markConflict(db, item);
      return 'conflict';
    }

    const { data, error } = await supabase.rpc('update_transaction', {
      p_id: payload.id,
      p_account_id: payload.account_id,
      p_to_account_id: payload.to_account_id ?? undefined,
      p_category_id: payload.category_id ?? undefined,
      p_subcategory_id: payload.subcategory_id ?? undefined,
      p_type: payload.type,
      p_amount: payload.amount,
      p_merchant: payload.merchant ?? undefined,
      p_payment_method: payload.payment_method ?? undefined,
      p_transaction_date: payload.transaction_date,
      p_description: payload.description ?? undefined,
      p_notes: payload.notes ?? undefined,
      p_attachment_path: payload.attachment_path ?? undefined,
      p_reference_id: payload.reference_id ?? undefined,
    });

    if (error) {
      throw new Error(error.message);
    }

    await completeQueueItem(db, item, data?.updated_at);
    return 'pushed';
  }

  const { data, error } = await supabase.rpc('delete_transaction', {
    p_id: item.entity_id,
  });

  if (error) {
    throw new Error(error.message);
  }

  await completeQueueItem(db, item, data?.updated_at);
  return 'pushed';
}

async function pushStandardTableItem(
  db: SQLite.SQLiteDatabase,
  item: SyncQueueItem,
  payload: Record<string, unknown>,
): Promise<'pushed' | 'conflict'> {
  const supabase = getSupabaseClient();
  const spec = TABLE_SPEC_BY_NAME[item.entity_type];
  const { base_server_updated_at, ...recordFields } = payload;

  if (item.operation === 'delete') {
    const { error } = await supabase
      .from(item.entity_type as 'accounts')
      .delete()
      .eq('id', item.entity_id)
      .eq(spec.userColumn, item.user_id);

    if (error) {
      throw new Error(error.message);
    }

    await completeQueueItem(db, item);
    return 'pushed';
  }

  if (item.operation === 'update' && spec.timestampColumn === 'updated_at') {
    const conflict = await hasRemoteConflict(
      item.entity_type,
      spec.userColumn,
      item.entity_id,
      item.user_id,
      typeof base_server_updated_at === 'string' ? base_server_updated_at : null,
    );
    if (conflict) {
      await markConflict(db, item);
      return 'conflict';
    }
  }

  const rowWithOwner =
    spec.userColumn === 'user_id'
      ? { ...recordFields, id: item.entity_id, user_id: item.user_id }
      : { ...recordFields, id: item.entity_id };

  const { data, error } = await supabase
    .from(item.entity_type as 'accounts')
    .upsert(rowWithOwner as never, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  const serverUpdatedAt =
    (data as { updated_at?: string; created_at?: string } | null)?.updated_at ??
    (data as { created_at?: string } | null)?.created_at;

  await completeQueueItem(db, item, serverUpdatedAt);
  return 'pushed';
}

/**
 * Drains due outbox mutations in FIFO order and pushes them to Supabase.
 */
export async function pushPendingMutations(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<PushSummary> {
  const items = await getDueQueueItems(db, userId);
  const summary: PushSummary = { pushed: 0, failed: 0, conflicts: 0 };

  for (const item of items) {
    try {
      const payload = JSON.parse(item.payload_json) as Record<string, unknown>;
      const outcome =
        item.entity_type === 'transactions'
          ? await pushTransactionItem(db, item, payload as unknown as TransactionMutationPayload)
          : await pushStandardTableItem(db, item, payload);

      if (outcome === 'conflict') {
        summary.conflicts += 1;
      } else {
        summary.pushed += 1;
      }
    } catch (err) {
      summary.failed += 1;
      const message = err instanceof Error ? err.message : 'Unknown sync push error';
      await failQueueItem(db, item, message);
    }
  }

  return summary;
}
