import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSyncStore } from '../../store/syncStore';
import { useAuthStore } from '../../store/authStore';

/**
 * Compact banner surfacing offline mode, pending/failed outbox items, or manual sync trigger.
 */
export const SyncStatusBanner = () => {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const isOnline = useSyncStore((state) => state.isOnline);
  const isSyncing = useSyncStore((state) => state.isSyncing);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const failedCount = useSyncStore((state) => state.failedCount);
  const conflictCount = useSyncStore((state) => state.conflictCount);
  const syncNow = useSyncStore((state) => state.syncNow);

  if (!userId) {
    return null;
  }

  if (isOnline && !isSyncing && pendingCount === 0 && failedCount === 0 && conflictCount === 0) {
    return null;
  }

  const totalPending = pendingCount + failedCount;
  const toneClass = !isOnline
    ? 'bg-amber-50 border-amber-200'
    : failedCount > 0 || conflictCount > 0
      ? 'bg-red-50 border-red-200'
      : 'bg-blue-50 border-blue-200';

  const iconName = !isOnline
    ? 'cloud-offline-outline'
    : failedCount > 0 || conflictCount > 0
      ? 'alert-circle-outline'
      : 'cloud-upload-outline';

  const iconColor = !isOnline
    ? '#b45309'
    : failedCount > 0 || conflictCount > 0
      ? '#dc2626'
      : '#0A66C2';

  let message = 'Syncing changes...';
  if (!isOnline) {
    message =
      totalPending > 0
        ? `Offline mode · ${totalPending} change(s) queued to sync`
        : 'Offline mode · Changes will sync when reconnected';
  } else if (conflictCount > 0) {
    message = `${conflictCount} sync conflict(s) detected`;
  } else if (failedCount > 0) {
    message = `${failedCount} change(s) pending retry`;
  } else if (pendingCount > 0) {
    message = `${pendingCount} change(s) waiting to sync`;
  }

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={!isOnline || isSyncing}
      onPress={() => void syncNow(userId)}
      className={`mx-4 my-2 px-4 py-2.5 rounded-xl border flex-row items-center justify-between ${toneClass}`}>
      <View className="flex-row items-center flex-1 mr-2">
        <Ionicons name={iconName} size={18} color={iconColor} />
        <Text className="ml-2 text-xs font-medium text-gray-800" numberOfLines={1}>
          {message}
        </Text>
      </View>
      {isSyncing ? (
        <ActivityIndicator size="small" color="#0A66C2" />
      ) : isOnline ? (
        <Text className="text-xs font-semibold text-[#0A66C2]">Sync</Text>
      ) : null}
    </TouchableOpacity>
  );
};
