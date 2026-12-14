import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase/client';
import { signOutUser } from '../services/supabase/auth';
import type { Tables } from '../types/database';

type ProfileRow = Tables<'profiles'>;

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  initialize: () => Promise<() => void>;
  fetchProfile: (userId?: string) => Promise<void>;
  setSession: (session: Session | null) => void;
  signOut: () => Promise<void>;
}

async function loadUserProfile(userId: string): Promise<ProfileRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return null;
  }
  return data;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  profile: null,
  isInitialized: false,
  isLoading: false,
  error: null,

  initialize: async () => {
    if (!supabase) {
      set({ isInitialized: true, session: null, user: null, profile: null });
      return () => undefined;
    }

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        set({ error: error.message, isInitialized: true });
      } else {
        const session = data.session;
        const user = session?.user ?? null;
        const profile = user ? await loadUserProfile(user.id) : null;
        set({ session, user, profile, isInitialized: true, error: null });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to initialize auth session',
        isInitialized: true,
      });
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUser = nextSession?.user ?? null;
      set({ session: nextSession, user: nextUser });
      if (nextUser) {
        void loadUserProfile(nextUser.id).then((profile) => {
          if (get().user?.id === nextUser.id) {
            set({ profile });
          }
        });
      } else {
        set({ profile: null });
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  },

  fetchProfile: async (userId?: string) => {
    const id = userId ?? get().user?.id;
    if (!id) return;
    const profile = await loadUserProfile(id);
    if (get().user?.id === id) {
      set({ profile });
    }
  },

  setSession: (session) => {
    set({ session, user: session?.user ?? null });
  },

  signOut: async () => {
    set({ isLoading: true, error: null });
    try {
      if (supabase) {
        await signOutUser();
      }
      set({ session: null, user: null, profile: null, isLoading: false });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to sign out',
      });
      throw err;
    }
  },
}));
