import { z } from 'zod';

const envSchema = z.object({
  SUPABASE_URL: z.string().trim().optional().default(''),
  SUPABASE_KEY: z.string().trim().optional().default(''),
});

const parsedEnv = envSchema.safeParse({
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  SUPABASE_KEY:
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

export const env = parsedEnv.success
  ? parsedEnv.data
  : {
      SUPABASE_URL: '',
      SUPABASE_KEY: '',
    };

export const isSupabaseConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_KEY);
