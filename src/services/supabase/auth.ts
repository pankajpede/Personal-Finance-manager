import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from './client';

export const AUTH_REDIRECT_URL = 'finance-manager://auth/callback';

export interface AuthResult {
  session: Session | null;
  user: User | null;
  needsEmailConfirmation: boolean;
}

/** Signs in with email and password via Supabase Auth. */
export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    session: data.session,
    user: data.user,
    needsEmailConfirmation: false,
  };
}

/** Registers a new user with email and password and seeds profile/categories via DB trigger. */
export async function signUpWithEmail(
  email: string,
  password: string,
  fullName?: string,
): Promise<AuthResult> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      emailRedirectTo: AUTH_REDIRECT_URL,
      ...(fullName ? { data: { full_name: fullName.trim() } } : {}),
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    session: data.session,
    user: data.user,
    needsEmailConfirmation: Boolean(data.user && !data.session),
  };
}

/** Verifies a 6-digit signup confirmation OTP code without leaving the app. */
export async function verifySignupOtp(email: string, token: string): Promise<Session | null> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: 'signup',
  });

  if (error) {
    throw new Error(error.message);
  }

  return data.session;
}

/** Resends the signup verification email / 6-digit OTP. */
export async function resendSignupConfirmation(email: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: AUTH_REDIRECT_URL },
  });

  if (error) {
    throw new Error(error.message);
  }
}

/** Sends a password reset / recovery OTP email via Supabase Auth. */
export async function sendPasswordResetEmail(email: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: AUTH_REDIRECT_URL,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/** Verifies a 6-digit email recovery OTP token and establishes a recovery session. */
export async function verifyRecoveryOtp(email: string, token: string): Promise<Session | null> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: 'recovery',
  });

  if (error) {
    throw new Error(error.message);
  }

  return data.session;
}

/** Updates the currently authenticated user's password. */
export async function updatePassword(newPassword: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.updateUser({ password: newPassword });

  if (error) {
    throw new Error(error.message);
  }
}

/** Handles incoming deep links from Supabase Auth email confirmation / recovery URLs. */
export async function handleAuthDeepLink(url: string): Promise<boolean> {
  if (!url || (!url.includes('access_token=') && !url.includes('code='))) {
    return false;
  }

  const client = getSupabaseClient();
  const [, hashPart = ''] = url.split('#');
  const queryPart = url.includes('?') ? (url.split('?')[1]?.split('#')[0] ?? '') : '';

  const parseParams = (raw: string): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const pair of raw.split('&')) {
      if (!pair) continue;
      const [k, v = ''] = pair.split('=');
      if (k) out[decodeURIComponent(k)] = decodeURIComponent(v);
    }
    return out;
  };

  const hashParams = parseParams(hashPart);
  const queryParams = parseParams(queryPart);

  if (hashParams.access_token && hashParams.refresh_token) {
    const { error } = await client.auth.setSession({
      access_token: hashParams.access_token,
      refresh_token: hashParams.refresh_token,
    });
    if (error) throw new Error(error.message);
    return true;
  }

  if (queryParams.code) {
    const { error } = await client.auth.exchangeCodeForSession(queryParams.code);
    if (error) throw new Error(error.message);
    return true;
  }

  return false;
}

/** Signs out the current user and clears persisted auth tokens. */
export async function signOutUser(): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.auth.signOut();

  if (error) {
    throw new Error(error.message);
  }
}
