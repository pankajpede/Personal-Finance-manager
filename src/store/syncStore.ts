import { AppState, type AppStateStatus } from 'react-native';
import { create } from 'zustand';
import { checkIsOnline, subscribeToNetworkStatus } from '../services/sync/network';
import {
  getLocalSyncSnapshot,
  runSync,
  type SyncRunResult,
} from '../services/sync/syncEngine';

interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  refreshSnapshot: (userId: string) => Promise<void>;
  syncNow: (userId: string, onSynced?: (result: SyncRunResult) => void) => Promise<SyncRunResult | null>;
  bindLifecycle: (userId: string | null, onSynced?: (result: SyncRunResult) => void) => () => void;
}

export const useSyncStore = create<SyncState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  pendingCount: 0,
  failedCount: 0,
  conflictCount: 0,
  lastSyncedAt: null,
  lastError: null,

  refreshSnapshot: async (userId: string) => {
    try {
      const snapshot = await getLocalSyncSnapshot(userId);
      set({
        pendingCount: snapshot.counts.pendingCount,
        failedCount: snapshot.counts.failedCount,
        conflictCount: snapshot.counts.conflictCount,
        lastSyncedAt: snapshot.lastSyncedAt,
      });
    } catch (err) {
      set({
        lastError: err instanceof Error ? err.message : 'Unable to read local sync status',
      });
    }
  },

  syncNow: async (userId: string, onSynced) => {
    set({ isSyncing: true, lastError: null });
    try {
      const result = await runSync(userId);
      set({
        isSyncing: false,
        isOnline: result.status !== 'offline',
        pendingCount: result.counts.pendingCount,
        failedCount: result.counts.failedCount,
        conflictCount: result.counts.conflictCount,
        lastSyncedAt: result.syncedAt ?? get().lastSyncedAt,
        lastError:
          result.failed > 0
            ? `${result.failed} change(s) failed to sync and will retry automatically.`
            : result.conflicts > 0
              ? `${result.conflicts} record(s) have sync conflicts that need review.`
              : null,
      });
      if (result.status === 'completed' && (result.pushed > 0 || result.pulled > 0)) {
        onSynced?.(result);
      }
      return result;
    } catch (err) {
      set({
        isSyncing: false,
        lastError: err instanceof Error ? err.message : 'Sync failed',
      });
      return null;
    }
  },

  bindLifecycle: (userId, onSynced) => {
    let active = true;

    void checkIsOnline().then((online) => {
      if (active) {
        set({ isOnline: online });
      }
    });

    if (!userId) {
      set({
        isSyncing: false,
        pendingCount: 0,
        failedCount: 0,
        conflictCount: 0,
        lastSyncedAt: null,
        lastError: null,
      });
    } else {
      void get().refreshSnapshot(userId);
      void get().syncNow(userId, onSynced);
    }

    const unsubscribeNetwork = subscribeToNetworkStatus((online) => {
      if (!active) return;
      const wasOffline = !get().isOnline;
      set({ isOnline: online });
      if (online && wasOffline && userId) {
        void get().syncNow(userId, onSynced);
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (!active) return;
      if (nextState === 'active' && userId) {
        void get().syncNow(userId, onSynced);
      }
    });

    return () => {
      active = false;
      unsubscribeNetwork();
      appStateSub.remove();
    };
  },
}));
