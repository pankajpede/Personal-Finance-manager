import { AppState, type AppStateStatus } from 'react-native';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database';
import { env, isSupabaseConfigured } from '../../utils/config';
import { expoSecureStorage } from './storage';

let supabaseInstance: SupabaseClient<Database> | null = null;
let appStateSubscriptionRegistered = false;

/**
 * Returns the singleton typed Supabase client configured with SecureStore auth persistence.
 * Throws if EXPO_PUBLIC_SUPABASE_URL or key is missing.
 */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.',
    );
  }

  supabaseInstance = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY, {
    auth: {
      storage: expoSecureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  if (!appStateSubscriptionRegistered) {
    appStateSubscriptionRegistered = true;
    AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        supabaseInstance?.auth.startAutoRefresh();
      } else {
        supabaseInstance?.auth.stopAutoRefresh();
      }
    });
  }

  return supabaseInstance;
}

export const supabase = isSupabaseConfigured ? getSupabaseClient() : null;
