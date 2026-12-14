import './global.css';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Linking } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppNavigator from './src/navigation/AppNavigator';
import { useAuthStore } from './src/store/authStore';
import { useSyncStore } from './src/store/syncStore';
import { subscribeIncomingSms } from './src/services/sms/nativeSmsBridge';
import { ingestSmsMessages } from './src/services/repositories/smsImportsRepo';
import { handleAuthDeepLink } from './src/services/supabase/auth';

const queryClient = new QueryClient();

export default function App() {
  const initializeAuth = useAuthStore((state) => state.initialize);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const smsEnabled = useAuthStore((state) => state.profile?.sms_detection_enabled ?? false);
  const bindSyncLifecycle = useSyncStore((state) => state.bindLifecycle);
  const refreshSyncSnapshot = useSyncStore((state) => state.refreshSnapshot);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let active = true;

    void initializeAuth().then((unsubscribe) => {
      if (active) {
        cleanup = unsubscribe;
      } else {
        unsubscribe();
      }
    });

    void Linking.getInitialURL().then((url) => {
      if (url) {
        void handleAuthDeepLink(url);
      }
    });

    const linkSub = Linking.addEventListener('url', ({ url }) => {
      void handleAuthDeepLink(url);
    });

    return () => {
      active = false;
      cleanup?.();
      linkSub.remove();
    };
  }, [initializeAuth]);

  useEffect(() => {
    return bindSyncLifecycle(userId, () => {
      void queryClient.invalidateQueries();
    });
  }, [userId, bindSyncLifecycle]);

  useEffect(() => {
    if (!userId || !smsEnabled) {
      return undefined;
    }

    return subscribeIncomingSms((msg) => {
      void ingestSmsMessages(userId, [msg]).then(async (res) => {
        if (res.imported > 0) {
          await queryClient.invalidateQueries();
          await refreshSyncSnapshot(userId);
        }
      });
    });
  }, [userId, smsEnabled, refreshSyncSnapshot]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppNavigator />
      <StatusBar style="auto" />
    </QueryClientProvider>
  );
}
