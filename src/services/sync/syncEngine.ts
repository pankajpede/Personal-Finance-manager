import { getLocalDatabase } from '../sqlite/database';
import { getSyncCounts, getSyncMeta, setSyncMeta, type SyncCounts } from '../sqlite/outbox';
import { isSupabaseConfigured } from '../../utils/config';
import { checkIsOnline } from './network';
import { pushPendingMutations } from './push';
import { pullRemoteChanges } from './pull';

export interface SyncRunResult {
  status: 'completed' | 'offline' | 'unconfigured';
  pushed: number;
  failed: number;
  pulled: number;
  conflicts: number;
  counts: SyncCounts;
  syncedAt: string | null;
}

const activeSyncByUser = new Map<string, Promise<SyncRunResult>>();

/** Returns persisted local sync counts and last successful sync timestamp without network calls. */
export async function getLocalSyncSnapshot(userId: string): Promise<{
  counts: SyncCounts;
  lastSyncedAt: string | null;
}> {
  const db = await getLocalDatabase();
  const [counts, lastSyncedAt] = await Promise.all([
    getSyncCounts(db, userId),
    getSyncMeta(db, `last_synced_at:${userId}`),
  ]);

  return { counts, lastSyncedAt };
}

/**
 * Runs a full push-then-pull sync cycle for the authenticated user.
 * Concurrent calls for the same user coalesce into a single active sync.
 */
export async function runSync(userId: string): Promise<SyncRunResult> {
  const inFlight = activeSyncByUser.get(userId);
  if (inFlight) {
    return inFlight;
  }

  const syncPromise = executeSync(userId).finally(() => {
    activeSyncByUser.delete(userId);
  });

  activeSyncByUser.set(userId, syncPromise);
  return syncPromise;
}

async function executeSync(userId: string): Promise<SyncRunResult> {
  const db = await getLocalDatabase();

  if (!isSupabaseConfigured) {
    const counts = await getSyncCounts(db, userId);
    const lastSyncedAt = await getSyncMeta(db, `last_synced_at:${userId}`);
    return {
      status: 'unconfigured',
      pushed: 0,
      failed: 0,
      pulled: 0,
      conflicts: counts.conflictCount,
      counts,
      syncedAt: lastSyncedAt,
    };
  }

  const online = await checkIsOnline();
  if (!online) {
    const counts = await getSyncCounts(db, userId);
    const lastSyncedAt = await getSyncMeta(db, `last_synced_at:${userId}`);
    return {
      status: 'offline',
      pushed: 0,
      failed: 0,
      pulled: 0,
      conflicts: counts.conflictCount,
      counts,
      syncedAt: lastSyncedAt,
    };
  }

  const pushSummary = await pushPendingMutations(db, userId);
  const pullSummary = await pullRemoteChanges(db, userId);

  const syncedAt = new Date().toISOString();
  await setSyncMeta(db, `last_synced_at:${userId}`, syncedAt);

  const counts = await getSyncCounts(db, userId);

  return {
    status: 'completed',
    pushed: pushSummary.pushed,
    failed: pushSummary.failed,
    pulled: pullSummary.pulled,
    conflicts: pushSummary.conflicts + pullSummary.conflicts,
    counts,
    syncedAt,
  };
}
